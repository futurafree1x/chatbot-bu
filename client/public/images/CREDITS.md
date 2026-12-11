# Image credits (NFR-22)

## stage-light-wide.webp, stage-light-tall.webp, stage-dark-wide.webp, stage-dark-tall.webp

- **Original:** AI-generated images made by the team for this project: stacked valve amplifiers on a smoky stage with psychedelic swirls, one sunlit version (light theme) and one darker version (dark theme). No real people, and no brand names or logos.
- **Tool:** generated with Google Gemini, November 2026 (an earlier ChatGPT version was replaced). Check Google's current generative AI terms before submission; they state that Google does not claim ownership of generated content.
- **Prompt:** the theme colours (from `src/styles/tokens.css`), "large stacked valve amp stacks on a stage, noisy, psychedelic, chaotic", with the amps on the left third and a calmer right side for the chat panel.
- **Our changes:** the 2752 × 1536 px originals resized to 1920 × 1072 px ("wide"), plus a 2:3 crop of the right part of each, just the swirling pattern, resized to 720 × 1080 px for portrait phone screens ("tall"). All saved as WebP at quality 90; lower settings caused visible blocking in the dark areas.

## hendrix-avatar.webp

- **Original:** "Jimi Hendrix 1968.jpg", Warner/Reprise Records publicity photo, c. 1966–1970 (back stamped 22 November 1968).
- **Licence:** public domain in the United States, because it was published there between 1931 and 1977 without a copyright notice (as stated on the Commons file page). Commons notes it may still be protected in some other countries, e.g. Canada, Germany and Switzerland.
- **Source:** https://commons.wikimedia.org/wiki/File:Jimi_Hendrix_1968.jpg
- **Our changes:** a 300 × 300 px crop of the head (box 60,90 – 360,390 of the 400 × 400 px original), auto-contrast, a red/orange gradient map (black → deep red → red-orange → orange → pale yellow) in the style of late-60s album art, resized to 192 × 192 px, WebP at quality 75. It is shown as a rounded square in the header and as a circle beside Jimi's messages.

## poster-talk-tour.webp

- **Original:** an AI-generated image made by the team for this project with Google Gemini, 11 December 2026: a late-60s Fillmore-style concert poster reading "JIMI HENDRIX / THE TALK TOUR", Jimi with his guitar and raised fist in neon green and purple duotone between orange flames, and an empty black band at the bottom for the app's topic buttons.
- **Prompt (as given to Gemini):** "Create a crisp, high-resolution late-1960s San Francisco Fillmore psychedelic concert poster in a 3:4 portrait aspect ratio (1024 × 1536 px)", using the reference photo below as the central figure "keeping his exact pose, raised left fist, guitar angle, and fret dot positions"; an off-white margin, a thick black frame and a thin neon green inner line; "JIMI HENDRIX" in arched Fillmore lettering (orange, yellow trim, black outline, 3D extrusion) with "THE TALK TOUR" under it in the style of the Bokor font, the raised fist in front of the "O"; a duotone of black, neon green and purple on a purple background with wavy stripes and halftone dots; orange-to-yellow flames on both sides; and "a tall, completely empty solid deep black rectangular band covering the bottom third of the poster", reached through a Ben-Day halftone dot gradient. The full prompt is kept with the team's design notes.
- **Reference images given to Gemini:**
  - "Jimi-Hendrix-1967-Helsinki.jpg" by Hannu Lindroos / Lehtikuva, 22 May 1967, public domain (https://commons.wikimedia.org/wiki/File:Jimi-Hendrix-1967-Helsinki.jpg), for the pose.
  - A 1996 reprint of a Band of Gypsys Fillmore East poster, art by Mark Arminski (© Artrock; https://www.flickr.com/photos/basspunk/3664074056), for the lettering and dot style only. That poster is copyrighted; our image does not copy it, but its lettering is clearly in the same style.
- **Our changes:** the off-white margin cropped off (to the black frame: 1524 × 2356 px from 70, 70), resized to 800 × 1237 px, WebP at quality 85. The topics and star marks are drawn over it by the app, and four strips of tape (below) on its corners (FR 7.2).
- **Note:** it shows a realistic likeness of Jimi Hendrix, whose name and likeness are managed by his estate; it is used here for a non-commercial university project only.

## tape-1.webp, tape-2.webp, tape-3.webp, tape-4.webp

- **Original:** an AI-generated image made by the team for this project with Google Gemini, 11 December 2026: four strips of old, yellowed masking tape with torn ends on a solid green background. No reference images were given.
- **Prompt (as given to Gemini):** "Create a high-resolution photorealistic image of four separate strips of old, aged masking tape, laid out flat and straight, one above the other, with plenty of empty space between them, viewed from directly above. The tape: cream-coloured paper masking tape that has yellowed with age, slightly translucent, with a fine crepe-paper texture, a few soft wrinkles and creases, faint brownish stains and small specks of dirt, and slightly darker, worn edges. Each strip has roughly torn, ragged ends on both sides, with some fibres showing. Make the four strips different from each other: different lengths (between 4 and 6 times as long as they are wide), different tears at the ends, and different stains, with one end slightly curled up on one strip. The background: a completely flat, solid, pure bright green (#00FF00) with no texture, no gradient, no shadows and no reflections, so the tape can be cut out cleanly. No shadows from the tape on the background. No other objects, no text, no watermark, no logos. Even, soft studio lighting, sharp focus across all four strips. Landscape 4:3 aspect ratio, at least 2048 px wide."
- **Our changes:** the green background removed (made transparent, with the green taken out of the semi-transparent edges and fibres), each strip cut out, numbered top to bottom, and resized to 110 px tall, WebP at quality 88. They hold the tour poster to the screen at its corners, each at its own slant and tinted slightly warmer by the app.

## favicon-32.png, favicon-192.png, apple-touch-icon.png (in `public/`)

- **Original:** "JH" lettering made by the team (200 × 200 px PNG, transparent background).
- **Our changes:** trimmed to the letters, centred on a square canvas and resized to 32 and 192 px (transparent) and 180 px (on cream `#fff1d6`, for iPhone home screens).

## fonts/shrikhand-latin-400.woff2

Shrikhand by Jonny Pinhorn, SIL Open Font License 1.1. Licence text: `fonts/Shrikhand-OFL.txt`.

## fonts/bokor-latin-400.woff2

- **Original:** Bokor by Danh Hong (The Bokor Project Authors, https://github.com/danhhong/Bokor), from Google Fonts; only its Latin letters.
- **Licence:** SIL Open Font License 1.1; the licence text is in `public/fonts/Bokor-OFL.txt`.
- **Our changes:** none; self-hosted so users' browsers never contact Google. Used for the topics on the tour poster.

## hendrix-strat.webp

- **Original:** "Jimi Hendrix's Fender Stratocaster (1968) in Olympic White, purchased in New York in 1968, played on legendary 1969 Woodstock performance, and used until about 1970 - Play It Loud. MET (2019-05-13 19.46.44 by Eden, Janine and Jim).jpg", photographed at the Metropolitan Museum of Art's "Play It Loud" exhibition on 13 May 2019 (guitar courtesy of MoPOP, Seattle).
- **Author:** Eden, Janine and Jim (Flickr: https://www.flickr.com/photos/edenpictures/47847772491).
- **Licence:** Creative Commons Attribution 2.0 Generic (CC BY 2.0), https://creativecommons.org/licenses/by/2.0
- **Source:** https://commons.wikimedia.org/wiki/File:Jimi_Hendrix%27s_Fender_Stratocaster_%281968%29_in_Olympic_White,_purchased_in_New_York_in_1968,_played_on_legendary_1969_Woodstock_performance,_and_used_until_about_1970_-_Play_It_Loud._MET_%282019-05-13_19.46.44_by_Eden,_Janine_and_Jim%29.jpg
- **Our changes:** a square crop of the body (the full 1360 px width, from 430 px down), resized to 480 × 480 px, WebP at quality 82. Shown, with its credit, under replies about his favourite guitar and the Woodstock guitar (FR 8.10).

## Pictures under Jimi's replies (FR 8.10)

Each is also credited under the picture in the app, as Creative Commons licences ask. The intents they belong to are in brackets.

### marshall-stacks.webp (amps)

- **Original:** Marshall amplifier stacks ("Marshall Anniversary edition guitar amplifiers")
- **Author:** fvancini (Filippo Vancini) on Flickr
- **Licence:** CC BY 2.0, https://creativecommons.org/licenses/by/2.0
- **Source:** https://www.flickr.com/photos/50794637@N00/2874742229
- **Our changes:** a square crop of the middle (680 × 680 px from 172 px across), resized to 480 × 480 px.

### cafe-wha.webp (greenwich-village)

- **Original:** "Cafe Wha?, Greenwich Village, New York City."
- **Author:** Jim Linwood on Flickr
- **Licence:** CC BY 2.0, https://creativecommons.org/licenses/by/2.0
- **Source:** https://www.flickr.com/photos/brighton/729325708
- **Our changes:** a close square crop of the cafe front and its signs (330 × 330 px from 370, 135), enlarged to 480 × 480 px.

### vibrato-arm.webp (vibrato, left-handed)

- **Original:** "Line 6 Variax Standard - body angled with tremolo arm"
- **Author:** Shunichi Kouroki
- **Licence:** CC BY 2.0, https://creativecommons.org/licenses/by/2.0
- **Source:** https://commons.wikimedia.org/wiki/File:Line_6_Variax_Standard_-_body_angled_with_tremolo_arm_(2015-10-13_01.53.50_by_Shunichi_kourok).jpg
- **Our changes:** a square crop of the right side (1664 × 1664 px), resized to 480 × 480 px, with a red oval drawn around the vibrato arm.

### flying-v.webp (other-guitars)

- **Original:** "Gibson FlyingV.jpg"
- **Author:** CasinoKat
- **Licence:** CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0
- **Source:** https://commons.wikimedia.org/wiki/File:Gibson_FlyingV.jpg
- **Our changes:** a square crop around the middle guitar (960 × 960 px from 195 px across), resized to 480 × 480 px. Shared under the same licence.

### flying-v-and-sg.webp (other-guitars)

- **Original:** "Gibson FlyingV.jpg" and "Gibson sg custom standard 2007.JPG"
- **Author:** CasinoKat (Flying V) and Sellenman (SG Custom)
- **Licence:** CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0
- **Source:** https://commons.wikimedia.org/wiki/File:Gibson_FlyingV.jpg and https://commons.wikimedia.org/wiki/File:Gibson_sg_custom_standard_2007.JPG
- **Our changes:** a 1:2 crop of each guitar, side by side in one 480 × 480 px picture. Shared under the same licence.

### harpsichord.webp (burning-midnight)

- **Original:** "Harpsichord, Alessandro Trasuntino, Venice, 1531"
- **Author:** Royal College of Music (Museum collections)
- **Licence:** CC BY 4.0, https://creativecommons.org/licenses/by/4.0
- **Source:** https://commons.wikimedia.org/wiki/File:Harpsichord,_Alessandro_Trasuntino,_Venice,_1531.jpg
- **Our changes:** the whole photo centred on a square, its sides filled with a blurred copy of it, resized to 480 × 480 px.

### hendrix-chord.webp (hendrix-chord)

- **Original:** "Hendrix Chord.svg" (E7#9 chord diagram)
- **Author:** Drew Von Buseck
- **Licence:** CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0
- **Source:** https://commons.wikimedia.org/wiki/File:Hendrix_Chord.svg
- **Our changes:** drawn on a white square and saved as a 480 × 480 px picture. Shared under the same licence.

### brook-street.webp (brook-street, kathy)

- **Original:** "JIMI HENDRIX - 23 Brook Street Mayfair London W1K 4HA.jpg"
- **Author:** Spudgun67
- **Licence:** CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0
- **Source:** https://commons.wikimedia.org/wiki/File:JIMI_HENDRIX_-_23_Brook_Street_Mayfair_London_W1K_4HA.jpg
- **Our changes:** a square crop around the blue plaque (1000 × 1000 px from 400, 570), resized to 480 × 480 px. Shared under the same licence.

### airborne-patch.webp (army)

- **Original:** "US 101st Airborne Division patch.svg"
- **Author:** US Army insignia, drawn by Darz Mol
- **Licence:** Public domain (a work of the US federal government)
- **Source:** https://commons.wikimedia.org/wiki/File:US_101st_Airborne_Division_patch.svg
- **Our changes:** drawn on a white square and saved as a 480 × 480 px picture. (The same patch as the NARA image the team chose, which could not be downloaded.)

### electric-lady-studios.webp (electric-lady)

- **Original:** "ElectricLadyStudioA.jpg"
- **Author:** Doc9871
- **Licence:** CC0 (public domain dedication), https://creativecommons.org/publicdomain/zero/1.0
- **Source:** https://commons.wikimedia.org/wiki/File:ElectricLadyStudioA.jpg
- **Our changes:** a square crop of the sign and the drum kit (2448 × 2448 px from 800 px down), resized to 480 × 480 px.

### woodstock-monument.webp (woodstock)

- **Original:** "1969 Woodstock Monument.jpg"
- **Author:** Marc Holstein
- **Licence:** CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0
- **Source:** https://commons.wikimedia.org/wiki/File:1969_Woodstock_Monument.jpg
- **Our changes:** a square crop around the monument (3024 × 3024 px from 558 px across), resized to 480 × 480 px. Shared under the same licence.

### fehmarn-memorial.webp (last-show)

- **Original:** "Jimi Hendrix Gedenkstein auf Fehmarn 3.jpg"
- **Author:** 4spring
- **Licence:** CC0 (public domain dedication), https://creativecommons.org/publicdomain/zero/1.0
- **Source:** https://commons.wikimedia.org/wiki/File:Jimi_Hendrix_Gedenkstein_auf_Fehmarn_3.jpg
- **Our changes:** the stone (from 450 to 5000 px down) centred on a square, its sides filled with a blurred copy of it, resized to 480 × 480 px.
