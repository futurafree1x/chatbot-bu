import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVisibleViewport } from './useVisibleViewport';

/** A stand-in for `window.visualViewport`, which jsdom doesn't have. */
class FakeViewport extends EventTarget {
  height = 800;
  scale = 1;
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
  document.body.replaceChildren();
});

/** Focuses a text box, as tapping the message box does: the keyboard is about to open. */
function focusTextBox() {
  const box = document.createElement('textarea');
  document.body.append(box);
  box.focus();
  return box;
}

describe('useVisibleViewport (NFR-4)', () => {
  it('publishes the full height and no offset while nobody is typing', () => {
    renderHook(() => useVisibleViewport());
    expect(root.style.getPropertyValue('--app-height')).toBe('800px');
    expect(root.style.getPropertyValue('--app-offset')).toBe('0px');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('shrinks to the space above the keyboard and follows where Safari slides it', () => {
    renderHook(() => useVisibleViewport());
    focusTextBox();
    viewport.set(450, 0); // keyboard opens
    viewport.set(450, 290); // Safari slides the visible part down the page

    expect(root.style.getPropertyValue('--app-height')).toBe('450px');
    expect(root.style.getPropertyValue('--app-offset')).toBe('290px');
    expect(root).toHaveAttribute('data-keyboard-open');
  });

  it('follows Safari sliding the page as soon as the page reports a scroll', () => {
    renderHook(() => useVisibleViewport());
    focusTextBox();
    viewport.set(450, 0);
    viewport.offsetTop = 120; // moved, but the viewport hasn't reported it yet
    window.dispatchEvent(new Event('scroll'));
    expect(root.style.getPropertyValue('--app-offset')).toBe('120px');
  });

  it("doesn't treat Safari's toolbars sliding in and out as the keyboard", () => {
    renderHook(() => useVisibleViewport());
    focusTextBox();
    viewport.set(740, 0);
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('goes back to full height the moment the text box loses focus, before Safari reports it', () => {
    renderHook(() => useVisibleViewport());
    const box = focusTextBox();
    viewport.set(450, 290);

    box.blur(); // the keyboard starts closing; the viewport still says 450 px
    expect(root.style.getPropertyValue('--app-height')).toBe('800px');
    expect(root.style.getPropertyValue('--app-offset')).toBe('0px');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('stays page-sized when the person pinch-zooms, so they can move around the page', () => {
    renderHook(() => useVisibleViewport());
    viewport.set(400, 150); // zoomed in 2x and panned down
    expect(root.style.getPropertyValue('--app-height')).toBe('800px');
    expect(root.style.getPropertyValue('--app-offset')).toBe('0px');
  });

  it('never takes a zoomed-in view for the keyboard, even while typing', () => {
    renderHook(() => useVisibleViewport());
    focusTextBox();
    viewport.scale = 2; // a double tap zoomed the page
    viewport.set(400, 150);
    expect(root.style.getPropertyValue('--app-height')).toBe('800px');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });

  it('puts the page back even while typing, so the app never slides up with it', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    renderHook(() => useVisibleViewport());
    focusTextBox();
    vi.stubGlobal('scrollY', 290); // Safari scrolled the page to show the box
    viewport.set(450, 0);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('puts the page back if it was scrolled while nobody is typing', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    vi.stubGlobal('scrollY', 120);
    renderHook(() => useVisibleViewport());
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('removes everything it set when the app goes away', () => {
    const { unmount } = renderHook(() => useVisibleViewport());
    focusTextBox();
    viewport.set(450, 290);
    unmount();
    expect(root.style.getPropertyValue('--app-height')).toBe('');
    expect(root.style.getPropertyValue('--app-offset')).toBe('');
    expect(root).not.toHaveAttribute('data-keyboard-open');
  });
});
