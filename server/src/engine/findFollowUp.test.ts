import type { Intent } from '@hendrix/shared';
import { describe, expect, it } from 'vitest';
import { findFollowUp } from './findFollowUp';

/** Builds a minimal intent; only the id matters for follow-ups. */
function intentWith(id: string): Intent {
  return { id, area: 'general', keywords: [id], variants: [{ text: 'Reply.', weight: 100 }] };
}

const intents = [intentWith('woodstock'), intentWith('monterey')];
const phrases = ['tell me more', 'go on', 'why'];

describe('findFollowUp', () => {
  it('returns the most recently discussed intent for a follow-up phrase', () => {
    const result = findFollowUp('Tell me more!', ['monterey', 'woodstock'], phrases, intents);
    expect(result?.id).toBe('woodstock');
  });

  it.each(['go on', 'Why?', 'ok, tell me more please'])(
    'recognises "%s" as a follow-up',
    (message) => {
      expect(findFollowUp(message, ['woodstock'], phrases, intents)?.id).toBe('woodstock');
    },
  );

  it('returns undefined when nothing has been discussed yet', () => {
    expect(findFollowUp('tell me more', [], phrases, intents)).toBeUndefined();
  });

  it('returns undefined when the message is not a follow-up', () => {
    expect(findFollowUp('do you like pizza', ['woodstock'], phrases, intents)).toBeUndefined();
  });

  it('returns undefined when the previous intent no longer exists', () => {
    expect(findFollowUp('tell me more', ['old-intent'], phrases, intents)).toBeUndefined();
  });

  it('only matches whole words, so "whyever" is not "why"', () => {
    expect(findFollowUp('whyever', ['woodstock'], phrases, intents)).toBeUndefined();
  });
});
