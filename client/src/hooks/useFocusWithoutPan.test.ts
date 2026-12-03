import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GIVE_UP_MS, SETTLE_MS, useFocusWithoutPan } from './useFocusWithoutPan';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

/** A stand-in for `window.visualViewport`, which jsdom doesn't have. */
class FakeViewport extends EventTarget {
  height = 800;
  /** The keyboard finishes opening: the visible area shrinks. */
  openKeyboard() {
    this.height = 450;
    this.dispatchEvent(new Event('resize'));
  }
}

let viewport: FakeViewport;
let box: HTMLTextAreaElement;

/** A tap on the box; true if the browser's own handling (focusing the box) was stopped. */
function tap(target: Element, { drag = false } = {}): boolean {
  target.dispatchEvent(new Event('touchstart'));
  if (drag) target.dispatchEvent(new Event('touchmove'));
  const end = new Event('touchend', { cancelable: true });
  target.dispatchEvent(end);
  return end.defaultPrevented;
}

/** The invisible stand-in box the hook adds to the page. */
const standIn = () => document.querySelector<HTMLTextAreaElement>('textarea[aria-hidden]');

function setUp(userAgent = IPHONE) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 5 });
  box = document.createElement('textarea');
  box.value = 'Hey';
  document.body.append(box);
  const onCarryOver = vi.fn();
  const hook = renderHook(() => useFocusWithoutPan({ current: box }, onCarryOver));
  return { onCarryOver, ...hook };
}

beforeEach(() => {
  vi.useFakeTimers();
  viewport = new FakeViewport();
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('innerHeight', 800);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('useFocusWithoutPan', () => {
  it('opens the keyboard on the stand-in at the top, then moves to the box once settled', () => {
    setUp();
    expect(tap(box)).toBe(true);
    expect(document.activeElement).toBe(standIn());

    viewport.openKeyboard();
    vi.advanceTimersByTime(SETTLE_MS - 1);
    expect(document.activeElement).toBe(standIn());
    vi.advanceTimersByTime(1);
    expect(document.activeElement).toBe(box);
    expect(box.selectionStart).toBe(3); // cursor at the end of "Hey"
  });

  it('carries over anything typed while the keyboard was opening', () => {
    const { onCarryOver } = setUp();
    tap(box);
    standIn()!.value = ' Jimi';
    viewport.openKeyboard();
    vi.advanceTimersByTime(SETTLE_MS);
    expect(onCarryOver).toHaveBeenCalledExactlyOnceWith(' Jimi');
  });

  it('still hands over when no keyboard appears (e.g. a hardware keyboard)', () => {
    setUp();
    tap(box);
    vi.advanceTimersByTime(GIVE_UP_MS);
    expect(document.activeElement).toBe(box);
  });

  it('leaves taps alone once the box has focus, so they can move the cursor', () => {
    setUp();
    box.focus();
    expect(tap(box)).toBe(false);
    expect(document.activeElement).toBe(box);
  });

  it('leaves a scrolling finger alone', () => {
    setUp();
    expect(tap(box, { drag: true })).toBe(false);
  });

  it('does nothing on desktops and Android phones', () => {
    setUp('Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36');
    expect(standIn()).toBeNull();
    expect(tap(box)).toBe(false);
  });

  it('removes the stand-in when the message box goes away', () => {
    const { unmount } = setUp();
    expect(standIn()).not.toBeNull();
    unmount();
    expect(standIn()).toBeNull();
  });
});
