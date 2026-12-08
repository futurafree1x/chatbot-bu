import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SpotifyLink, SpotifyPlayer } from './SpotifyPlayer';
import { SpotifyConsentContext } from './spotifyConsent';

const trackId = '0wJoRiX5K5BxlqZTolB2LD';
const purpleHaze = {
  src: `https://open.spotify.com/embed/track/${trackId}?utm_source=oembed`,
  title: 'Purple Haze',
};
const littleWing = {
  src: 'https://open.spotify.com/embed/track/1Eolhana7nKHYpcYpdVcT5',
  title: 'Little Wing',
};

/** Two players sharing one consent answer, as in the app. */
function TwoPlayers({ startAllowed = false }: { startAllowed?: boolean }) {
  const [allowed, setAllowed] = useState(startAllowed);
  return (
    <SpotifyConsentContext value={{ allowed, allow: () => setAllowed(true) }}>
      <SpotifyPlayer embed={purpleHaze} />
      <SpotifyPlayer embed={littleWing} />
    </SpotifyConsentContext>
  );
}

describe('SpotifyPlayer (FR 8.6, FR 8.7)', () => {
  it('shows a placeholder, not the player, until the user agrees to cookies', () => {
    render(<TwoPlayers />);
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByText('Purple Haze')).toBeVisible();
    const load = screen.getByRole('button', { name: 'Load Spotify player: Purple Haze' });
    expect(load).toHaveAccessibleDescription(/Spotify's player sets cookies on your device/);
  });

  it('loads every player once the user agrees from any one of them', async () => {
    render(<TwoPlayers />);
    await userEvent.click(screen.getByRole('button', { name: 'Load Spotify player: Little Wing' }));
    expect(screen.getByTitle('Spotify player: Purple Haze')).toHaveAttribute('src', purpleHaze.src);
    expect(screen.getByTitle('Spotify player: Little Wing')).toHaveAttribute('src', littleWing.src);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('moves focus to the player that replaced the pressed button (NFR-2)', async () => {
    render(<TwoPlayers />);
    await userEvent.click(screen.getByRole('button', { name: 'Load Spotify player: Little Wing' }));
    expect(screen.getByTitle('Spotify player: Little Wing')).toHaveFocus();
  });

  it('loads straight away when the user has already agreed', () => {
    render(<TwoPlayers startAllowed />);
    expect(screen.getAllByTitle(/Spotify player/)).toHaveLength(2);
    expect(document.activeElement).toBe(document.body);
  });
});

describe('SpotifyLink', () => {
  it('opens the track on Spotify in a new tab, and says so', () => {
    render(<SpotifyLink embed={purpleHaze} />);
    const link = screen.getByRole('link', {
      name: 'Open on Spotify: Purple Haze (opens in a new tab)',
    });
    expect(link).toHaveAttribute('href', `https://open.spotify.com/track/${trackId}`);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
    expect(link).toHaveTextContent(/^Open on Spotify$/);
  });
});
