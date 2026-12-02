import {describe, expect, it} from 'vitest';
import type {Variant} from '@hendrix/shared';
import {pickVariant} from './pickVariant';

const seventyThirty: Variant[] = [
    {text: 'A', weight: 70},
    {text: 'B', weight: 30},
];

describe('pickVariant', () => {
    it('picks the first variant for lowest possible roll', () => {
            expect(pickVariant(seventyThirty, () => 0).text).toBe('A');
        });

    it('picks the last variant for the highest possible roll', () => {
        expect(pickVariant(seventyThirty, () => 0.9999).text).toBe('B');
        }
    )

it.each([
    { random: 0.69, expected: 'A' },
    { random: 0.7, expected: 'B' },
  ])('puts a roll of $random on the correct side of the 70% boundary', ({ random, expected }) => {
    expect(pickVariant(seventyThirty, () => random).text).toBe(expected);
  });
});