import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChatInput } from './ChatInput';

function renderInput(
  props: { canSend?: boolean; sendButtonBlocked?: boolean; draft?: string } = {},
) {
  const onSend = vi.fn();
  const onDraftChange = vi.fn();
  render(<ChatInput onSend={onSend} onDraftChange={onDraftChange} {...props} />);
  return {
    onSend,
    onDraftChange,
    box: screen.getByRole('textbox', { name: 'Message to Jimi' }),
    sendButton: screen.getByRole('button', { name: 'Send' }),
  };
}

describe('ChatInput', () => {
  it('sends the trimmed message with Enter, then clears the box and keeps the focus (FR 1.4)', async () => {
    const { onSend, box } = renderInput();
    await userEvent.type(box, '  Where did you grow up?  {Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Where did you grow up?');
    expect(box).toHaveValue('');
    expect(box).toHaveFocus();
  });

  it('sends with the Send button (FR 1.4)', async () => {
    const { onSend, box, sendButton } = renderInput();
    await userEvent.type(box, 'Hello');
    await userEvent.click(sendButton);
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Hello');
    expect(box).toHaveValue('');
    expect(box).toHaveFocus();
  });

  it("doesn't reopen a phone keyboard that was put away when Send is tapped", async () => {
    const { onSend, box, sendButton } = renderInput();
    await userEvent.type(box, 'Hello');
    box.blur(); // the keyboard was put away
    await userEvent.pointer({ keys: '[TouchA]', target: sendButton });
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Hello');
    expect(box).not.toHaveFocus();
  });

  it('keeps the focus in the box when Send is tapped while typing', async () => {
    const { box, sendButton } = renderInput();
    await userEvent.type(box, 'Hello');
    await userEvent.pointer({ keys: '[TouchA]', target: sendButton });
    expect(box).toHaveFocus();
  });

  it('starts from the saved draft and reports every change, so nothing typed is lost (FR 1.7)', async () => {
    const { box, onDraftChange } = renderInput({ draft: 'Where did' });
    expect(box).toHaveValue('Where did');
    expect(box).toHaveAccessibleDescription('91 characters left');

    await userEvent.type(box, ' you grow up?');
    expect(onDraftChange).toHaveBeenLastCalledWith('Where did you grow up?');

    await userEvent.type(box, '{Enter}');
    expect(onDraftChange).toHaveBeenLastCalledWith(''); // sent, so nothing left to keep
  });

  it('will not send an empty or whitespace-only message (FR 1.3)', async () => {
    const { onSend, box, sendButton } = renderInput();
    expect(sendButton).toBeDisabled();

    await userEvent.type(box, '   {Enter}');
    expect(sendButton).toBeDisabled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('never adds a line break: Shift+Enter does nothing and pasted breaks become spaces', async () => {
    const { onSend, box } = renderInput();
    await userEvent.type(box, 'one{Shift>}{Enter}{/Shift}');
    expect(box).toHaveValue('one');
    expect(onSend).not.toHaveBeenCalled();

    await userEvent.paste('\ntwo\r\nthree');
    expect(box).toHaveValue('one two three');
  });

  it('does not send while an input method is composing characters', () => {
    const { onSend, box } = renderInput();
    fireEvent.change(box, { target: { value: 'こんにちは' } });
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    expect(onSend).not.toHaveBeenCalled();
  });

  it('shows how many characters are left as the user types (FR 1.2)', async () => {
    const { box } = renderInput();
    expect(box).toHaveAccessibleDescription('100 characters left');

    await userEvent.type(box, 'Hey Jimi');
    expect(box).toHaveAccessibleDescription('92 characters left');
    expect(screen.getByText('92', { ignore: '.visually-hidden' })).toBeVisible();
  });

  it('lets the user type past 100 characters but blocks sending until it fits (FR 1.1)', async () => {
    const { onSend, box, sendButton } = renderInput();
    await userEvent.click(box);
    await userEvent.paste('a'.repeat(100));
    expect(sendButton).toBeEnabled();
    expect(box).not.toBeInvalid();

    await userEvent.type(box, 'bcd');
    expect(box).toHaveValue(`${'a'.repeat(100)}bcd`);
    expect(box).toBeInvalid();
    expect(box).toHaveAccessibleDescription('3 characters over the limit');
    expect(screen.getByText('−3', { ignore: '.visually-hidden' })).toBeVisible();
    expect(sendButton).toBeDisabled();

    await userEvent.type(box, '{Enter}');
    expect(onSend).not.toHaveBeenCalled();

    await userEvent.type(box, '{Backspace}{Backspace}{Backspace}{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('a'.repeat(100));
  });

  it('tells screen readers only when the limit gets close, not on every key (NFR-3)', async () => {
    const { box } = renderInput();
    const live = document.querySelector('[aria-live="polite"]');
    await userEvent.click(box);

    await userEvent.paste('a'.repeat(79));
    expect(live).toHaveTextContent('');

    await userEvent.type(box, 'a');
    expect(live).toHaveTextContent('20 characters left.');
    await userEvent.type(box, 'a');
    expect(live).toHaveTextContent('20 characters left.');

    await userEvent.paste('a'.repeat(18));
    expect(live).toHaveTextContent('20 characters left.');
    await userEvent.type(box, 'a');
    expect(live).toHaveTextContent('Character limit reached.');

    await userEvent.type(box, 'aa');
    expect(live).toHaveTextContent('Too long to send. The limit is 100 characters.');
    await userEvent.type(box, '{Backspace}{Backspace}{Backspace}');
    expect(live).toHaveTextContent('1 character left.');
  });

  it('blocks sending while Jimi is typing, but the user can keep typing (FR 6.2)', async () => {
    const { onSend, box, sendButton } = renderInput({ canSend: false });
    await userEvent.type(box, 'Tell me more{Enter}');

    expect(box).toHaveValue('Tell me more');
    expect(sendButton).toBeDisabled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('takes a message handed back by the parent, such as one that got no reply (FR 6.1)', async () => {
    const { rerender } = render(<ChatInput onSend={() => {}} draft="" />);
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });
    expect(box).toHaveValue('');

    rerender(<ChatInput onSend={() => {}} draft="Where did you grow up?" />);
    expect(box).toHaveValue('Where did you grow up?');
    expect(box).toHaveAccessibleDescription('78 characters left');
  });

  it('keeps what the user types when the parent echoes it back as the draft (FR 1.7)', async () => {
    let draft = '';
    const { rerender } = render(
      <ChatInput onSend={() => {}} draft={draft} onDraftChange={(text) => (draft = text)} />,
    );
    const box = screen.getByRole('textbox', { name: 'Message to Jimi' });
    await userEvent.type(box, 'Hey');
    rerender(
      <ChatInput onSend={() => {}} draft={draft} onDraftChange={(text) => (draft = text)} />,
    );
    expect(box).toHaveValue('Hey');
  });

  it('can block the Send button while Enter still sends, for the error notice (FR 6.1)', async () => {
    const { onSend, box, sendButton } = renderInput({ sendButtonBlocked: true });
    await userEvent.type(box, 'Hello');
    expect(sendButton).toBeDisabled();
    await userEvent.type(box, '{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Hello');
  });
});
