/**
 * @file `Avatar`: a round photo of Jimi, used in the header and (from step 5) beside his
 * messages.
 */
import styles from './Avatar.module.css';

/** Props for {@link Avatar}. */
export interface AvatarProps {
  /** Extra class, so the parent can set the size. */
  className?: string;
}

/**
 * A round crop of a 1968 Warner/Reprise publicity photo, which is public domain in the US
 * (credits in public/images/CREDITS.md, NFR-22), tinted in the same reds as the background.
 * It is a fixed image, so it looks the same in the light and dark themes.
 *
 * It is decorative, because the name "Jimi Hendrix" is always written next to it, so the
 * `alt` text is empty and screen readers skip it (WCAG SC 1.1.1).
 *
 * The file is 192 × 192 px, sharp up to 96 CSS pixels on 2× screens, and only about 5 KB
 * (NFR-8). `width`/`height` reserve its space so the header doesn't jump while it loads.
 */
export function Avatar({ className }: AvatarProps) {
  return (
    <img
      src="/images/hendrix-avatar.webp"
      alt=""
      width={192}
      height={192}
      className={className ? `${styles.avatar} ${className}` : styles.avatar}
    />
  );
}
