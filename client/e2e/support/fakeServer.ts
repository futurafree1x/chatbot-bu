/**
 * @file A fake backend for the end-to-end tests: Playwright answers the app's `/api` requests
 * with fixed data, so the tests are repeatable and need no server running. The shapes follow
 * the API contract in `shared/src/api.ts`.
 */
import { expect, type Page } from '@playwright/test';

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

/** Options for {@link fakeServer}. */
export interface FakeServerOptions {
  /**
   * Jimi's answer to each message. Defaults to echoing it back, so a test can tell which
   * question a reply belongs to.
   */
  reply?: (message: string, index: number) => FakeReply;
  /** Extra wait before each message is answered, in ms, to keep "Jimi is typing" up longer. */
  replyDelayMs?: number;
}

/** What {@link fakeServer} gives the test. */
export interface FakeServer {
  /** Every message the app has sent so far, oldest first. */
  sent: SentMessage[];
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
  const { reply = echo, replyDelayMs = 0 } = options;
  const sent: SentMessage[] = [];

  await page.route('**/api/start', (route) => route.fulfill({ json: START }));
  await page.route('**/api/messages', async (route) => {
    const body = route.request().postDataJSON() as SentMessage;
    sent.push(body);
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
