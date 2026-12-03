/**
 * @file `usePreventPageDrag`: stops the page itself from being dragged around on phones, while
 * the conversation, the message box and pinch-zoom keep working.
 */
import { useEffect } from 'react';

/**
 * How long a finger must rest on the message box before a drag counts as moving the text
 * cursor (iPhone's press-and-hold magnifier) rather than an attempt to drag the page, in ms.
 */
export const LONG_PRESS_MS = 350;

/**
 * The nearest element, from `target` upwards, that scrolls vertically and has more content
 * than fits, or null if there is none.
 * @param target Where the finger went down.
 */
function scrollableAncestor(target: Element): HTMLElement | null {
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const { overflowY } = getComputedStyle(el);
    const scrolls = overflowY === 'auto' || overflowY === 'scroll' || el.tagName === 'TEXTAREA';
    if (scrolls && el.scrollHeight > el.clientHeight) return el;
  }
  return null;
}

/**
 * True when a drag can scroll `el` further in the finger's direction, so it won't spill over
 * into dragging the page.
 * @param el The scrolling element.
 * @param dy The finger's latest movement in pixels; positive is down (towards older messages).
 */
function canScrollFurther(el: HTMLElement, dy: number): boolean {
  if (dy > 0) return el.scrollTop > 0;
  if (dy < 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  return true;
}

/**
 * Blocks one-finger drags that would move the whole page.
 *
 * Why it's needed: with the keyboard open, Safari on iPhone shows only part of the page and
 * lets the user drag that view around, so the whole app slid about under their finger
 * (`overflow: hidden` on the page doesn't stop this). The app already fits the visible area
 * (`useVisibleViewport`), so there is never anything to drag to.
 *
 * A drag is allowed when it scrolls something inside the page:
 * - the conversation, or the message box once its text is longer than fits, but only while
 *   they can still move in that direction. At the very top or bottom, iPhone passes the drag
 *   on to the page, so it is stopped there;
 * - the message box after a press-and-hold, which is how iPhone users move the text cursor.
 *
 * Pinch-zoom (two fingers) and one-finger panning once zoomed in are never blocked, so people
 * who zoom to read can still move around (WCAG SC 1.4.4 Resize Text).
 */
export function usePreventPageDrag() {
  useEffect(() => {
    let lastY = 0;
    let startTime = 0;

    const onTouchStart = (event: TouchEvent) => {
      lastY = event.touches[0]?.clientY ?? 0;
      startTime = event.timeStamp;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length > 1) return;
      if ((window.visualViewport?.scale ?? 1) > 1.01) return;
      const y = event.touches[0]?.clientY ?? lastY;
      const dy = y - lastY;
      lastY = y;

      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('textarea, input') && event.timeStamp - startTime >= LONG_PRESS_MS) {
        return;
      }
      const scroller = target ? scrollableAncestor(target) : null;
      if (scroller && canScrollFurther(scroller, dy)) return;
      event.preventDefault();
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    // `passive: false`, or the browser ignores preventDefault() on touch moves.
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, []);
}
