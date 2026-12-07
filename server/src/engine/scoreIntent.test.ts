import { describe, expect, it } from 'vitest';
import type { Intent } from '@hendrix/shared';
import { scoreIntent } from './scoreIntent';
import { toWords } from './toWords';

/** Builds a minimal intent with the given keywords; the other fields don't affect scoring. */
function intentWith(keywords: string[]): Intent {
  return {
    id: 'test-intent',
    area: 'general',
    keywords,
    variants: [{ text: 'Reply.', weight: 100 }],
  };
}

describe('scoreIntent', () => {
  it('scores 0 when no keyword matches', () => {
    expect(scoreIntent(toWords('tell me about london'), intentWith(['guitar']))).toBe(0);
  });

  it('scores 1 for a matched single-word keyword', () => {
    expect(scoreIntent(toWords('what guitar do you play'), intentWith(['guitar']))).toBe(1);
  });

  it('scores one point per word for a matched phrase', () => {
    expect(
      scoreIntent(toWords('did you play with little richard'), intentWith(['little richard'])),
    ).toBe(2);
  });

  it('adds up every matched keyword', () => {
    const intent = intentWith(['guitar', 'strat', 'fender']);
    expect(scoreIntent(toWords('is your fender strat a good guitar'), intent)).toBe(3);
  });

  it('only matches whole words', () => {
    expect(scoreIntent(toWords('this is history'), intentWith(['hi']))).toBe(0);
  });
});
