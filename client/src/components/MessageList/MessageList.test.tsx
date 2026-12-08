import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '../../types/chat';
import { MessageList } from './MessageList';

function message(id: string, author: ChatMessage['author'], text: string): ChatMessage {
  return { id, author, text, sentAt: new Date(2026, 10, 30, 14, Number(id)) };
}

const GREETING = message('1', 'jimi', 'Hey, I am Jimi');
const QUESTION = message('2', 'user', 'Tell me about Woodstock');
const ANSWER = message('3', 'jimi', 'Woodstock was something else');

describe('MessageList', () => {
  it('shows the messages in order, oldest first (FR 4.2)', () => {
    render(<MessageList messages={[GREETING, QUESTION, ANSWER]} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Jimi: Hey, I am Jimi14:01',
      'You: Tell me about Woodstock14:02',
      'Jimi: Woodstock was something else14:03',
    ]);
  });

  it('is a polite live region, so screen readers read new messages (NFR-3)', () => {
    render(<MessageList messages={[GREETING]} />);
    const log = screen.getByRole('log', { name: 'Messages' });
    expect(log).toHaveAttribute('aria-live', 'polite');
    expect(log).toContainElement(screen.getByText('Hey, I am Jimi', { exact: false }));
  });

  it('shows "Jimi is typing" after the last message (FR 4.3)', () => {
    render(<MessageList messages={[GREETING, QUESTION]} isTyping />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveTextContent(/^Jimi is typing/);
  });

  it("shows Jimi's error notice with Retry last when a request failed (FR 6.1)", async () => {
    const onRetry = vi.fn();
    render(<MessageList messages={[GREETING]} error="reply" onRetry={onRetry} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveTextContent(/^Jimi: .*back in the box/);

    await userEvent.click(within(items[1]).getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('shows the typing indicator, not the notice, while a retry is on its way (FR 4.3, FR 6.1)', () => {
    render(<MessageList messages={[GREETING]} error="greeting" isTyping />);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.getByRole('list')).toHaveTextContent(/Jimi is typing/);
  });
});
