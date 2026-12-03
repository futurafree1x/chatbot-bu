/**
 * @file `usePreventPageDrag`: stops the page itself from being dragged around on phones, while
 * the conversation, the message box and pinch-zoom keep working.
 */
import { useEffect } from 'react';

/**
 * True when a drag starting on `target` should scroll something inside the page: the
 * message box (also for moving the text cursor), or a panel that can scroll and has more
 * content than fits, such as the conversation.
 * @param target Where the finger went down.
 */
function canScrollInside(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('textarea, input')) return true;
  for (let el: Element | null = target; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
      return true;
    }
  }
  return false;
}

/**
 * Blocks one-finger drags that would move the whole page.
 *
 * Why it's needed: with the keyboard open, Safari on iPhone shows only part of the page and
 * lets the user drag that view around, so the whole app slid about under their finger
 * (`overflow: hidden` on the page doesn't stop this). The app already fits the visible area
 * (`useVisibleViewport`), so there is never anything to drag to.
 *
 * What still works:
 * - scrolling the conversation and the message box, and moving the text cursor;
 * - pinch-zoom (two fingers), and one-finger panning once zoomed in, so people who zoom to
 *   read can still move around (WCAG SC 1.4.4 Resize Text).
 */
export function usePreventPageDrag() {
  useEffect(() => {
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length > 1) return;
      if ((window.visualViewport?.scale ?? 1) > 1) return;
      if (canScrollInside(event.target)) return;
      event.preventDefault();
    };
    // `passive: false`, or the browser ignores preventDefault() on touch moves.
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => document.removeEventListener('touchmove', onTouchMove);
  }, []);
}
