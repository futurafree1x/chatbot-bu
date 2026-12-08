/** @file `scoreIntent`: how well one intent's keywords match a message (FR 2.1). */
import type { Intent } from '@hendrix/shared';

/**
 * Score how well intent matches a msg - each matched keyword adds
 *  1 / (how many intents use that word) so rare specific keywords
 * count for more than common ones
 *
 * @param messageWords - The message, already split by `toWords`.
 * @param intent - The intent to score.
 * @param wordUse - How many intents use each word (`countWordUse`); each word counts as 1 if left out.
 */
export function scoreIntent(
  messageWords: string[],
  intent: Intent,
  wordUse: Map<string, number> = new Map(),
): number {
  const padded = ` ${messageWords.join(' ')} `;
  let score = 0;

  for (const keyword of intent.keywords) {
    if (padded.includes(` ${keyword} `)) {
      for (const word of keyword.split(' ')) {
        score += 1 / (wordUse.get(word) ?? 1);
      }
    }
  }
  return score;
}
