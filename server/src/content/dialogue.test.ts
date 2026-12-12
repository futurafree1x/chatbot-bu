/**
 * @file Checks on the real dialogue file's content that the schema alone doesn't cover.
 */
import { describe, expect, it } from 'vitest';
import { loadDialogue } from './loadDialogue';

const dialogue = loadDialogue();

describe('the dialogue content', () => {
  it.each(dialogue.areas.filter((area) => area.tracked))(
    'has at least eight intents in the $label topic area (FR 3.2)',
    (area) => {
      const intents = dialogue.intents.filter((intent) => intent.area === area.id);
      expect(intents.length).toBeGreaterThanOrEqual(8);
    },
  );
});
