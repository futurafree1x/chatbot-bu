import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePreventPageDrag } from './usePreventPageDrag';

/** Fires a touch move on `target` with the given number of fingers; true if it was blocked. */
function drag(target: Element, fingers = 1): boolean {
  const event = new Event('touchmove', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: Array.from({ length: fingers }) });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

/** A panel like the conversation: it scrolls, with `contentHeight` px of content in 100 px. */
function scrollPanel(contentHeight: number) {
  const panel = document.createElement('section');
  panel.style.overflowY = 'auto';
  Object.defineProperty(panel, 'clientHeight', { value: 100 });
  Object.defineProperty(panel, 'scrollHeight', { value: contentHeight });
  const message = document.createElement('p');
  panel.append(message);
  document.body.append(panel);
  return message;
}

beforeEach(() => {
  vi.stubGlobal('visualViewport', { scale: 1 });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('usePreventPageDrag (NFR-4)', () => {
  it('stops a one-finger drag from moving the page', () => {
    renderHook(() => usePreventPageDrag());
    const header = document.createElement('header');
    document.body.append(header);
    expect(drag(header)).toBe(true);
  });

  it('lets the conversation scroll when it has more messages than fit', () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(scrollPanel(500))).toBe(false);
  });

  it("blocks the drag when the conversation still fits and there's nothing to scroll", () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(scrollPanel(80))).toBe(true);
  });

  it('lets the message box scroll and move its text cursor', () => {
    renderHook(() => usePreventPageDrag());
    const box = document.createElement('textarea');
    document.body.append(box);
    expect(drag(box)).toBe(false);
  });

  it('keeps pinch-zoom, and panning once zoomed in, working (WCAG SC 1.4.4)', () => {
    renderHook(() => usePreventPageDrag());
    const header = document.createElement('header');
    document.body.append(header);
    expect(drag(header, 2)).toBe(false);

    vi.stubGlobal('visualViewport', { scale: 2 });
    expect(drag(header)).toBe(false);
  });

  it('stops blocking when the app goes away', () => {
    const { unmount } = renderHook(() => usePreventPageDrag());
    unmount();
    expect(drag(document.body)).toBe(false);
  });
});
