import { describe, expect, it } from 'vitest';
import { allowedEdits, editDistance, isTypoOf } from './isTypoOf';

describe('editDistance', () => {
  it('counts added, removed and changed letters', () => {
    expect(editDistance('guitar', 'guitar')).toBe(0);
    expect(editDistance('gutar', 'guitar')).toBe(1);
    expect(editDistance('guittar', 'guitar')).toBe(1);
    expect(editDistance('quitar', 'guitar')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });

  it('counts two neighbouring letters swapped as one change', () => {
    expect(editDistance('guitra', 'guitar')).toBe(1);
  });
});

describe('allowedEdits', () => {
  it('allows none under six letters, one up to eight and two from nine', () => {
    expect(allowedEdits('amp')).toBe(0);
    expect(allowedEdits('music')).toBe(0);
    expect(allowedEdits('rhythm')).toBe(1);
    expect(allowedEdits('feedback')).toBe(1);
    expect(allowedEdits('woodstock')).toBe(2);
  });
});

describe('isTypoOf (FR 2.4)', () => {
  it('accepts likely typos of longer keyword words', () => {
    expect(isTypoOf('woodstok', 'woodstock')).toBe(true);
    expect(isTypoOf('woodstck', 'woodstock')).toBe(true);
    expect(isTypoOf('stratocastr', 'stratocaster')).toBe(true);
    expect(isTypoOf('guitra', 'guitar')).toBe(true);
  });

  it('rejects other real words and too many changes', () => {
    expect(isTypoOf('magic', 'music')).toBe(false);
    expect(isTypoOf('think', 'thank')).toBe(false);
    expect(isTypoOf('other', 'mother')).toBe(false);
    expect(isTypoOf('woodstack', 'woodstock')).toBe(true);
    expect(isTypoOf('wodstak', 'woodstock')).toBe(false);
    expect(isTypoOf('gutaar', 'guitar')).toBe(false);
  });

  it('leaves short keyword words exact, and an exact match is not a typo', () => {
    expect(isTypoOf('amps', 'amp')).toBe(false);
    expect(isTypoOf('guitar', 'guitar')).toBe(false);
  });
});
