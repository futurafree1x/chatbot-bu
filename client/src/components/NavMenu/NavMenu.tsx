/**
 * @file `NavMenu`: the page title, which doubles as a drop-down list of the app's pages.
 */
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { followPageLink } from '../../hooks/useCurrentPage';
import styles from './NavMenu.module.css';
import { NAV_ITEMS, type PageId } from './navItems';

/** Props for {@link NavMenu}. */
export interface NavMenuProps {
  /** The page on screen now. Its label is the title, and it is marked as current in the list. */
  currentPage: PageId;
}

/**
 * The page title as a button that opens a list of links to every page.
 *
 * This is the WAI-ARIA "disclosure navigation" pattern: a button with `aria-expanded` that shows
 * and hides an ordinary list of links. We don't use `role="menu"`; that is meant for
 * app-style command menus and changes how screen readers handle the keyboard.
 *
 * - The button sits inside the page's `<h1>`, so the heading still names the page.
 * - The arrow points down when closed and up when open. It is decorative; screen readers
 *   hear "collapsed" or "expanded" instead.
 * - The current page is marked with `aria-current="page"` and a border (a shape, so it
 *   doesn't rely on colour alone, NFR-1). Picking another page moves the border, because the
 *   parent passes the new `currentPage` (see `useCurrentPage`).
 * - The links open their page with `followPageLink` rather than the browser following them,
 *   because Safari on iPhones reloads the whole page when only the hash changes (see
 *   `goToPage`). They are still real links, so a modifier click or long press works as usual.
 * - Keyboard (NFR-2): Tab and Enter work as normal. Escape closes the list and puts focus back
 *   on the button. Tabbing out of the list, clicking outside it, or picking a page also
 *   closes it.
 */
export function NavMenu({ currentPage }: NavMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = NAV_ITEMS.find((item) => item.id === currentPage) ?? NAV_ITEMS[0];

  // While open, a click or tap anywhere outside the menu closes it.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      buttonRef.current?.focus();
    }
  }

  function handleBlur(event: FocusEvent) {
    // Focus moved to something outside the menu (e.g. Tab past the last link).
    if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
    }
  }

  return (
    <div ref={wrapperRef} className={styles.menu} onKeyDown={handleKeyDown} onBlur={handleBlur}>
      <h1 className={styles.heading}>
        <button
          ref={buttonRef}
          type="button"
          className={styles.trigger}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((isOpen) => !isOpen)}
        >
          {/*
           * The arrow sits inside the text, joined to the last word by a no-break space, so
           * when the title wraps it follows "Hendrix" instead of floating beside both lines.
           */}
          <span className={styles.title}>
            {current.label}
            {' '}
            <ArrowIcon />
          </span>
        </button>
      </h1>
      <nav aria-label="Main">
        <ul id={listId} className={styles.list} hidden={!open}>
          {NAV_ITEMS.map((item) => {
            const isCurrent = item.id === currentPage;
            return (
              <li key={item.id} className={item.narrowOnly ? styles.narrowOnly : undefined}>
                <a
                  href={item.href}
                  className={styles.link}
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={(event) => {
                    setOpen(false);
                    followPageLink(event, item.href);
                  }}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/**
 * Down-pointing chevron; CSS turns it upside down while the list is open.
 *
 * Optically centred: its two round-capped ends make it heavier at the top, so, measured by
 * rendering it, its ink's centre of mass is at y = 7.58 of 16 rather than 8. The drawing is
 * moved 0.42 units down to put that weight at the centre of its box. That also means it
 * keeps the same visual position when it is turned upside down, since the turn is around
 * the box's centre. (Where it sits beside the title is set in NavMenu.module.css.)
 */
function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" className={styles.arrow} aria-hidden="true" focusable="false">
      <path
        d="M3 5.5l5 5 5-5"
        transform="translate(0 0.42)"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
