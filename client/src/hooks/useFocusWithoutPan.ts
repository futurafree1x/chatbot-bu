/**
 * @file `useFocusWithoutPan`: opens the iPhone keyboard for the message box without Safari
 * sliding the whole page up first.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { KEYBOARD_THRESHOLD_PX, ZOOMED_SCALE } from './useVisibleViewport';

/** How long the app's glide into the space above the keyboard takes (App.module.css), in ms. */
export const SETTLE_MS = 350;
/** Hand over anyway after this long, e.g. when a hardware keyboard means none appears, in ms. */
export const GIVE_UP_MS = 1200;
/**
 * How far a finger may move during a tap, in pixels. Quick taps often wobble a pixel or two,
 * and treating that as a scroll skipped the trick, which let Safari slide the page.
 */
export const TAP_SLOP_PX = 10;

/** True on iPhones and iPads, where Safari slides the page instead of resizing it. */
export function isAppleTouchDevice(): boolean {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    // iPads ask for desktop sites and say they are Macs, but Macs have no touch screen.
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

/**
 * Stops the page jumping when the user taps the message box to start typing on an iPhone.
 *
 * The problem: when a text box near the bottom of the screen gets focus, Safari slides the
 * whole page up so the box isn't hidden by the keyboard, and only half a second later reports
 * the space left above the keyboard (`useVisibleViewport`), so the app jumped into place.
 *
 * The trick: Safari only slides the page if the focused box would end up under the keyboard.
 * So the tap first focuses an invisible stand-in box pinned to the top of the screen, which
 * is always visible: the keyboard opens and nothing slides. Once the keyboard is up and the
 * app has glided into the space above it, focus moves to the real message box, which is now
 * just above the keyboard, so again nothing slides. Anything typed in between is carried over.
 *
 * Only on iPhones and iPads, and only for a tap that opens the keyboard: once the box has
 * focus, taps work as normal (e.g. to move the text cursor). Desktop and Android are untouched.
 * @param boxRef The real message box.
 * @param onCarryOver Called with any text typed into the stand-in before the hand-over.
 */
export function useFocusWithoutPan(
  boxRef: RefObject<HTMLTextAreaElement | null>,
  onCarryOver: (typed: string) => void,
) {
  // The latest callback, so the effect below doesn't have to be set up again on each render.
  const carryOver = useRef(onCarryOver);
  useEffect(() => {
    carryOver.current = onCarryOver;
  });

  useEffect(() => {
    const box = boxRef.current;
    const viewport = window.visualViewport;
    if (!box || !viewport || !isAppleTouchDevice()) return undefined;

    // The stand-in: same keyboard settings as the real box, invisible, pinned to the top,
    // 16 px text so Safari doesn't zoom in, and hidden from screen readers and Tab.
    const standIn = document.createElement('textarea');
    standIn.setAttribute('aria-hidden', 'true');
    standIn.tabIndex = -1;
    standIn.enterKeyHint = box.enterKeyHint;
    standIn.autocomplete = box.autocomplete;
    standIn.style.cssText =
      'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;' +
      'font-size:16px;pointer-events:none;';
    document.body.append(standIn);

    let dragged = false;
    let startX = 0;
    let startY = 0;
    let cancelHandOver = () => {};

    const onTouchStart = (event: TouchEvent) => {
      dragged = false;
      startX = event.touches[0]?.clientX ?? 0;
      startY = event.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (event: TouchEvent) => {
      const finger = event.touches[0];
      if (!finger) return;
      if (Math.hypot(finger.clientX - startX, finger.clientY - startY) > TAP_SLOP_PX) {
        dragged = true;
      }
    };
    const keyboardIsOpen = () =>
      viewport.scale <= ZOOMED_SCALE &&
      window.innerHeight - viewport.height > KEYBOARD_THRESHOLD_PX;

    const onTouchEnd = (event: TouchEvent) => {
      // Already typing with the keyboard up (a tap to move the cursor), the finger was
      // scrolling, or other fingers are still down (a pinch): leave it be. A box that still
      // has focus after the keyboard was put away gets the trick too.
      const typing = document.activeElement === box && keyboardIsOpen();
      if (dragged || event.touches.length > 0 || typing) return;
      event.preventDefault();
      cancelHandOver();
      standIn.value = '';
      standIn.focus({ preventScroll: true });

      let settleTimer = 0;
      const handOver = () => {
        cancelHandOver();
        // The user may have tapped elsewhere meanwhile; then leave the focus where it is.
        if (document.activeElement !== standIn) return;
        box.focus({ preventScroll: true });
        const end = box.value.length;
        box.setSelectionRange(end, end);
        if (standIn.value) carryOver.current(standIn.value);
        standIn.value = '';
      };
      // Wait for the keyboard, then for the app's glide into the space above it.
      const onResize = () => {
        if (!keyboardIsOpen()) return;
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(handOver, SETTLE_MS);
      };
      const giveUpTimer = window.setTimeout(handOver, GIVE_UP_MS);
      viewport.addEventListener('resize', onResize);
      // A quick second tap while the stand-in still has focus: the keyboard is already up,
      // so no new resize will come. Start the settle wait now instead of waiting to give up.
      onResize();
      cancelHandOver = () => {
        viewport.removeEventListener('resize', onResize);
        window.clearTimeout(settleTimer);
        window.clearTimeout(giveUpTimer);
        cancelHandOver = () => {};
      };
    };

    box.addEventListener('touchstart', onTouchStart, { passive: true });
    box.addEventListener('touchmove', onTouchMove, { passive: true });
    // Not passive: preventDefault() is what stops the real box taking focus on this tap.
    box.addEventListener('touchend', onTouchEnd, { passive: false });

    return () => {
      cancelHandOver();
      box.removeEventListener('touchstart', onTouchStart);
      box.removeEventListener('touchmove', onTouchMove);
      box.removeEventListener('touchend', onTouchEnd);
      standIn.remove();
    };
  }, [boxRef]);
}
