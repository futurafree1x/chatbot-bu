import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { pageFromHash, useCurrentPage } from './useCurrentPage';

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
  it('follows the hash as it changes', () => {
    const { result } = renderHook(() => useCurrentPage());
    expect(result.current).toBe('chat');

    goTo('#/sources');
    expect(result.current).toBe('sources');

    goTo('#/');
    expect(result.current).toBe('chat');
  });
});
