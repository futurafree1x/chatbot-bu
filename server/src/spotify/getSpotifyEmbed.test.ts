import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSpotifyEmbed } from './getSpotifyEmbed';

const trackId = '0wJoRiX5K5BxlqZTolB2LD';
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

    await expect(getSpotifyEmbed(trackId)).resolves.toEqual({ src, title: 'Purple Haze' });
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
    expect((await getSpotifyEmbed(trackId)).src).toBe(playerUrl);
  });

  it('uses the configured player if Spotify is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
    expect((await getSpotifyEmbed(trackId)).src).toBe(playerUrl);
  });
});
