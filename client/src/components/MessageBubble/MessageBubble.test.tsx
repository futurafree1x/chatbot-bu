import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../../types/chat';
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
    expect(time.parentElement).toBe(link.parentElement);
    expect(time.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no Spotify link on a reply without a player', () => {
    renderBubble({ author: 'jimi', text: 'Hey.' });
    expect(screen.queryByRole('link')).toBeNull();
  });
});
