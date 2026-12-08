/**
 * @file `Header`: the band across the top of every page, with the avatar, the page title
 * (which opens the page menu) and the theme switch.
 */
import type { Theme } from '../../hooks/useTheme';
import { Avatar } from '../Avatar/Avatar';
import { NavMenu } from '../NavMenu/NavMenu';
import type { PageId } from '../NavMenu/navItems';
import { StatusDot } from '../StatusDot/StatusDot';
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
  /** Whether Jimi is ready to chat (his greeting has loaded), shown by the avatar's dot (FR 4.10). */
  online: boolean;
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
 * A dot on the avatar's bottom-right corner shows whether Jimi is online (FR 4.10). See
 * {@link StatusDot}.
 * The header has a solid background, so its text never sits on the photo (NFR-1).
 */
export function Header({ theme, onToggleTheme, currentPage, online }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.avatarWrap}>
        <Avatar className={styles.avatar} />
        <StatusDot online={online} className={styles.status} />
      </div>
      <NavMenu currentPage={currentPage} />
      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
    </header>
  );
}
