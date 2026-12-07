/**
 * @file End-to-end tests of the chat: what a user sees and can do, in a real browser.
 * Test names carry the requirement IDs they check (docs/System Requirements.md).
 */
import { expect, test, type Page } from '@playwright/test';
import { GREETING, fakeServer, openChat, sendMessage } from './support/fakeServer.ts';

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
  await fakeServer(page, { reply: () => ({ reply: story, intentId: null, areaId: null }) });
  await openChat(page);

  for (let i = 1; i <= 4; i++) await sendMessage(page, `Question ${i}`);
  await expect(log(page).getByRole('listitem').last()).toBeInViewport();
  await expect(log(page).getByText(GREETING)).not.toBeInViewport();
});
