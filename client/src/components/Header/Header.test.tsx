import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Header } from './Header';

describe('Header', () => {
  it('shows the page title as the only level-1 heading', () => {
    render(<Header theme="light" onToggleTheme={() => {}} currentPage="chat" online />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Talk to Jimi Hendrix' })).toBeVisible();
  });

  it('opens the page menu from the title, with a link to Sources (FR 4.8)', async () => {
    render(<Header theme="light" onToggleTheme={() => {}} currentPage="chat" online />);
    await userEvent.click(screen.getByRole('button', { name: 'Talk to Jimi Hendrix' }));
    expect(screen.getByRole('link', { name: 'Sources' })).toHaveAttribute('href', '#/sources');
  });

  it('shows the avatar photo but hides it from screen readers (empty alt)', () => {
    const { container } = render(
      <Header theme="light" onToggleTheme={() => {}} currentPage="chat" online />,
    );
    const avatar = container.querySelector('img');
    expect(avatar).toHaveAttribute('src', '/images/hendrix-avatar.webp');
    expect(avatar).toHaveAttribute('alt', '');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('keeps the same avatar in both themes', () => {
    const { container, rerender } = render(
      <Header theme="light" onToggleTheme={() => {}} currentPage="chat" online />,
    );
    const lightSrc = container.querySelector('img')?.getAttribute('src');
    rerender(<Header theme="dark" onToggleTheme={() => {}} currentPage="chat" online />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe(lightSrc);
  });

  it('passes theme switch clicks up (FR 4.6)', async () => {
    const onToggleTheme = vi.fn();
    render(<Header theme="light" onToggleTheme={onToggleTheme} currentPage="chat" online />);
    await userEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(onToggleTheme).toHaveBeenCalledOnce();
  });

  it('shows Jimi online or offline on the avatar (FR 4.10)', () => {
    const { rerender } = render(
      <Header theme="light" onToggleTheme={() => {}} currentPage="chat" online={false} />,
    );
    expect(screen.getByRole('button', { name: 'Jimi is offline' })).toBeInTheDocument();
    rerender(<Header theme="light" onToggleTheme={() => {}} currentPage="chat" online />);
    expect(screen.getByRole('button', { name: 'Jimi is online' })).toBeInTheDocument();
  });

  it('follows the visual order with Tab: status dot, title menu, theme switch (NFR-2)', async () => {
    render(<Header theme="light" onToggleTheme={() => {}} currentPage="chat" online />);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Jimi is online' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Talk to Jimi Hendrix' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('switch')).toHaveFocus();
  });
});
