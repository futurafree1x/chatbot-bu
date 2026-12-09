/** @file `suggestionsResponse`: the body of `GET /api/suggestions` (FR 1.5, FR 5.4). */
import type { Dialogue, Intent, SuggestionsResponse } from '@hendrix/shared';

/**
 * The body of `GET /api/suggestions` (FR 1.5, FR 5.4): every suggested question in the
 * dialogue file, in file order (the client shuffles them), each tagged with
 * - the topic area it leads to (the file calls it `area`, like its intents do; the API calls
 *   it `areaId`, like the `POST /api/messages` reply), and
 * - the intent Jimi answers it with, found by the same matcher that answers messages. The
 *   client stops suggesting a question once that intent has come up in the conversation,
 *   however the user asked it.
 *
 * A suggestion that matches no intent is left out, because the client couldn't tell when it
 * had been answered. The dialogue tests make sure that never happens with the real file.
 *
 * @param dialogue - The validated dialogue.
 * @param matchIntent - Finds the intent for a message (`createMatcher`).
 * @returns The response body, in the shape the API contract defines.
 */
export function suggestionsResponse(
  dialogue: Dialogue,
  matchIntent: (message: string) => Intent | undefined,
): SuggestionsResponse {
  const suggestions: SuggestionsResponse['suggestions'] = [];
  for (const { text, area } of dialogue.suggestions) {
    const intent = matchIntent(text);
    if (intent) suggestions.push({ text, areaId: area, intentId: intent.id });
  }
  return { suggestions };
}
