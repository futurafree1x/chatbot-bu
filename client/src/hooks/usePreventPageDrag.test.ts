import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LONG_PRESS_MS, usePreventPageDrag } from './usePreventPageDrag';

/** A touch event with the given fingers (y positions) and time stamp. */
function touch(type: string, ys: number[], timeStamp: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: ys.map((clientY) => ({ clientY })) });
  Object.defineProperty(event, 'timeStamp', { value: timeStamp });
  return event;
}

/**
 * A finger lands on `target` at y = 200 and moves by `dy` (positive = down) after `holdMs`;
 * true if the move was blocked. `fingers` > 1 makes it a pinch.
 */
function drag(target: Element, { dy = -30, holdMs = 0, fingers = 1 } = {}): boolean {
  target.dispatchEvent(touch('touchstart', Array(fingers).fill(200), 0));
  const move = touch('touchmove', Array(fingers).fill(200 + dy), holdMs);
  target.dispatchEvent(move);
  return move.defaultPrevented;
}

/**
 * A panel like the conversation: 100 px tall with `contentHeight` px of content, scrolled to
 * `scrollTop`. Returns a message inside it.
 */
function scrollPanel(contentHeight: number, scrollTop = 0) {
  const panel = document.createElement('section');
  panel.style.overflowY = 'auto';
  Object.defineProperty(panel, 'clientHeight', { value: 100 });
  Object.defineProperty(panel, 'scrollHeight', { value: contentHeight });
  panel.scrollTop = scrollTop;
  Object.defineProperty(panel, 'scrollTop', { value: scrollTop });
  const message = document.createElement('p');
  panel.append(message);
  document.body.append(panel);
  return message;
}

/** The message box; `contentHeight` > 50 makes its text longer than fits. */
function messageBox(contentHeight = 40) {
  const box = document.createElement('textarea');
  Object.defineProperty(box, 'clientHeight', { value: 50 });
  Object.defineProperty(box, 'scrollHeight', { value: contentHeight });
  document.body.append(box);
  return box;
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
    expect(drag(scrollPanel(500, 200), { dy: -30 })).toBe(false); // towards newer messages
    expect(drag(scrollPanel(500, 200), { dy: 30 })).toBe(false); // towards older messages
  });

  it('stops the drag at the very top or bottom of the conversation, before it moves the page', () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(scrollPanel(500, 0), { dy: 30 })).toBe(true); // already at the oldest message
    expect(drag(scrollPanel(500, 400), { dy: -30 })).toBe(true); // already at the newest
    expect(drag(scrollPanel(500, 0), { dy: -30 })).toBe(false); // but can still go down
  });

  it("blocks the drag when the conversation still fits and there's nothing to scroll", () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(scrollPanel(80))).toBe(true);
  });

  it('blocks a quick drag on a short message box, which would otherwise move the page', () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(messageBox(40))).toBe(true);
  });

  it('lets a long message box scroll its text', () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(messageBox(120), { dy: -10 })).toBe(false);
  });

  it('lets a press-and-hold drag move the text cursor', () => {
    renderHook(() => usePreventPageDrag());
    expect(drag(messageBox(40), { holdMs: LONG_PRESS_MS })).toBe(false);
  });

  it('keeps pinch-zoom, and panning once zoomed in, working (WCAG SC 1.4.4)', () => {
    renderHook(() => usePreventPageDrag());
    const header = document.createElement('header');
    document.body.append(header);
    expect(drag(header, { fingers: 2 })).toBe(false);

    vi.stubGlobal('visualViewport', { scale: 2 });
    expect(drag(header)).toBe(false);
  });

  it('stops blocking when the app goes away', () => {
    const { unmount } = renderHook(() => usePreventPageDrag());
    unmount();
    expect(drag(document.body)).toBe(false);
  });
});
