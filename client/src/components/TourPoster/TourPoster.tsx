/**
 * @file `TourPoster`: "The Talk Tour" gig poster whose setlist is the four topic areas
 * (FR 7.2). Topics light up once Jimi has talked about them, and picking one puts a
 * question about it in the message box.
 */
import type { TopicArea } from '@hendrix/shared';
import { useId, useRef, type PointerEvent } from 'react';
import styles from './TourPoster.module.css';

/** The four strips of tape, one per corner; each has its own class in the CSS. */
const TAPES = ['tapeTopLeft', 'tapeTopRight', 'tapeBottomLeft', 'tapeBottomRight'] as const;

/** Props for {@link TourPoster}. */
export interface TourPosterProps {
  /** The topic areas that count towards exploring (tracked ones, FR 7.2), in setlist order. */
  areas: readonly TopicArea[];
  /** Areas Jimi has already talked about. */
  explored: ReadonlySet<string>;
  /** Areas that still have a suggested question to offer; the others can't be picked. */
  withQuestions: ReadonlySet<string>;
  /**
   * Called when the user picks a topic, to put one of its questions in the message box.
   * `byTouch` is true for a finger, so the box isn't focused (that opens a phone keyboard).
   */
  onPick: (areaId: string, byTouch: boolean) => void;
  /** Extra class, so the parent can place and size the poster. */
  className?: string;
}

/**
 * The tour poster: a 60s Fillmore-style gig poster (an image made by the team with Google
 * Gemini, credited in `public/images/CREDITS.md`), with the four topics laid over its empty
 * black band at the bottom, two to a line and centred, in the Bokor font. Four strips of old masking tape
 * hold it to the screen at the corners (decoration only, hidden from screen readers).
 *
 * - The poster keeps its own shape; the parent sets its width (`className`).
 * - A topic turns neon green and glows once Jimi has answered something in it; until then it
 *   is dim grey (FR 7.2). Screen readers hear "explored" or "not explored yet" in its name.
 * - Each topic is a button: it puts one of that topic's suggested questions in the message box,
 *   to change or send (like the suggestions' "+"). With none left, it can't be pressed.
 * - Screen readers get the poster as a described picture, a short live status ("2 of 4 topics
 *   explored") when it changes, and buttons named with their state ("Life story, explored"),
 *   starting with the visible words for voice control (NFR-3, WCAG SC 2.5.3).
 */
export function TourPoster({ areas, explored, withQuestions, onPick, className }: TourPosterProps) {
  const ids = useId();
  const byTouch = useRef(false);
  const exploredCount = areas.filter((area) => explored.has(area.id)).length;

  return (
    <aside
      className={className ? `${styles.poster} ${className}` : styles.poster}
      aria-labelledby={`${ids}-title`}
    >
      <h2 id={`${ids}-title`} className="visually-hidden">
        Jimi Hendrix: the Talk Tour
      </h2>
      <img
        className={styles.art}
        src="/images/poster-talk-tour.webp"
        alt="Gig poster: 'Jimi Hendrix, The Talk Tour' in psychedelic lettering over Jimi with his guitar and raised fist, in neon green and purple between orange flames"
        width={800}
        height={1237}
      />
      {TAPES.map((tape) => (
        <span key={tape} className={`${styles.tape} ${styles[tape]}`} aria-hidden="true" />
      ))}

      <ul className={styles.list} aria-label="Topics">
        {areas.map((area) => {
          const played = explored.has(area.id);
          const canPick = withQuestions.has(area.id);
          return (
            <li key={area.id}>
              <button
                type="button"
                className={styles.topic}
                data-played={played}
                aria-label={`${area.label}, ${played ? 'explored' : 'not explored yet'}`}
                aria-disabled={!canPick}
                aria-describedby={`${ids}-hint`}
                title={canPick ? undefined : 'No more ideas here: ask your own question'}
                onPointerDown={(event: PointerEvent) => {
                  byTouch.current = event.pointerType === 'touch';
                }}
                onClick={() => {
                  if (canPick) onPick(area.id, byTouch.current);
                  byTouch.current = false;
                }}
              >
                {area.label}
              </button>
            </li>
          );
        })}
      </ul>
      <p id={`${ids}-hint`} className="visually-hidden">
        Puts a question about this topic in the message box.
      </p>

      <p className="visually-hidden" role="status">
        {areas.length > 0 &&
          (exploredCount === areas.length
            ? `All ${areas.length} topics explored.`
            : `${exploredCount} of ${areas.length} topics explored.`)}
      </p>
    </aside>
  );
}
