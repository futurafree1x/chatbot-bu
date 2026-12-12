/**
 * @file Matching quality (NFR-9, NFR-10): the matcher must route at least 85% of on-topic test
 * messages to the right intent and give at least 90% of off-topic ones the fallback.
 *
 * Only the tuning sets are checked here. The keywords were tuned on them, so this guards
 * against a later change quietly breaking what works. The held-out set, whose score the report
 * gives, is measured with `npm run score:matching` instead and never fails a build: if it
 * could, a low score would push the team to tune on it, and it would stop being held out.
 * See docs/testing/matching-test-messages.md.
 */
import { describe, expect, it } from 'vitest';
import { loadDialogue } from '../content/loadDialogue';
import { createMatcher } from './createMatcher';
import { OFF_TOPIC_TARGET, ON_TOPIC_TARGET, readTestSets, scoreTestSet } from './scoreTestSet';

const dialogue = loadDialogue();
const match = createMatcher(dialogue.intents);
const answer = (message: string) => match(message)?.id ?? 'fallback';
const sets = readTestSets();
const tuningSets = [...sets].filter(([name]) => name.startsWith('tuning'));

describe.each(tuningSets)('matching quality on %s', (_name, messages) => {
  const { onTopic, offTopic } = scoreTestSet(messages, answer);

  it(`routes ${onTopic.right} of ${onTopic.total} on-topic messages correctly, at least 85% (NFR-9)`, () => {
    expect(onTopic.share, onTopic.misses.join('\n')).toBeGreaterThanOrEqual(ON_TOPIC_TARGET);
  });

  it(`gives ${offTopic.right} of ${offTopic.total} off-topic messages the fallback, at least 90% (NFR-10)`, () => {
    expect(offTopic.share, offTopic.misses.join('\n')).toBeGreaterThanOrEqual(OFF_TOPIC_TARGET);
  });
});

describe('the matching test sets', () => {
  it('include at least two tuning sets', () => {
    expect(tuningSets.length).toBeGreaterThanOrEqual(2);
  });

  it.each([...sets])('%s labels every message with intents that exist', (_name, messages) => {
    const known = new Set([...dialogue.intents.map((intent) => intent.id), 'fallback']);
    const unknown = messages.flatMap((m) => m.expected.filter((id) => !known.has(id)));
    expect(unknown).toEqual([]);
  });
});
