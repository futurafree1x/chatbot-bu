import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVisibleViewport } from './useVisibleViewport';

/** A stand-in for `window.visualViewport`, which jsdom doesn't have. */
class FakeViewport extends EventTarget {
  height = 800;
  offsetTop = 0;
  /** Changes the visible area, as a browser would, and fires the matching event. */
  set(height: number, offsetTop: number) {
    const type = height !== this.height ? 'resize' : 'scroll';
    this.height = height;
    this.offsetTop = offsetTop;
    this.dispatchEvent(new Event(type));
  }
}

let viewport: FakeViewport;
const root = document.documentElement;

beforeEach(() => {
  viewport = new FakeViewport();
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('innerHeight', 800);
  // Run "next frame" callbacks straight away, so each change can be checked at once.
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useVisibleViewport (NFR-4)', () => {
  it('publishes the visible height and position for the CSS', () => {
    renderHook(() => useVisibleViewport());
    expect(root.style.getPropertyValue('--app-height')).toBe('800px');
    expect(root.style.getPropertyValue('--app-offset')).toBe('0px');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('shrinks to the space above the keyboard and follows where Safari slides it', () => {
    renderHook(() => useVisibleViewport());
    viewport.set(450, 0); // keyboard opens
    viewport.set(450, 290); // Safari slides the visible part down the page

    expect(root.style.getPropertyValue('--app-height')).toBe('450px');
    expect(root.style.getPropertyValue('--app-offset')).toBe('290px');
    expect(root).toHaveAttribute('data-keyboard-open');
  });

  it("doesn't treat Safari's toolbars sliding in and out as the keyboard", () => {
    renderHook(() => useVisibleViewport());
    viewport.set(740, 0);
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('goes back to normal when the keyboard closes', () => {
    renderHook(() => useVisibleViewport());
    viewport.set(450, 290);
    viewport.set(800, 0);
    expect(root.style.getPropertyValue('--app-offset')).toBe('0px');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('removes everything it set when the app goes away', () => {
    const { unmount } = renderHook(() => useVisibleViewport());
    viewport.set(450, 290);
    unmount();
    expect(root.style.getPropertyValue('--app-height')).toBe('');
    expect(root.style.getPropertyValue('--app-offset')).toBe('');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });
});
