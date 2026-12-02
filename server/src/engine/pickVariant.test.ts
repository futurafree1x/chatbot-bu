import { describe, expect, it } from 'vitest';
import type { Variant } from '@hendrix/shared';
import { pickVariant } from './pickVariant';

const seventyThirty: Variant[] = [
  { text: 'A', weight: 70 },
  { text: 'B', weight: 30 },
];

/**
 * A tiny seeded random number generator (mulberry32). The same seed always gives the
 * same sequence, so tests that need "random" numbers are repeatable (NFR-11).
 *
 * @param seed - Any whole number.
 * @returns A function that returns numbers from 0 (inclusive) to 1 (exclusive).
 */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('pickVariant', () => {
  it('picks the first variant for lowest possible roll', () => {
    expect(pickVariant(seventyThirty, () => 0).text).toBe('A');
  });

  it('picks the last variant for the highest possible roll', () => {
    expect(pickVariant(seventyThirty, () => 0.9999).text).toBe('B');
  });

  it.each([
    { random: 0.69, expected: 'A' },
    { random: 0.7, expected: 'B' },
  ])('puts a roll of $random on the correct side of the 70% boundary', ({ random, expected }) => {
    expect(pickVariant(seventyThirty, () => random).text).toBe(expected);
  });
  it('always returns the only variant when there is one', () => {
    const only: Variant[] = [{ text: 'Only', weight: 100 }];
    expect(pickVariant(only, () => 0).text).toBe('Only');
    expect(pickVariant(only, () => 0.9999).text).toBe('Only');
  });

  it('handles three variants', () => {
    const three: Variant[] = [
      { text: 'A', weight: 50 },
      { text: 'B', weight: 30 },
      { text: 'C', weight: 20 },
    ];
    expect(pickVariant(three, () => 0.49).text).toBe('A');
    expect(pickVariant(three, () => 0.5).text).toBe('B');
    expect(pickVariant(three, () => 0.79).text).toBe('B');
    expect(pickVariant(three, () => 0.8).text).toBe('C');
  });
  it('matches the set probabilities within 2 percentage points over 10,000 picks (NFR-11)', () => {
    const random = seededRandom(42);
    let countA = 0;

    for (let i = 0; i < 10_000; i++) {
      if (pickVariant(seventyThirty, random).text === 'A') countA++;
    }

    const percentA = countA / 100;
    expect(percentA).toBeGreaterThanOrEqual(68);
    expect(percentA).toBeLessThanOrEqual(72);
  });
});
