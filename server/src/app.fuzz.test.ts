/**
 * @file Fuzz test (NFR-17): 1,000 generated messages of every kind sent to the real app over
 * HTTP. Every one within the limit must get a proper reply, and the server must still be
 * answering afterwards.
 *
 * The messages come from a seeded random generator, so a failure always reproduces. Each is
 * 1 to 100 characters after trimming (as the server counts them), so all of them are messages
 * the app must answer rather than refuse.
 */
import { MESSAGE_MAX_LENGTH, SendMessageResponseSchema } from '@hendrix/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sendMessage, startTestServer, type TestServer } from './test/startTestServer';

/** How many messages to send (NFR-17). */
const FUZZ_COUNT = 1000;

/**
 * A small seeded random number generator (mulberry32), so the same messages come out every run.
 * @param seed - Any whole number.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = seededRandom(1970);
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];

const EMOJI = ['🎸', '🔥', '😂', '👍🏽', '🇬🇧', '👨‍👩‍👧', '❤️', '🤘', '🎶', '💜'];
const OTHER_LANGUAGES = [
  '你好，吉米，你最喜欢哪把吉他？',
  'مرحبا جيمي، كيف حالك؟',
  'Привет, Джими! Расскажи о Вудстоке.',
  'नमस्ते जिमी, आपका पहला गिटार कौन सा था?',
  'こんにちは、ジミ。ギターを燃やしたのはなぜ？',
  'Hallo Jimi, wie war London?',
  'Ça va Jimi ? Parle-moi de Monterey.',
  '안녕하세요 지미',
  'Γεια σου Τζίμι',
  'שלום ג׳ימי',
];
const CODE_AND_INJECTION = [
  '<script>alert("hi")</script>',
  "'; DROP TABLE intents; --",
  '{"message": null}',
  '${process.exit(1)}',
  '../../etc/passwd',
  '<img src=x onerror=alert(1)>',
  'console.log(__proto__)',
  '%s%s%s%n',
  'constructor',
  '__proto__',
];
const ODD_TEXT = [
  'WOODSTOCK???',
  'tell me more',
  'woodstok',
  '...',
  '?!?!',
  'a',
  '1970',
  'hi\nthere',
  '\tguitar\t',
  'ｆｕｌｌｗｉｄｔｈ ｔｅｘｔ',
];
const WORDS = ['jimi', 'guitar', 'strat', 'london', 'the', 'and', 'why', 'hey', 'fire', 'blues'];

/**
 * Some characters picked at random from across Unicode, including letters outside the basic
 * plane (each counts as two characters in a JavaScript string).
 * @param length - How many characters to aim for.
 */
function randomUnicode(length: number): string {
  let text = '';
  while (text.length < length) {
    const codePoint =
      random() < 0.8
        ? 0x20 + Math.floor(random() * 0xd000)
        : 0x1f300 + Math.floor(random() * 0x300);
    text += String.fromCodePoint(codePoint);
  }
  return text;
}

/**
 * Cuts a message to at most the limit without splitting an emoji or other two-part character,
 * and trims it the way the server does. Never returns an empty message.
 * @param text - The generated text.
 */
function fitToLimit(text: string): string {
  let fitted = '';
  for (const character of text) {
    if ((fitted + character).length > MESSAGE_MAX_LENGTH) break;
    fitted += character;
  }
  return fitted.trim() || 'x';
}

/** Makes one message: a random kind, sometimes several glued together. */
function generateMessage(): string {
  const kind = Math.floor(random() * 7);
  if (kind === 0)
    return fitToLimit(
      Array.from({ length: 1 + Math.floor(random() * 8) }, () => pick(EMOJI)).join(''),
    );
  if (kind === 1) return fitToLimit(pick(OTHER_LANGUAGES));
  if (kind === 2) return fitToLimit(pick(CODE_AND_INJECTION));
  if (kind === 3) return fitToLimit(pick(ODD_TEXT));
  if (kind === 4) return fitToLimit(randomUnicode(1 + Math.floor(random() * 100)));
  if (kind === 5) {
    // Exactly 100 characters, the most the server accepts.
    const words = Array.from({ length: 40 }, () => pick(WORDS)).join(' ');
    return `${words.slice(0, MESSAGE_MAX_LENGTH - 1)}?`;
  }
  return fitToLimit(
    Array.from({ length: 2 + Math.floor(random() * 3) }, () =>
      pick([...EMOJI, ...WORDS, ...ODD_TEXT, ...OTHER_LANGUAGES]),
    ).join(' '),
  );
}

const messages = Array.from({ length: FUZZ_COUNT }, generateMessage);

let server: TestServer;
beforeAll(async () => {
  server = await startTestServer();
});
afterAll(() => server.close());

describe('fuzz test (NFR-17)', () => {
  it('generates 1,000 messages of 1 to 100 characters, some exactly 100', () => {
    expect(messages).toHaveLength(FUZZ_COUNT);
    for (const message of messages) {
      expect(message.trim().length).toBeGreaterThanOrEqual(1);
      expect(message.trim().length).toBeLessThanOrEqual(MESSAGE_MAX_LENGTH);
    }
    expect(messages.some((message) => message.length === MESSAGE_MAX_LENGTH)).toBe(true);
  });

  it('gives every message a proper reply, and the server keeps running', async () => {
    const problems: string[] = [];
    // Ten at a time, like several users at once.
    for (let start = 0; start < messages.length; start += 10) {
      const batch = messages.slice(start, start + 10);
      await Promise.all(
        batch.map(async (message) => {
          const response = await sendMessage(server.base, message);
          const body = SendMessageResponseSchema.safeParse(await response.json());
          if (response.status !== 200 || !body.success || body.data.reply.trim() === '') {
            problems.push(`${JSON.stringify(message)} → HTTP ${response.status}`);
          }
        }),
      );
    }
    expect(problems).toEqual([]);

    const health = await fetch(`${server.base}/api/health`);
    expect(health.status).toBe(200);
  }, 60_000);
});
