import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSpotifyEmbed, spotifyItemOf, type SpotifyItem } from './getSpotifyEmbed';

const trackId = '0wJoRiX5K5BxlqZTolB2LD';
const track: SpotifyItem = { type: 'track', id: trackId };
const playerUrl = `https://open.spotify.com/embed/track/${trackId}`;

function mockOEmbed(src: string) {
  const fetch = vi.fn().mockResolvedValue(
    Response.json({
      provider_name: 'Spotify',
      html: `<iframe width="100%" src="${src}"></iframe>`,
      title: 'Purple Haze',
    }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('getSpotifyEmbed', () => {
  it('fetches oEmbed for the selected track and returns the validated player', async () => {
    const src = `${playerUrl}?utm_source=oembed`;
    const fetch = mockOEmbed(src);

    await expect(getSpotifyEmbed(track)).resolves.toEqual({ src, title: 'Purple Haze' });
    const [endpoint, options] = fetch.mock.calls[0];
    expect(endpoint.origin + endpoint.pathname).toBe('https://open.spotify.com/oembed');
    expect(endpoint.searchParams.get('url')).toBe(`https://open.spotify.com/track/${trackId}`);
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    'https://other.example/embed/track/0wJoRiX5K5BxlqZTolB2LD',
    'https://open.spotify.com/embed/track/1Eolhana7nKHYpcYpdVcT5',
  ])('uses the configured player when Spotify returns an unexpected URL (%s)', async (src) => {
    mockOEmbed(src);
    expect((await getSpotifyEmbed(track)).src).toBe(playerUrl);
  });

  it('uses the configured player if Spotify is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
    expect((await getSpotifyEmbed(track)).src).toBe(playerUrl);
  });

  it('looks up an album the same way (FR 8.3)', async () => {
    const album: SpotifyItem = { type: 'album', id: '5z090LQztiqh13wYspQvKQ' };
    const src = `https://open.spotify.com/embed/album/${album.id}?utm_source=oembed`;
    const fetch = mockOEmbed(src);
    await expect(getSpotifyEmbed(album)).resolves.toEqual({ src, title: 'Purple Haze' });
    expect(fetch.mock.calls[0][0].searchParams.get('url')).toBe(
      `https://open.spotify.com/album/${album.id}`,
    );
  });

  it("falls back to an album's standard player if Spotify is unreachable", async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
    await expect(getSpotifyEmbed({ type: 'album', id: '5z090LQztiqh13wYspQvKQ' })).resolves.toEqual(
      {
        src: 'https://open.spotify.com/embed/album/5z090LQztiqh13wYspQvKQ',
        title: 'Jimi Hendrix album',
      },
    );
  });
});

describe('spotifyItemOf', () => {
  it('reads a track or an album ID from a reply variant or an intent', () => {
    expect(spotifyItemOf({ spotifyTrackId: trackId })).toEqual(track);
    expect(spotifyItemOf({ spotifyAlbumId: trackId })).toEqual({ type: 'album', id: trackId });
    expect(spotifyItemOf({})).toBeUndefined();
  });
});
