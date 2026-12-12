/**
 * @file Load test (NFR-7): 500 messages sent to the real app over HTTP, ten at a time; 95% must
 * be answered within 200 ms. Spotify is faked (see startTestServer), so only matching and
 * building the reply are timed, as NFR-7 asks; the client's typing delay isn't part of it.
 * The messages are the real ones from the matching test sets, so the matcher does real work.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readTestSets } from './engine/scoreTestSet';
import { sendMessage, startTestServer, type TestServer } from './test/startTestServer';

/** How many requests to send (NFR-7). */
const REQUEST_COUNT = 500;
/** How many are in flight at once. */
const AT_ONCE = 10;
/** NFR-7: 95% of requests must be answered within this many milliseconds. */
const LIMIT_MS = 200;

const pool = [...readTestSets().values()].flat().map((m) => m.message);
const messages = Array.from({ length: REQUEST_COUNT }, (_, i) => pool[i % pool.length]);

let server: TestServer;
beforeAll(async () => {
  server = await startTestServer();
  // One request first, so starting up isn't counted against the first real one.
  await sendMessage(server.base, 'hello');
});
afterAll(() => server.close());

describe('load test (NFR-7)', () => {
  it('answers 95% of 500 requests within 200 ms', async () => {
    const times: number[] = [];
    for (let start = 0; start < messages.length; start += AT_ONCE) {
      await Promise.all(
        messages.slice(start, start + AT_ONCE).map(async (message) => {
          const began = performance.now();
          const response = await sendMessage(server.base, message);
          await response.json();
          times.push(performance.now() - began);
          expect(response.status).toBe(200);
        }),
      );
    }
    times.sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    // Printed for the testing section of the report. Vitest hides what passing tests print,
    // so run `npx vitest run src/app.load.test.ts --silent=false` in server/ to see it.
    console.info(
      `NFR-7: 95th percentile ${p95.toFixed(1)} ms, slowest ${times.at(-1)?.toFixed(1)} ms, over ${REQUEST_COUNT} requests`,
    );
    expect(times).toHaveLength(REQUEST_COUNT);
    expect(p95, `95th percentile ${p95.toFixed(1)} ms`).toBeLessThanOrEqual(LIMIT_MS);
  }, 60_000);
});
