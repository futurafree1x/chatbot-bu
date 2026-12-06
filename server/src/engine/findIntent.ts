import type { Intent } from '@hendrix/shared';
import { toWords } from './toWords';

export function findIntent(message: string, intents: Intent[]): Intent | undefined {
  const padded = ` ${toWords(message).join(' ')} `;;

  return intents.find((intent) =>
    intent.keywords.some((keyword) => padded.includes(` ${keyword} `)),
  ); // returns the first intent to pass the test that has at least one keyword
}
