/**
 * @file `useVisibleViewport`: keeps the app inside the part of the screen the user can see,
 * above the on-screen keyboard, on iPhones as well as Android phones.
 */
import { useEffect } from 'react';

/**
 * How much shorter than the window the visible area must be to count as "keyboard open", in
 * pixels. Safari's toolbars sliding in and out change it by less than this.
 */
export const KEYBOARD_THRESHOLD_PX = 150;

/** Above this zoom level the page counts as pinch- or double-tap-zoomed, not at normal size. */
export const ZOOMED_SCALE = 1.01;

/**
 * True when the focused element is a text field, the only time a phone shows its keyboard.
 * @param el The focused element.
 */
function isTextField(el: Element | null): boolean {
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'file'].includes(el.type);
  }
  // `=== true`: some environments leave isContentEditable undefined, and toggleAttribute()
  // below would read undefined as "flip it" rather than "off".
  return el instanceof HTMLElement && el.isContentEditable === true;
}

/**
 * Publishes the visible area's height and position as CSS variables on `<html>`, which
 * `App.module.css` uses to size and place the app (NFR-4: the message box stays visible with
 * the on-screen keyboard open).
 *
 * Why it's needed: when the keyboard opens, Chrome on Android shrinks the page to the space
 * above it (the `interactive-widget` setting in index.html), but Safari on iPhone doesn't.
 * Safari keeps the page full height and slides it up to show the text box, which pushed the
 * header off the top of the screen and let the whole page scroll. The browser does report the
 * part still visible, as `window.visualViewport`, so:
 * - `--app-height` is the visible height, so the app fits exactly above the keyboard;
 * - `--app-offset` is how far Safari has slid that visible part down the page, so the app
 *   (pinned with `position: fixed`) can move along with it and stay in view;
 * - `data-keyboard-open` on `<html>` drops the bottom safe-area padding while the keyboard
 *   covers the home-indicator strip, so there's no empty gap above the keyboard.
 *
 * The app only follows the visible area while the keyboard is open, which needs a text field
 * to have focus. Otherwise it is the full window height with no offset. That matters twice:
 * - Closing the keyboard: Safari only reports the bigger space once the keyboard has gone, so
 *   the chat grew back late. The keyboard closes because the text box loses focus, so the
 *   app goes back to full height the moment that happens, while the keyboard slides away.
 * - Zooming in also shrinks the visible area, but the app must stay page-sized then, so the
 *   person can move around it. A zoomed view is therefore never taken for the keyboard
 *   (rapid taps on the message box used to zoom the page and squash the app to the top).
 * - Safety net: the page itself must never be scrolled, and if it has been, it is put back
 *   straight away, typing or not. When a text box is focused without the stand-in trick
 *   (`useFocusWithoutPan`), Safari scrolls the page to show it, and while the keyboard is
 *   open iPhones let pinned elements scroll with the page, so the app slid up until the
 *   message box sat at the top of the screen. Scrolling back leaves the app exactly over
 *   the space above the keyboard, where the message box is visible, so Safari is satisfied.
 *
 * Updates happen at most once per animation frame: Safari can fire several events in one
 * frame while the keyboard slides, and moving the app once per frame is smoother.
 * Browsers without `visualViewport` keep the CSS fallbacks (100dvh, no offset).
 */
export function useVisibleViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;

    const update = () => {
      const typing = isTextField(document.activeElement);
      const zoomed = viewport.scale > ZOOMED_SCALE;
      // First, so the position read below is the one after scrolling back.
      if (!zoomed && (window.scrollX !== 0 || window.scrollY !== 0)) window.scrollTo(0, 0);
      const keyboardOpen =
        typing && !zoomed && window.innerHeight - viewport.height > KEYBOARD_THRESHOLD_PX;
      const height = keyboardOpen ? viewport.height : window.innerHeight;
      root.style.setProperty('--app-height', `${height}px`);
      root.style.setProperty('--app-offset', `${keyboardOpen ? viewport.offsetTop : 0}px`);
      root.toggleAttribute('data-keyboard-open', keyboardOpen);
    };
    update();

    let pending = false;
    let frame = 0;
    const schedule = () => {
      if (pending) return;
      pending = true;
      frame = requestAnimationFrame(() => {
        pending = false;
        update();
      });
    };
    viewport.addEventListener('resize', schedule);
    viewport.addEventListener('scroll', schedule);
    // Safari's slide of the page as the keyboard opens can also show up as a page scroll,
    // which may be reported sooner, so the app can start following it straight away.
    window.addEventListener('scroll', schedule, { passive: true });
    // Focus moving in or out of a text field: the keyboard is about to open or close. Checked
    // on the next frame, when focus has settled (moving between two fields fires both).
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);

    return () => {
      viewport.removeEventListener('resize', schedule);
      viewport.removeEventListener('scroll', schedule);
      window.removeEventListener('scroll', schedule);
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
      cancelAnimationFrame(frame);
      root.style.removeProperty('--app-height');
      root.style.removeProperty('--app-offset');
      root.removeAttribute('data-keyboard-open');
    };
  }, []);
}
