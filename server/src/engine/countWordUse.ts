/** @file `countWordUse`: how common each keyword word is, for weighting matches (FR 2.1). */
import type { Intent } from '@hendrix/shared';

/**
 * count how many intents use each keyword word. words like
 * "guitar" are common and says little about which intent
 * the user might mean, whereas "monterey" says a bit more
 *
 * @param intents - Every intent from the dialogue file.
 */
export function countWordUse(intents: Intent[]): Map<string, number> {
  // lookup table from word to a number, for exmaple guitar -> 8, monterey -> 1
  const wordUse = new Map<string, number>();

  for (const intent of intents) {
    // Set removes duplicates, so a word used twice by one intent
    // only counts once
    // split keyword into words and flatten them into one list
    // ["first guitar", "strat"] -> ["first", "guitar", "strat"]
    const words = new Set(intent.keywords.flatMap((keyword) => keyword.split(' ')));

    for (const word of words) {
      wordUse.set(word, (wordUse.get(word) ?? 0) + 1);
    }
  }

  return wordUse;
}
