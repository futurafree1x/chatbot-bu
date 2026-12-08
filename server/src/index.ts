/**
 * @file Starts the server: loads and checks Jimi's dialogue, then listens on port 3001.
 * Everything else, including the routes, is in `app.ts`.
 */
import { loadDialogue } from './content/loadDialogue';
import { createApp } from './app';
import { createMatcher } from './engine/createMatcher';
import { createSpotifyEmbedCache } from './spotify/spotifyEmbedCache';

const PORT = 3001;

// Load and validate Jimi's dialogue before accepting any requests (FR 5.1, FR 5.5).
const dialogue = loadDialogue();
const app = createApp({
  dialogue,
  matchIntent: createMatcher(dialogue.intents),
  // Song players, kept in memory so replies don't wait for Spotify each time (FR 8.9, NFR-7).
  getSpotifyEmbed: createSpotifyEmbedCache(),
});

app.listen(PORT, () => {
  console.log(`Loaded ${dialogue.intents.length} intents across ${dialogue.areas.length} areas.`);
  console.log(`Server running at http://localhost:${PORT}`);
});
