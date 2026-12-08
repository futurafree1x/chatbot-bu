import type { Suggestion } from '@hendrix/shared';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ChatApi } from '../api';
import {
  SUGGESTION_FADE_MS,
  SUGGESTION_MS,
  shuffle,
  useRotatingSuggestion,
  useSuggestions,
} from './useSuggestions';

const POOL: Suggestion[] = [
  { text: 'Where were you born?', areaId: 'life-story', intentId: 'birth' },
  { text: 'What was Woodstock like?', areaId: 'famous-gigs', intentId: 'woodstock' },
  { text: 'What guitar do you play?', areaId: 'guitars-technique', intentId: 'favourite-guitar' },
];

/** A fake API whose `getSuggestions()` the test controls. */
function fakeApi(getSuggestions: ChatApi['getSuggestions']): ChatApi {
  return { start: vi.fn(), sendMessage: vi.fn(), getSuggestions, getSources: vi.fn() };
}

const NONE: ReadonlySet<string> = new Set();

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('shuffle', () => {
  it('returns the same items in a new array, leaving the original alone', () => {
    const items = ['a', 'b', 'c', 'd'];
    const shuffled = shuffle(items);
    expect(shuffled).not.toBe(items);
    expect([...shuffled].sort()).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });

  it('uses the random numbers it is given (Fisher–Yates)', () => {
    // Always 0: each item in turn, from the end, swaps with the first.
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a']);
    // Just under 1: each item swaps with itself, so the order stays.
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0.9999)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('useSuggestions (FR 1.5, FR 5.4)', () => {
  it('loads the suggestions once, in a random order', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const getSuggestions = vi.fn(() => Promise.resolve({ suggestions: POOL }));
    const api = fakeApi(getSuggestions);
    const { result, rerender } = renderHook(() => useSuggestions(api, NONE));
    expect(result.current).toEqual([]);

    await waitFor(() => expect(result.current).toEqual([POOL[1], POOL[2], POOL[0]]));
    rerender();
    expect(getSuggestions).toHaveBeenCalledOnce();
  });

  it('leaves out questions whose intent Jimi has already answered', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9999);
    const api = fakeApi(() => Promise.resolve({ suggestions: POOL }));
    const { result, rerender } = renderHook(({ answered }) => useSuggestions(api, answered), {
      initialProps: { answered: NONE },
    });
    await waitFor(() => expect(result.current).toHaveLength(3));

    rerender({ answered: new Set(['woodstock', 'some-other-intent']) });
    expect(result.current).toEqual([POOL[0], POOL[2]]);
  });

  it('gives an empty queue, quietly, when they cannot be loaded', async () => {
    const getSuggestions = vi.fn(() => Promise.reject(new ApiError('network', 'offline')));
    const { result } = renderHook(() => useSuggestions(fakeApi(getSuggestions), NONE));
    await waitFor(() => expect(getSuggestions).toHaveBeenCalled());
    await act(() => Promise.resolve());
    expect(result.current).toEqual([]);
  });
});

describe('useRotatingSuggestion (FR 1.5)', () => {
  /**
   * Moves the fake clock on, letting React update. In steps of at most one turn, because each
   * turn's timers are only set once React has drawn the one before.
   * @param ms How far to move it.
   */
  const wait = (ms: number) => {
    for (let left = ms; left > 0; left -= SUGGESTION_MS) {
      act(() => vi.advanceTimersByTime(Math.min(left, SUGGESTION_MS)));
    }
  };

  it('takes turns: placeholder, suggestion, placeholder, next suggestion, ... each for 7.5 s', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useRotatingSuggestion(POOL, true));
    expect(SUGGESTION_MS).toBe(7500);
    expect(result.current).toEqual({ suggestion: null, leaving: false, turn: 0 });

    // The placeholder fades out just before its time is up...
    wait(SUGGESTION_MS - SUGGESTION_FADE_MS);
    expect(result.current).toEqual({ suggestion: null, leaving: true, turn: 0 });
    // ...and the first suggestion takes its place.
    wait(SUGGESTION_FADE_MS);
    expect(result.current).toEqual({ suggestion: POOL[0], leaving: false, turn: 1 });

    const shown = [];
    for (let turn = 0; turn < 6; turn++) {
      wait(SUGGESTION_MS);
      shown.push(result.current.suggestion?.text ?? 'placeholder');
    }
    expect(shown).toEqual([
      'placeholder',
      POOL[1].text,
      'placeholder',
      POOL[2].text,
      'placeholder',
      POOL[0].text,
    ]);
  });

  it('stops while the box has text, and starts again from the placeholder once it is empty', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ active }) => useRotatingSuggestion(POOL, active), {
      initialProps: { active: true },
    });
    wait(SUGGESTION_MS * 3);
    expect(result.current.suggestion).toBe(POOL[1]);

    rerender({ active: false });
    expect(result.current).toEqual({ suggestion: null, leaving: false, turn: 0 });
    wait(SUGGESTION_MS * 3);
    expect(result.current.suggestion).toBeNull();

    rerender({ active: true });
    expect(result.current).toEqual({ suggestion: null, leaving: false, turn: 0 });
    wait(SUGGESTION_MS);
    expect(result.current.suggestion).toBe(POOL[0]);
  });

  it('keeps showing the placeholder when there are no suggestions', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useRotatingSuggestion([], true));
    wait(SUGGESTION_MS * 3);
    expect(result.current).toEqual({ suggestion: null, leaving: false, turn: 0 });
  });
});
