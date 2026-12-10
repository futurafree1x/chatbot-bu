/**
 * @file `createApp`: builds the Express app with every route, without starting it. `index.ts`
 * starts it; the integration tests (`app.test.ts`) start their own copy on a free port.
 */
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import {
  API_PATHS,
  MESSAGE_MAX_LENGTH,
  SendMessageRequestSchema,
  type Dialogue,
  type Intent,
  type SendMessageResponse,
  type SpotifyEmbed,
  type StartResponse,
} from '@hendrix/shared';
import { suggestionsResponse } from './content/suggestionsResponse';
import { pickVariant } from './engine/pickVariant';
import { findFollowUp } from './engine/findFollowUp';
import { sendError } from './http/sendError';

/** how many messages one client may send per minute before getting 429 (NFR-14). */
export const MESSAGES_PER_MINUTE = 30;

/** The largest request body accepted (NFR-12; see docs/api-contract.md). */
export const BODY_LIMIT = '10kb';

/** What {@link createApp} needs. Passed in, so tests can swap any of them. */
export interface AppDependencies {
  /** Jimi's validated dialogue (FR 5.1). */
  dialogue: Dialogue;
  /** Finds the intent for a message, or `undefined` for the fallback (FR 2.1). */
  matchIntent: (message: string) => Intent | undefined;
  /** Looks up a track's Spotify player (FR 8.6). Tests pass a fake, so they never call Spotify. */
  getSpotifyEmbed: (trackId: string) => Promise<SpotifyEmbed>;
  /** msgs allowed per client per minute - defaults to {@link MESSAGES_PER_MINUTE}. */
  messagesPerMinute?: number;
}

/**
 * Builds the app: the JSON body parser, every API route and the last-resort error handler.
 * @param deps The dialogue, the matcher and the Spotify lookup; see {@link AppDependencies}.
 */
export function createApp({
  dialogue,
  matchIntent,
  getSpotifyEmbed,
  messagesPerMinute = MESSAGES_PER_MINUTE,
}: AppDependencies): Express {
  const app = express();
  app.use(helmet());

  // Parse JSON bodies, refusing anything over the limit (NFR-12).
  app.use(express.json({ limit: BODY_LIMIT }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Greeting and topic areas, loaded once when the chat opens (FR 4.1, FR 7.2, FR 3.3).
  app.get(API_PATHS.start, (_req, res) => {
    const body: StartResponse = {
      greeting: pickVariant(dialogue.greeting).text,
      areas: dialogue.areas,
    };
    res.json(body);
  });

  // Every suggested question, tagged with the intent that answers it. Worked out once, when
  // the app is built; the client shows them one at a time in random order (FR 1.5, FR 5.4).
  const suggestions = suggestionsResponse(dialogue, matchIntent);
  app.get(API_PATHS.suggestions, (_req, res) => {
    res.json(suggestions);
  });

  // Limits how fast one client can send messages, to stop spam and overload (NFR-14).
  const messageLimiter = rateLimit({
    windowMs: 60_000, // count reqs over a 1 min window
    limit: messagesPerMinute, // 30 per client in that window
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, 429, 'RATE_LIMITED', 'Too many messages. Please wait a minute and try again.');
    },
  });

  // One message in, one reply out (FR 5.2, FR 5.3, FR 5.6).
  app.post(API_PATHS.messages, messageLimiter, async (req, res) => {
    const parsed = SendMessageRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      const badIds = parsed.error.issues.some((issue) => issue.path[0] === 'discussedIntentIds');
      if (badIds) {
        sendError(
          res,
          400,
          'INVALID_INTENT_IDS',
          'discussedIntentIds must be unique kebab-case IDs.',
        );
      } else {
        sendError(
          res,
          400,
          'INVALID_MESSAGE',
          `Message must be 1 to ${MESSAGE_MAX_LENGTH} characters.`,
        );
      }
      return;
    }

    const { message, discussedIntentIds } = parsed.data;
    const intent = matchIntent(message);

    // Nothing matched: is it a follow-up such as "tell me more" about the last topic? (FR 7.1)
    const followUp = intent
      ? undefined
      : findFollowUp(message, discussedIntentIds, dialogue.followUpPhrases, dialogue.intents);

    let body: SendMessageResponse;
    if (intent) {
      body = { reply: pickVariant(intent.variants).text, intentId: intent.id, areaId: intent.area };
    } else if (followUp) {
      // Its follow-up replies if it has any, otherwise another of its usual replies.
      const replies = followUp.followUps ?? followUp.variants;
      body = { reply: pickVariant(replies).text, intentId: followUp.id, areaId: followUp.area };
    } else {
      body = { reply: pickVariant(dialogue.fallback).text, intentId: null, areaId: null }; // FR 2.5
    }

    if (intent?.spotifyTrackId) {
      body.spotifyEmbed = await getSpotifyEmbed(intent.spotifyTrackId);
    }

    res.json(body);
  });

  // Last-resort error handler: malformed JSON, oversized bodies and unexpected crashes
  // all get a contract-shaped error with no stack trace (NFR-12, NFR-17). Express only treats
  // a handler as an error handler if it takes all four arguments, so `_next` stays.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const type = (err as { type?: string }).type;

    if (type === 'entity.parse.failed') {
      sendError(res, 400, 'INVALID_MESSAGE', 'Request body must be valid JSON.');
    } else if (type === 'entity.too.large') {
      sendError(res, 413, 'INVALID_MESSAGE', 'Request body is too large.');
    } else {
      console.error(err);
      sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
    }
  });

  return app;
}
