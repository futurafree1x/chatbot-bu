/**
 * @file End-to-end tests of the chat: what a user sees and can do, in a real browser.
 * Test names carry the requirement IDs they check (docs/System Requirements.md).
 */
import { expect, test, type Page } from '@playwright/test';
import {
  GREETING,
  START,
  SUGGESTIONS,
  TOUR_INTRO,
  FIRE_GIF,
  fakeGiphy,
  gifReply,
  fakeServer,
  fakeSpotify,
  openChat,
  sendMessage,
  songReply,
} from './support/fakeServer.ts';

const log = (page: Page) => page.getByRole('log', { name: 'Messages' });
const box = (page: Page) => page.getByRole('textbox', { name: 'Message to Jimi' });
const sendButton = (page: Page) => page.getByRole('button', { name: 'Send' });

test('shows "Jimi is typing", then his greeting (FR 4.1, FR 4.3)', async ({ page }) => {
  await fakeServer(page);
  await page.goto('/');
  await expect(log(page).getByText('Jimi is typing')).toBeVisible();
  await expect(log(page).getByText(GREETING)).toBeVisible();
  await expect(log(page).getByText('Jimi is typing')).toBeHidden();
});

test('sends with Enter and with the Send button, and Jimi replies (FR 1.4, FR 4.2)', async ({
  page,
}) => {
  await fakeServer(page);
  await openChat(page);

  await sendMessage(page, 'Where did you grow up?');
  await expect(log(page)).toContainText('You: Where did you grow up?');
  await expect(log(page)).toContainText('Jimi: You said: Where did you grow up?');

  await box(page).fill('What guitar do you play?');
  await sendButton(page).click();
  await expect(log(page)).toContainText('You: What guitar do you play?');
  await expect(log(page)).toContainText('Jimi: You said: What guitar do you play?');
  await expect(box(page)).toHaveValue('');
});

test('blocks empty and over-long messages, and counts the characters left (FR 1.1–1.3)', async ({
  page,
}) => {
  const server = await fakeServer(page);
  await openChat(page);

  await expect(sendButton(page)).toBeDisabled();
  await box(page).fill('    ');
  await expect(sendButton(page)).toBeDisabled();

  await box(page).fill('a'.repeat(100));
  await expect(sendButton(page)).toBeEnabled();
  await expect(box(page)).toHaveAccessibleDescription('0 characters left');

  await box(page).pressSequentially('bc');
  await expect(box(page)).toHaveAccessibleDescription('2 characters over the limit');
  await expect(box(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(sendButton(page)).toBeDisabled();
  await box(page).press('Enter');
  expect(server.sent).toHaveLength(0);
});

test('lets the user type, but not send, while Jimi is typing (FR 6.2)', async ({ page }) => {
  const server = await fakeServer(page, { replyDelayMs: 2_000 });
  await openChat(page);

  await box(page).fill('First question');
  await box(page).press('Enter');
  await expect(log(page).getByText('Jimi is typing')).toBeVisible();

  await box(page).fill('Second question');
  await expect(box(page)).toHaveValue('Second question');
  await expect(sendButton(page)).toBeDisabled();
  await box(page).press('Enter');

  await expect(log(page)).toContainText('You said: First question');
  expect(server.sent.map((m) => m.message)).toEqual(['First question']);
  await expect(sendButton(page)).toBeEnabled();
});

test('sends the intents discussed so far with each message (FR 5.6)', async ({ page }) => {
  const intents = ['ask-about-childhood', null, 'ask-about-woodstock'];
  const server = await fakeServer(page, {
    reply: (_message, i) => ({ reply: `Answer ${i}`, intentId: intents[i] ?? null, areaId: null }),
  });
  await openChat(page);

  for (const question of ['Childhood?', 'Weather?', 'Woodstock?', 'More?']) {
    await sendMessage(page, question);
  }
  expect(server.sent.map((m) => m.discussedIntentIds)).toEqual([
    [],
    ['ask-about-childhood'],
    ['ask-about-childhood'],
    ['ask-about-childhood', 'ask-about-woodstock'],
  ]);
});

test('stamps every message with the hh:mm time (FR 4.9)', async ({ page }) => {
  // 14:05 in London (GMT in December).
  await page.clock.setFixedTime(new Date('2026-12-07T14:05:00Z'));
  await fakeServer(page);
  await openChat(page);
  await sendMessage(page, 'What time is it?');

  await expect(log(page).locator('time')).toHaveText(['14:05', '14:05', '14:05']);
});

test('shows typed HTML as plain text and never runs it (NFR-13)', async ({ page }) => {
  await fakeServer(page);
  await openChat(page);
  const attack = '<img src=x onerror="window.hacked=1"><b>bold</b>';
  await sendMessage(page, attack);

  await expect(log(page)).toContainText(`You: ${attack}`);
  await expect(log(page).locator('b, img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as { hacked?: number }).hacked)).toBeUndefined();
});

test('starts a fresh conversation when the page is refreshed (FR 4.5)', async ({ page }) => {
  await fakeServer(page);
  await openChat(page);
  await sendMessage(page, 'Remember me?');

  await page.reload();
  await expect(log(page).getByText(GREETING)).toBeVisible();
  await expect(log(page)).not.toContainText('Remember me?');
});

test('keeps a half-written message across a visit to another page (FR 1.7)', async ({ page }) => {
  await fakeServer(page);
  await openChat(page);
  await box(page).fill('Where did');

  await page.getByRole('button', { name: 'Talk to Jimi Hendrix' }).click();
  await page.getByRole('link', { name: 'Sources' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sources' })).toBeVisible();

  await page.getByRole('button', { name: 'Sources' }).click();
  await page.getByRole('link', { name: 'Talk to Jimi Hendrix' }).click();
  await expect(box(page)).toHaveValue('Where did');
});

test('keeps the newest message in view as the conversation grows (FR 4.4)', async ({ page }) => {
  // Long replies, so a few exchanges fill the panel on every screen size.
  const story = 'Man, let me tell you all about it. '.repeat(8);
  await fakeServer(page, {
    reply: (message) =>
      message === 'Purple Haze'
        ? songReply(message)
        : { reply: story, intentId: null, areaId: null },
  });
  await openChat(page);

  for (let i = 1; i <= 4; i++) await sendMessage(page, `Question ${i}`);
  await expect(log(page).getByRole('listitem').last()).toBeInViewport();
  await expect(log(page).getByText(GREETING)).not.toBeInViewport();

  // A reply with a song player too: Safari lays one out in two passes, which once left the
  // conversation stopped short of it on iPhones.
  await sendMessage(page, 'Purple Haze');
  await expect(log(page).getByRole('listitem').last()).toBeInViewport({ ratio: 1 });
});

/** Jimi's status dot on the header avatar (FR 4.10). */
const statusDot = (page: Page) => page.getByRole('banner').getByRole('status').getByRole('button');

/**
 * Whether the dot's "Online"/"Offline" label is open, as the user sees it. The label is hidden
 * by clipping, not removed, so this checks what is on screen a quarter of the way along the
 * label's box: the label when it is open, the avatar under it when it is just a dot. (Hit
 * testing follows the clipping, so it sees what the user sees.)
 * @param page The test's page.
 */
const labelOpen = (page: Page) =>
  page
    .getByRole('banner')
    .getByRole('status')
    .evaluate((box) => {
      const { left, top, width, height } = box.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 4, top + height / 2);
      return hit !== null && box.contains(hit);
    });

test('shows Jimi offline until his greeting has loaded, then online (FR 4.10)', async ({
  page,
}) => {
  await fakeServer(page);
  // Hold the greeting back until the test lets it through.
  let releaseStart!: () => void;
  const startHeld = new Promise<void>((resolve) => (releaseStart = resolve));
  await page.route('**/api/start', async (route) => {
    await startHeld;
    await route.fulfill({ json: START });
  });

  await page.goto('/');
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is offline');
  // At rest it is just a dot.
  expect(await labelOpen(page)).toBe(false);

  releaseStart();
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is online');
  // The change opens the label for 2 s, then it shrinks back to a dot.
  await expect.poll(() => labelOpen(page)).toBe(true);
  await expect.poll(() => labelOpen(page)).toBe(false);

  // Tapping or clicking the dot opens the label again.
  await statusDot(page).click();
  await expect.poll(() => labelOpen(page)).toBe(true);
});

test('keeps Jimi offline if his greeting fails to load (FR 4.10)', async ({ page }) => {
  await fakeServer(page);
  await page.route('**/api/start', (route) =>
    route.fulfill({ status: 500, json: { error: { code: 'internal', message: 'Test failure' } } }),
  );

  const failed = page.waitForResponse('**/api/start');
  await page.goto('/');
  await failed;
  // "Jimi is typing" goes once the app has given up on the greeting.
  await expect(log(page).getByText('Jimi is typing')).toBeHidden();
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is offline');
});

test('opens the status label on hover, centred on the avatar, and closes it 1 s after (FR 4.10)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones have no hover.');
  await fakeServer(page);
  await openChat(page);
  await expect.poll(() => labelOpen(page)).toBe(false);

  await statusDot(page).hover();
  await expect.poll(() => labelOpen(page)).toBe(true);

  // The label sticks out the same amount on both sides of the avatar.
  const avatar = await page.getByRole('banner').locator('img').boundingBox();
  const label = await page.getByRole('banner').getByRole('status').boundingBox();
  const leftOverhang = avatar!.x - label!.x;
  const rightOverhang = label!.x + label!.width - (avatar!.x + avatar!.width);
  expect(leftOverhang).toBeGreaterThan(0);
  expect(Math.abs(leftOverhang - rightOverhang)).toBeLessThanOrEqual(1);

  // Moving the mouse off keeps it open a moment, then it closes. It closes 1 s after the mouse
  // leaves; a busy machine can make that later, never sooner, so only the lower bound is tight.
  await page.mouse.move(600, 500);
  const leftAt = Date.now();
  expect(await labelOpen(page)).toBe(true);
  await expect.poll(() => labelOpen(page), { timeout: 5_000 }).toBe(false);
  expect(Date.now() - leftAt).toBeGreaterThanOrEqual(900);
});

test('loads Spotify players only after the user agrees to cookies (FR 8.6, FR 8.7)', async ({
  page,
}) => {
  const spotifyRequests = await fakeSpotify(page);
  await fakeServer(page, { reply: songReply });
  await openChat(page);

  await sendMessage(page, 'Purple Haze');
  const load = page.getByRole('button', { name: 'Load Spotify player: Purple Haze' });
  await expect(load).toBeVisible();
  // Nothing has been asked of Spotify, so it can't have set any cookies.
  expect(spotifyRequests).toEqual([]);

  await load.click();
  await expect(page.getByTitle('Spotify player: Purple Haze')).toBeVisible();
  await expect.poll(() => spotifyRequests.length).toBeGreaterThan(0);

  // Agreed once: the next song's player loads without asking again.
  await sendMessage(page, 'Purple Haze again');
  await expect(page.getByTitle('Spotify player: Purple Haze')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /Load Spotify player/ })).toHaveCount(0);
});

const retryButton = (page: Page) => page.getByRole('button', { name: 'Retry' });

test('shows an in-character notice when the greeting fails, and Retry loads it (FR 6.1)', async ({
  page,
}) => {
  let startFails = true;
  await fakeServer(page, { startFails: () => startFails });
  await page.goto('/');

  await expect(retryButton(page)).toBeVisible();
  await expect(log(page)).toContainText(/Jimi: .*Retry/);
  await expect(sendButton(page)).toBeDisabled();
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is offline');

  startFails = false;
  await retryButton(page).click();
  await expect(log(page).getByText('Jimi is typing')).toBeVisible();
  await expect(log(page).getByText(GREETING)).toBeVisible();
  await expect(retryButton(page)).toHaveCount(0);
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is online');
});

test('puts a message that got no reply back in the box, and Retry sends it (FR 6.1)', async ({
  page,
}) => {
  const server = await fakeServer(page, { failMessages: 1 });
  await openChat(page);

  await box(page).fill('Where did you grow up?');
  await box(page).press('Enter');
  await expect(retryButton(page)).toBeVisible();
  await expect(log(page)).not.toContainText('You: Where did you grow up?');
  await expect(log(page)).toContainText('back in the box');
  await expect(box(page)).toHaveValue('Where did you grow up?');
  await expect(sendButton(page)).toBeDisabled();
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is offline');

  // Retry sends what is in the box, so the user can change it first.
  await box(page).fill('Where did you grow up, man?');
  await retryButton(page).click();
  await expect(log(page)).toContainText('You: Where did you grow up, man?');
  await expect(log(page)).toContainText('Jimi: You said: Where did you grow up, man?');
  await expect(retryButton(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue('');
  await expect(statusDot(page)).toHaveAccessibleName('Jimi is online');
  expect(server.sent.map((m) => m.message)).toEqual([
    'Where did you grow up?',
    'Where did you grow up, man?',
  ]);
});

test('gives up on a reply after 5 seconds and offers Retry (FR 6.1)', async ({ page }) => {
  await fakeServer(page, { failMessages: 1, failure: 'no-answer' });
  await openChat(page);

  await box(page).fill('Are you there?');
  const sentAt = Date.now();
  await box(page).press('Enter');
  await expect(log(page).getByText('Jimi is typing')).toBeVisible();
  await expect(retryButton(page)).toBeVisible();
  expect(Date.now() - sentAt).toBeGreaterThanOrEqual(4_900);
  await expect(log(page).getByText('Jimi is typing')).toBeHidden();

  // Enter in the box retries too.
  await box(page).press('Enter');
  await expect(log(page)).toContainText('Jimi: You said: Are you there?');
});

/** The placeholder or suggestion drawn over the empty message box (FR 1.5). */
const boxHint = (page: Page) =>
  page
    .locator('form')
    .filter({ has: box(page) })
    .locator('[aria-hidden="true"]')
    .first();
const PLACEHOLDER = 'Message @jimi_hendrix42...';

test('the empty box turns into a suggestion after 7.5 s, and Tab puts it in (FR 1.5, FR 1.6)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones have no Tab key; see the next test.');
  await page.clock.install();
  const server = await fakeServer(page);
  await openChat(page);
  await expect(boxHint(page)).toHaveText(PLACEHOLDER);

  await page.clock.fastForward(7_500);
  const pool = SUGGESTIONS.suggestions.map((s) => s.text);
  await expect(boxHint(page)).not.toHaveText(PLACEHOLDER);
  const suggestion = (await boxHint(page).textContent())!;
  expect(pool).toContain(suggestion);

  await box(page).focus();
  await page.keyboard.press('Tab');
  await expect(box(page)).toHaveValue(suggestion);
  await expect(box(page)).toBeFocused();
  expect(server.sent).toEqual([]);

  // The user can change it before sending; then the box starts again from the placeholder.
  await box(page).press('End');
  await box(page).pressSequentially(' Really?');
  await box(page).press('Enter');
  await expect(log(page)).toContainText(`You: ${suggestion} Really?`);
  await expect(boxHint(page)).toHaveText(PLACEHOLDER);
});

test('the "+" after the suggestion puts it in, on computers and touch screens (FR 1.6)', async ({
  page,
  isMobile,
}) => {
  await page.clock.install();
  await fakeServer(page);
  await openChat(page);
  await page.clock.fastForward(7_500);

  const use = page.getByRole('button', { name: /^Use suggestion: / });
  await expect(use).toBeVisible();
  const suggestion = (await use.getAttribute('aria-label'))!.replace('Use suggestion: ', '');
  if (isMobile) {
    await use.tap();
  } else {
    await use.click();
    // With a mouse, the focus goes to the box, so Enter sends it.
    await expect(box(page)).toBeFocused();
  }
  await expect(box(page)).toHaveValue(suggestion);
});

test('keeps the usual placeholder when the suggestions cannot be loaded (FR 1.5)', async ({
  page,
}) => {
  await page.clock.install();
  await fakeServer(page, { suggestionsFail: true });
  await openChat(page);
  await page.clock.fastForward(7_500);
  await expect(boxHint(page)).toHaveText(PLACEHOLDER);
  await expect(retryButton(page)).toHaveCount(0);
});

test('shows an emoji and a GIF as parts of the reply, GIPHY only after consent (FR 8.4, FR 8.5)', async ({
  page,
}) => {
  const giphyRequests = await fakeGiphy(page);
  // The second reply brings a different GIF; the third brings the first one again.
  const WAH_GIF = { id: 'PhNGmHhYe02HZ9S0TC', alt: 'A wah pedal', width: 480, height: 270 };
  await fakeServer(page, {
    reply: (message, i) => (i === 1 ? { ...gifReply(message), gif: WAH_GIF } : gifReply(message)),
  });
  await openChat(page);
  await sendMessage(page, 'Monterey');

  const reply = log(page).getByRole('listitem').last();
  await expect(reply).toContainText('Jimi: You asked about: Monterey');
  await expect(reply.getByText('🔥')).toBeVisible();
  // One time, under the last part: the emoji, which comes after the GIF.
  await expect(reply.locator('time')).toHaveCount(1);

  const load = reply.getByRole('button', { name: `Load GIF: ${FIRE_GIF.alt}` });
  await expect(load).toBeVisible();
  expect(giphyRequests).toEqual([]);

  await load.click();
  await expect(reply.getByTitle(`GIF: ${FIRE_GIF.alt}`)).toBeVisible();
  const pause = reply.getByRole('button', { name: `Pause GIF: ${FIRE_GIF.alt}` });
  await expect(pause).toBeFocused();
  expect(giphyRequests.some((url) => url.includes(`/embed/${FIRE_GIF.id}`))).toBe(true);

  // Pausing swaps GIPHY's player for its still first frame; playing brings it back.
  await pause.click();
  await expect(reply.getByRole('img', { name: FIRE_GIF.alt })).toBeVisible();
  await expect(reply.locator('iframe')).toHaveCount(0);
  await reply.getByRole('button', { name: `Play GIF: ${FIRE_GIF.alt}` }).click();
  await expect(reply.getByTitle(`GIF: ${FIRE_GIF.alt}`)).toBeVisible();

  // Agreed once: the next, different GIF loads straight away.
  await sendMessage(page, 'Wah');
  await expect(log(page).getByTitle(`GIF: ${WAH_GIF.alt}`)).toBeVisible();

  // A GIF that was already shown isn't shown again; the reply's text still is.
  await sendMessage(page, 'Monterey again');
  await expect(log(page)).toContainText('You asked about: Monterey again');
  await expect(log(page).getByTitle(`GIF: ${FIRE_GIF.alt}`)).toHaveCount(1);
});

/** The tour poster (FR 7.2). */
const poster = (page: Page) =>
  page.getByRole('complementary', { name: 'Jimi Hendrix: the Talk Tour' });
const AREA_IDS = ['life-story', 'famous-gigs', 'guitars-technique', 'music-albums'];
const CLOSING = 'That was the whole show, friend. Thanks for coming. (test closing)';

test('the tour poster beside the chat lights each topic, then Jimi closes (FR 7.2, FR 7.3)', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones have the poster as a page; see the next test.');
  await fakeServer(page, {
    reply: (message, i) => ({
      reply: `You asked: ${message}`,
      intentId: `intent-${i}`,
      areaId: AREA_IDS[i] ?? null,
      ...(i === 3 ? { closing: CLOSING } : {}),
    }),
  });
  await openChat(page);
  await expect(poster(page)).toBeVisible();
  await expect(poster(page).getByRole('button', { name: /explored$/ })).toHaveCount(0);

  // Picking a topic puts its suggested question in the box, ready to send.
  await poster(page)
    .getByRole('button', { name: /^Famous gigs/ })
    .click();
  await expect(box(page)).toHaveValue('What was Woodstock like?');
  await expect(box(page)).toBeFocused();

  for (const question of ['one', 'two', 'three']) await sendMessage(page, question);
  await expect(poster(page).getByRole('button', { name: /, explored$/ })).toHaveCount(3);

  // The last topic: the reply, then Jimi typing again, then the closing as its own message.
  await box(page).fill('four');
  await box(page).press('Enter');
  await expect(log(page)).toContainText('You asked: four');
  await expect(log(page).getByText(CLOSING)).toBeVisible();
  await expect(poster(page).getByRole('button', { name: /, explored$/ })).toHaveCount(4);
  await expect(poster(page).getByRole('status')).toHaveText('All 4 topics explored.');
});

test('changing pages keeps the conversation, and Back returns to the chat (FR 4.8, FR 1.7)', async ({
  page,
}) => {
  await fakeServer(page);
  await openChat(page);
  await sendMessage(page, 'Hello Jimi');
  await expect(log(page)).toContainText('You said: Hello Jimi');
  // Marks this page load: a reload would lose it.
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await page.getByRole('button', { name: 'Talk to Jimi Hendrix' }).click();
  await page.getByRole('link', { name: 'Sources' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sources' })).toBeVisible();
  expect(page.url()).toMatch(/#\/sources$/);

  await page.goBack();
  await expect(log(page)).toContainText('You said: Hello Jimi');
  expect(page.url()).not.toMatch(/sources/);
  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
});

test('the Sources page lists the references in APA, with italic titles and links (FR 4.8, NFR-21)', async ({
  page,
}) => {
  await fakeServer(page);
  await openChat(page);
  await page.getByRole('button', { name: 'Talk to Jimi Hendrix' }).click();
  await page.getByRole('link', { name: 'Sources' }).click();

  const references = page.getByRole('list', { name: 'References' }).getByRole('listitem');
  await expect(references).toHaveCount(2);
  await expect(references.first()).toContainText(
    'Blank on Blank. (2014, August 26). Jimi Hendrix on the Experience [Video]. YouTube.',
  );
  await expect(references.first().locator('i')).toHaveText('Jimi Hendrix on the Experience');
  await expect(references.nth(1).getByRole('link')).toHaveAttribute('target', '_blank');
  // A long web address wraps rather than making the page scroll sideways (NFR-4).
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflows).toBe(false);
});

test('after the greeting, Jimi says where the tour poster is, in words for the screen (FR 7.2)', async ({
  page,
  isMobile,
}) => {
  await fakeServer(page, { withTourIntro: true });
  await page.goto('/');
  await expect(log(page).getByText(GREETING)).toBeVisible();
  const intro = isMobile ? TOUR_INTRO.narrow : TOUR_INTRO.wide;
  const other = isMobile ? TOUR_INTRO.wide : TOUR_INTRO.narrow;
  await expect(log(page).getByText(intro)).toBeVisible();
  await expect(log(page).getByText(other)).toHaveCount(0);
  await expect(log(page).getByText('Jimi is typing')).toBeHidden();
});

test("narrow screens have the tour poster as 'The Talk Tour' page in the menu (FR 7.2)", async ({
  page,
  isMobile,
}) => {
  await fakeServer(page);
  await openChat(page);
  await page.getByRole('button', { name: 'Talk to Jimi Hendrix' }).click();
  const tourLink = page.getByRole('link', { name: 'The Talk Tour' });
  if (!isMobile) {
    // Wide screens show the poster beside the chat instead.
    await expect(tourLink).toBeHidden();
    return;
  }
  await tourLink.click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Talk Tour' })).toBeVisible();
  await poster(page)
    .getByRole('button', { name: /^Life story/ })
    .tap();
  // Back to the chat, with the question waiting in the box.
  await expect(box(page)).toHaveValue('Where were you born?');
});
