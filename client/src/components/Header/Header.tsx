/**
 * @file `Header`: the band across the top of every page, with the avatar, the page title
 * (which opens the page menu) and the theme switch.
 */
import type { Theme } from '../../hooks/useTheme';
import { Avatar } from '../Avatar/Avatar';
import { NavMenu } from '../NavMenu/NavMenu';
import type { PageId } from '../NavMenu/navItems';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import styles from './Header.module.css';

/** Props for {@link Header}. */
export interface HeaderProps {
  /** The theme on screen now, passed through to the switch. */
  theme: Theme;
  /** Called when the user flips the theme switch (FR 4.6). */
  onToggleTheme: () => void;
  /** The page on screen now, from the URL hash (see `useCurrentPage`). */
  currentPage: PageId;
}

/**
 * The page header. On phones the title is larger and wraps onto two lines; on wider screens
 * it is one line:
 *
 * ```
 * [avatar] Talk to Jimi          [switch]      [avatar] Talk to Jimi Hendrix ▾    [switch]
 * [avatar] Hendrix ▾
 * ```
 *
 * The title opens a drop-down list of pages (chat, Sources; FR 4.8). See {@link NavMenu}.
 * The header has a solid background, so its text never sits on the photo (NFR-1).
 */
export function Header({ theme, onToggleTheme, currentPage }: HeaderProps) {
  return (
    <header className={styles.header}>
      <Avatar className={styles.avatar} />
      <NavMenu currentPage={currentPage} />
      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
    </header>
  );
}
