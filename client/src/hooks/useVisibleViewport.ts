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
 * They update on every change (keyboard opening or closing, toolbars, rotation, zoom), at
 * most once per animation frame: Safari can fire several events in one frame while the
 * keyboard slides in, and moving the app once per frame is smoother than once per event.
 * Browsers without `visualViewport` keep the CSS fallbacks (100dvh, no offset).
 */
export function useVisibleViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;

    const update = () => {
      root.style.setProperty('--app-height', `${viewport.height}px`);
      root.style.setProperty('--app-offset', `${viewport.offsetTop}px`);
      const keyboardOpen = window.innerHeight - viewport.height > KEYBOARD_THRESHOLD_PX;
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

    return () => {
      viewport.removeEventListener('resize', schedule);
      viewport.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
      root.style.removeProperty('--app-height');
      root.style.removeProperty('--app-offset');
      root.removeAttribute('data-keyboard-open');
    };
  }, []);
}
