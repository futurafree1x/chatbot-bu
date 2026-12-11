/**
 * @file `isClosingReply`: whether a reply is the one that completes every tracked topic, so
 * Jimi's one-off closing message goes with it (FR 7.3).
 */
import type { Intent, TopicArea } from '@hendrix/shared';

/**
 * True when the topics discussed before this reply did not yet cover every tracked area, and
 * this reply's area completes them. That happens on exactly one reply in a conversation, so
 * the closing message comes once, and the server needs no memory: the client sends the
 * intents discussed so far with every message (FR 5.6).
 *
 * Unknown intent IDs (say, from an older version of the dialogue) are ignored, and untracked
 * areas such as small talk don't count (FR 7.2).
 *
 * @param areas - Every topic area in the dialogue.
 * @param intents - Every intent, to look up the areas of the discussed ones.
 * @param discussedIntentIds - The intents discussed before this message, from the request.
 * @param replyAreaId - The area of this reply's intent, or null for the fallback.
 */
export function isClosingReply(
  areas: TopicArea[],
  intents: Intent[],
  discussedIntentIds: string[],
  replyAreaId: string | null,
): boolean {
  const tracked = new Set(areas.filter((area) => area.tracked).map((area) => area.id));
  if (tracked.size === 0) return false;

  const areaOf = new Map(intents.map((intent) => [intent.id, intent.area]));
  const before = new Set<string>();
  for (const id of discussedIntentIds) {
    const area = areaOf.get(id);
    if (area !== undefined && tracked.has(area)) before.add(area);
  }
  if (before.size === tracked.size) return false; // already complete: the closing came earlier

  const after = new Set(before);
  if (replyAreaId !== null && tracked.has(replyAreaId)) after.add(replyAreaId);
  return after.size === tracked.size;
}
