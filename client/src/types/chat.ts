/**
 * @file Types for the conversation shown on screen.
 */
import type { SpotifyEmbed } from '@hendrix/shared';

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
  /** Optional player attached to Jimi's reply. */
  spotifyEmbed?: SpotifyEmbed;
  /** When the user sent it, or when Jimi's reply appeared on screen (FR 4.9). */
  sentAt: Date;
}
