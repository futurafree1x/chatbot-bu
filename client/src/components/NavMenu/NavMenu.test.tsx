import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NavMenu } from './NavMenu';
import { NAV_ITEMS } from './navItems';

/** The title button, found by the current page's name. */
function getTrigger(name = 'Talk to Jimi Hendrix') {
  return screen.getByRole('button', { name });
}

describe('NavMenu', () => {
  it('shows the current page as the level-1 heading, with the list closed', () => {
    render(<NavMenu currentPage="chat" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Talk to Jimi Hendrix' })).toBeVisible();
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('opens and closes the list from the title button', async () => {
    render(<NavMenu currentPage="chat" />);
    await userEvent.click(getTrigger());
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('link')).toHaveLength(NAV_ITEMS.length);

    await userEvent.click(getTrigger());
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('lists every page in the main navigation and marks the current one (FR 4.8)', async () => {
    render(<NavMenu currentPage="chat" />);
    await userEvent.click(getTrigger());

    const nav = screen.getByRole('navigation', { name: 'Main' });
    const chat = screen.getByRole('link', { name: 'Talk to Jimi Hendrix' });
    const sources = screen.getByRole('link', { name: 'Sources' });
    expect(nav).toContainElement(sources);
    expect(chat).toHaveAttribute('aria-current', 'page');
    expect(sources).not.toHaveAttribute('aria-current');
    expect(sources).toHaveAttribute('href', '#/sources');
  });

  it('uses the current page as the title on other pages', () => {
    render(<NavMenu currentPage="sources" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Sources' })).toBeVisible();
  });

  it('closes with Escape and puts focus back on the title (NFR-2)', async () => {
    render(<NavMenu currentPage="chat" />);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'true');

    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Talk to Jimi Hendrix' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
    expect(getTrigger()).toHaveFocus();
  });

  it('closes when focus leaves it or the user clicks outside', async () => {
    render(
      <>
        <NavMenu currentPage="chat" />
        <button type="button">Elsewhere</button>
      </>,
    );
    await userEvent.click(getTrigger());
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(getTrigger());
    for (let i = 0; i < NAV_ITEMS.length; i++) await userEvent.tab(); // each page's link
    await userEvent.tab(); // out of the menu
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes after a page is picked', async () => {
    render(<NavMenu currentPage="chat" />);
    await userEvent.click(getTrigger());
    await userEvent.click(screen.getByRole('link', { name: 'Sources' }));
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
  });
});
