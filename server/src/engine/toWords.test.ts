import { describe, expect, it } from 'vitest';
import { toWords } from './toWords';

describe('toWords', () => {
  it('lowercases and splits into words', () => {
    expect(toWords('What GUITAR do you play')).toEqual(['what', 'guitar', 'do', 'you', 'play']);
  });

  it('removes punctuation and extra spaces', () => {
    expect(toWords('  guitar?!  ...strat... ')).toEqual(['guitar', 'strat']);
  });

  it('treats hyphens as spaces', () => {
    expect(toWords('LITTLE-RICHARD')).toEqual(['little', 'richard']);
  });

  it.each(["How's it going", 'How\u2019s it going'])('removes apostrophes: "%s"', (text) => {
    expect(toWords(text)).toEqual(['hows', 'it', 'going']);
  });

  it('returns an empty list for text with no letters or digits', () => {
    expect(toWords('?!...')).toEqual([]);
  });
});
