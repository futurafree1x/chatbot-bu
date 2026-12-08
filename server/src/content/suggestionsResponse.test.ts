import { DialogueSchema, SuggestionsResponseSchema } from '@hendrix/shared';
import { describe, expect, it } from 'vitest';
import { createMatcher } from '../engine/createMatcher';
import { loadDialogue } from './loadDialogue';
import { suggestionsResponse } from './suggestionsResponse';

describe('suggestionsResponse (FR 5.4)', () => {
  const dialogue = loadDialogue();
  const match = createMatcher(dialogue.intents);

  it('sends every suggestion with its area and intent, in the shape the API contract defines', () => {
    const body = suggestionsResponse(dialogue, match);
    expect(SuggestionsResponseSchema.safeParse(body).success).toBe(true);
    expect(body.suggestions).toHaveLength(dialogue.suggestions.length);
    expect(body.suggestions[0]).toEqual({
      text: dialogue.suggestions[0].text,
      areaId: dialogue.suggestions[0].area,
      intentId: match(dialogue.suggestions[0].text)?.id,
    });
  });

  it('leaves out a suggestion that matches no intent', () => {
    const body = suggestionsResponse(dialogue, (text) =>
      text === dialogue.suggestions[0].text ? undefined : match(text),
    );
    expect(body.suggestions).toHaveLength(dialogue.suggestions.length - 1);
    expect(body.suggestions.map((s) => s.text)).not.toContain(dialogue.suggestions[0].text);
  });
});

describe('the suggested questions in the real dialogue (FR 1.5)', () => {
  const dialogue = loadDialogue();
  const match = createMatcher(dialogue.intents);

  // A suggestion Jimi can't answer would get the fallback reply, so each must reach an intent
  // in the area it is tagged with.
  it.each(dialogue.suggestions)('"$text" gets an answer about $area', ({ text, area }) => {
    expect(match(text)?.area).toBe(area);
  });

  it('has no repeats', () => {
    const texts = dialogue.suggestions.map((s) => s.text.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe('DialogueSchema: suggestions (FR 5.1)', () => {
  const dialogue = loadDialogue();
  const withSuggestions = (suggestions: unknown) => ({ ...dialogue, suggestions });

  it('refuses a suggestion whose area is not listed', () => {
    const result = DialogueSchema.safeParse(
      withSuggestions([...dialogue.suggestions, { text: 'Hi?', area: 'no-such-area' }]),
    );
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/Unknown area "no-such-area"/);
  });

  it('refuses a suggestion longer than a message may be', () => {
    const tooLong = { text: 'a'.repeat(101), area: 'life-story' };
    expect(DialogueSchema.safeParse(withSuggestions([tooLong, tooLong])).success).toBe(false);
  });

  it('needs at least two, because two are shown at a time', () => {
    expect(
      DialogueSchema.safeParse(withSuggestions(dialogue.suggestions.slice(0, 1))).success,
    ).toBe(false);
  });
});
