import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStickToBottom } from './useStickToBottom';

/**
 * jsdom does no layout, so this stands in for a scrolling panel: `contentHeight` is how tall
 * the messages are, the panel shows 100 px of them, and `scrollTop` is clamped like a browser's.
 */
function fakePanel(contentHeight: number) {
  const el = document.createElement('section');
  el.append(document.createElement('div'));
  let top = 0;
  const panel = {
    el,
    contentHeight,
    /** Scrolls like the user would, firing a scroll event. */
    userScrollTo(value: number) {
      el.scrollTop = value;
      el.dispatchEvent(new Event('scroll'));
    },
  };
  Object.defineProperties(el, {
    clientHeight: { get: () => 100 },
    scrollHeight: { get: () => Math.max(panel.contentHeight, 100) },
    scrollTop: {
      get: () => top,
      set: (value: number) => {
        top = Math.min(Math.max(0, value), Math.max(panel.contentHeight - 100, 0));
      },
    },
  });
  return panel;
}

/** A ResizeObserver the test can fire by hand. */
let fireResize: () => void;
class FakeResizeObserver {
  constructor(callback: () => void) {
    fireResize = callback;
  }
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useStickToBottom (FR 4.4)', () => {
  it('starts at the bottom of the conversation', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el);
    expect(panel.el.scrollTop).toBe(400);
  });

  it('stays at the very bottom when the content grows, while the user is following', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el);

    panel.contentHeight = 650; // a new message
    fireResize();
    expect(panel.el.scrollTop).toBe(550);
  });

  it('leaves the user where they are once they scroll up, even when Jimi replies', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el);

    panel.userScrollTo(120);
    panel.contentHeight = 650;
    fireResize();
    expect(panel.el.scrollTop).toBe(120);
  });

  it('keeps following when the scroll event for its own jump arrives after the content grew', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el); // jumps to 400

    // The browser fires that scroll event a frame late, after a new message added 150 px.
    panel.contentHeight = 650;
    panel.el.dispatchEvent(new Event('scroll'));
    fireResize();
    expect(panel.el.scrollTop).toBe(550);
  });

  it('keeps following when the browser pulls the position up while laying out a new message', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el); // at the bottom, 400

    // WebKit lays a reply with a song player out in two passes. In the first, the content is
    // briefly shorter, so the browser pulls the position up to fit (400 -> 360)...
    panel.contentHeight = 460;
    panel.el.scrollTop = 400; // clamped to 360, as the browser does
    // ...then the reply takes its full height, and only then does the scroll event arrive.
    panel.contentHeight = 650;
    panel.el.dispatchEvent(new Event('scroll'));
    fireResize();
    expect(panel.el.scrollTop).toBe(550);
  });

  it('follows again once the user scrolls back down to the end', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el);

    panel.userScrollTo(120);
    panel.userScrollTo(395); // within the 8 px slack
    panel.contentHeight = 650;
    fireResize();
    expect(panel.el.scrollTop).toBe(550);
  });

  it('jumps to the bottom and follows again when the user sends a message', () => {
    const { result } = renderHook(() => useStickToBottom());
    const panel = fakePanel(500);
    result.current.scrollRef(panel.el);
    panel.userScrollTo(120);

    result.current.scrollToBottom();
    expect(panel.el.scrollTop).toBe(400);
    panel.contentHeight = 650; // their message arrives
    fireResize();
    expect(panel.el.scrollTop).toBe(550);
  });

  it('puts the user back where they were after a visit to another page', () => {
    const { result } = renderHook(() => useStickToBottom());
    const first = fakePanel(500);
    const cleanup = result.current.scrollRef(first.el);
    first.userScrollTo(120);
    cleanup?.(); // the conversation leaves the page (e.g. Sources)

    const second = fakePanel(500);
    result.current.scrollRef(second.el);
    expect(second.el.scrollTop).toBe(120);
  });

  it('comes back to the newest message if the user was following it', () => {
    const { result } = renderHook(() => useStickToBottom());
    const first = fakePanel(500);
    const cleanup = result.current.scrollRef(first.el);
    cleanup?.();

    // Jimi's reply arrived while the user was on the Sources page.
    const second = fakePanel(650);
    result.current.scrollRef(second.el);
    expect(second.el.scrollTop).toBe(550);
  });
});
