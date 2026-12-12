import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  ApiErrorSchema,
  SendMessageResponseSchema,
  SourcesResponseSchema,
  StartResponseSchema,
  SuggestionsResponseSchema,
  type SpotifyEmbed,
} from '@hendrix/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { loadDialogue } from './content/loadDialogue';
import { createMatcher } from './engine/createMatcher';

/**
 * Integration tests: the real app, with the real dialogue and matcher, answering real HTTP
 * requests on a free port. Only Spotify is faked, so the tests never leave this machine.
 */
const dialogue = loadDialogue();
const FAKE_EMBED: SpotifyEmbed = {
  src: 'https://open.spotify.com/embed/track/0wJoRiX5K5BxlqZTolB2LD',
  title: 'Purple Haze',
};
const getSpotifyEmbed = vi.fn(async () => FAKE_EMBED);

let server: Server;
let base: string;

beforeAll(async () => {
  const app = createApp({
    dialogue,
    matchIntent: createMatcher(dialogue.intents),
    getSpotifyEmbed,
    messagesPerMinute: 1000,
  });
  server = await new Promise<Server>((resolve) => {
    const started = app.listen(0, () => resolve(started));
  });
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(
  () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
);

/** Sends `POST /api/messages` with a raw body, as a JSON request. */
function postMessage(body: string) {
  return fetch(`${base}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

/** Sends `POST /api/messages` with a body object. */
const send = (body: unknown) => postMessage(JSON.stringify(body));

/** Checks an error response: its status, its code, and that it gives nothing away (NFR-12). */
async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  const text = await response.text();
  const body = ApiErrorSchema.parse(JSON.parse(text));
  expect(body.error.code).toBe(code);
  expect(text).not.toMatch(/at .+\(|node_modules|\.ts:\d+/); // no stack trace or file paths
}

describe('security headers (NFR-15)', () => {
  it('sends helmet security headers and hides that the server runs Express', async () => {
    const response = await fetch(`${base}/api/health`);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toBeTruthy();
    expect(response.headers.get('x-powered-by')).toBeNull();
  });
});

describe('GET /api/start (FR 4.1)', () => {
  it("sends Jimi's greeting and the topic areas in the contract's shape", async () => {
    const response = await fetch(`${base}/api/start`);
    expect(response.status).toBe(200);
    const body = StartResponseSchema.parse(await response.json());
    expect(dialogue.greeting.map((v) => v.text)).toContain(body.greeting);
    expect(body.areas).toEqual(dialogue.areas);
  });

  it("sends Jimi's pointer to the tour poster, one line for each layout (FR 7.2)", async () => {
    const body = StartResponseSchema.parse(await (await fetch(`${base}/api/start`)).json());
    expect(dialogue.tourIntro?.wide.map((v) => v.text)).toContain(body.tourIntro?.wide);
    expect(dialogue.tourIntro?.narrow.map((v) => v.text)).toContain(body.tourIntro?.narrow);
  });
});

describe('GET /api/sources (FR 4.8, NFR-21)', () => {
  it('sends every source in the dialogue data, in the order it lists them', async () => {
    const response = await fetch(`${base}/api/sources`);
    expect(response.status).toBe(200);
    const { sources } = SourcesResponseSchema.parse(await response.json());
    expect(sources).toEqual(dialogue.sources);
  });
});

describe('GET /api/suggestions (FR 5.4)', () => {
  it('sends every suggested question, each tagged with its intent', async () => {
    const response = await fetch(`${base}/api/suggestions`);
    expect(response.status).toBe(200);
    const body = SuggestionsResponseSchema.parse(await response.json());
    expect(body.suggestions).toHaveLength(dialogue.suggestions.length);
  });
});

describe('POST /api/messages (FR 5.2)', () => {
  it('answers a message with the matched intent, its area and one of its replies', async () => {
    const response = await send({ message: 'Tell me about Woodstock', discussedIntentIds: [] });
    expect(response.status).toBe(200);
    const body = SendMessageResponseSchema.parse(await response.json());
    const woodstock = dialogue.intents.find((intent) => intent.id === 'woodstock')!;
    expect(body).toMatchObject({ intentId: 'woodstock', areaId: woodstock.area });
    expect(woodstock.variants.map((v) => v.text)).toContain(body.reply);
  });

  it('answers "tell me more" with a follow-up about the previous intent (FR 7.1)', async () => {
    const response = await send({ message: 'Tell me more', discussedIntentIds: ['woodstock'] });
    expect(response.status).toBe(200);
    const body = SendMessageResponseSchema.parse(await response.json());
    const woodstock = dialogue.intents.find((intent) => intent.id === 'woodstock');
    expect(body.intentId).toBe('woodstock');
    expect(woodstock?.followUps?.map((v) => v.text)).toContain(body.reply);
  });

  it('treats "tell me more" as unmatched when nothing has been discussed yet', async () => {
    const response = await send({ message: 'Tell me more', discussedIntentIds: [] });
    const body = SendMessageResponseSchema.parse(await response.json());
    expect(body.intentId).toBeNull();
  });

  it.each([
    ['a question about drugs (FR 2.6)', 'Did drugs change your guitar playing?', 'drugs'],
    ['an offensive message (FR 2.7)', 'you are stupid', 'offensive'],
  ])('deflects %s without counting it as progress', async (_name, message, safetyId) => {
    const response = await send({ message, discussedIntentIds: [] });
    const body = SendMessageResponseSchema.parse(await response.json());
    const safety = dialogue.intents.find((intent) => intent.id === safetyId);
    expect(safety?.variants.map((v) => v.text)).toContain(body.reply);
    expect(body.intentId).toBeNull();
    expect(body.areaId).toBeNull();
  });

  it('answers a message it cannot match with the fallback (FR 2.5)', async () => {
    const response = await send({ message: 'qwertyuiop', discussedIntentIds: [] });
    const body = SendMessageResponseSchema.parse(await response.json());
    expect(body).toMatchObject({ intentId: null, areaId: null });
    expect(dialogue.fallback.map((v) => v.text)).toContain(body.reply);
  });

  it("adds the song's Spotify player when the intent has one (FR 8.6)", async () => {
    const response = await send({ message: 'Tell me about Purple Haze', discussedIntentIds: [] });
    const body = SendMessageResponseSchema.parse(await response.json());
    expect(body.spotifyEmbed).toEqual(FAKE_EMBED);
    expect(getSpotifyEmbed).toHaveBeenCalledWith({ type: 'track', id: '0wJoRiX5K5BxlqZTolB2LD' });
  });

  it("sends the picked reply's emoji and GIF with it (FR 8.4, FR 8.5)", async () => {
    // Math.random() = 0 picks each intent's first reply, which has a GIF for the Monterey intent.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const response = await send({ message: 'Tell me about Monterey', discussedIntentIds: [] });
    vi.restoreAllMocks();
    const body = SendMessageResponseSchema.parse(await response.json());
    const first = dialogue.intents.find((intent) => intent.id === 'monterey')!.variants[0];
    expect(body.reply).toBe(first.text);
    expect(body.gif).toEqual(first.gif);
    expect(body.emoji).toBe(first.emoji);
  });

  it('adds the player for a song named in the picked reply, not only on song intents (FR 8.6)', async () => {
    // Math.random() just under 1 picks each intent's last reply: the Octavia one names Purple Haze.
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    getSpotifyEmbed.mockClear();
    const response = await send({ message: 'What is the Octavia?', discussedIntentIds: [] });
    vi.restoreAllMocks();
    const body = SendMessageResponseSchema.parse(await response.json());
    expect(body.intentId).toBe('octavia');
    expect(body.reply).toMatch(/Purple Haze/);
    expect(getSpotifyEmbed).toHaveBeenCalledWith({ type: 'track', id: '0wJoRiX5K5BxlqZTolB2LD' });
  });

  it("adds an album's player for a reply about an album (FR 8.3)", async () => {
    getSpotifyEmbed.mockClear();
    await send({ message: 'Tell me about Electric Ladyland', discussedIntentIds: [] });
    expect(getSpotifyEmbed).toHaveBeenCalledWith({ type: 'album', id: '5z090LQztiqh13wYspQvKQ' });
  });

  it('accepts a message of exactly 100 characters', async () => {
    const response = await send({ message: 'a'.repeat(100), discussedIntentIds: [] });
    expect(response.status).toBe(200);
  });
});

describe('POST /api/messages: the closing message (FR 7.3)', () => {
  // One intent from each of the four tracked topic areas.
  const oneFrom = (area: string) => dialogue.intents.find((intent) => intent.area === area)!.id;
  const otherThree = ['life-story', 'famous-gigs', 'guitars-technique'].map(oneFrom);

  it('comes with the reply that completes the last unexplored topic', async () => {
    const response = await send({
      message: 'Tell me about Electric Ladyland',
      discussedIntentIds: otherThree,
    });
    const body = SendMessageResponseSchema.parse(await response.json());
    expect(body.areaId).toBe('music-albums');
    expect(dialogue.closing?.map((v) => v.text)).toContain(body.closing);
  });

  it('does not come while a topic is unexplored, or again once all four were', async () => {
    const early = SendMessageResponseSchema.parse(
      await (
        await send({ message: 'Tell me about Electric Ladyland', discussedIntentIds: [] })
      ).json(),
    );
    expect(early.closing).toBeUndefined();

    const later = SendMessageResponseSchema.parse(
      await (
        await send({
          message: 'Tell me about Electric Ladyland',
          discussedIntentIds: [...otherThree, 'electric-ladyland'],
        })
      ).json(),
    );
    expect(later.closing).toBeUndefined();
  });
});

describe('POST /api/messages: invalid requests (FR 5.3, FR 5.6, NFR-12)', () => {
  it.each([
    ['a missing message', { discussedIntentIds: [] }],
    ['an empty message', { message: '', discussedIntentIds: [] }],
    ['a whitespace-only message', { message: '   ', discussedIntentIds: [] }],
    ['a 101-character message', { message: 'a'.repeat(101), discussedIntentIds: [] }],
    ['a message that is not a string', { message: 42, discussedIntentIds: [] }],
  ])('refuses %s with 400 INVALID_MESSAGE', async (_name, body) => {
    await expectError(await send(body), 400, 'INVALID_MESSAGE');
  });

  it.each([
    ['an ID that is not kebab-case', ['Not_Kebab']],
    ['a repeated ID', ['woodstock', 'woodstock']],
    ['IDs that are not strings', [1, 2]],
  ])('refuses %s with 400 INVALID_INTENT_IDS (FR 5.6)', async (_name, ids) => {
    await expectError(
      await send({ message: 'hi', discussedIntentIds: ids }),
      400,
      'INVALID_INTENT_IDS',
    );
  });

  it('refuses a body that is not valid JSON with 400', async () => {
    await expectError(await postMessage('{"message": "hi",'), 400, 'INVALID_MESSAGE');
  });

  it('refuses a body over 10 KB with 413, but accepts one just under (NFR-12)', async () => {
    const padding = (size: number) =>
      JSON.stringify({ message: 'hi', discussedIntentIds: [], padding: 'x'.repeat(size) });
    expect((await postMessage(padding(10_000))).status).toBe(200);
    await expectError(await postMessage(padding(10_300)), 413, 'INVALID_MESSAGE');
  });
});

describe('rate limiting (NFR-14)', () => {
  it('refuses a client with 429 RATE_LIMITED once it goes over the limit', async () => {
    // A separate app with a limit of 3, so the test doesn't need to send 31 messages.
    const limitedApp = createApp({
      dialogue,
      matchIntent: createMatcher(dialogue.intents),
      getSpotifyEmbed,
      messagesPerMinute: 3,
    });
    const limitedServer = await new Promise<Server>((resolve) => {
      const started = limitedApp.listen(0, () => resolve(started));
    });
    const limitedBase = `http://localhost:${(limitedServer.address() as AddressInfo).port}`;
    const sendLimited = () =>
      fetch(`${limitedBase}/api/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'hi', discussedIntentIds: [] }),
      });

    try {
      for (let i = 0; i < 3; i++) {
        expect((await sendLimited()).status).toBe(200);
      }
      await expectError(await sendLimited(), 429, 'RATE_LIMITED');

      // Only messages are limited: the rest of the API still answers.
      expect((await fetch(`${limitedBase}/api/start`)).status).toBe(200);
    } finally {
      limitedServer.close();
    }
  });
});
