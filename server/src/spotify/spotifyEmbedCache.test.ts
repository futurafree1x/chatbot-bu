import type { SpotifyEmbed } from '@hendrix/shared';
import { describe, expect, it, vi } from 'vitest';
import type { SpotifyItem } from './getSpotifyEmbed';
import { SPOTIFY_CACHE_MS, SPOTIFY_RETRY_MS, createSpotifyEmbedCache } from './spotifyEmbedCache';

const PURPLE_HAZE: SpotifyItem = { type: 'track', id: '0wJoRiX5K5BxlqZTolB2LD' };
const LITTLE_WING: SpotifyItem = { type: 'track', id: '1Eolhana7nKHYpcYpdVcT5' };

const embedFor = (item: SpotifyItem): SpotifyEmbed => ({
  src: `https://open.spotify.com/embed/${item.type}/${item.id}?utm_source=oembed`,
  title: `${item.type} ${item.id}`,
});

/** A fake Spotify that answers every lookup. */
const fakeSpotify = () =>
  vi.fn(async (item: SpotifyItem): Promise<SpotifyEmbed | null> => embedFor(item));

/** A cache with a fake Spotify and a clock the test moves by hand. */
function setup(fetchEmbed = fakeSpotify()) {
  let time = 0;
  const lookup = createSpotifyEmbedCache({ fetchEmbed, now: () => time });
  return { lookup, fetchEmbed, advance: (ms: number) => (time += ms) };
}

describe('createSpotifyEmbedCache (FR 8.9)', () => {
  it('asks Spotify once, then answers from memory', async () => {
    const { lookup, fetchEmbed } = setup();
    await expect(lookup(PURPLE_HAZE)).resolves.toEqual(embedFor(PURPLE_HAZE));
    await expect(lookup(PURPLE_HAZE)).resolves.toEqual(embedFor(PURPLE_HAZE));
    expect(fetchEmbed).toHaveBeenCalledOnce();
  });

  it('keeps each track separately', async () => {
    const { lookup, fetchEmbed } = setup();
    await lookup(PURPLE_HAZE);
    await expect(lookup(LITTLE_WING)).resolves.toEqual(embedFor(LITTLE_WING));
    expect(fetchEmbed).toHaveBeenCalledTimes(2);
  });

  it('never mixes up a track and an album with the same ID (FR 8.3)', async () => {
    const { lookup, fetchEmbed } = setup();
    const album: SpotifyItem = { type: 'album', id: PURPLE_HAZE.id };
    await lookup(PURPLE_HAZE);
    await expect(lookup(album)).resolves.toEqual(embedFor(album));
    expect(fetchEmbed).toHaveBeenCalledTimes(2);
  });

  it('shares one lookup between requests that arrive while it is running', async () => {
    const { lookup, fetchEmbed } = setup();
    const answers = await Promise.all([lookup(PURPLE_HAZE), lookup(PURPLE_HAZE)]);
    expect(answers).toEqual([embedFor(PURPLE_HAZE), embedFor(PURPLE_HAZE)]);
    expect(fetchEmbed).toHaveBeenCalledOnce();
  });

  it('asks Spotify again once the details are 24 hours old, not before', async () => {
    const { lookup, fetchEmbed, advance } = setup();
    await lookup(PURPLE_HAZE);
    advance(SPOTIFY_CACHE_MS - 1);
    await lookup(PURPLE_HAZE);
    expect(fetchEmbed).toHaveBeenCalledOnce();
    advance(1);
    await lookup(PURPLE_HAZE);
    expect(fetchEmbed).toHaveBeenCalledTimes(2);
  });

  it('gives the standard player when Spotify fails, and tries again after a minute', async () => {
    const fetchEmbed = fakeSpotify();
    fetchEmbed.mockResolvedValueOnce(null);
    const { lookup, advance } = setup(fetchEmbed);

    await expect(lookup(PURPLE_HAZE)).resolves.toEqual({
      src: `https://open.spotify.com/embed/track/${PURPLE_HAZE.id}`,
      title: 'Jimi Hendrix track',
    });
    // Within the minute, the failure is remembered: no new wait for Spotify.
    advance(SPOTIFY_RETRY_MS - 1);
    await lookup(PURPLE_HAZE);
    expect(fetchEmbed).toHaveBeenCalledOnce();

    advance(1);
    await expect(lookup(PURPLE_HAZE)).resolves.toEqual(embedFor(PURPLE_HAZE));
    expect(fetchEmbed).toHaveBeenCalledTimes(2);
  });
});
