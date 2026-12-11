/**
 * @file `useCurrentPage`: which page is open, read from the URL hash (`#/` or `#/sources`), and
 * `goToPage` to change it.
 */
import { useSyncExternalStore, type MouseEvent } from 'react';
import { NAV_ITEMS, type PageId } from '../components/NavMenu/navItems';

/** Fired on `window` by {@link goToPage}, since `history.pushState` fires no event itself. */
const PAGE_CHANGE_EVENT = 'app:pagechange';

/**
 * Turns a URL hash into a page id. Anything unknown (including no hash) means the chat,
 * so a mistyped link still lands somewhere useful.
 * @param hash The hash part of the URL, e.g. `#/sources`.
 */
export function pageFromHash(hash: string): PageId {
  return NAV_ITEMS.find((item) => item.href === hash)?.id ?? 'chat';
}

/**
 * Opens another page of the app: puts its hash in the address bar as a new history entry, so
 * Back returns to the page before, and redraws the app.
 *
 * This uses `history.pushState` rather than setting `location.hash` or letting a link change
 * it: Safari on iPhones (at least over plain http, as on the team's test network) loads the
 * whole page again whenever the hash itself changes, which threw the conversation away.
 * `pushState` changes the address without any loading.
 * @param href The page's hash link, e.g. `#/sources`.
 */
export function goToPage(href: string) {
  if (window.location.hash !== href) window.history.pushState(null, '', href);
  window.dispatchEvent(new Event(PAGE_CHANGE_EVENT));
}

/**
 * Click handler for links to the app's pages: opens the page with {@link goToPage} instead of
 * letting the browser follow the link. A click with a modifier key (e.g. to open a new tab)
 * or another mouse button is left to the browser.
 * @param event The click.
 * @param href The link's hash, e.g. `#/sources`.
 */
export function followPageLink(event: MouseEvent, href: string) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  goToPage(href);
}

function subscribe(onChange: () => void) {
  // popstate: Back and Forward. hashchange: a hash typed or pasted into the address bar.
  window.addEventListener(PAGE_CHANGE_EVENT, onChange);
  window.addEventListener('popstate', onChange);
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener(PAGE_CHANGE_EVENT, onChange);
    window.removeEventListener('popstate', onChange);
    window.removeEventListener('hashchange', onChange);
  };
}

function getHash() {
  return window.location.hash;
}

/**
 * Returns the page that is open now and updates whenever the hash changes, whether from the
 * menu ({@link goToPage}), the browser's Back/Forward buttons or a typed URL.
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
