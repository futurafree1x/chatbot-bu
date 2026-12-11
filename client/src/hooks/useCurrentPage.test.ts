import { act, renderHook } from '@testing-library/react';
import type { MouseEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followPageLink, goToPage, pageFromHash, useCurrentPage } from './useCurrentPage';

/** Sets the hash and fires `hashchange` straight away, as a browser would. */
function goTo(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

afterEach(() => {
  window.location.hash = '';
});

describe('pageFromHash', () => {
  it('maps each menu link to its page', () => {
    expect(pageFromHash('#/')).toBe('chat');
    expect(pageFromHash('#/sources')).toBe('sources');
  });

  it('falls back to the chat for no hash or an unknown one', () => {
    expect(pageFromHash('')).toBe('chat');
    expect(pageFromHash('#/nope')).toBe('chat');
  });
});

describe('useCurrentPage', () => {
  it('follows goToPage, adding a history entry so Back works', () => {
    const { result } = renderHook(() => useCurrentPage());
    const entries = window.history.length;

    act(() => goToPage('#/sources'));
    expect(result.current).toBe('sources');
    expect(window.location.hash).toBe('#/sources');
    expect(window.history.length).toBe(entries + 1);

    // Back: the browser restores the hash and fires popstate.
    act(() => {
      window.history.replaceState(null, '', '#/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current).toBe('chat');
  });

  it('opens a page from a plain link click, but leaves modifier clicks to the browser', () => {
    const click = (extra: Partial<MouseEvent> = {}) => {
      const event = { button: 0, defaultPrevented: false, preventDefault: vi.fn(), ...extra };
      act(() => followPageLink(event as unknown as MouseEvent, '#/tour'));
      return event.preventDefault;
    };
    const { result } = renderHook(() => useCurrentPage());

    expect(click({ ctrlKey: true })).not.toHaveBeenCalled();
    expect(click({ button: 1 })).not.toHaveBeenCalled();
    expect(result.current).toBe('chat');

    expect(click()).toHaveBeenCalledOnce();
    expect(result.current).toBe('tour');
  });

  it('follows the hash as it changes', () => {
    const { result } = renderHook(() => useCurrentPage());
    expect(result.current).toBe('chat');

    goTo('#/sources');
    expect(result.current).toBe('sources');

    goTo('#/');
    expect(result.current).toBe('chat');
  });
});
