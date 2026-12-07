import { describe, expect, it } from 'vitest';
import type { Intent } from '@hendrix/shared';
import { countWordUse } from './countWordUse';

/** Builds a minimal intent with the given keywords; the other fields don't matter here. */
function intentWith(id: string, keywords: string[]): Intent {
  return { id, area: 'general', keywords, variants: [{ text: 'Reply.', weight: 100 }] };
}

describe('countWordUse', () => {
  const intents = [
    intentWith('favourite-guitar', ['guitar', 'strat']),
    intentWith('first-guitar', ['first guitar']),
    intentWith('monterey', ['monterey', 'burning guitar']),
  ];

  it('counts how many intents use each word, including words inside phrases', () => {
    const wordUse = countWordUse(intents);
    expect(wordUse.get('guitar')).toBe(3);
    expect(wordUse.get('monterey')).toBe(1);
    expect(wordUse.get('first')).toBe(1);
  });

  it('counts a word once per intent, even if that intent uses it twice', () => {
    const wordUse = countWordUse([intentWith('a', ['guitar', 'electric guitar'])]);
    expect(wordUse.get('guitar')).toBe(1);
  });

  it('does not include words that no keyword uses', () => {
    expect(countWordUse(intents).has('london')).toBe(false);
  });
});
