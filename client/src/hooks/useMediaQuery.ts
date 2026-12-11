/**
 * @file `useMediaQuery`: whether a CSS media query matches, kept up to date as the window
 * changes, e.g. to know if the tour poster fits beside the chat (FR 7.2).
 */
import { useCallback, useSyncExternalStore } from 'react';

/**
 * True while the media query matches. False where it can't be told (tests without
 * `matchMedia`).
 * @param query A CSS media query, e.g. "(min-width: 64rem)".
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
  );
}
