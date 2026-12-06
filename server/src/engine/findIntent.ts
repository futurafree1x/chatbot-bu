import type { Intent } from '@hendrix/shared';

export function findIntent(message: string, intents: Intent[]): Intent | undefined {
  const words = message
    .toLowerCase()
    .replace(/['\u2019]/g, '') // remove apostrophes: ' and the curly ’ 
    .split(/[^a-z0-9]+/) // split words into anything that isnt a letter or a digit
    .filter((word) => word !== ''); // splits sentences by characters that aren't a letter or digits to find keywords
    
    const padded = ` ${words.join(' ')} `;

  return intents.find((intent) => intent.keywords.some((keyword) => padded.includes(` ${keyword} `)),);; // returns the first intent to pass the test that has at least one keyword
}
