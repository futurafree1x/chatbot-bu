/**
 * @file The list of pages shown in the title's drop-down menu. Kept apart from the component
 * so that adding a page is a one-line change here.
 */

/** The pages the menu can link to. Step 12 makes the hash route switch between them. */
export type PageId = 'chat' | 'sources';

/** One entry in the drop-down list. */
export interface NavItem {
  /** Which page this entry opens. */
  id: PageId;
  /** Text shown in the list, and as the title while this page is open. */
  label: string;
  /** Hash link to the page. */
  href: string;
}

/**
 * Every page in the app, in menu order. To add a page later, add an entry here (and its id to
 * {@link PageId}).
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'chat', label: 'Talk to Jimi Hendrix', href: '#/' },
  { id: 'sources', label: 'Sources', href: '#/sources' },
];
