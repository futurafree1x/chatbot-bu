/**
 * @file `toWords`: splits a message into lowercase words for matching (FR 2.3), and
 * `singular`: drops a plural or possessive ending, so "guitars" and "Lulu's" match the
 * keywords "guitar" and "lulu".
 */

/**
 * Turn text into a list of lowercase words, ready for matching
 * Remove apostrophes (' and ’), split at anything non-letter or non-digit
 * Drop empty strings left behind by punctuation
 *
 * @param text - The message as the user typed it.
 */
export function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
}

/**
 * Drops a plural or possessive "s" from a word, so "guitars" matches "guitar", "brothers"
 * matches "brother" and "lulus" (from "Lulu's", once `toWords` has removed the apostrophe)
 * matches "lulu". "-ies" becomes "-y" ("stories" → "story").
 *
 * It is deliberately simple, so it also cuts words that only look plural ("chas" → "cha").
 * That does no harm, because the matcher runs both the message and every keyword through
 * it: the two sides always change the same way. Short words (three letters or fewer) and
 * words ending "ss" ("bass") are left alone.
 *
 * @param word - One word from `toWords`, lowercase.
 */
export function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}
