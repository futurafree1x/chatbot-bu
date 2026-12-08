/**
 * @file The suggested questions shown in the empty message box (FR 1.5, FR 5.4):
 * `useSuggestions` loads them in a random order, and `useRotatingSuggestion` shows them one at
 * a time.
 */
import type { Suggestion } from '@hendrix/shared';
import { useEffect, useMemo, useState } from 'react';
import type { ChatApi } from '../api';

/** How long each text shows in the empty box before the next one, in ms (FR 1.5). */
export const SUGGESTION_MS = 7500;
/**
 * How long the old text takes to fade out and the new one to fade in, in ms. The CSS uses the
 * same time (`.hint` in ChatInput.module.css).
 */
export const SUGGESTION_FADE_MS = 150;

/**
 * Returns the items in a random order (Fisher–Yates shuffle), leaving the original alone.
 * @param items The items to shuffle.
 * @param random Returns a number from 0 (inclusive) to 1 (exclusive); tests pass their own.
 */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * The suggested questions still to ask, in a random order (FR 1.5, FR 5.4).
 *
 * - They are loaded once, when the app opens (`GET /api/suggestions`), and shuffled once, so
 *   every visit goes through them in a different order. They come from the server's dialogue
 *   data, so the team can change them without touching the client.
 * - A question leaves the queue as soon as Jimi has answered its intent, however the user
 *   asked it: by using the suggestion, or in their own words.
 * - It is used in `App`, which stays on screen, so a visit to the Sources page doesn't load
 *   them again.
 * - If they can't be loaded, the queue is just empty and the box shows its usual placeholder.
 *   Suggestions are optional, so there is no error and no retry.
 * @param api Where to load them from: the real server or the mock.
 * @param answeredIntentIds Intents Jimi has already answered in this conversation.
 */
export function useSuggestions(
  api: ChatApi,
  answeredIntentIds: ReadonlySet<string>,
): readonly Suggestion[] {
  const [pool, setPool] = useState<readonly Suggestion[]>([]);

  useEffect(() => {
    // Ignore a late answer after the component has gone (or React's development mode has run
    // this effect twice).
    let cancelled = false;
    api.getSuggestions().then(
      ({ suggestions }) => {
        if (!cancelled) setPool(shuffle(suggestions));
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [api]);

  return useMemo(
    () => pool.filter((suggestion) => !answeredIntentIds.has(suggestion.intentId)),
    [pool, answeredIntentIds],
  );
}

/** What {@link useRotatingSuggestion} returns. */
export interface RotatingSuggestion {
  /** The suggestion to show, or null to show the box's usual placeholder. */
  suggestion: Suggestion | null;
  /** True for the last moment before the next text, while the current one fades out. */
  leaving: boolean;
  /**
   * Counts the texts shown since the box was last emptied, from 0 for the first placeholder.
   * Changes with each new text, so the box can fade each one in (all but the first).
   */
  turn: number;
}

/**
 * Takes turns through the suggestions while the message box is empty (FR 1.5).
 *
 * The box shows its usual placeholder and a suggestion in turn, each for {@link SUGGESTION_MS}:
 * placeholder, first suggestion, placeholder, second suggestion, and so on, starting again at
 * the first suggestion after the last. Each text fades out and the next fades in. As soon as
 * the user types, it stops; once the box is empty again (after sending, say), it starts
 * again from the placeholder.
 * @param queue The suggestions still to ask, in order.
 * @param active True while the box is empty.
 */
export function useRotatingSuggestion(
  queue: readonly Suggestion[],
  active: boolean,
): RotatingSuggestion {
  // How many texts have been shown since the box was last emptied. Even: the placeholder;
  // odd: a suggestion (1 = the first, 3 = the second, ...).
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState(false);

  // Back to the placeholder whenever the box becomes empty again. React's "adjust state while
  // rendering" pattern, so the old suggestion never flashes up first.
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    setStep(0);
    setLeaving(false);
  }

  const rotating = active && queue.length > 0;
  useEffect(() => {
    if (!rotating) return;
    const fade = setTimeout(() => setLeaving(true), SUGGESTION_MS - SUGGESTION_FADE_MS);
    const next = setTimeout(() => {
      setLeaving(false);
      setStep((s) => s + 1);
    }, SUGGESTION_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(next);
    };
  }, [rotating, step]);

  const onSuggestion = rotating && step % 2 === 1;
  return {
    suggestion: onSuggestion ? queue[((step - 1) / 2) % queue.length] : null,
    leaving: rotating && leaving,
    turn: rotating ? step : 0,
  };
}
