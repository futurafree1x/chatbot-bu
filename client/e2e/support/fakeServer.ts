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

/**
 * Jimi's message about the tour poster, in both versions (FR 7.2). Only sent when a test asks
 * for it (`withTourIntro`), so the other tests aren't slowed by a second typing pause.
 */
export const TOUR_INTRO = {
  wide: "We're on the Talk Tour: the poster is on your left. (test wide)",
  narrow: "We're on the Talk Tour: the poster is in the menu. (test narrow)",
};

/** The `GET /api/sources` answer the tests use (FR 4.8): references in APA, as the server sends them. */
export const SOURCES = {
  sources: [
    {
      id: 's6',
      apa: 'Blank on Blank. (2014, August 26). *Jimi Hendrix on the Experience* [Video]. YouTube. https://www.youtube.com/watch?v=nK2lfs_uiwk',
    },
    {
      id: 's1',
      apa: 'Jimi Hendrix. (n.d.). In *Wikipedia*. Retrieved December 12, 2026, from https://en.wikipedia.org/wiki/Jimi_Hendrix_with_a_long_address_that_must_wrap_on_a_phone_screen',
    },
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
  /** An emoji on its own under the reply (FR 8.5). */
  emoji?: string;
  /** A picture under the reply (FR 8.10). */
  image?: {
    src: string;
    alt: string;
    credits: { author: string; source: string; licence: string; licenceUrl?: string }[];
  };
  /** A GIF from GIPHY under the reply (FR 8.4). */
  gif?: { id: string; alt: string; width: number; height: number };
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
  /** True to send Jimi's tour poster message ({@link TOUR_INTRO}) with the greeting. */
  withTourIntro?: boolean;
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
    withTourIntro = false,
    failure = 'server-error',
  } = options;
  const sent: SentMessage[] = [];

  await page.route('**/api/start', async (route) => {
    if (startFails()) return fail(route, failure);
    await route.fulfill({ json: withTourIntro ? { ...START, tourIntro: TOUR_INTRO } : START });
  });
  await page.route('**/api/sources', (route) => route.fulfill({ json: SOURCES }));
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

/** The Monterey GIF, in the shape the server sends (FR 8.4). */
export const FIRE_GIF = {
  id: '7g8qU5SESGzyE',
  alt: 'Jimi Hendrix setting his guitar on fire on stage',
  width: 322,
  height: 240,
};

/** A reply with an emoji and a GIF under it. */
export const gifReply = (message: string): FakeReply => ({
  reply: `You asked about: ${message}`,
  intentId: 'monterey',
  areaId: 'famous-gigs',
  emoji: '🔥',
  gif: FIRE_GIF,
});

/**
 * Stands in for GIPHY: answers every request to giphy.com (its player and its still pictures)
 * with a blank page or a tiny picture, so the tests never reach the real GIPHY, and records
 * the requests so a test can check none were made before the user agreed to its cookies.
 * @param page The test's page.
 */
export async function fakeGiphy(page: Page): Promise<string[]> {
  const requests: string[] = [];
  // A 1 × 1 transparent GIF.
  const pixel = Buffer.from('R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', 'base64');
  await page.route(/^https:\/\/([a-z0-9]+\.)?giphy\.com\//, (route) => {
    const url = route.request().url();
    requests.push(url);
    return url.endsWith('.gif')
      ? route.fulfill({ contentType: 'image/gif', body: pixel })
      : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>GIPHY</title>' });
  });
  return requests;
}

/** A reply with a credited picture under it (FR 8.10, NFR-22). */
export const pictureReply = (message: string): FakeReply => ({
  reply: `You asked about: ${message}`,
  intentId: 'favourite-guitar',
  areaId: 'guitars-technique',
  image: {
    src: '/images/hendrix-strat.webp',
    alt: "Jimi Hendrix's white Fender Stratocaster",
    credits: [
      {
        author: 'Eden, Janine and Jim',
        source: 'https://www.flickr.com/photos/edenpictures/47847772491',
        licence: 'CC BY 2.0',
        licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
      },
    ],
  },
});
