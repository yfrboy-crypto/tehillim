# Tehillim — prototype v1

This is a first phone-friendly Progressive Web App prototype. It currently contains **Kapitel 23 only**.

## Features
- Hebrew and English (JPS 1917 wording for Psalm 23).
- Uses the phone/browser's built-in speech synthesis. No paid voice API.
- Verse-by-verse playback.
- Default pause is measured recitation duration **plus 2 seconds**.
- Adjustable extra pause (0–10 seconds), speed, voice selection, next/previous, restart and stop.
- Basic offline shell via service worker.

## Important limitations
- The exact voice depends on the phone's installed speech engines. A Hebrew voice may need to be installed in Android settings.
- Browser speech synthesis is not guaranteed to continue reliably with the screen locked or while another app is active. Background playback must be tested on real devices.
- This is not yet the complete 150-chapter library and does not yet include custom queues.
- Hebrew divine-name pronunciation varies by device voice; review carefully before public release.
- The English text is the public-domain JPS 1917 translation excerpt for Psalm 23.
- This project is not affiliated with Sefaria or Chabad.

## Run locally
A PWA service worker requires HTTPS or localhost. For a quick test, open `index.html` directly; speech playback should work, but installation/offline caching will not. For installation, deploy the files to an HTTPS static host such as Cloudflare Pages or GitHub Pages.

## Next milestones
1. Test Hebrew voice on the user's Android phone.
2. Confirm text/version and licensing for the complete Hebrew and English corpus.
3. Add all 150 chapters and chapter queue builder.
4. Improve background playback and resumability.
5. Replace device TTS with licensed human recordings when available.
