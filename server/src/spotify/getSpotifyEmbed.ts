/** @file Looks up a track's Spotify player through Spotify's oEmbed endpoint (FR 8.6). */
import { SpotifyEmbedSchema, type SpotifyEmbed } from '@hendrix/shared';
import { z } from 'zod';

const SpotifyOEmbedSchema = z.object({
  provider_name: z.literal('Spotify'),
  html: z.string(),
  title: z.string(),
});

/**
 * Spotify's standard player for a track, used whenever the oEmbed lookup fails (FR 8.6).
 * @param trackId - The track's Spotify ID, from the dialogue data.
 */
export function fallbackSpotifyEmbed(trackId: string): SpotifyEmbed {
  return {
    src: `https://open.spotify.com/embed/track/${trackId}`,
    title: 'Jimi Hendrix track',
  };
}

/**
 * Asks Spotify's oEmbed endpoint for a track's player and title (FR 8.6).
 * @param trackId - The track's Spotify ID, from the dialogue data.
 * @returns The validated player, or null if Spotify fails, times out or answers with
 * something unexpected (such as a player for a different track).
 */
export async function fetchSpotifyEmbed(trackId: string): Promise<SpotifyEmbed | null> {
  const expectedSrc = fallbackSpotifyEmbed(trackId).src;
  const endpoint = new URL('https://open.spotify.com/oembed');
  endpoint.searchParams.set('url', `https://open.spotify.com/track/${trackId}`);

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(1250),
    });
    if (!response.ok) return null;

    const data = SpotifyOEmbedSchema.safeParse(await response.json());
    if (!data.success) return null;

    const { html, title } = data.data;
    const src = html.match(/<iframe\b[^>]*?\s+src\s*=\s*(["'])([^"']+)\1/i)?.[2];
    const embed = SpotifyEmbedSchema.safeParse({ src, title });
    if (embed.success && embed.data.src.split('?')[0] === expectedSrc) return embed.data;
  } catch {
    // A Spotify error or timeout: the caller falls back to the standard player.
  }

  return null;
}

/**
 * Looks up a configured track and falls back to Spotify's standard player URL.
 * @param trackId - The track's Spotify ID, from the dialogue data.
 */
export async function getSpotifyEmbed(trackId: string): Promise<SpotifyEmbed> {
  return (await fetchSpotifyEmbed(trackId)) ?? fallbackSpotifyEmbed(trackId);
}
