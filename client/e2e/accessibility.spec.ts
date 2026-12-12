/**
 * @file Accessibility checks in a real browser: automatic WCAG 2.2 AA checks with axe in both
 * themes, keyboard-only use, and what screen readers are given (NFR-1, NFR-2, NFR-3).
 * axe finds roughly a third to a half of WCAG problems; the manual screen-reader and keyboard
 * walkthroughs the requirements list are still needed.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  fakeGiphy,
  fakeServer,
  fakeSpotify,
  gifReply,
  openChat,
  pictureReply,
  sendMessage,
  songReply,
} from './support/fakeServer.ts';

/** The WCAG levels the app targets: A and AA, up to WCAG 2.2. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Runs axe on the page and returns its problems in a short, readable form, so a failing test
 * says what is wrong and where.
 * @param page The test's page.
 */
async function axeProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  return violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target).join(', ')})`);
}

const box = (page: Page) => page.getByRole('textbox', { name: 'Message to Jimi' });

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('the chat has no problems axe can find (NFR-1, NFR-3)', async ({ page }) => {
      await fakeServer(page);
      await openChat(page);
      await sendMessage(page, 'What guitar do you play?');
      expect(await axeProblems(page)).toEqual([]);

      // The over-the-limit state: error colour on the count and the field (FR 1.1).
      await box(page).fill('a'.repeat(105));
      expect(await axeProblems(page)).toEqual([]);
    });

    test('a song reply and its Spotify placeholder have no problems axe can find (NFR-1, FR 8.7)', async ({
      page,
    }) => {
      await fakeSpotify(page);
      await fakeServer(page, { reply: songReply });
      await openChat(page);
      await sendMessage(page, 'Purple Haze');
      await expect(page.getByRole('button', { name: /Load Spotify player/ })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);
    });

    test('a reply with an emoji and a GIF has no problems axe can find (NFR-1, FR 8.4)', async ({
      page,
    }) => {
      await fakeGiphy(page);
      await fakeServer(page, { reply: gifReply });
      await openChat(page);
      await sendMessage(page, 'Monterey');
      await expect(page.getByRole('button', { name: /^Load GIF/ })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);

      await page.getByRole('button', { name: /^Load GIF/ }).click();
      await expect(page.getByRole('button', { name: /^Pause GIF/ })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);
    });

    test('a reply with a credited picture has no problems axe can find (NFR-1, FR 8.10)', async ({
      page,
    }) => {
      await fakeServer(page, { reply: pictureReply });
      await openChat(page);
      await sendMessage(page, 'Strat');
      await expect(page.getByRole('img', { name: /Stratocaster/ })).toBeVisible();
      await expect(page.getByRole('link', { name: /^Eden, Janine and Jim/ })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);
    });

    test('the tour poster has no problems axe can find (NFR-1, FR 7.2)', async ({
      page,
      isMobile,
    }) => {
      await fakeServer(page, {
        reply: (message) => ({ reply: message, intentId: 'birth', areaId: 'life-story' }),
      });
      await openChat(page);
      await sendMessage(page, 'Where were you born?');
      if (isMobile) await page.goto('/#/tour');
      await expect(page.getByRole('button', { name: 'Life story, explored' })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);
    });

    test("Jimi's error notice has no problems axe can find (NFR-1, FR 6.1)", async ({ page }) => {
      await fakeServer(page, { failMessages: 1 });
      await openChat(page);
      await box(page).fill('Hello?');
      await box(page).press('Enter');
      await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);
    });

    test('the open menu and the Sources page have no problems axe can find (NFR-1)', async ({
      page,
    }) => {
      await fakeServer(page);
      await openChat(page);
      await page.getByRole('button', { name: 'Talk to Jimi Hendrix' }).click();
      expect(await axeProblems(page)).toEqual([]);

      await page.getByRole('link', { name: 'Sources' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Sources' })).toBeVisible();
      // The references, so axe checks the page as it looks once loaded (FR 4.8).
      await expect(page.getByRole('list', { name: 'References' })).toBeVisible();
      expect(await axeProblems(page)).toEqual([]);
    });
  });
}

test('every control can be reached and used with the keyboard alone (NFR-2)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones have no Tab key.');
  await fakeServer(page);
  await openChat(page);

  // Tab through the page from the top until the message box, noting each stop. Send is
  // skipped while the box is empty, because it is disabled.
  const stops: string[] = [];
  for (
    let i = 0;
    i < 10 && !(await box(page).evaluate((el) => el === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
    stops.push(
      await page.evaluate(() => {
        // Its accessible name: aria-label, else its <label>, else its text.
        const el = document.activeElement as HTMLElement & {
          labels?: NodeListOf<HTMLLabelElement>;
        };
        return (
          el.getAttribute('aria-label') ??
          el.labels?.[0]?.textContent?.trim() ??
          el.textContent?.trim()
        );
      }),
    );
  }
  expect(stops).toEqual([
    'Jimi is online',
    'Talk to Jimi Hendrix',
    'Dark theme',
    'Conversation',
    'Message to Jimi',
  ]);

  // A visible focus ring on keyboard focus (WCAG SC 2.4.7).
  await page.keyboard.press('Shift+Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe('none');

  // Type and send without a mouse; then the theme switch works from the keyboard too.
  await page.keyboard.press('Tab');
  await page.keyboard.type('Hello Jimi');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Send' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('log', { name: 'Messages' })).toContainText('You: Hello Jimi');

  await page.getByRole('switch', { name: 'Dark theme' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('switch', { name: 'Dark theme' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('screen readers get a live message log and a labelled message box (NFR-3)', async ({
  page,
}) => {
  await fakeServer(page);
  await openChat(page);
  const messages = page.getByRole('log', { name: 'Messages' });
  await expect(messages).toHaveAttribute('aria-live', 'polite');
  await expect(box(page)).toHaveAccessibleDescription('100 characters left');

  await sendMessage(page, 'Tell me about Woodstock');
  await expect(messages).toContainText('Jimi: You said: Tell me about Woodstock');
});
