/**
 * @file Types for the conversation shown on screen.
 */
import type { Emoji, GiphyGif, ReplyImage, SpotifyEmbed } from '@hendrix/shared';

/** Who wrote a message. */
export type Author = 'jimi' | 'user';

/**
 * One message in the conversation.
 *
 * Messages live in React state only and are gone when the page is refreshed or closed
 * (FR 4.5, NFR-23).
 */
export interface ChatMessage {
  /** Unique within this page visit; used as the React list key. */
  id: string;
  /** Jimi or the user (FR 4.2). */
  author: Author;
  /** The message text. Always shown as plain text, never as HTML (NFR-13). */
  text: string;
  /**
   * For Jimi's replies: the intent the server answered with, or absent for a fallback reply.
   * Used to stop suggesting questions that have already been answered (FR 1.5).
   */
  intentId?: string;
  /**
   * For Jimi's replies: the topic area of the intent the server answered with, or absent for a
   * fallback reply. Used to show which topics have been explored (FR 7.2).
   */
  areaId?: string;
  /** Optional player attached to Jimi's reply. */
  spotifyEmbed?: SpotifyEmbed;
  /** For Jimi's replies: an emoji shown on its own under the text (FR 8.5). */
  emoji?: Emoji;
  /** For Jimi's replies: a picture shown under the text (FR 8.10). */
  image?: ReplyImage;
  /** For Jimi's replies: a GIF from GIPHY shown under the text (FR 8.4). */
  gif?: GiphyGif;
  /** When the user sent it, or when Jimi's reply appeared on screen (FR 4.9). */
  sentAt: Date;
}
