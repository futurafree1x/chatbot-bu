/**
 * @file `prefersReducedMotion`: whether the user has asked their device for less motion
 * (NFR-5), for things CSS can't handle alone, such as whether a GIF starts paused (FR 8.4).
 */

/** True when the user has asked their device for less motion. False where it can't be told. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
