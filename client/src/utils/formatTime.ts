/**
 * @file Formats message timestamps (FR 4.9).
 */

/**
 * Formats a time as 24-hour `hh:mm` in the user's local time zone, e.g. `09:05` or `14:30`.
 *
 * Built by hand rather than with `toLocaleTimeString`, because some locales would add
 * seconds, use 12-hour time or a different separator, and FR 4.9 asks for exactly `hh:mm`.
 * @param date The moment to format.
 */
export function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
