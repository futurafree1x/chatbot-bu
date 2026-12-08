/**
 * @file Responsive layout checks at phone, tablet and desktop widths (NFR-4): no sideways
 * scrolling, the message box always on screen, and controls big enough to tap.
 */
import { expect, test } from '@playwright/test';
import { fakeServer, fakeSpotify, openChat, sendMessage, songReply } from './support/fakeServer.ts';

/** The widths NFR-4 names, in CSS pixels. */
const WIDTHS = [360, 768, 1280];

/** Spotify's player only shows its full-size album cover from this wide, in CSS pixels. */
const BIG_COVER_WIDTH = 510;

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

for (const width of [...WIDTHS, 1440]) {
  test(`lines the Spotify player up with Jimi's bubble at ${width}px, full-size where it fits (FR 8.6)`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'The iPhone project has its own fixed screen size.');
    await page.setViewportSize({ width, height: 800 });
    await fakeSpotify(page);
    await fakeServer(page, { reply: songReply });
    await openChat(page);
    await sendMessage(page, 'Purple Haze');
    await page.getByRole('button', { name: 'Load Spotify player: Purple Haze' }).click();

    const songRow = page.getByRole('listitem').filter({ has: page.locator('iframe') });
    const player = await page.getByTitle('Spotify player: Purple Haze').boundingBox();
    const bubble = await songRow.locator('p').boundingBox();
    const row = await songRow.boundingBox();
    if (!player || !bubble || !row) throw new Error('The song reply is not on screen.');
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(sideways).toBe(false);

    expect(Math.abs(player.x - bubble.x)).toBeLessThanOrEqual(1);
    expect(player.x + player.width).toBeLessThanOrEqual(row.x + row.width + 1);
    // The space from the bubble's left edge to the row's right edge.
    const room = row.x + row.width - bubble.x;
    if (room >= BIG_COVER_WIDTH) {
      expect(player.width).toBeGreaterThanOrEqual(BIG_COVER_WIDTH);
    } else {
      expect(player.width).toBeLessThan(BIG_COVER_WIDTH); // Spotify's smaller cover.
    }
  });
}
