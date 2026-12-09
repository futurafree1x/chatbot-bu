/** @file `createMatcher`: finds the best intent for a message (FR 2.1, FR 2.5). */
import type { Intent } from '@hendrix/shared';
import { countWordUse } from './countWordUse';
import { scoreIntent } from './scoreIntent';
import { toWords } from './toWords';

/**
 * Builds the matcher for a set of intents (FR 2.1). Word counts are worked out once here,
 * so each message only needs scoring, not recounting.
 *
 * @param intents - Every intent from the dialogue file.
 * @returns A function that takes a message and returns the highest-scoring intent, or
 *   undefined if no keyword matched (the caller then uses the fallback, FR 2.5).
 *   If two intents tie, the one listed first in the dialogue file wins.
 */
export function createMatcher(intents: Intent[]): (message: string) => Intent | undefined {
  const wordUse = countWordUse(intents);

  return (message) => {
    const messageWords = toWords(message);
    let best: Intent | undefined;
    let bestScore = 0;

    for (const intent of intents) {
      const score = scoreIntent(messageWords, intent, wordUse);
      // ">" not ">=", so on a tie the earlier intent is kept
      if (score > bestScore) {
        best = intent;
        bestScore = score;
      }
    }

    return best;
  };
}
