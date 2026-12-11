/**
 * @file The list of pages shown in the title's drop-down menu. Kept apart from the component
 * so that adding a page is a one-line change here.
 */

/** The pages the menu can link to. Step 12 makes the hash route switch between them. */
export type PageId = 'chat' | 'tour' | 'sources';

/** One entry in the drop-down list. */
export interface NavItem {
  /** Which page this entry opens. */
  id: PageId;
  /** Text shown in the list, and as the title while this page is open. */
  label: string;
  /** Hash link to the page. */
  href: string;
  /**
   * True for a page that is only listed on narrow screens (under 64rem): the tour poster,
   * which wider screens show beside the chat instead (FR 7.2).
   */
  narrowOnly?: boolean;
}

/**
 * Every page in the app, in menu order. To add a page later, add an entry here (and its id to
 * {@link PageId}).
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'chat', label: 'Talk to Jimi Hendrix', href: '#/' },
  { id: 'tour', label: 'The Talk Tour', href: '#/tour', narrowOnly: true },
  { id: 'sources', label: 'Sources', href: '#/sources' },
];
