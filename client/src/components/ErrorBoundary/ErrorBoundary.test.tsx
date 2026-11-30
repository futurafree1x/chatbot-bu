import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

/** A component that always crashes, to trigger the boundary. */
function Broken(): never {
  throw new Error('Test crash');
}

describe('ErrorBoundary', () => {
  // React and the boundary both log the caught error. Silence it so the test output stays
  // readable, and check the boundary's own log below.
  let consoleError: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    consoleError.mockRestore();
  });

  it('shows its children when nothing goes wrong', () => {
    render(
      <ErrorBoundary>
        <p>All good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('All good')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows an in-character fallback instead of a blank page after a crash (NFR-17)', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Whoa, I blew a string.' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeVisible();
  });

  it('never shows the error details on screen, only in the console', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.queryByText(/Test crash/)).toBeNull();
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('error boundary'),
      expect.objectContaining({ message: 'Test crash' }),
      expect.anything(),
    );
  });

  it('reloads when the button is pressed', async () => {
    const onReload = vi.fn();
    render(
      <ErrorBoundary onReload={onReload}>
        <Broken />
      </ErrorBoundary>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reload the page' }));
    expect(onReload).toHaveBeenCalledOnce();
  });
});
