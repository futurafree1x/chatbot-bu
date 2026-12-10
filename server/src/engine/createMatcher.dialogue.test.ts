import { describe, expect, it } from 'vitest';
import { loadDialogue } from '../content/loadDialogue';
import { createMatcher } from './createMatcher';

/**
 * Regression tests against the real dialogue file: real questions that should reach the
 * right intent. If a content change or a matcher change breaks one, this fails.
 */
describe('createMatcher with the real dialogue', () => {
  const match = createMatcher(loadDialogue().intents);

  it.each([
    // the first-match finder got these wrong, because an earlier intent mentions "guitar"
    { message: 'Why did you burn your guitar at Monterey?', intentId: 'monterey' },
    { message: 'What was your first guitar?', intentId: 'first-guitar' },
    { message: 'What was your first electric guitar?', intentId: 'first-electric' },
    { message: 'Tell me about the Star Spangled Banner at Woodstock', intentId: 'anthem' },
    // these already worked and must keep working
    { message: 'What guitar do you play?', intentId: 'favourite-guitar' },
    { message: 'Tell me about Woodstock', intentId: 'woodstock' },
    { message: 'Did you play with Little Richard?', intentId: 'little-richard' },
    { message: 'How\u2019s it going?', intentId: 'how-are-you' },
    // plurals and possessives (FR 2.3)
    { message: 'What guitars do you play?', intentId: 'favourite-guitar' },
    { message: 'Do you have any brothers?', intentId: 'brother' },
    { message: 'Who was your parent?', intentId: 'parents' },
    { message: "What happened on Lulu's TV show?", intentId: 'lulu' },
    { message: 'Tell me about Band of Gypsies', intentId: 'band-of-gypsys' },
    { message: 'What amps did you use?', intentId: 'amps' },
  ])('"$message" → $intentId', ({ message, intentId }) => {
    expect(match(message)?.id).toBe(intentId);
  });

  it.each([
    ['Tell me about Purple Haze', '0wJoRiX5K5BxlqZTolB2LD'],
    ['Can you play Voodoo Child (Slight Return)?', '2AxCeJ6PSsBYiTckM0HLY7'],
    ['Can you play Voodoo Chile?', '0auKlivXpm76wR63mMJ3pR'],
    ['Play the song Are You Experienced', '02POyqtbrdmYQ3RxsTrYMD'],
    ['Tell me about the album Are You Experienced', undefined],
    ['Why did you set your guitar on fire at Monterey?', undefined],
  ])('matches the Spotify track for "%s"', (message, trackId) => {
    expect(match(message)?.spotifyTrackId).toBe(trackId);
  });
});
