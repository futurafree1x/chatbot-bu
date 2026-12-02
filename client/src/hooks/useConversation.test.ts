import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ChatApi } from '../api';
import {
  randomTypingDelay,
  TYPING_MAX_MS,
  TYPING_MIN_MS,
  useConversation,
} from './useConversation';

/** A fake API whose `start()` the test controls. */
function fakeApi(start: ChatApi['start']): ChatApi {
  return {
    start,
    sendMessage: vi.fn(),
    getSuggestions: vi.fn(),
    getSources: vi.fn(),
  };
}

const START = {
  greeting: "Hey, I'm Jimi.",
  areas: [{ id: 'life-story', label: 'Life story', tracked: true }],
};

const noDelay = () => 0;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('randomTypingDelay (FR 4.3)', () => {
  it('stays between 1 and 3 seconds', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(randomTypingDelay()).toBe(TYPING_MIN_MS);
    vi.spyOn(Math, 'random').mockReturnValue(0.9999);
    expect(randomTypingDelay()).toBeLessThan(TYPING_MAX_MS);
    expect(TYPING_MIN_MS).toBe(1000);
    expect(TYPING_MAX_MS).toBe(3000);
  });
});

describe('useConversation', () => {
  it('starts with Jimi typing and no messages', () => {
    const api = fakeApi(() => new Promise(() => {}));
    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    expect(result.current).toEqual({ messages: [], status: 'loading', isTyping: true });
  });

  it("shows Jimi's greeting from the server, stamped when it appears (FR 4.1, FR 4.9)", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 30, 14, 5));
    const api = fakeApi(() => Promise.resolve(START));

    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(result.current.isTyping).toBe(false);
    expect(result.current.messages).toEqual([
      expect.objectContaining({
        author: 'jimi',
        text: "Hey, I'm Jimi.",
        sentAt: new Date(2026, 10, 30, 14, 5),
      }),
    ]);
  });

  it('keeps "Jimi is typing" up for the typing time even when the server is faster (FR 4.3)', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => Promise.resolve(START));
    const typingDelay = () => 800;
    const { result } = renderHook(() => useConversation(api, { typingDelay }));

    await act(() => vi.advanceTimersByTimeAsync(799));
    expect(result.current.isTyping).toBe(true);
    expect(result.current.messages).toEqual([]);

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current.isTyping).toBe(false);
    expect(result.current.messages).toHaveLength(1);
  });

  it('stops typing and reports an error when the greeting cannot be loaded', async () => {
    const api = fakeApi(() => Promise.reject(new ApiError('network', 'offline')));
    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.isTyping).toBe(false);
    expect(result.current.messages).toEqual([]);
  });

  it('ignores a greeting that arrives after the component has gone', async () => {
    let resolve!: (value: typeof START) => void;
    const api = fakeApi(() => new Promise((r) => (resolve = r)));
    const { result, unmount } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    unmount();
    resolve(START);
    await Promise.resolve();
    expect(result.current.messages).toEqual([]);
  });
});
