/**
 * @file Whether the user has agreed to Spotify's cookies this visit (FR 8.7), shared by every
 * Spotify player in the conversation.
 */
import { createContext, useContext } from 'react';

/** The user's answer, and how to give it. */
export interface SpotifyConsent {
  /** True once the user has agreed: every Spotify player then loads straight away. */
  allowed: boolean;
  /** Records the user's agreement for the rest of the visit. */
  allow: () => void;
}

/**
 * Provided by `App`, which holds the answer in React state only, so it lasts across a visit
 * to another page but is gone on refresh, and nothing is stored in the browser (NFR-23).
 * Without a provider, players stay as placeholders.
 */
export const SpotifyConsentContext = createContext<SpotifyConsent>({
  allowed: false,
  allow: () => {},
});

/** The user's answer about Spotify's cookies; see {@link SpotifyConsentContext}. */
export function useSpotifyConsent(): SpotifyConsent {
  return useContext(SpotifyConsentContext);
}
