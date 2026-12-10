import { describe, expect, it } from 'vitest';
import type { Intent } from '@hendrix/shared';
import { createMatcher } from './createMatcher';

/** Builds a minimal intent; only the id and keywords matter for matching. */
function intentWith(id: string, keywords: string[]): Intent {
  return { id, area: 'general', keywords, variants: [{ text: 'Reply.', weight: 100 }] };
}

describe('createMatcher', () => {
  const match = createMatcher([
    intentWith('favourite-guitar', ['guitar', 'strat']),
    intentWith('first-guitar', ['first guitar']),
    intentWith('monterey', ['monterey', 'burning guitar']),
    intentWith('woodstock', ['woodstock']),
  ]);

  it('returns the intent whose keyword is in the message', () => {
    expect(match('tell me about woodstock')?.id).toBe('woodstock');
  });

  it('returns undefined when nothing matches', () => {
    expect(match('do you like pizza')).toBeUndefined();
  });

  it('prefers a rare word over a common one', () => {
    // "guitar" is used by 3 intents, "monterey" by 1
    expect(match('why did you burn your guitar at monterey')?.id).toBe('monterey');
  });

  it('prefers a matching phrase over one of its words on its own', () => {
    expect(match('what was your first guitar')?.id).toBe('first-guitar');
  });

  it('keeps the first intent in the list when two scores tie', () => {
    const tied = createMatcher([intentWith('first', ['strat']), intentWith('second', ['strat'])]);
    expect(tied('strat')?.id).toBe('first');
  });

  it.each(['guitar first', 'first electric guitar'])(
    'only matches a phrase when its words are together and in order: "%s"',
    (message) => {
      expect(match(message)?.id).not.toBe('first-guitar');
    },
  );
    it('prefers a matching safety intent over any topic intent (FR 2.6, FR 2.7)', () => {
    const withSafety = createMatcher([
      intentWith('favourite-guitar', ['guitar', 'electric guitar']),
      { ...intentWith('drugs', ['drugs']), safety: true },
    ]);
    // "electric guitar" scores higher than "drugs", but the safety intent still wins
    expect(withSafety('did drugs change your electric guitar playing')?.id).toBe('drugs');
    expect(withSafety('what electric guitar do you play')?.id).toBe('favourite-guitar');
  });
});
