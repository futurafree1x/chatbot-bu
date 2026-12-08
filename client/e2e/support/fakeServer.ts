/**
 * @file A fake backend for the end-to-end tests: Playwright answers the app's `/api` requests
 * with fixed data, so the tests are repeatable and need no server running. The shapes follow
 * the API contract in `shared/src/api.ts`.
 */
import { expect, type Page, type Route } from '@playwright/test';

/** Jimi's greeting in the tests (FR 4.1). */
export const GREETING = "Hey, I'm Jimi. Ask me anything about my music, man. (test)";

/** The `GET /api/start` answer the tests use. */
export const START = {
  greeting: GREETING,
  areas: [
    { id: 'life-story', label: 'Life story', tracked: true },
    { id: 'famous-gigs', label: 'Famous gigs', tracked: true },
    { id: 'guitars-technique', label: 'Guitars and technique', tracked: true },
    { id: 'music-albums', label: 'Music and albums', tracked: true },
  ],
};

/** The `GET /api/suggestions` answer the tests use (FR 1.5, FR 5.4). */
export const SUGGESTIONS = {
  suggestions: [
    { text: 'Where were you born?', areaId: 'life-story', intentId: 'birth' },
    { text: 'What was Woodstock like?', areaId: 'famous-gigs', intentId: 'woodstock' },
    { text: 'What guitar do you play?', areaId: 'guitars-technique', intentId: 'favourite-guitar' },
    { text: 'What was your first album?', areaId: 'music-albums', intentId: 'are-you-experienced' },
  ],
};

/** One `POST /api/messages` answer. */
export interface FakeReply {
  reply: string;
  intentId: string | null;
  areaId: string | null;
  closing?: string;
  /** A song player under the reply (FR 8.6). */
  spotifyEmbed?: { src: string; title: string };
}

/** One `POST /api/messages` request body, as the app sent it. */
export interface SentMessage {
  message: string;
  discussedIntentIds: string[];
}

/**
 * How a faked failure looks (FR 6.1):
 * - `server-error`: the server answers 500 with an error body.
 * - `no-answer`: the server says nothing for longer than the app's 5 s time limit.
 */
export type FakeFailure = 'server-error' | 'no-answer';

/** Options for {@link fakeServer}. */
export interface FakeServerOptions {
  /**
   * Jimi's answer to each message. Defaults to echoing it back, so a test can tell which
   * question a reply belongs to.
   */
  reply?: (message: string, index: number) => FakeReply;
  /** Extra wait before each message is answered, in ms, to keep "Jimi is typing" up longer. */
  replyDelayMs?: number;
  /**
   * Whether `GET /api/start` fails right now (FR 6.1). A function rather than a count,
   * because React's development mode asks for the greeting twice and ignores the first answer.
   */
  startFails?: () => boolean;
  /** How many of the first `POST /api/messages` requests fail (FR 6.1). */
  failMessages?: number;
  /** True to make `GET /api/suggestions` fail, so no suggestions show in the box. */
  suggestionsFail?: boolean;
  /** How the failing requests fail. Defaults to `server-error`. */
  failure?: FakeFailure;
}

/** What {@link fakeServer} gives the test. */
export interface FakeServer {
  /** Every message the app has sent so far, oldest first, including any that failed. */
  sent: SentMessage[];
}

/** How long a `no-answer` failure keeps quiet: past the app's 5 s limit (REQUEST_TIMEOUT_MS). */
const NO_ANSWER_MS = 6_000;

/**
 * Fails one request the way the test asked for.
 * @param route The request.
 * @param failure How to fail it.
 */
async function fail(route: Route, failure: FakeFailure) {
  if (failure === 'no-answer') {
    await new Promise((resolve) => setTimeout(resolve, NO_ANSWER_MS));
    // By now the app has given up and cancelled the request, so this answer goes nowhere.
    await route.fulfill({ json: {} }).catch(() => {});
    return;
  }
  await route.fulfill({
    status: 500,
    json: { error: { code: 'internal', message: 'Test failure' } },
  });
}

/** The default answer: echo the message back, with no intent (like the fallback reply). */
export const echo = (message: string): FakeReply => ({
  reply: `You said: ${message}`,
  intentId: null,
  areaId: null,
});

/**
 * Answers the app's API requests for one test. Call it before `page.goto()`.
 * @param page The test's page.
 * @param options How to answer; see {@link FakeServerOptions}.
 */
export async function fakeServer(page: Page, options: FakeServerOptions = {}): Promise<FakeServer> {
  const {
    reply = echo,
    replyDelayMs = 0,
    startFails = () => false,
    failMessages = 0,
    suggestionsFail = false,
    failure = 'server-error',
  } = options;
  const sent: SentMessage[] = [];

  await page.route('**/api/start', async (route) => {
    if (startFails()) return fail(route, failure);
    await route.fulfill({ json: START });
  });
  await page.route('**/api/suggestions', (route) =>
    suggestionsFail ? fail(route, failure) : route.fulfill({ json: SUGGESTIONS }),
  );
  await page.route('**/api/messages', async (route) => {
    const body = route.request().postDataJSON() as SentMessage;
    sent.push(body);
    if (sent.length <= failMessages) return fail(route, failure);
    if (replyDelayMs) await new Promise((resolve) => setTimeout(resolve, replyDelayMs));
    await route.fulfill({ json: reply(body.message, sent.length - 1) });
  });

  return { sent };
}

/**
 * Opens the chat and waits for Jimi's greeting (it appears after 1–3 s of "typing").
 * @param page The test's page.
 */
export async function openChat(page: Page) {
  await page.goto('/');
  await page.getByRole('log', { name: 'Messages' }).getByText(GREETING).waitFor();
}

/**
 * Types a message, presses Enter and waits until Jimi has replied: "Jimi is typing" has
 * appeared and gone again (FR 4.3), so Send can be used again.
 * @param page The test's page.
 * @param text The message.
 */
export async function sendMessage(page: Page, text: string) {
  const box = page.getByRole('textbox', { name: 'Message to Jimi' });
  const typing = page.getByRole('log', { name: 'Messages' }).getByText('Jimi is typing');
  await box.fill(text);
  await box.press('Enter');
  await expect(typing).toBeVisible();
  await expect(typing).toBeHidden();
}

/** A Spotify player for Purple Haze, in the shape the server sends (FR 8.6). */
export const PURPLE_HAZE_EMBED = {
  src: 'https://open.spotify.com/embed/track/0wJoRiX5K5BxlqZTolB2LD?utm_source=oembed',
  title: 'Purple Haze',
};

/** A reply about a song, with its Spotify player. */
export const songReply = (message: string): FakeReply => ({
  reply: `You asked about: ${message}`,
  intentId: 'purple-haze',
  areaId: 'music-albums',
  spotifyEmbed: PURPLE_HAZE_EMBED,
});

/**
 * Stands in for Spotify: answers every request to open.spotify.com with a blank page, so the
 * tests never reach the real Spotify, and records the requests so a test can check none were
 * made before the user agreed to Spotify's cookies (FR 8.7).
 * @param page The test's page.
 */
export async function fakeSpotify(page: Page): Promise<string[]> {
  const requests: string[] = [];
  await page.route('https://open.spotify.com/**', (route) => {
    requests.push(route.request().url());
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Spotify</title>',
    });
  });
  return requests;
}
