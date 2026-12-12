/**
 * @file Checks on the real dialogue file's content that the schema alone doesn't cover, and on
 * the schema's own cross-checks of sources (NFR-21).
 */
import { DialogueSchema } from '@hendrix/shared';
import { describe, expect, it } from 'vitest';
import { loadDialogue } from './loadDialogue';

const dialogue = loadDialogue();

/**
 * Replies in the four topic areas that state no fact, so need no source (NFR-21): advice, and
 * replies where Jimi steers away from a question. A new reply missing from here needs a source.
 */
const NO_FACT_REPLIES = new Set([
  'death 1',
  'burial 1',
  'practice 1',
  'strings 2',
  'angel 1',
  'songwriting 1',
  'songwriting 2',
]);

describe('the dialogue content', () => {
  it.each(dialogue.areas.filter((area) => area.tracked))(
    'has at least eight intents in the $label topic area (FR 3.2)',
    (area) => {
      const intents = dialogue.intents.filter((intent) => intent.area === area.id);
      expect(intents.length).toBeGreaterThanOrEqual(8);
    },
  );

  it('lists the sources with their authors in alphabetical order, as APA lists are (FR 4.8)', () => {
    // The author is everything before the date, e.g. "Experience Hendrix, L.L.C", without the
    // full stop that ends it, so "Jimi Hendrix" comes before "Jimi Hendrix discography" (APA:
    // nothing comes before something).
    const authors = dialogue.sources.map((source) => source.apa.split(' (')[0].replace(/\.$/, ''));
    expect(authors).toEqual(
      [...authors].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
    );
  });

  it('gives every fact reply in the four topic areas a source (NFR-21)', () => {
    const tracked = new Set(dialogue.areas.filter((a) => a.tracked).map((a) => a.id));
    const missing = dialogue.intents
      .filter((intent) => tracked.has(intent.area))
      .flatMap((intent) =>
        intent.variants.flatMap((variant, v) =>
          variant.sourceId ? [] : [`${intent.id} ${v + 1}`],
        ),
      )
      .filter((reply) => !NO_FACT_REPLIES.has(reply));
    expect(missing).toEqual([]);
  });
});

describe('the dialogue schema, for sources (NFR-21)', () => {
  /** The real dialogue as raw JSON-like data, to break one thing at a time. */
  const raw = () => structuredClone(dialogue) as Record<string, unknown> & typeof dialogue;

  it('refuses a reply whose sourceId is not in the sources list', () => {
    const broken = raw();
    broken.intents[0].variants[0].sourceId = 'not-listed';
    const result = DialogueSchema.safeParse(broken);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/Unknown source "not-listed"/);
  });

  it('refuses a source listed twice', () => {
    const broken = raw();
    broken.sources = [...broken.sources, { ...broken.sources[0] }];
    const result = DialogueSchema.safeParse(broken);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/listed twice/);
  });
});
