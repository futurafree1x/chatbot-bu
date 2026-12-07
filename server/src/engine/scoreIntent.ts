import { Intent } from '@hendrix/shared';

/**
 * Score how well intent matches a msg - each matched keyword adds 1 point per word
 * e.g. "little richard" scores two, "guitar" scores one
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
