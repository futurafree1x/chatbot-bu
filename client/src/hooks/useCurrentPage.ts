/**
 * @file `useCurrentPage`: which page is open, read from the URL hash (`#/` or `#/sources`).
 */
import { useSyncExternalStore } from 'react';
import { NAV_ITEMS, type PageId } from '../components/NavMenu/navItems';

/**
 * Turns a URL hash into a page id. Anything unknown (including no hash) means the chat,
 * so a mistyped link still lands somewhere useful.
 * @param hash The hash part of the URL, e.g. `#/sources`.
 */
export function pageFromHash(hash: string): PageId {
  return NAV_ITEMS.find((item) => item.href === hash)?.id ?? 'chat';
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getHash() {
  return window.location.hash;
}

/**
 * Returns the page that is open now and updates whenever the hash changes, whether from the
 * menu, the browser's Back/Forward buttons or a typed URL.
 *
 * We use the hash instead of a router library (agreed in the plan): it needs no server setup,
 * and the browser keeps history for us. `useSyncExternalStore` is React's built-in way to read
 * a value that lives outside React, such as the URL.
 *
 * Nothing is stored: the page comes from the URL only (NFR-23).
 */
export function useCurrentPage(): PageId {
  const hash = useSyncExternalStore(subscribe, getHash);
  return pageFromHash(hash);
}
