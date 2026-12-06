import { describe, expect, it } from 'vitest';
import type { Intent } from '@hendrix/shared';
import { findIntent } from './findIntent';

/** A small set of intents to match against. Only the fields findIntent uses matter here. */
const intents: Intent[] = [
  {
    id: 'favourite-guitar',
    area: 'guitars-technique',
    keywords: ['guitar', 'strat'],
    variants: [{ text: 'The Strat, man.', weight: 100 }],
  },
  {
    id: 'woodstock',
    area: 'famous-gigs',
    keywords: ['woodstock'],
    variants: [{ text: 'We closed the festival.', weight: 100 }],
  },
  {
    id: 'greeting',
    area: 'general',
    keywords: ['hi', 'hello'],
    variants: [{ text: 'Hey, man.', weight: 100 }],
  },
  {
    id: 'little-richard',
    area: 'life-story',
    keywords: ['little richard'],
    variants: [{ text: 'I played in his band.', weight: 100 }],
  },
  {
    id: 'how-are-you',
    area: 'general',
    keywords: ['hows it going'],
    variants: [{ text: 'Groovy, man.', weight: 100 }],
  },
];

describe('findIntent', () => {
  it('finds the intent whose keyword is in the message', () => {
    expect(findIntent('what guitar do you play', intents)?.id).toBe('favourite-guitar');
  });

  it.each(['What GUITAR do you play', 'Tell me about WoodStock'])(
    'ignores letter case: "%s"',
    (message) => {
      expect(findIntent(message, intents)).toBeDefined();
    },
  );

  it.each(['guitar?', 'woodstock!!!', '...hello...', '"strat"'])(
    'ignores punctuation: "%s"',
    (message) => {
      expect(findIntent(message, intents)).toBeDefined();
    },
  );

  it.each(['this is history', 'chill out', 'guitarist'])(
    'only matches whole words: "%s" matches nothing',
    (message) => {
      expect(findIntent(message, intents)).toBeUndefined();
    },
  );

  it.each(['', 'tell me about london', '1234'])(
    'returns undefined when nothing matches: "%s"',
    (message) => {
      expect(findIntent(message, intents)).toBeUndefined();
    },
  );

  it.each(['Did you play with Little Richard?', 'little   richard', 'LITTLE-RICHARD!'])(
    'matches a multi-word keyword: "%s"',
    (message) => {
      expect(findIntent(message, intents)?.id).toBe('little-richard');
    },
  );

  it.each(['richard little', 'little big richard', 'a little', 'richard'])(
    'only matches a phrase when its words are together and in order: "%s"',
    (message) => {
      expect(findIntent(message, intents)).toBeUndefined();
    },
  );

  // \u2019 is the curly apostrophe (’) that phone keyboards insert instead of '
  it.each(["How's it going?", 'How\u2019s it going?', 'hows it going'])(
    'ignores apostrophes, including the curly one phones use: "%s"',
    (message) => {
      expect(findIntent(message, intents)?.id).toBe('how-are-you');
    },
  );
});
