import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createMockApi } from './api/mockApi';
import type { ChatApi } from './api';
import { ApiError } from './api/chatApi';
import { createHttpApi } from './api/httpApi';
import { SUGGESTION_MS } from './hooks/useSuggestions';

/** No typing pause, so tests don't wait 1–3 s for each reply. */
const noDelay = () => 0;

/** Renders the app against the in-browser mock, with no simulated delay. */
function renderApp(api: ChatApi = createMockApi({ latencyMs: 0 })) {
  return render(<App api={api} typingDelay={noDelay} />);
}

/**
 * The mock API, but `start()` or `sendMessage()` waits until the test calls the matching
 * `release` function, so the test can look at the page while Jimi is typing.
 */
function heldApi() {
  const mock = createMockApi({ latencyMs: 0 });
  let releaseStart!: () => void;
  let releaseReply!: () => void;
  const startGate = new Promise<void>((resolve) => (releaseStart = resolve));
  const api: ChatApi = {
    ...mock,
    start: () => startGate.then(() => mock.start()),
    sendMessage: (request) =>
      new Promise<void>((resolve) => (releaseReply = resolve)).then(() =>
        mock.sendMessage(request),
      ),
  };
  return { api, releaseStart: () => releaseStart(), releaseReply: () => releaseReply() };
}

afterEach(() => {
  vi.useRealTimers();
  delete document.documentElement.dataset.theme;
  window.location.hash = '';
});

describe('App', () => {
  it('renders the page heading', () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Talk to Jimi Hendrix' })).toBeVisible();
  });

  it('has a header, a main area and a keyboard-scrollable conversation region (NFR-2, NFR-4)', () => {
    renderApp();
    expect(screen.getByRole('banner')).toBeVisible();
    expect(screen.getByRole('main')).toBeVisible();
    const conversation = screen.getByRole('region', { name: 'Conversation' });
    expect(screen.getByRole('main')).toContainElement(conversation);
    expect(conversation).toHaveAttribute('tabindex', '0');
  });

  it('moves the menu selection and the title to the page that was picked', async () => {
    renderApp();
    await userEvent.click(screen.getByRole('button', { name: 'Talk to Jimi Hendrix' }));
    await userEvent.click(screen.getByRole('link', { name: 'Sources' }));

    // The link opens the page itself, without the browser loading anything (see goToPage).
    expect(await screen.findByRole('heading', { level: 1, name: 'Sources' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Sources' }));
    expect(screen.getByRole('link', { name: 'Sources' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Talk to Jimi Hendrix' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('shows "Jimi is typing", then his greeting (FR 4.1, FR 4.3)', async () => {
    renderApp();
    const log = screen.getByRole('log', { name: 'Messages' });
    expect(log).toHaveTextContent(/Jimi is typing/);

    expect(await screen.findByText(/Hey, how's it going\? I'm Jimi\./)).toBeVisible();
    expect(log).not.toHaveTextContent(/Jimi is typing/);
  });

  it('shows Jimi offline until his greeting has loaded, then online (FR 4.10)', async () => {
    const { api, releaseStart } = heldApi();
    renderApp(api);
    expect(screen.getByRole('button', { name: 'Jimi is offline' })).toBeInTheDocument();

    releaseStart();
    expect(await screen.findByRole('button', { name: 'Jimi is online' })).toBeInTheDocument();
  });

  it('keeps Jimi offline if his greeting fails to load (FR 4.10)', async () => {
    const mock = createMockApi({ latencyMs: 0 });
    renderApp({ ...mock, start: () => Promise.reject(new Error('Test failure')) });
    const log = screen.getByRole('log', { name: 'Messages' });
    await waitFor(() => expect(log).not.toHaveTextContent(/Jimi is typing/));
    expect(screen.getByRole('button', { name: 'Jimi is offline' })).toBeInTheDocument();
  });

  it('shows an in-character notice when the greeting fails, and Retry loads it (FR 6.1)', async () => {
    const mock = createMockApi({ latencyMs: 0 });
    let fail = true;
    renderApp({
      ...mock,
      start: () => (fail ? Promise.reject(new ApiError('network', 'offline')) : mock.start()),
    });
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.getByRole('log', { name: 'Messages' })).toHaveTextContent(/^Jimi: .*Retry/);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();

    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByText(/Hey, how's it going/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Conversation' })).toHaveFocus();
    expect(await screen.findByRole('button', { name: 'Jimi is online' })).toBeInTheDocument();
  });

  it('puts a message that got no reply back in the box, and Retry sends it (FR 6.1, FR 4.10)', async () => {
    const mock = createMockApi({ latencyMs: 0 });
    let fail = true;
    renderApp({
      ...mock,
      sendMessage: (request) =>
        fail ? Promise.reject(new ApiError('timeout', 'too slow')) : mock.sendMessage(request),
    });
    await screen.findByRole('button', { name: 'Jimi is online' });
    const log = screen.getByRole('log', { name: 'Messages' });
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });
    const sendButton = screen.getByRole('button', { name: 'Send' });

    await userEvent.type(box, 'What guitar do you play?{Enter}');
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(log).not.toHaveTextContent('You: What guitar do you play?');
    expect(log).toHaveTextContent(/back in the box/);
    expect(box).toHaveValue('What guitar do you play?');
    expect(sendButton).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Jimi is offline' })).toBeInTheDocument();

    // Retry sends what is in the box, so it can't be used while the box is empty.
    await userEvent.clear(box);
    expect(retry).toBeDisabled();
    await userEvent.type(box, 'What guitar do you play, man?');
    expect(retry).toBeEnabled();
    expect(sendButton).toBeDisabled();

    fail = false;
    await userEvent.click(retry);
    expect(log).toHaveTextContent('You: What guitar do you play, man?');
    expect(box).toHaveValue('');
    expect(await screen.findByText(/Stratocaster flipped upside down/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Jimi is online' })).toBeInTheDocument();
  });

  it('retries with Enter in the box too (FR 6.1)', async () => {
    const mock = createMockApi({ latencyMs: 0 });
    let fail = true;
    renderApp({
      ...mock,
      sendMessage: (request) =>
        fail ? Promise.reject(new ApiError('network', 'offline')) : mock.sendMessage(request),
    });
    await screen.findByText(/Hey, how's it going/);
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });

    await userEvent.type(box, 'What guitar do you play?{Enter}');
    await screen.findByRole('button', { name: 'Retry' });
    fail = false;
    await userEvent.type(box, '{Enter}');
    expect(await screen.findByText(/Stratocaster flipped upside down/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('keeps a new message the user typed while waiting, rather than the failed one (FR 6.1)', async () => {
    const { api, releaseStart } = heldApi();
    let failReply!: () => void;
    renderApp({
      ...api,
      sendMessage: () =>
        new Promise((_, reject) => (failReply = () => reject(new ApiError('network', 'x')))),
    });
    releaseStart();
    await screen.findByText(/Hey, how's it going/);
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });

    await userEvent.type(box, 'First question{Enter}');
    await userEvent.type(box, 'Second question');
    failReply();
    await screen.findByRole('button', { name: 'Retry' });
    expect(box).toHaveValue('Second question');
  });

  it('stops suggesting a question once Jimi has answered its topic (FR 1.5)', async () => {
    // A fake clock that still moves on its own, so the app runs normally but the test can
    // skip through the 5-second turns of the suggestions.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp();
    await screen.findByText(/Hey, how's it going/);
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });

    // Asked in the user's own words: the mock answers it with the Woodstock intent.
    await user.type(box, 'Tell me about woodstock{Enter}');
    await screen.findByText(/Woodstock was something else/);

    // Go round every suggestion still in the queue: Woodstock's isn't among them.
    const seen = new Set<string>();
    for (let turn = 0; turn < 6; turn++) {
      await act(() => vi.advanceTimersByTimeAsync(SUGGESTION_MS));
      // Every other turn shows the placeholder, with no button.
      const use = screen.queryByRole('button', { name: /^Use suggestion/ });
      if (use) seen.add(use.getAttribute('aria-label')!);
    }
    expect(seen.size).toBe(3);
    expect([...seen].join()).not.toMatch(/Woodstock/);
  });

  it('puts a question from a topic picked on the tour poster page in the message box (FR 7.2)', async () => {
    renderApp();
    await screen.findByText(/Hey, how's it going/);
    window.location.hash = '#/tour';
    const topic = await screen.findByRole('button', { name: /^Famous gigs/ });
    await userEvent.click(topic);

    // Back on the chat, with the mock's Famous gigs suggestion in the box, not sent.
    const box = await screen.findByRole('textbox', { name: 'Message to Jimi' });
    expect(box).toHaveValue('What was Woodstock like?');
    expect(window.location.hash).toBe('#/');
  });

  it('keeps the conversation after a visit to the Sources page', async () => {
    renderApp();
    await screen.findByRole('log', { name: 'Messages' });

    await userEvent.click(screen.getByRole('button', { name: 'Talk to Jimi Hendrix' }));
    await userEvent.click(screen.getByRole('link', { name: 'Sources' }));
    await screen.findByRole('heading', { level: 1, name: 'Sources' });
    await userEvent.click(screen.getByRole('button', { name: 'Sources' }));
    await userEvent.click(screen.getByRole('link', { name: 'Talk to Jimi Hendrix' }));

    const log = await screen.findByRole('log', { name: 'Messages' });
    expect(log).toHaveTextContent(/Hey, how's it going/);
  });

  it('sends a message and shows Jimi typing, then his reply (FR 1.4, FR 4.3, FR 5.2)', async () => {
    const { api, releaseStart, releaseReply } = heldApi();
    renderApp(api);
    const log = screen.getByRole('log', { name: 'Messages' });
    releaseStart();
    await screen.findByText(/Hey, how's it going/);

    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });
    await userEvent.type(box, 'What guitar do you play?{Enter}');

    expect(log).toHaveTextContent('You: What guitar do you play?');
    expect(log).toHaveTextContent(/Jimi is typing/);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();

    releaseReply();
    expect(await screen.findByText(/Stratocaster flipped upside down/)).toBeVisible();
    expect(log).not.toHaveTextContent(/Jimi is typing/);
  });

  it('shows a song reply with a Spotify player that loads only after consent (FR 8.6, FR 8.7)', async () => {
    const trackId = '0wJoRiX5K5BxlqZTolB2LD';
    const src = `https://open.spotify.com/embed/track/${trackId}?utm_source=oembed`;
    const mock = createMockApi({ latencyMs: 0 });
    const http = createHttpApi({
      fetchFn: async () =>
        Response.json({
          reply: 'Purple Haze was our second British single.',
          intentId: 'purple-haze',
          areaId: 'music-albums',
          spotifyEmbed: { src, title: 'Purple Haze' },
        }),
    });
    renderApp({ ...mock, sendMessage: http.sendMessage });
    await screen.findByText(/Hey, how's it going/);
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });

    await userEvent.type(box, 'Purple Haze{Enter}');
    const load = await screen.findByRole('button', { name: 'Load Spotify player: Purple Haze' });
    expect(screen.getByText('Purple Haze was our second British single.')).toBeVisible();
    // No player (so no request to Spotify) until the user agrees.
    expect(screen.queryByTitle(/Spotify player/)).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Open on Spotify: Purple Haze (opens in a new tab)' }),
    ).toHaveAttribute('href', `https://open.spotify.com/track/${trackId}`);

    await userEvent.click(load);
    const player = screen.getByTitle('Spotify player: Purple Haze');
    expect(player.tagName).toBe('IFRAME');
    expect(player).toHaveAttribute('src', src);
    expect(player).toHaveFocus();

    // The answer is remembered: the next song's player loads straight away.
    await userEvent.type(box, 'Purple Haze again{Enter}');
    await waitFor(() =>
      expect(screen.getAllByTitle('Spotify player: Purple Haze')).toHaveLength(2),
    );
    expect(screen.queryByRole('button', { name: /Load Spotify player/ })).toBeNull();
  });

  it('lets the user type, but not send, while Jimi is typing (FR 6.2)', async () => {
    const { api, releaseStart } = heldApi();
    renderApp(api);
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });
    const sendButton = screen.getByRole('button', { name: 'Send' });

    // Jimi is still typing his greeting.
    await userEvent.type(box, 'Hello{Enter}');
    expect(box).toHaveValue('Hello');
    expect(sendButton).toBeDisabled();

    releaseStart();
    await screen.findByText(/Hey, how's it going/);
    expect(sendButton).toBeEnabled();
    await userEvent.type(box, '{Enter}');
    expect(screen.getByRole('log', { name: 'Messages' })).toHaveTextContent('You: Hello');
  });

  it('keeps a half-written message across a visit to the Sources page (FR 1.7)', async () => {
    renderApp();
    await userEvent.type(screen.getByRole('textbox', { name: 'Message to Jimi' }), 'Where did');

    await userEvent.click(screen.getByRole('button', { name: 'Talk to Jimi Hendrix' }));
    await userEvent.click(screen.getByRole('link', { name: 'Sources' }));
    await screen.findByRole('heading', { level: 1, name: 'Sources' });
    expect(screen.queryByRole('textbox', { name: 'Message to Jimi' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Sources' }));
    await userEvent.click(screen.getByRole('link', { name: 'Talk to Jimi Hendrix' }));
    expect(await screen.findByRole('textbox', { name: 'Message to Jimi' })).toHaveValue(
      'Where did',
    );
  });

  it('switches the whole page theme from the toggle (FR 4.6)', async () => {
    renderApp();
    expect(document.documentElement.dataset.theme).toBe('light');

    await userEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
