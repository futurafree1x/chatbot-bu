/**
 * @file `npm run score:matching`: prints how well the matcher does on every test set (NFR-9,
 * NFR-10), with each miss. The held-out set's line is the score the report gives; see
 * docs/testing/matching-test-messages.md. It only prints, so it never fails a build.
 */
import { loadDialogue } from '../content/loadDialogue';
import { createMatcher } from '../engine/createMatcher';
import {
  OFF_TOPIC_TARGET,
  ON_TOPIC_TARGET,
  readTestSets,
  scoreTestSet,
  type PartScore,
} from '../engine/scoreTestSet';

const match = createMatcher(loadDialogue().intents);
const answer = (message: string) => match(message)?.id ?? 'fallback';

/**
 * One result as "114 of 152 (75.0%, target 85%: not met)".
 * @param part - The score for one half of a set.
 * @param target - The share it must reach.
 */
function describe(part: PartScore, target: number): string {
  const met = part.share >= target ? 'met' : 'not met';
  return `${part.right} of ${part.total} (${(part.share * 100).toFixed(1)}%, target ${target * 100}%: ${met})`;
}

for (const [name, messages] of readTestSets()) {
  const { onTopic, offTopic } = scoreTestSet(messages, answer);
  console.log(`\n${name}${name === 'held-out' ? ' (the reported score)' : ''}`);
  console.log(`  NFR-9  on-topic routed correctly:   ${describe(onTopic, ON_TOPIC_TARGET)}`);
  console.log(`  NFR-10 off-topic sent to fallback:  ${describe(offTopic, OFF_TOPIC_TARGET)}`);
  for (const miss of [...onTopic.misses, ...offTopic.misses]) console.log(`    miss: ${miss}`);
}
