/**
 * @file `formatReference`: turns an APA reference from the dialogue data into React elements
 * for the Sources page (FR 4.8).
 */
import type { ReactNode } from 'react';

/** A web address in a reference, up to the next space. */
const URL_PATTERN = /(https?:\/\/\S+)/;
/** A part between asterisks: an APA title, set in italics. */
const ITALIC_PATTERN = /(\*[^*]+\*)/;

/**
 * Turns one APA reference into text the page can show: parts between asterisks become italics,
 * as APA sets titles, and web addresses become links. Built from React elements, never HTML, so
 * nothing in the data can run as code (NFR-13).
 * @param apa The reference, e.g. "Author. (2014). *Title* [Video]. YouTube. https://…".
 * @param linkClassName The class for the links.
 */
export function formatReference(apa: string, linkClassName: string): ReactNode[] {
  return apa.split(URL_PATTERN).flatMap((part, i) => {
    if (URL_PATTERN.test(part)) {
      return [
        <a key={`url-${i}`} className={linkClassName} href={part} target="_blank" rel="noreferrer">
          {part}
        </a>,
      ];
    }
    return part
      .split(ITALIC_PATTERN)
      .filter((piece) => piece !== '')
      .map((piece, j) =>
        ITALIC_PATTERN.test(piece) ? <i key={`i-${i}-${j}`}>{piece.slice(1, -1)}</i> : piece,
      );
  });
}
