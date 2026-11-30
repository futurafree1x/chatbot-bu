import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(() => {
  delete document.documentElement.dataset.theme;
  window.location.hash = '';
});

describe('App', () => {
  it('renders the page heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Talk to Jimi Hendrix' })).toBeVisible();
  });

  it('has a header, a main area and a keyboard-scrollable conversation region (NFR-2, NFR-4)', () => {
    render(<App />);
    expect(screen.getByRole('banner')).toBeVisible();
    expect(screen.getByRole('main')).toBeVisible();
    const conversation = screen.getByRole('region', { name: 'Conversation' });
    expect(screen.getByRole('main')).toContainElement(conversation);
    expect(conversation).toHaveAttribute('tabindex', '0');
  });

  it('moves the menu selection and the title to the page that was picked', async () => {
    render(<App />);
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

  it('switches the whole page theme from the toggle (FR 4.6)', async () => {
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('light');

    await userEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
