/**
 * @file Whether the user has agreed to GIPHY's cookies this visit (FR 8.4), shared by every GIF
 * in the conversation. Works like Spotify's (`spotifyConsent.ts`), but is asked separately,
 * because they are different companies setting different cookies.
 */
import { createContext, useContext } from 'react';

/** The user's answer, and how to give it. */
export interface GiphyConsent {
  /** True once the user has agreed: every GIF then loads straight away. */
  allowed: boolean;
  /** Records the user's agreement for the rest of the visit. */
  allow: () => void;
}

/**
 * Provided by `App`, which holds the answer in React state only, so it lasts across a visit
 * to another page but is gone on refresh, and nothing is stored in the browser (NFR-23).
 * Without a provider, GIFs stay as placeholders.
 */
export const GiphyConsentContext = createContext<GiphyConsent>({
  allowed: false,
  allow: () => {},
});

/** The user's answer about GIPHY's cookies; see {@link GiphyConsentContext}. */
export function useGiphyConsent(): GiphyConsent {
  return useContext(GiphyConsentContext);
}
