import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage } from '../../types/chat';
import { MessageList } from './MessageList';

function message(id: string, author: ChatMessage['author'], text: string): ChatMessage {
  return { id, author, text, sentAt: new Date(2026, 10, 30, 14, Number(id)) };
}

const GREETING = message('1', 'jimi', 'Hey, I am Jimi');
const QUESTION = message('2', 'user', 'Tell me about Woodstock');
const ANSWER = message('3', 'jimi', 'Woodstock was something else');

describe('MessageList', () => {
  // jsdom doesn't implement scrollIntoView, so record the calls instead.
  const scrollIntoView = vi.fn();
  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    scrollIntoView.mockReset();
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  it('shows the messages in order, oldest first (FR 4.2)', () => {
    render(<MessageList messages={[GREETING, QUESTION, ANSWER]} />);
    // The scroll marker after the last message is aria-hidden, so it isn't listed here.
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

  it('scrolls the newest message into view when one is added (FR 4.4)', () => {
    const { rerender } = render(<MessageList messages={[GREETING]} />);
    scrollIntoView.mockClear();

    rerender(<MessageList messages={[GREETING, QUESTION]} />);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'end' }));
  });

  it('shows "Jimi is typing" after the last message, and scrolls to it (FR 4.3, FR 4.4)', () => {
    const { rerender } = render(<MessageList messages={[GREETING, QUESTION]} />);
    scrollIntoView.mockClear();

    rerender(<MessageList messages={[GREETING, QUESTION]} isTyping />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveTextContent(/^Jimi is typing/);
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it("doesn't scroll again when nothing new was added", () => {
    const { rerender } = render(<MessageList messages={[GREETING]} />);
    scrollIntoView.mockClear();
    rerender(<MessageList messages={[GREETING]} />);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
