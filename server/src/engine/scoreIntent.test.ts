import { describe, expect, it } from 'vitest';
import type { Intent } from '@hendrix/shared';
import { scoreIntent, TYPO_WEIGHT } from './scoreIntent';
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

  it('makes a word worth less the more intents use it', () => {
    const wordUse = new Map([
      ['guitar', 4],
      ['monterey', 1],
    ]);
    const message = toWords('why did you burn your guitar at monterey');

    expect(scoreIntent(message, intentWith(['guitar']), wordUse)).toBe(0.25);
    expect(scoreIntent(message, intentWith(['monterey']), wordUse)).toBe(1);
  });

  it('counts a keyword typed with a typo at half the score (FR 2.4)', () => {
    expect(scoreIntent(toWords('what was woodstok like'), intentWith(['woodstock']))).toBe(
      TYPO_WEIGHT,
    );
    expect(
      scoreIntent(toWords('did you play with litle richard'), intentWith(['little richard'])),
    ).toBe(2 * TYPO_WEIGHT);
  });

  it('counts the exact match when a keyword appears both exactly and with a typo', () => {
    expect(scoreIntent(toWords('woodstok or woodstock'), intentWith(['woodstock']))).toBe(1);
  });

  it('ignores typos when told to, as for safety intents', () => {
    expect(
      scoreIntent(toWords('i play drums'), intentWith(['drugs']), new Map(), { typos: false }),
    ).toBe(0);
    expect(
      scoreIntent(toWords('what was woodstok like'), intentWith(['woodstock']), new Map(), {
        typos: false,
      }),
    ).toBe(0);
  });
});
