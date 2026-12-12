/**
 * @file `startTestServer`: runs the real app, with the real dialogue and matcher, on a free port
 * for tests that send it HTTP requests. Spotify is faked, so tests never leave this machine.
 */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { SpotifyEmbed } from '@hendrix/shared';
import { createApp } from '../app';
import { loadDialogue } from '../content/loadDialogue';
import { createMatcher } from '../engine/createMatcher';

/** A Spotify player for every song reply, returned at once, so Spotify never slows a test. */
const FAKE_EMBED: SpotifyEmbed = {
  src: 'https://open.spotify.com/embed/track/0wJoRiX5K5BxlqZTolB2LD',
  title: 'Purple Haze',
};

/** A running test server: its address and a way to stop it. */
export interface TestServer {
  /** e.g. "http://localhost:51234". */
  base: string;
  /** Stops the server. */
  close: () => Promise<void>;
}

/**
 * Starts the app on a free port. The rate limit is raised out of the way, because these tests
 * send far more than 30 messages a minute on purpose.
 */
export async function startTestServer(): Promise<TestServer> {
  const dialogue = loadDialogue();
  const app = createApp({
    dialogue,
    matchIntent: createMatcher(dialogue.intents),
    getSpotifyEmbed: async () => FAKE_EMBED,
    messagesPerMinute: 1_000_000,
  });
  const server = await new Promise<Server>((resolve) => {
    const started = app.listen(0, () => resolve(started));
  });
  return {
    base: `http://localhost:${(server.address() as AddressInfo).port}`,
    close: () => new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

/**
 * Sends one message the way the client does, with no intents discussed yet.
 * @param base - The test server's address.
 * @param message - The message text.
 */
export function sendMessage(base: string, message: string): Promise<Response> {
  return fetch(`${base}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, discussedIntentIds: [] }),
  });
}
