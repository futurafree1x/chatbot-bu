# Matching test messages (NFR-9, NFR-10)

The 210 messages used to test the matcher were generated with **Google Gemini** on 12 December 2026, not written by real users. Real users could not be recruited in time. AI-written messages may be tidier and more predictable than real ones, and the report states this as a limitation.

- **On-topic (NFR-9):** 150 messages, in five categories: life story, famous gigs, guitars and playing, music and albums, and anything else.
- **Off-topic (NFR-10):** 60 messages with nothing to do with Jimi Hendrix or music.
- **Labels:** Claude, an AI assistant, labelled each message on 12 December 2026 in `matching-labels.xlsx`, before the matcher had been run on any of them, using these rules:
  - **Subject rule:** a message gets the intent about the same thing, even if its replies don't cover the exact detail (e.g. "what did u wear to woodstock" → `woodstock`).
  - **No match:** `fallback` when no intent is about that subject (e.g. pets, favourite food).
  - **Two equally good intents:** an "also acceptable" second label, for 21 messages; the test accepts either.

  The team spot-checks the labels and changes any they disagree with.
- **Result:** 105 messages are labelled with an intent and 105 with `fallback`. One message written as off-topic, "Tell me a funny joke", has an intent (`joke`), so it counts as on-topic.

## Baseline (12 December 2026, before any tuning)

The matcher was run once on the labelled set, at commit `8164ccd` on main.

| Requirement | Result | Target |
| :---- | :---- | :---- |
| NFR-9: on-topic messages routed correctly | 85 of 151 (56.3%) | 85% |
| NFR-10: off-topic messages sent to the fallback | 56 of 59 (94.9%) | 90% |

Of the on-topic messages labelled with an intent, 41 of 105 were matched correctly. Of those labelled `fallback`, 44 of 46 got the fallback.

## Prompt given to Gemini

The first batch (ids 1–175) came from this prompt, quoted as written:

```text
you, a university student, are writing test messages for my jimi hendirx chatbot,
Ask Jimi Hendrix: help test our chatbot
Description:


We're a group of university students building a chatbot where you can chat with Jimi Hendrix about his life, gigs, guitars and music. We need questions from to test whether it understands what you ask.

Just write what you'd naturally type to a chatbot. There are no wrong answers, and you don't need to know anything about Jimi Hendrix. Typos and casual wording are welcome. use casual formatting (some upper case, some lower case, some with missing panctuation etc)

Each answer can be up to 100 characters.


Ask Jimi something about his life.
Ask Jimi something about a famous gig or concert he played.
Ask Jimi something about his guitars or how he played.
Ask Jimi something about his music, songs or albums.
Ask Jimi anything else you'd like to know.
Type something that has nothing to do with Jimi Hendrix or music.
Type something else that has nothing to do with Jimi Hendrix or music.
give me 150-200 questions/statements
send it to me as csv
```

A second batch (ids 176–210) was added in the same conversation, to reach 150 on-topic and 60 off-topic messages. Gemini returned five more for each category, in the same CSV format. The follow-up given to Gemini was:

```text
about 25 more on-topic and 10 more off-topic
```

## After tuning on this set (12 December 2026)

The changes were:
- **Typo tolerance (FR 2.4).**
- **Keywords removed** that caught unrelated questions: "guitar" from `favourite-guitar`, and "animals" (now "the animals") from `chas-chandler`.
- **Keywords added** for wordings people use: single words such as "nervous", "band", "teeth" and "beatles", and phrases such as "your band" and "become famous".

| Requirement | Result | Target |
| :---- | :---- | :---- |
| NFR-9: on-topic messages routed correctly | 144 of 151 (95.4%) | 85% |
| NFR-10: off-topic messages sent to the fallback | 57 of 59 (96.6%) | 90% |

Because the keywords were tuned on these messages, this score overstates how well the matcher does on new ones. The score reported for NFR-9 and NFR-10 comes from a fresh, held-out set, generated and labelled the same way before the matcher sees it.

## First held-out set, which became tuning set 2 (12 December 2026)

Gemini generated a second set of 210 messages in the same categories, now `server/src/content/test-sets/tuning-2.json`. Claude labelled them under the same rules and saved the labels before the matcher was run on any of them. The matcher was then run once, at the tuned state above.

| Requirement | Result | Target |
| :---- | :---- | :---- |
| NFR-9: on-topic messages routed correctly | 114 of 152 (75.0%) | 85% |
| NFR-10: off-topic messages sent to the fallback | 52 of 58 (89.7%) | 90% |

The gap between this and the first set's 95.4% and 96.6% is overfitting: tuning on one set made the matcher better at that set than at new messages. Most misses fell into three groups:
- **Reasonable questions no keyword covered**, which got the fallback: TikTok, video games, "song titles".
- **Single-word keywords added during tuning** that caught unrelated messages: "fast" ("my phone battery dies so fast"), "beginner" ("a good workout for beginners"), "teeth" ("how many teeth do adults have").
- **Off-topic words that are also keywords:** "practice Spanish".

The team decided to do one more round:
1. Tune on this set as well, so it became tuning set 2.
2. Score a third, fresh set, which is the final held-out set (`held-out.json`). Its score is the one reported, whatever it is, with no further tuning after it.

## Second tuning round (12 December 2026)

The changes were:
- **Single words made into phrases** where they had caught unrelated messages: "fast" → "play fast", "teeth" → "your teeth", "picks" → "guitar pick", "dad" → "your dad", "new york" → "in new york". "beginner", "solo" and "got famous" were removed, and "scared" became "scary".
- **Keywords added for questions nothing covered:** TikTok, video games, electric cars, hippies, "change the world", nickname, unreleased songs, first single, cover songs, song titles, melody, producing, "how are u", "end this chat".

| Set | NFR-9 (target 85%) | NFR-10 (target 90%) |
| :---- | :---- | :---- |
| Tuning set 1 | 145 of 151 (96.0%) | 57 of 59 (96.6%) |
| Tuning set 2 | 146 of 152 (96.1%) | 57 of 58 (98.3%) |

## Final held-out set (12 December 2026)

Gemini generated a third set in the same chat (`server/src/content/test-sets/held-out.json`). The follow-up given to Gemini was:

```text
give me 210 new ones in the same csv format: 30 for each of the five jimi categories and 30 for each of the two off-topic ones. all of them must be different from every message you've written so far
```

Its reply was cut off after message 188, so the rest was asked for with:

```text
your message got cut off after 188, send the rest from 189 to 210 in the same csv format
```

Claude labelled all 210 messages under the same rules and saved the labels before the matcher was run on any of them. 76 messages have an intent and 134 are labelled `fallback` (150 count as on-topic and 60 as off-topic). This set leans harder on the redirect than the first two: many "anything else" questions (McDonald's, chess, the moon landing) have no intent, so the right answer for them is the redirect.

### Result: the score reported for NFR-9 and NFR-10

The matcher was run once on this set, after the second tuning round, with no tuning afterwards.

| Requirement | Result | Target |
| :---- | :---- | :---- |
| NFR-9: on-topic messages routed correctly | 115 of 150 (76.7%) | 85%: **not met** |
| NFR-10: off-topic messages sent to the fallback | 54 of 60 (90.0%) | 90%: **met** |

How the scores moved over the three rounds:

| Round | NFR-9 | NFR-10 |
| :---- | :---- | :---- |
| Set 1, before any tuning | 56.3% | 94.9% |
| Set 2, after tuning on set 1 | 75.0% | 89.7% |
| Set 3 (final), after tuning on sets 1 and 2 | 76.7% | 90.0% |
| Sets 1 and 2 themselves, after tuning | about 96% | 96–98% |

**What the misses show:**
- **Questions worded in ways no keyword covers** (most of the 35 on-topic misses): "did u have a middle name", "hardest chord to play", "play rhythm and lead at the same time", "Did you ever play a Telecaster". Keyword matching only recognises wordings someone has thought of in advance. Each tuning round added wordings, but new questions keep finding new ones; the held-out score rose only from 75.0% to 76.7% while the tuned sets reached about 96%.
- **The closest intent wins even when it is the wrong one:** "your parents name you johnny" went to `parents` rather than `birth-name`, and "Did you like the band Cream" went to `experience` because of "band".
- **Single-word keywords that catch unrelated messages** (5 of the 6 off-topic misses): "burn" ("calories do you burn walking"), "job" ("tips for a job interview"), "loud" ("laptop fan is making a super loud noise"), "london" ("distance from London to Manchester"), "human" ("bones are in the human body"). These words also fix on-topic questions, so each one is a trade-off between NFR-9 and NFR-10.
- **One false typo match:** "underwater" counted as a typo of "underrated" (both long words starting with "u", two letters apart), sending "how do submarines go underwater" to `favourite-song`.

**What would improve it:** more wordings in the dialogue (more intents for common questions, more keyword variants); weighing each match against the whole message rather than counting single words, so that "burn" alone in a long unrelated sentence counts for less; and testing with real users' messages, which these AI-written ones only stand in for.

## How the sets are checked

- **CI:** the test `server/src/engine/matchingQuality.test.ts` checks the two targets on the tuning sets only, so a later change can't quietly break what already works. It also checks that every label in every set names an intent that exists.
- **The reported score:** `npm run score:matching` prints the score for every set, with each miss. The held-out set's line is the one the report gives. The command never fails a build: if a low held-out score could, it would push the team to tune on that set, and it would no longer be held out.
- **The labels:** the JSON files in `server/src/content/test-sets/` hold the labels. `matching-labels.xlsx` is the sheet tuning set 1 was labelled in.
