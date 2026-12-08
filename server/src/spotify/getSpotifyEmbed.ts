import { SpotifyEmbedSchema, type SpotifyEmbed } from '@hendrix/shared';
import { z } from 'zod';

const SpotifyOEmbedSchema = z.object({
  provider_name: z.literal('Spotify'),
  html: z.string(),
  title: z.string(),
});

/** Looks up a configured track and falls back to Spotify's standard player URL. */
export async function getSpotifyEmbed(trackId: string): Promise<SpotifyEmbed> {
  const fallback: SpotifyEmbed = {
    src: `https://open.spotify.com/embed/track/${trackId}`,
    title: 'Jimi Hendrix track',
  };
  const endpoint = new URL('https://open.spotify.com/oembed');
  endpoint.searchParams.set('url', `https://open.spotify.com/track/${trackId}`);

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(1250),
    });
    if (!response.ok) return fallback;

    const data = SpotifyOEmbedSchema.safeParse(await response.json());
    if (!data.success) return fallback;

    const { html, title } = data.data;
    const src = html.match(/<iframe\b[^>]*?\s+src\s*=\s*(["'])([^"']+)\1/i)?.[2];
    const embed = SpotifyEmbedSchema.safeParse({ src, title });
    if (embed.success && embed.data.src.split('?')[0] === fallback.src) return embed.data;
  } catch {
    // A Spotify error or timeout should still leave the chat reply and player available.
  }

  return fallback;
}
