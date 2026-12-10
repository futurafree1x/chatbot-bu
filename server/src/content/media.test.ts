import { DialogueSchema, EmojiSchema, GiphyGifSchema, ReplyImageSchema } from '@hendrix/shared';
import { describe, expect, it } from 'vitest';
import { loadDialogue } from './loadDialogue';

describe('emoji, pictures and GIFs in the dialogue data (FR 8.3)', () => {
  it('accepts the real dialogue, with its emoji, picture and GIFs', () => {
    const variants = loadDialogue().intents.flatMap((intent) => intent.variants);
    expect(variants.some((v) => v.emoji)).toBe(true);
    expect(variants.some((v) => v.image)).toBe(true);
    expect(variants.some((v) => v.gif)).toBe(true);
  });

  it.each(['🎶', '✌️', '🫂', '💂', '👍🏽', '👨‍👩‍👧', '🇬🇧', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'])('accepts the emoji %s', (emoji) => {
    expect(EmojiSchema.safeParse(emoji).success).toBe(true);
  });

  it.each([
    ['text', 'hi'],
    ['text with an emoji', 'hi 🎶'],
    ['digits', '123'],
    ['nothing', ''],
  ])('refuses %s as an emoji', (_name, emoji) => {
    expect(EmojiSchema.safeParse(emoji).success).toBe(false);
  });

  it('refuses a malformed GIPHY ID, missing alt text or a missing size', () => {
    const gif = { id: '7g8qU5SESGzyE', alt: 'A guitar on fire', width: 322, height: 240 };
    expect(GiphyGifSchema.safeParse(gif).success).toBe(true);
    expect(GiphyGifSchema.safeParse({ ...gif, id: 'https://giphy.com/gifs/x' }).success).toBe(
      false,
    );
    expect(GiphyGifSchema.safeParse({ ...gif, alt: ' ' }).success).toBe(false);
    expect(GiphyGifSchema.safeParse({ ...gif, width: undefined }).success).toBe(false);
  });

  it("only accepts pictures from the app's own images folder, with alt text and credits", () => {
    const image = {
      src: '/images/hendrix-strat.webp',
      alt: 'A white Stratocaster',
      credits: [{ author: 'A. Photographer', source: 'https://example.org/p', licence: 'CC0' }],
    };
    expect(ReplyImageSchema.safeParse(image).success).toBe(true);
    // Every picture names who made it (NFR-22).
    expect(ReplyImageSchema.safeParse({ ...image, credits: [] }).success).toBe(false);
    expect(
      ReplyImageSchema.safeParse({
        ...image,
        credits: [{ ...image.credits[0], source: 'http://example.org/p' }],
      }).success,
    ).toBe(false);
    expect(
      ReplyImageSchema.safeParse({ ...image, src: 'https://example.com/a.webp' }).success,
    ).toBe(false);
    expect(ReplyImageSchema.safeParse({ ...image, src: '/images/../secret.png' }).success).toBe(
      false,
    );
    expect(ReplyImageSchema.safeParse({ ...image, alt: '' }).success).toBe(false);
  });

  it('refuses a Spotify track and album on the same intent or reply (FR 8.3)', () => {
    const dialogue = loadDialogue();
    const onIntent = structuredClone(dialogue);
    onIntent.intents[0].spotifyTrackId = '0wJoRiX5K5BxlqZTolB2LD';
    onIntent.intents[0].spotifyAlbumId = '5z090LQztiqh13wYspQvKQ';
    const result = DialogueSchema.safeParse(onIntent);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/not both/);

    const onReply = structuredClone(dialogue);
    Object.assign(onReply.intents[0].variants[0], {
      spotifyTrackId: '0wJoRiX5K5BxlqZTolB2LD',
      spotifyAlbumId: '5z090LQztiqh13wYspQvKQ',
    });
    expect(DialogueSchema.safeParse(onReply).success).toBe(false);
  });

  it('makes the server refuse to start with a broken GIF (FR 5.1)', () => {
    const dialogue = loadDialogue();
    const broken = structuredClone(dialogue);
    broken.intents[0].variants[0].gif = { id: 'not a giphy id', alt: 'x', width: 1, height: 1 };
    expect(DialogueSchema.safeParse(broken).success).toBe(false);
  });
});
