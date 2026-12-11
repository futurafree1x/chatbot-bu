import type { Intent, TopicArea } from '@hendrix/shared';
import { describe, expect, it } from 'vitest';
import { isClosingReply } from './isClosingReply';

const areas: TopicArea[] = [
  { id: 'life', label: 'Life', tracked: true },
  { id: 'gigs', label: 'Gigs', tracked: true },
  { id: 'chat', label: 'Small talk', tracked: false },
];
const intent = (id: string, area: string): Intent => ({
  id,
  area,
  keywords: [id],
  variants: [{ text: id, weight: 100 }],
});
const intents = [
  intent('born', 'life'),
  intent('army', 'life'),
  intent('woodstock', 'gigs'),
  intent('hello', 'chat'),
];

describe('isClosingReply (FR 7.3)', () => {
  it('is true for the reply that completes the last tracked area', () => {
    expect(isClosingReply(areas, intents, ['born'], 'gigs')).toBe(true);
  });

  it('is false while an area is still unexplored', () => {
    expect(isClosingReply(areas, intents, [], 'gigs')).toBe(false);
    expect(isClosingReply(areas, intents, ['born', 'army'], 'life')).toBe(false);
  });

  it('is false once every area was already covered, so it comes only once', () => {
    expect(isClosingReply(areas, intents, ['born', 'woodstock'], 'gigs')).toBe(false);
    expect(isClosingReply(areas, intents, ['born', 'woodstock'], 'life')).toBe(false);
  });

  it("doesn't count untracked areas, the fallback or unknown intents", () => {
    expect(isClosingReply(areas, intents, ['born', 'hello'], 'chat')).toBe(false);
    expect(isClosingReply(areas, intents, ['born'], null)).toBe(false);
    expect(isClosingReply(areas, intents, ['no-such-intent'], 'gigs')).toBe(false);
  });
});
