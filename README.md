# Tehillim — prototype v3

A free, installable web app prototype for listening to Tehillim.

## Included
- Four screens: Home, Kapitlach, My list and the reader
- Read the full kapitel with the current pasuk highlighted, or one pasuk at a time
- Light and dark colors
- Favorites stored on the phone
- Chapter-number search
- Share chapter link
- Adjustable Hebrew text size
- Sleep timer
- Chapter picker for all 150 chapters
- Sequential chapter ranges and custom queues
- Hebrew (default) and JPS 1917 English text/audio selection
- Speech speed and additional pause controls
- Pause/resume, previous/next verse, stop, and saved queue/progress
- Local cache for previously loaded chapters
- PWA manifest and service worker

## Text sources
- Hebrew: Sefaria, `Tanach with Nikkud` (Public Domain)
- English: Sefaria, `The Holy Scriptures: A New Translation (JPS 1917)` (Public Domain)
- Sefaria API documentation: https://developers.sefaria.org/reference/get-v3-texts
- Sefaria licensing guidance: https://developers.sefaria.org/docs/usage-of-our-name-and-logo

## Font
- Frank Ruhl Libre, SIL Open Font License 1.1. The license is in `fonts/LICENSE.txt`.

## Important limitations
- Audio uses the speech voices installed on the visitor's device. It is not yet a dedicated traditional Ashkenazi or Sephardi recording.
- Browser speech synthesis and background/screen-off playback vary by device and browser and need real-phone testing.
- Previously loaded chapters may be cached locally; first-time chapter loading requires internet access.
- The speech text substitutes the Divine Name with a spoken form while keeping the displayed Hebrew unchanged. This is a first-pass rule and needs review before public launch.
- This is a prototype, not yet a fully verified production release.

## Deploy
Upload `index.html`, `manifest.webmanifest`, `sw.js`, `README.md`, and the `icons/` and `fonts/` folders to the repository root. Enable GitHub Pages from `main` / root.
