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
  type SourcesResponse,
  type SpotifyEmbed,
  type StartResponse,
  type Variant,
} from '@hendrix/shared';
import { suggestionsResponse } from './content/suggestionsResponse';
import { pickVariant } from './engine/pickVariant';
import { findFollowUp } from './engine/findFollowUp';
import { isClosingReply } from './engine/isClosingReply';
import { sendError } from './http/sendError';
import { spotifyItemOf, type SpotifyItem } from './spotify/getSpotifyEmbed';

/**
 * The reply body for a picked variant: its text, plus the emoji, picture and GIF that go with
 * that variant, if it has any (FR 8.3–8.5, FR 8.10).
 * @param variant - The reply variant that was picked.
 * @param intentId - The intent it belongs to, or null for the fallback.
 * @param areaId - That intent's topic area, or null.
 */
function replyFrom(
  variant: Variant,
  intentId: string | null,
  areaId: string | null,
): SendMessageResponse {
  const body: SendMessageResponse = { reply: variant.text, intentId, areaId };
  if (variant.emoji) body.emoji = variant.emoji;
  if (variant.image) body.image = variant.image;
  if (variant.gif) body.gif = variant.gif;
  return body;
}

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
  /**
   * Looks up a track's or album's Spotify player (FR 8.6). Tests pass a fake, so they never
   * call Spotify.
   */
  getSpotifyEmbed: (item: SpotifyItem) => Promise<SpotifyEmbed>;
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
    // Jimi's pointer to the tour poster, one line per layout; the client shows the one that
    // fits the screen (FR 7.2).
    if (dialogue.tourIntro) {
      body.tourIntro = {
        wide: pickVariant(dialogue.tourIntro.wide).text,
        narrow: pickVariant(dialogue.tourIntro.narrow).text,
      };
    }
    res.json(body);
  });

  // Every suggested question, tagged with the intent that answers it. Worked out once, when
  // the app is built; the client shows them one at a time in random order (FR 1.5, FR 5.4).
  const suggestions = suggestionsResponse(dialogue, matchIntent);
  app.get(API_PATHS.suggestions, (_req, res) => {
    res.json(suggestions);
  });

  // The sources of Jimi's facts, for the Sources page (FR 4.8, NFR-21), in the order the
  // dialogue data lists them: alphabetical, as APA reference lists are (dialogue.test.ts checks
  // the authors' order; within one author, the team orders the titles as APA asks).
  const sources: SourcesResponse = { sources: dialogue.sources };
  app.get(API_PATHS.sources, (_req, res) => {
    res.json(sources);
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

    let variant: Variant;
    let body: SendMessageResponse;
    if (intent?.safety) {
      // safety replies dont count as progress - no intent or area is sent
      variant = pickVariant(intent.variants);
      body = replyFrom(variant, null, null);
    } else if (intent) {
      variant = pickVariant(intent.variants);
      body = replyFrom(variant, intent.id, intent.area);
    } else if (followUp) {
      // Its follow-up replies if it has any, otherwise another of its usual replies.
      variant = pickVariant(followUp.followUps ?? followUp.variants);
      body = replyFrom(variant, followUp.id, followUp.area);
    } else {
      variant = pickVariant(dialogue.fallback);
      body = replyFrom(variant, null, null); // FR 2.5
    }

    // Jimi's one-off closing message, on the reply that completes every topic (FR 7.3).
    if (
      dialogue.closing &&
      isClosingReply(dialogue.areas, dialogue.intents, discussedIntentIds, body.areaId)
    ) {
      body.closing = pickVariant(dialogue.closing).text;
    }

    // A song or album player (FR 8.6): one named in this reply, or else the matched intent's.
    const spotifyItem = spotifyItemOf(variant) ?? (intent && spotifyItemOf(intent));
    if (spotifyItem) {
      body.spotifyEmbed = await getSpotifyEmbed(spotifyItem);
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
