/**
 * @file Responsive layout checks at phone, tablet and desktop widths (NFR-4): no sideways
 * scrolling, the message box always on screen, and controls big enough to tap.
 */
import { expect, test } from '@playwright/test';
import { fakeServer, openChat, sendMessage } from './support/fakeServer.ts';

/** The widths NFR-4 names, in CSS pixels. */
const WIDTHS = [360, 768, 1280];

/** WCAG SC 2.5.8 Target Size (Minimum): at least 24 × 24 CSS pixels. */
const MIN_TARGET = 24;

for (const width of WIDTHS) {
  test(`fits ${width}px with no sideways scrolling and a usable message box (NFR-4)`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'The iPhone project has its own fixed screen size.');
    await page.setViewportSize({ width, height: 800 });
    await fakeServer(page, {
      reply: () => ({
        reply: 'Supercalifragilisticexpialidocious-and-a-very-long-unbroken-word '.repeat(4),
        intentId: null,
        areaId: null,
      }),
    });
    await openChat(page);
    await sendMessage(page, 'A long reply please');

    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(sideways).toBe(false);
    await expect(page.getByRole('textbox', { name: 'Message to Jimi' })).toBeInViewport();

    for (const control of [
      page.getByRole('button', { name: 'Send' }),
      page.getByRole('button', { name: 'Talk to Jimi Hendrix' }),
      page.getByRole('switch', { name: 'Dark theme' }),
    ]) {
      const size = await control.boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(MIN_TARGET);
      expect(size?.height).toBeGreaterThanOrEqual(MIN_TARGET);
    }
  });
}
