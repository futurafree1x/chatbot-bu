import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorNotice } from './ErrorNotice';
import { GREETING_FAILED_LINES, REPLY_FAILED_LINES } from './errorLines';

/** Renders the notice inside a list, where it always sits. */
function renderNotice(props: Parameters<typeof ErrorNotice>[0]) {
  return render(
    <ul>
      <ErrorNotice {...props} />
    </ul>,
  );
}

describe('ErrorNotice (FR 6.1)', () => {
  it('says one of the greeting lines, as Jimi, when the greeting failed', () => {
    renderNotice({ kind: 'greeting', onRetry: () => {} });
    const text = screen.getByRole('listitem').textContent;
    expect(GREETING_FAILED_LINES.some((line) => text?.includes(`Jimi: ${line}`))).toBe(true);
  });

  it('says one of the reply lines when a message got no reply, each saying it is back in the box', () => {
    renderNotice({ kind: 'reply', onRetry: () => {} });
    const text = screen.getByRole('listitem').textContent;
    expect(REPLY_FAILED_LINES.some((line) => text?.includes(line))).toBe(true);
    for (const line of REPLY_FAILED_LINES) expect(line).toMatch(/back in the box/);
  });

  it('tells the user to press Retry in every line', () => {
    for (const line of [...GREETING_FAILED_LINES, ...REPLY_FAILED_LINES]) {
      expect(line).toMatch(/Retry/);
    }
  });

  it('calls onRetry when Retry is pressed', async () => {
    const onRetry = vi.fn();
    renderNotice({ kind: 'reply', onRetry });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('can disable Retry', async () => {
    const onRetry = vi.fn();
    renderNotice({ kind: 'reply', onRetry, retryDisabled: true });
    const retry = screen.getByRole('button', { name: 'Retry' });
    expect(retry).toBeDisabled();
    await userEvent.click(retry);
    expect(onRetry).not.toHaveBeenCalled();
  });
});
