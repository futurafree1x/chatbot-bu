/**
 * @file `useStickToBottom`: keeps the conversation scrolled to the newest message, unless the
 * user has scrolled up to read, and remembers where they were across a visit to another page.
 */
import { useCallback, useRef } from 'react';

/**
 * How close to the end, in pixels, still counts as "at the bottom". A little slack allows for
 * rounding on high-DPI screens and for the user stopping a hair short of the end.
 */
export const BOTTOM_SLACK_PX = 8;

/** Where the user had scrolled to. */
interface ScrollState {
  /** True when they are following the conversation at the bottom. */
  atBottom: boolean;
  /** Their scroll position, used when they had scrolled up. */
  scrollTop: number;
}

/** What {@link useStickToBottom} returns. */
export interface StickToBottom {
  /** Put this on the scrolling element: `<section ref={scrollRef}>`. */
  scrollRef: (element: HTMLElement | null) => (() => void) | undefined;
  /**
   * Jumps to the newest message and follows the conversation again. Called when the user
   * sends a message, so they always see it and the reply, even if they had scrolled up.
   */
  scrollToBottom: () => void;
}

/**
 * Sticks a scrolling element to its bottom edge, the way messaging apps do (FR 4.4).
 *
 * - While the user is at the bottom, it stays at the very bottom whenever anything changes
 *   size: a new message or the typing indicator, the message box growing a line, the phone
 *   keyboard opening, the window being resized, a picture finishing loading. A
 *   `ResizeObserver` notices all of these, so no list of causes has to be kept up to date.
 * - Once the user scrolls up to read, it leaves them there, even when Jimi replies.
 *   Scrolling back down to the end turns following back on.
 * - The scroll position is kept here, in the component that stays on screen (`App`), not in
 *   the scrolling element. So after a visit to the Sources page, which removes the
 *   conversation from the page, the user comes back to the same place (or to the bottom, if
 *   they were following it). It is held in memory only, never in browser storage (NFR-23).
 *
 * The jump is instant rather than smooth: a smooth scroll is still moving when the reply
 * changes the height, so it could stop short of the end. That also respects reduced-motion
 * settings without extra code (NFR-5).
 */
export function useStickToBottom(): StickToBottom {
  const saved = useRef<ScrollState>({ atBottom: true, scrollTop: 0 });
  const element = useRef<HTMLElement | null>(null);

  const scrollRef = useCallback((el: HTMLElement | null) => {
    if (!el) return undefined;
    element.current = el;

    const pinIfFollowing = () => {
      if (saved.current.atBottom) el.scrollTop = el.scrollHeight;
    };

    // Back to where the user was: the bottom, or the place they had scrolled up to.
    if (saved.current.atBottom) pinIfFollowing();
    else el.scrollTop = saved.current.scrollTop;

    // Every scroll, by the user, by us or by the browser, records where we are. Following stops
    // only when the position moved *up* while the panel and its content kept their size: that
    // is the user scrolling up to read. Two other moves must not count:
    // - Our own jump. The browser fires its scroll event a frame later, and if a new message
    //   has made the content taller by then, "are we at the end?" alone would say no.
    // - The browser's. While it lays out a change, the content can be shorter for a moment,
    //   and the browser pulls the position up to fit. WebKit (Safari, every iPhone browser)
    //   does this for a reply with a song player, laying it out in two passes because the
    //   row is a CSS container. That move up always comes with a change of size.
    let lastTop = el.scrollTop;
    let lastScrollHeight = el.scrollHeight;
    let lastClientHeight = el.clientHeight;
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const fromBottom = scrollHeight - scrollTop - clientHeight;
      const resized = scrollHeight !== lastScrollHeight || clientHeight !== lastClientHeight;
      let { atBottom } = saved.current;
      if (fromBottom <= BOTTOM_SLACK_PX) atBottom = true;
      else if (scrollTop < lastTop && !resized) atBottom = false;
      lastTop = scrollTop;
      lastScrollHeight = scrollHeight;
      lastClientHeight = clientHeight;
      saved.current = { atBottom, scrollTop };
    };
    el.addEventListener('scroll', onScroll, { passive: true });

    // Watch the element itself (its visible height) and its content (the message list).
    // Test environments such as jsdom have no ResizeObserver; there is nothing to lay out.
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(pinIfFollowing);
      observer.observe(el);
      for (const child of el.children) observer.observe(child);
    }

    // React 19 calls this when the element leaves the page.
    return () => {
      el.removeEventListener('scroll', onScroll);
      observer?.disconnect();
      element.current = null;
    };
  }, []);

  const scrollToBottom = useCallback(() => {
    saved.current = { ...saved.current, atBottom: true };
    const el = element.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  return { scrollRef, scrollToBottom };
}
