/**
 * @file `StatusDot`: the online/offline dot on Jimi's header avatar (FR 4.10).
 */
import { useEffect, useState, type PointerEvent } from 'react';
import styles from './StatusDot.module.css';

/** How long the label stays open after the status changes, in ms (FR 4.10). */
export const STATUS_CHANGE_MS = 2000;
/** How long the label stays open after a tap, in ms (FR 4.10). */
export const TAP_MS = 3000;
/** How long the label stays open after the pointer moves off it, in ms (FR 4.10). */
export const POINTER_LEAVE_MS = 1000;

/** Props for {@link StatusDot}. */
export interface StatusDotProps {
  /** True once Jimi's greeting has loaded from the backend; false while loading or if it failed. */
  online: boolean;
  /**
   * Extra class, so the parent can place the dot: it must position this element (for example
   * `position: absolute` with left, right and bottom), which also sets how wide the open label
   * is. The dot sits in its bottom-right corner.
   */
  className?: string;
}

/**
 * A coloured dot that shows whether Jimi is ready to chat (FR 4.10).
 *
 * - At rest it is a small dot: the online colour once the greeting has loaded, the offline
 *   colour before that or if loading failed.
 * - It grows into a rounded-rectangle label reading "Online" or "Offline":
 *   - for {@link STATUS_CHANGE_MS} when the status changes;
 *   - for as long as the pointer is on it, and {@link POINTER_LEAVE_MS} after it moves off;
 *   - for as long as it has keyboard focus;
 *   - for {@link TAP_MS} after a tap or click.
 *
 *   Hover and focus are CSS (`:hover`, `:focus-visible`), so the label never closes while the
 *   user is on it (WCAG SC 1.4.13); the timers here cover everything else. With reduced motion
 *   on, it opens and closes without the animation (global.css).
 * - It is a native `<button>`, so keyboard users can reach it with Tab and phone users can tap
 *   it (NFR-2, NFR-4). Its name is "Jimi is online" or "Jimi is offline": the visible word plus a
 *   visually hidden "Jimi is", so voice control still matches the visible word (WCAG SC 2.5.3).
 * - It sits in a `role="status"` live region, so screen readers announce the new status when it
 *   changes (NFR-3). Nothing is announced on load, while the status is still the starting one.
 */
export function StatusDot({ online, className }: StatusDotProps) {
  // The label is open while this holds an object. Each call to `show` makes a new object,
  // which restarts the close timer below with the new time; the timer sets it back to null.
  const [shown, setShown] = useState<{ ms: number } | null>(null);
  const show = (ms: number) => setShown({ ms });

  // Open the label when the status changes (not on the first render). This is React's
  // "adjust state while rendering" pattern, so the label opens in the same paint as the new
  // colour rather than one frame later.
  const [previousOnline, setPreviousOnline] = useState(online);
  if (online !== previousOnline) {
    setPreviousOnline(online);
    show(STATUS_CHANGE_MS);
  }

  useEffect(() => {
    if (shown === null) return;
    const timer = setTimeout(() => setShown(null), shown.ms);
    return () => clearTimeout(timer);
  }, [shown]);

  /**
   * Keeps the label open a moment after the mouse or pen moves off. Not for touch: phones
   * report the finger "leaving" straight after every tap, which would cut the tap's time short.
   * @param event The pointer event, which says whether it was a mouse, pen or finger.
   */
  const handlePointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') show(POINTER_LEAVE_MS);
  };

  const word = online ? 'online' : 'offline';
  return (
    <span
      role="status"
      aria-atomic="true"
      className={className ? `${styles.root} ${className}` : styles.root}
    >
      <button
        type="button"
        className={styles.dot}
        data-online={online}
        data-open={shown !== null}
        onPointerLeave={handlePointerLeave}
        onClick={() => show(TAP_MS)}
      >
        <span className={styles.shape} aria-hidden="true" />
        {/*
         * The space between the two parts is its own text node so every browser keeps it in
         * the name ("Jimi is online"). It takes no room on screen: both parts around it are
         * positioned, so the space has nothing to sit between.
         */}
        <span className="visually-hidden">Jimi is</span>{' '}
        <span className={styles.label}>{word}</span>
      </button>
    </span>
  );
}
