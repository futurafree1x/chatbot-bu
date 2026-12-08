/** @file `toWords`: splits a message into lowercase words for matching (FR 2.3). */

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
