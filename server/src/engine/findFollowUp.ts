/**
 * @file `findFollowUp`: works out whether a message is asking for more about the previous topic.
 */
import type { Intent } from '@hendrix/shared';
import { toWords } from './toWords';

/**
 * Finds the intent a follow-up such as "tell me more" refers to (FR 7.1): the most recent one
 * the user discussed. Only call this when the matcher found no intent, so "tell me more about
 * Woodstock" is still answered by the Woodstock intent.
 *
 * @param message - What the user typed.
 * @param discussedIntentIds - Intents already discussed, oldest first (from the request).
 * @param followUpPhrases - Phrases that mean "more about that", from the dialogue file.
 * @param intents - Every intent from the dialogue file.
 * @returns The previous intent, or undefined if the message isn't a follow-up or there is
 *   nothing to follow up on.
 */
export function findFollowUp(
  message: string,
  discussedIntentIds: string[],
  followUpPhrases: string[],
  intents: Intent[],
): Intent | undefined {
  const previousId = discussedIntentIds.at(-1);
  if (previousId === undefined) {
    return undefined;
  }

  // spaces at both ends let every phrase be checked as " phrase ", so only whole words match
  const padded = ` ${toWords(message).join(' ')} `;
  const isFollowUp = followUpPhrases.some((phrase) => padded.includes(` ${phrase} `));
  if (!isFollowUp) {
    return undefined;
  }

  return intents.find((intent) => intent.id === previousId);
}
