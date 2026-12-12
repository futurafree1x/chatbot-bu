/** @file `scoreIntent`: how well one intent's keywords match a message (FR 2.1, FR 2.4). */
import type { Intent } from '@hendrix/shared';
import { isTypoOf } from './isTypoOf';

/**
 * What a keyword matched through a typo is worth, compared with one typed exactly, so that a
 * correctly spelled keyword always beats a near miss (FR 2.4).
 */
export const TYPO_WEIGHT = 0.5;

/** Options for {@link scoreIntent}. */
export interface ScoreOptions {
  /** Also accept typos of keywords (FR 2.4). Defaults to true; safety intents turn it off. */
  typos?: boolean;
}

/**
 * Where a keyword turns up in the message: `exact` if its words appear exactly, in order;
 * `typo` if they appear only with a typo in one or more of them; otherwise undefined.
 * @param messageWords - The message, already split by `toWords`.
 * @param keywordWords - One keyword, split into words.
 * @param typos - Whether a typo counts.
 */
function findKeyword(
  messageWords: string[],
  keywordWords: string[],
  typos: boolean,
): 'exact' | 'typo' | undefined {
  let foundWithTypo = false;
  for (let start = 0; start + keywordWords.length <= messageWords.length; start++) {
    let matches = true;
    let usedTypo = false;
    for (const [offset, keywordWord] of keywordWords.entries()) {
      const typed = messageWords[start + offset];
      if (typed === keywordWord) continue;
      if (typos && isTypoOf(typed, keywordWord)) {
        usedTypo = true;
        continue;
      }
      matches = false;
      break;
    }
    if (matches && !usedTypo) return 'exact';
    if (matches) foundWithTypo = true;
  }
  return foundWithTypo ? 'typo' : undefined;
}

/**
 * Score how well intent matches a msg - each matched keyword adds
 *  1 / (how many intents use that word) so rare specific keywords
 * count for more than common ones
 *
 * A keyword found only with a typo (FR 2.4: "woodstok" for "woodstock") counts at
 * {@link TYPO_WEIGHT}, so an exact match always counts for more.
 *
 * @param messageWords - The message, already split by `toWords`.
 * @param intent - The intent to score.
 * @param wordUse - How many intents use each word (`countWordUse`); each word counts as 1 if left out.
 * @param options - Whether typos count; see {@link ScoreOptions}.
 */
export function scoreIntent(
  messageWords: string[],
  intent: Intent,
  wordUse: Map<string, number> = new Map(),
  { typos = true }: ScoreOptions = {},
): number {
  let score = 0;
  for (const keyword of intent.keywords) {
    const keywordWords = keyword.split(' ');
    const found = findKeyword(messageWords, keywordWords, typos);
    if (!found) continue;
    const weight = found === 'exact' ? 1 : TYPO_WEIGHT;
    for (const word of keywordWords) {
      score += weight / (wordUse.get(word) ?? 1);
    }
  }
  return score;
}
