/** @file `createMatcher`: finds the best intent for a message (FR 2.1, FR 2.4, FR 2.5). */
import type { Intent } from '@hendrix/shared';
import { countWordUse } from './countWordUse';
import { scoreIntent } from './scoreIntent';
import { singular, toWords } from './toWords';

/**
 * Builds the matcher for a set of intents (FR 2.1). Word counts are worked out once here,
 * so each message only needs scoring, not recounting.
 *
 * Typos (FR 2.4): a keyword word of six or more letters also matches a typed word starting
 * with the same letter and one letter change away (two from nine letters), at half the score,
 * so "woodstok" still finds Woodstock. Safety intents only match exact words.
 *
 * Plurals and possessives (FR 2.3): the message's words and every keyword's words go through
 * `singular` first, so "What guitars do you play?" and "Lulu's show" match the keywords
 * "guitar" and "lulu". Both sides change the same way, so they always meet in the middle.
 *
 * @param intents - Every intent from the dialogue file.
 * @returns A function that takes a message and returns the highest-scoring intent, or
 *   undefined if no keyword matched (the caller then uses the fallback, FR 2.5).
 *   If two intents tie, the one listed first in the dialogue file wins.
 */
export function createMatcher(intents: Intent[]): (message: string) => Intent | undefined {
  // The intents as the matcher compares them: keywords with plural endings dropped.
  const comparable = intents.map((intent) => ({
    ...intent,
    keywords: intent.keywords.map((keyword) => keyword.split(' ').map(singular).join(' ')),
  }));
  const wordUse = countWordUse(comparable);

  return (message) => {
    const messageWords = toWords(message).map(singular);
    let best: Intent | undefined;
    let bestScore = 0;
    let bestSafety: Intent | undefined;
    let bestSafetyScore = 0;

    for (const [index, intent] of intents.entries()) {
      // Safety replies need the exact word, so a typo of something harmless ("drums") can't
      // set one off (FR 2.4).
      const score = scoreIntent(messageWords, comparable[index], wordUse, {
        typos: !intent.safety,
      });
      // ">" not ">=", so on a tie the earlier intent is kept
      if (intent.safety) {
        if (score > bestSafetyScore) {
          bestSafety = intent;
          bestSafetyScore = score;
        }
      } else if (score > bestScore) {
        best = intent;
        bestScore = score;
      }
    }

    // a safety reply wins whenever one matched, e.g. "did drugs change your guitar playing?"
    return bestSafety ?? best;
  };
}
