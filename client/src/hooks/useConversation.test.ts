import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ChatApi } from '../api';
import {
  addDiscussedIntent,
  randomTypingDelay,
  TYPING_MAX_MS,
  TYPING_MIN_MS,
  useConversation,
} from './useConversation';

/** A fake API whose `start()` (and optionally `sendMessage()`) the test controls. */
function fakeApi(start: ChatApi['start'], sendMessage: ChatApi['sendMessage'] = vi.fn()): ChatApi {
  return {
    start,
    sendMessage,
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
    expect(result.current).toMatchObject({ messages: [], status: 'loading', isTyping: true });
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

  it('stops typing and reports an error when the greeting cannot be loaded (FR 6.1)', async () => {
    const api = fakeApi(() => Promise.reject(new ApiError('network', 'offline')));
    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.isTyping).toBe(false);
    expect(result.current.messages).toEqual([]);
  });

  it('shows "Jimi is typing" for the typing time before a failed greeting too (FR 4.3, FR 6.1)', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => Promise.reject(new ApiError('network', 'offline')));
    const { result } = renderHook(() => useConversation(api, { typingDelay: () => 800 }));

    await act(() => vi.advanceTimersByTimeAsync(799));
    expect(result.current).toMatchObject({ status: 'loading', isTyping: true });
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current).toMatchObject({ status: 'error', isTyping: false });
  });

  it('loads the greeting again on retryGreeting, with "Jimi is typing" meanwhile (FR 6.1)', async () => {
    const start = vi
      .fn<ChatApi['start']>()
      .mockRejectedValueOnce(new ApiError('timeout', 'too slow'))
      .mockResolvedValue(START);
    const api = fakeApi(start);
    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    await waitFor(() => expect(result.current.status).toBe('error'));

    act(() => result.current.retryGreeting());
    expect(result.current).toMatchObject({ status: 'loading', isTyping: true });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(start).toHaveBeenCalledTimes(2);
    expect(result.current.messages.map((m) => m.text)).toEqual(["Hey, I'm Jimi."]);
  });

  it('does nothing on retryGreeting unless the greeting failed', async () => {
    const start = vi.fn<ChatApi['start']>().mockResolvedValue(START);
    const api = fakeApi(start);
    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    act(() => result.current.retryGreeting());
    expect(result.current.status).toBe('ready');
    expect(start).toHaveBeenCalledOnce();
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

describe('addDiscussedIntent (FR 5.6)', () => {
  it('adds a new intent at the end', () => {
    expect(addDiscussedIntent(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
  });

  it('moves an intent that comes up again to the end, without repeating it', () => {
    expect(addDiscussedIntent(['a', 'b', 'c'], 'a')).toEqual(['b', 'c', 'a']);
  });

  it('keeps at most 100, dropping the oldest', () => {
    const full = Array.from({ length: 100 }, (_, i) => `i${i}`);
    const next = addDiscussedIntent(full, 'new');
    expect(next).toHaveLength(100);
    expect(next[0]).toBe('i1');
    expect(next.at(-1)).toBe('new');
  });
});

describe('useConversation: sending', () => {
  /** Renders the hook and waits for the greeting, so the user can send. */
  async function ready(
    sendMessage: ChatApi['sendMessage'],
    typingDelay = noDelay,
    onReplyFailed?: (text: string) => void,
  ) {
    const api = fakeApi(() => Promise.resolve(START), sendMessage);
    const hook = renderHook(() => useConversation(api, { typingDelay, onReplyFailed }));
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    return hook;
  }

  const reply = (intentId: string | null) =>
    Promise.resolve({ reply: `Reply to ${intentId}`, intentId, areaId: null });

  it("adds the user's message at once, then Jimi's reply after typing (FR 4.2, FR 4.3, FR 5.2)", async () => {
    let answer!: (value: Awaited<ReturnType<ChatApi['sendMessage']>>) => void;
    const sendMessage = vi.fn(() => new Promise<never>((r) => (answer = r as never)));
    const { result } = await ready(sendMessage);

    act(() => result.current.send('  Where did you grow up?  '));
    expect(sendMessage).toHaveBeenCalledWith({
      message: 'Where did you grow up?',
      discussedIntentIds: [],
    });
    expect(result.current.isTyping).toBe(true);
    expect(result.current.messages.at(-1)).toMatchObject({
      author: 'user',
      text: 'Where did you grow up?',
    });

    answer({ reply: 'Seattle, man.', intentId: 'childhood', areaId: null });
    await waitFor(() => expect(result.current.isTyping).toBe(false));
    expect(result.current.messages.map((m) => [m.author, m.text])).toEqual([
      ['jimi', "Hey, I'm Jimi."],
      ['user', 'Where did you grow up?'],
      ['jimi', 'Seattle, man.'],
    ]);
  });

  it('keeps "Jimi is typing" up for the typing time even when the server is faster (FR 4.3)', async () => {
    const sendMessage = vi.fn(() => reply('a'));
    let delay = 0;
    const typingDelay = () => delay;
    const { result } = await ready(sendMessage, typingDelay);

    vi.useFakeTimers();
    delay = 1500;
    act(() => result.current.send('hi'));
    await act(() => vi.advanceTimersByTimeAsync(1499));
    expect(result.current.isTyping).toBe(true);
    expect(result.current.messages).toHaveLength(2);

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current.isTyping).toBe(false);
    expect(result.current.messages).toHaveLength(3);
  });

  it('sends the intents discussed so far with each message (FR 5.6)', async () => {
    const intents = ['childhood', null, 'woodstock', 'childhood'];
    const sendMessage = vi.fn<ChatApi['sendMessage']>(() => reply(intents.shift() ?? null));
    const { result } = await ready(sendMessage);

    for (let i = 0; i < 5; i++) {
      act(() => result.current.send(`message ${i}`));
      await waitFor(() => expect(result.current.isTyping).toBe(false));
    }

    expect(sendMessage.mock.calls.map(([request]) => request.discussedIntentIds)).toEqual([
      [],
      ['childhood'],
      ['childhood'],
      ['childhood', 'woodstock'],
      ['woodstock', 'childhood'],
    ]);
  });

  it('will not send a second message while a reply is on its way (FR 6.2)', async () => {
    const sendMessage = vi.fn(() => new Promise<never>(() => {}));
    const { result } = await ready(sendMessage);

    act(() => {
      result.current.send('first');
      result.current.send('second');
    });
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(result.current.messages.filter((m) => m.author === 'user')).toHaveLength(1);
  });

  it('ignores empty, whitespace-only and too-long messages (FR 1.1, FR 1.3)', async () => {
    const sendMessage = vi.fn(() => reply(null));
    const { result } = await ready(sendMessage);

    act(() => result.current.send(''));
    act(() => result.current.send('   '));
    act(() => result.current.send('a'.repeat(101)));
    expect(sendMessage).not.toHaveBeenCalled();

    act(() => result.current.send(` ${'a'.repeat(100)} `));
    expect(sendMessage).toHaveBeenCalledOnce();
  });

  it('will not send before the greeting has arrived', () => {
    const sendMessage = vi.fn();
    const api = fakeApi(() => new Promise(() => {}), sendMessage);
    const { result } = renderHook(() => useConversation(api, { typingDelay: noDelay }));
    act(() => result.current.send('hello'));
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('takes a message that got no reply out and hands its text back (FR 6.1)', async () => {
    const sendMessage = vi.fn(() => Promise.reject(new ApiError('timeout', 'too slow')));
    const onReplyFailed = vi.fn();
    const { result } = await ready(sendMessage, noDelay, onReplyFailed);

    act(() => result.current.send('  Where did you grow up?  '));
    expect(result.current.replyFailed).toBe(false);
    await waitFor(() => expect(result.current.replyFailed).toBe(true));

    expect(result.current.isTyping).toBe(false);
    expect(result.current.messages.map((m) => [m.author, m.text])).toEqual([
      ['jimi', "Hey, I'm Jimi."],
    ]);
    expect(onReplyFailed).toHaveBeenCalledExactlyOnceWith('Where did you grow up?');
  });

  it('shows "Jimi is typing" for the typing time before a failed reply too (FR 4.3, FR 6.1)', async () => {
    const sendMessage = vi.fn(() => Promise.reject(new ApiError('network', 'offline')));
    let delay = 0;
    const { result } = await ready(sendMessage, () => delay);

    vi.useFakeTimers();
    delay = 1500;
    act(() => result.current.send('hi'));
    await act(() => vi.advanceTimersByTimeAsync(1499));
    expect(result.current).toMatchObject({ isTyping: true, replyFailed: false });
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current).toMatchObject({ isTyping: false, replyFailed: true });
  });

  it('retries by sending again, which clears the failure (FR 6.1)', async () => {
    const sendMessage = vi
      .fn<ChatApi['sendMessage']>()
      .mockRejectedValueOnce(new ApiError('http', 'HTTP 500', { status: 500 }))
      .mockImplementation(() => reply('childhood'));
    const { result } = await ready(sendMessage);

    act(() => result.current.send('first'));
    await waitFor(() => expect(result.current.replyFailed).toBe(true));

    act(() => result.current.send('first, again'));
    expect(result.current.replyFailed).toBe(false);
    await waitFor(() => expect(result.current.isTyping).toBe(false));
    expect(result.current.messages.map((m) => [m.author, m.text])).toEqual([
      ['jimi', "Hey, I'm Jimi."],
      ['user', 'first, again'],
      ['jimi', 'Reply to childhood'],
    ]);
  });

  it('does not count a failed reply as a discussed intent (FR 5.6)', async () => {
    const sendMessage = vi
      .fn<ChatApi['sendMessage']>()
      .mockImplementationOnce(() => reply('childhood'))
      .mockRejectedValueOnce(new ApiError('timeout', 'too slow'))
      .mockImplementation(() => reply(null));
    const { result } = await ready(sendMessage);

    for (const text of ['one', 'two', 'three']) {
      act(() => result.current.send(text));
      await waitFor(() => expect(result.current.isTyping).toBe(false));
    }
    expect(sendMessage.mock.calls.map(([request]) => request.discussedIntentIds)).toEqual([
      [],
      ['childhood'],
      ['childhood'],
    ]);
  });

  it('ignores a failed reply that arrives after the component has gone', async () => {
    let fail!: (error: Error) => void;
    const sendMessage = vi.fn(() => new Promise<never>((_, reject) => (fail = reject)));
    const onReplyFailed = vi.fn();
    const { result, unmount } = await ready(sendMessage, noDelay, onReplyFailed);

    act(() => result.current.send('hello'));
    unmount();
    fail(new ApiError('network', 'offline'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onReplyFailed).not.toHaveBeenCalled();
  });

  it('shows each picture, GIF and emoji only the first time a reply brings it (FR 8.4, FR 8.5, FR 8.10)', async () => {
    const image = {
      src: '/images/brook-street.webp',
      alt: 'Brook Street',
      credits: [{ author: 'Spudgun67', source: 'https://example.org/p', licence: 'CC0' }],
    };
    const gif = { id: '7g8qU5SESGzyE', alt: 'A guitar on fire', width: 322, height: 240 };
    const media = { image, gif, emoji: '🎶' };
    const sendMessage = vi
      .fn<ChatApi['sendMessage']>()
      .mockResolvedValueOnce({ reply: 'First', intentId: 'brook-street', areaId: null, ...media })
      .mockResolvedValueOnce({
        reply: 'Again',
        intentId: 'kathy',
        areaId: null,
        ...media,
        emoji: '💂',
      })
      .mockResolvedValueOnce({ reply: 'Third', intentId: 'kathy', areaId: null, ...media });
    const { result } = await ready(sendMessage);

    for (const text of ['one', 'two', 'three']) {
      act(() => result.current.send(text));
      await waitFor(() => expect(result.current.isTyping).toBe(false));
    }
    const replies = result.current.messages.filter((m) => m.author === 'jimi').slice(1);
    expect(replies[0]).toMatchObject({ text: 'First', image, gif, emoji: '🎶' });
    // The same picture and GIF again: left out, but a new emoji still comes through.
    expect(replies[1].text).toBe('Again');
    expect(replies[1]).not.toHaveProperty('image');
    expect(replies[1]).not.toHaveProperty('gif');
    expect(replies[1].emoji).toBe('💂');
    // All three already shown: just the text.
    expect(replies[2]).not.toHaveProperty('image');
    expect(replies[2]).not.toHaveProperty('gif');
    expect(replies[2]).not.toHaveProperty('emoji');
  });

  it("keeps each reply's topic area and the areas from the greeting (FR 7.2)", async () => {
    const sendMessage = vi.fn(() =>
      Promise.resolve({ reply: 'Seattle, man.', intentId: 'birth', areaId: 'life-story' }),
    );
    const { result } = await ready(sendMessage);
    expect(result.current.areas).toEqual(START.areas);

    act(() => result.current.send('Where were you born?'));
    await waitFor(() => expect(result.current.isTyping).toBe(false));
    expect(result.current.messages.at(-1)).toMatchObject({ areaId: 'life-story' });
  });

  it('follows the reply with the closing message, after another typing pause (FR 7.3)', async () => {
    const sendMessage = vi.fn(() =>
      Promise.resolve({
        reply: 'Last topic.',
        intentId: 'woodstock',
        areaId: 'famous-gigs',
        closing: 'Thanks for coming to the show.',
      }),
    );
    let delay = 0;
    const { result } = await ready(sendMessage, () => delay);

    vi.useFakeTimers();
    delay = 1000;
    act(() => result.current.send('Tell me about Woodstock'));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    // The reply is there, and Jimi is typing again.
    expect(result.current.messages.at(-1)?.text).toBe('Last topic.');
    expect(result.current.isTyping).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current.messages.at(-1)).toMatchObject({
      author: 'jimi',
      text: 'Thanks for coming to the show.',
    });
    expect(result.current.isTyping).toBe(false);
  });

  it('follows the greeting with the tour poster message for the layout, typing first (FR 7.2)', async () => {
    const tourIntro = { wide: 'The poster is on your left.', narrow: 'Try the menu.' };
    const api = fakeApi(() => Promise.resolve({ ...START, tourIntro }));
    // Both defined once, as the hook asks, or each render would load the greeting again.
    const narrow = () => 'narrow' as const;
    const typingDelay = () => 1000;
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useConversation(api, { typingDelay, tourIntroLayout: narrow }),
    );

    await act(() => vi.advanceTimersByTimeAsync(1000));
    // The greeting is there, and Jimi is typing again, so nothing can be sent yet.
    expect(result.current.messages.map((m) => m.text)).toEqual([START.greeting]);
    expect(result.current.isTyping).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current.messages.map((m) => m.text)).toEqual([START.greeting, 'Try the menu.']);
    expect(result.current.messages[1]?.author).toBe('jimi');
    expect(result.current.isTyping).toBe(false);
  });
});
