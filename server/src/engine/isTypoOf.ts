/**
 * @file `isTypoOf`: whether a typed word is a likely typo of a keyword word (FR 2.4), using
 * `editDistance`, the number of single-letter changes between two words.
 */

/**
 * How many letter changes turn one word into the other: adding, removing or changing a
 * letter, or swapping two letters next to each other ("guitra" → "guitar"), each count as
 * one. This is the "optimal string alignment" form of the Damerau–Levenshtein distance.
 * @param a - One word.
 * @param b - The other word.
 */
export function editDistance(a: string, b: string): number {
  // rows[i][j]: the distance between the first i letters of a and the first j letters of b.
  const rows: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2][j - 2] + 1);
      }
      rows[i][j] = best;
    }
  }
  return rows[a.length][b.length];
}

/**
 * How many letter changes a keyword word allows: none under six letters, one for six to eight
 * letters, two from nine. Shorter words sit too close to other real words to guess at
 * ("think" is one change from "thank", "magic" two from "music"), so they must be exact.
 * @param keywordWord - One word of a keyword.
 */
export function allowedEdits(keywordWord: string): number {
  if (keywordWord.length >= 9) return 2;
  if (keywordWord.length >= 6) return 1;
  return 0;
}

/**
 * True when a typed word is close enough to a keyword word to count as a typo of it (FR 2.4),
 * e.g. "woodstok" for "woodstock" or "guitra" for "guitar". It must start with the same
 * letter: real typos almost never get the first letter wrong, while other real words often
 * differ there ("other" and "mother"). An exact match is not a typo.
 * @param typed - A word from the message.
 * @param keywordWord - A word from a keyword.
 */
export function isTypoOf(typed: string, keywordWord: string): boolean {
  const allowed = allowedEdits(keywordWord);
  if (allowed === 0 || typed === keywordWord || typed[0] !== keywordWord[0]) return false;
  if (Math.abs(typed.length - keywordWord.length) > allowed) return false;
  return editDistance(typed, keywordWord) <= allowed;
}
