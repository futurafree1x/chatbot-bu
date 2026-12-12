/**
 * @file `scoreTestSet`: how well the matcher does on a set of labelled test messages
 * (NFR-9, NFR-10). Used by the matching-quality test and by `npm run score:matching`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** NFR-9: the share of on-topic messages that must reach the right intent. */
export const ON_TOPIC_TARGET = 0.85;
/** NFR-10: the share of off-topic messages that must get the fallback. */
export const OFF_TOPIC_TARGET = 0.9;

/** The folder holding the test sets: `tuning-1.json`, `tuning-2.json`, `held-out.json`. */
export const TEST_SET_DIR = join(import.meta.dirname, '..', 'content', 'test-sets');

/** One labelled test message (see docs/testing/matching-test-messages.md). */
export interface TestMessage {
  id: number;
  /** life, gigs_concerts, guitars_playing, music_albums, anything_else, off_topic_1 or _2. */
  category: string;
  message: string;
  /** The intent that should answer it, then any equally good one; or `["fallback"]`. */
  expected: string[];
}

/** The result for one half of a set: on-topic or off-topic messages. */
export interface PartScore {
  right: number;
  total: number;
  /** right ÷ total, from 0 to 1. */
  share: number;
  /** One line per message the matcher got wrong. */
  misses: string[];
}

/**
 * Reads every test set in {@link TEST_SET_DIR}, by name ("tuning-1", "held-out").
 */
export function readTestSets(): Map<string, TestMessage[]> {
  const sets = new Map<string, TestMessage[]>();
  for (const file of readdirSync(TEST_SET_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort()) {
    const messages = JSON.parse(readFileSync(join(TEST_SET_DIR, file), 'utf8')) as TestMessage[];
    sets.set(file.replace(/\.json$/, ''), messages);
  }
  return sets;
}

/**
 * True for an off-topic message that should get the fallback (NFR-10). Everything else counts
 * as on-topic (NFR-9), including an off-topic message that does have an intent, such as
 * "tell me a joke".
 * @param message - A labelled test message.
 */
export function isOffTopic(message: TestMessage): boolean {
  return message.category.startsWith('off_topic') && message.expected[0] === 'fallback';
}

/**
 * Runs the matcher over a set and scores each half. A message is right when the matcher's
 * answer (an intent ID, or "fallback") is one of its expected labels.
 * @param messages - The labelled messages.
 * @param answer - The matcher: a message in, an intent ID or "fallback" out.
 */
export function scoreTestSet(
  messages: TestMessage[],
  answer: (message: string) => string,
): { onTopic: PartScore; offTopic: PartScore } {
  const score = (part: TestMessage[]): PartScore => {
    const misses = part
      .map((m) => ({ m, got: answer(m.message) }))
      .filter(({ m, got }) => !m.expected.includes(got))
      .map(
        ({ m, got }) => `${m.id} "${m.message}": expected ${m.expected.join(' or ')}, got ${got}`,
      );
    const right = part.length - misses.length;
    return { right, total: part.length, share: right / part.length, misses };
  };
  return {
    onTopic: score(messages.filter((m) => !isOffTopic(m))),
    offTopic: score(messages.filter(isOffTopic)),
  };
}
