import { Intent } from '@hendrix/shared';

/**
 * Score how well intent matches a msg - each matched keyword adds 1 point per word
 * e.g. "little richard" scores two, "guitar" scores one
 */

export function scoreIntent(messageWords: string[], intent: Intent): number {
  const padded = ` ${messageWords.join(' ')} `;
  let score = 0;

  for (const keyword of intent.keywords) {
    if (padded.includes(` ${keyword} `)) {
      score += keyword.split(' ').length;
    }
  }
  return score;
}
