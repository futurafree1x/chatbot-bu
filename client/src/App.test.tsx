import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { createMockApi } from './api/mockApi';
import type { ChatApi } from './api';

/** No typing pause, so tests don't wait 1–3 s for each reply. */
const noDelay = () => 0;

/** Renders the app against the in-browser mock, with no simulated delay. */
function renderApp(api: ChatApi = createMockApi({ latencyMs: 0 })) {
  return render(<App api={api} typingDelay={noDelay} />);
}

afterEach(() => {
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

    // The browser fires `hashchange` after following the link.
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

  it('switches the whole page theme from the toggle (FR 4.6)', async () => {
    renderApp();
    expect(document.documentElement.dataset.theme).toBe('light');

    await userEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
