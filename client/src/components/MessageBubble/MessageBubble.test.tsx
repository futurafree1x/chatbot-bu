import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '../../types/chat';
import { GIF_PLAY_MS } from '../GiphyGif/GiphyGif';
import { GiphyConsentContext } from '../GiphyGif/giphyConsent';
import { MessageBubble } from './MessageBubble';

const AT_14_05 = new Date(2026, 10, 30, 14, 5);

function renderBubble(message: Partial<ChatMessage>) {
  const full: ChatMessage = {
    id: '1',
    author: 'jimi',
    text: 'Hello',
    sentAt: AT_14_05,
    ...message,
  };
  return render(
    <ul>
      <MessageBubble message={full} />
    </ul>,
  );
}

describe('MessageBubble', () => {
  it("shows Jimi's message with his avatar and says who is speaking (FR 4.2)", () => {
    const { container } = renderBubble({ author: 'jimi', text: 'Hey there' });
    expect(screen.getByRole('listitem')).toHaveTextContent('Jimi: Hey there');
    expect(container.querySelector('img')).not.toBeNull();
  });

  it("shows the user's message without an avatar (FR 4.2)", () => {
    const { container } = renderBubble({ author: 'user', text: 'Hi Jimi' });
    expect(screen.getByRole('listitem')).toHaveTextContent('You: Hi Jimi');
    expect(container.querySelector('img')).toBeNull();
  });

  it('shows the hh:mm time with a machine-readable timestamp (FR 4.9)', () => {
    renderBubble({});
    const time = screen.getByText('14:05');
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('dateTime', AT_14_05.toISOString());
  });

  it('shows typed HTML as literal text and never runs it (NFR-13)', () => {
    const payload = '<script>window.hacked = true</script><b>bold</b>';
    const { container } = renderBubble({ author: 'user', text: payload });
    expect(screen.getByText(payload, { exact: false })).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('puts the time on the left and "Open on Spotify" on the right under a song player (FR 8.6)', () => {
    renderBubble({
      author: 'jimi',
      text: 'Purple Haze was our second British single.',
      spotifyEmbed: {
        src: 'https://open.spotify.com/embed/track/0wJoRiX5K5BxlqZTolB2LD',
        title: 'Purple Haze',
      },
    });
    const time = screen.getByText('14:05');
    const link = screen.getByRole('link', { name: /^Open on Spotify: Purple Haze/ });
    // Same row, time first.
    expect(link.parentElement).toContainElement(time);
    expect(time.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no Spotify link on a reply without a player', () => {
    renderBubble({ author: 'jimi', text: 'Hey.' });
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('MessageBubble: emoji, pictures and GIFs (FR 8.4, FR 8.5, FR 8.10)', () => {
  const GIF = {
    id: '7g8qU5SESGzyE',
    alt: 'Jimi Hendrix setting his guitar on fire on stage',
    width: 322,
    height: 240,
  };

  /** Gives the bubble GIPHY consent that starts as `allowed` and can be given, like App. */
  function Consent({ allowed: initial, children }: { allowed: boolean; children: ReactNode }) {
    const [allowed, setAllowed] = useState(initial);
    const value = useMemo(() => ({ allowed, allow: () => setAllowed(true) }), [allowed]);
    return <GiphyConsentContext value={value}>{children}</GiphyConsentContext>;
  }

  function renderWithGif(allowed: boolean) {
    const message: ChatMessage = {
      id: '1',
      author: 'jimi',
      text: 'I set my guitar alight.',
      sentAt: AT_14_05,
      gif: GIF,
    };
    return render(
      <Consent allowed={allowed}>
        <ul>
          <MessageBubble message={message} />
        </ul>
      </Consent>,
    );
  }

  /** Pretends the user's device asks for less motion, or not. */
  function setReducedMotion(reduce: boolean) {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: reduce && query.includes('reduce') }) as MediaQueryList),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('shows an emoji on its own under the text, with the one time under it (FR 8.5)', () => {
    renderBubble({ text: 'Catch you later.', emoji: '🎶' });
    const emoji = screen.getByText('🎶');
    expect(emoji).not.toBe(screen.getByText('Catch you later.').closest('p'));
    const times = screen.getAllByText('14:05');
    expect(times).toHaveLength(1);
    expect(emoji.compareDocumentPosition(times[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows a picture with its alt text and its credit under the text (FR 8.10, NFR-22)', () => {
    renderBubble({
      image: {
        src: '/images/hendrix-strat.webp',
        alt: "Jimi's white Stratocaster",
        credits: [
          {
            author: 'Eden, Janine and Jim',
            source: 'https://www.flickr.com/photos/edenpictures/47847772491',
            licence: 'CC BY 2.0',
            licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
          },
          { author: 'US Army', source: 'https://example.org/patch', licence: 'Public domain' },
        ],
      },
    });
    const image = screen.getByRole('img', { name: "Jimi's white Stratocaster" });
    expect(image).toHaveAttribute('src', '/images/hendrix-strat.webp');

    const credit = screen.getByText(/^Image:/);
    expect(credit).toHaveTextContent(
      'Image: Eden, Janine and Jim, CC BY 2.0; US Army, Public domain',
    );
    expect(
      screen.getByRole('link', { name: 'Eden, Janine and Jim (opens in a new tab)' }),
    ).toHaveAttribute('href', 'https://www.flickr.com/photos/edenpictures/47847772491');
    expect(screen.getByRole('link', { name: 'CC BY 2.0 (opens in a new tab)' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by/2.0',
    );
    // Public domain has no licence page, so it isn't a link.
    expect(screen.queryByRole('link', { name: /Public domain/ })).toBeNull();
    // On one line under the picture: the time first (left), then the credit (right).
    const time = screen.getByText('14:05');
    expect(credit.parentElement).toContainElement(time);
    expect(time.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names a licence once for photos that share it', () => {
    const bySa = {
      licence: 'CC BY-SA 3.0',
      licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    };
    renderBubble({
      image: {
        src: '/images/flying-v-and-sg.webp',
        alt: 'Two guitars',
        credits: [
          { author: 'CasinoKat', source: 'https://example.org/a', ...bySa },
          { author: 'Sellenman', source: 'https://example.org/b', ...bySa },
        ],
      },
    });
    expect(screen.getByText(/^Image:/)).toHaveTextContent(
      'Image: CasinoKat, Sellenman, CC BY-SA 3.0',
    );
    expect(screen.getAllByRole('link', { name: /^CC BY-SA 3\.0/ })).toHaveLength(1);
  });

  it('shows a placeholder, not GIPHY, until the user agrees to its cookies (FR 8.4)', () => {
    const { container } = renderWithGif(false);
    expect(screen.getByText(`GIF: ${GIF.alt}`)).toBeVisible();
    expect(screen.getByRole('button', { name: `Load GIF: ${GIF.alt}` })).toBeVisible();
    // Nothing from GIPHY is on the page: no player, no still picture, no pause button.
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('img[src*="giphy"]')).toBeNull();
    expect(screen.queryByRole('button', { name: /Pause GIF/ })).toBeNull();
    // "Powered by GIPHY" is a plain link to the GIF's page, so it is there from the start.
    expect(
      screen.getByRole('link', { name: /^Powered by GIPHY: view this GIF on GIPHY/ }),
    ).toHaveAttribute('href', `https://giphy.com/gifs/${GIF.id}`);
  });

  it("loads GIPHY's player once agreed, and moves focus to the pause button", async () => {
    setReducedMotion(false);
    renderWithGif(false);
    await userEvent.click(screen.getByRole('button', { name: `Load GIF: ${GIF.alt}` }));
    const player = screen.getByTitle(`GIF: ${GIF.alt}`);
    expect(player.tagName).toBe('IFRAME');
    expect(player).toHaveAttribute('src', `https://giphy.com/embed/${GIF.id}`);
    expect(screen.getByRole('button', { name: `Pause GIF: ${GIF.alt}` })).toHaveFocus();
  });

  it('pauses by swapping the player for the still first frame, and plays again (WCAG SC 2.2.2)', async () => {
    setReducedMotion(false);
    const { container } = renderWithGif(true);
    await userEvent.click(screen.getByRole('button', { name: `Pause GIF: ${GIF.alt}` }));
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('img', { name: GIF.alt })).toHaveAttribute(
      'src',
      `https://media.giphy.com/media/${GIF.id}/giphy_s.gif`,
    );

    await userEvent.click(screen.getByRole('button', { name: `Play GIF: ${GIF.alt}` }));
    expect(screen.getByTitle(`GIF: ${GIF.alt}`).tagName).toBe('IFRAME');
  });

  it('starts paused when the user asks for less motion (FR 8.4, NFR-5)', () => {
    setReducedMotion(true);
    const { container } = renderWithGif(true);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('button', { name: `Play GIF: ${GIF.alt}` })).toBeVisible();
  });

  it('puts the time, then the pause button, on the left and "Powered by GIPHY" on the right', () => {
    setReducedMotion(false);
    renderWithGif(true);
    const time = screen.getByText('14:05');
    const pause = screen.getByRole('button', { name: /Pause GIF/ });
    const link = screen.getByRole('link', { name: /^Powered by GIPHY/ });
    expect(link.parentElement).toContainElement(time);
    expect(time.compareDocumentPosition(pause) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pause.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByText('14:05')).toHaveLength(1);
  });

  it('pauses a playing GIF by itself after 10 seconds, and again after each play (FR 8.4)', async () => {
    setReducedMotion(false);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithGif(true);
    expect(GIF_PLAY_MS).toBe(10_000);

    act(() => vi.advanceTimersByTime(GIF_PLAY_MS - 100));
    expect(screen.getByRole('button', { name: /^Pause GIF/ })).toBeVisible();
    act(() => vi.advanceTimersByTime(100));
    await user.click(screen.getByRole('button', { name: /^Play GIF/ }));

    act(() => vi.advanceTimersByTime(GIF_PLAY_MS));
    expect(screen.getByRole('button', { name: /^Play GIF/ })).toBeVisible();
  });

  it('puts the time under a last emoji in the same column, so they can be centred together', () => {
    renderBubble({ text: 'Catch you later.', emoji: '🎶' });
    expect(screen.getByText('🎶').parentElement).toContainElement(screen.getByText('14:05'));
  });

  it('puts the song player first, then the GIF, then the emoji, with the one time last', () => {
    render(
      <Consent allowed={false}>
        <ul>
          <MessageBubble
            message={{
              id: '1',
              author: 'jimi',
              text: 'I set my guitar alight at the end of Wild Thing.',
              sentAt: AT_14_05,
              spotifyEmbed: {
                src: 'https://open.spotify.com/embed/track/0rVbm4oGriIeklEVUIE6ID',
                title: 'Wild Thing',
              },
              gif: GIF,
              emoji: '🔥',
            }}
          />
        </ul>
      </Consent>,
    );
    const parts = [
      screen.getByRole('button', { name: 'Load Spotify player: Wild Thing' }),
      screen.getByRole('button', { name: `Load GIF: ${GIF.alt}` }),
      screen.getByText('🔥'),
      screen.getByText('14:05'),
    ];
    for (let i = 1; i < parts.length; i++) {
      expect(
        parts[i - 1].compareDocumentPosition(parts[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(screen.getAllByText('14:05')).toHaveLength(1);
    // Both links stay, each under its own part.
    expect(screen.getByRole('link', { name: /^Open on Spotify/ })).toBeVisible();
    expect(screen.getByRole('link', { name: /^Powered by GIPHY/ })).toBeVisible();
  });
});
