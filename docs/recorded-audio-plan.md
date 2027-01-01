# Plan for recorded pasuk audio

**Status: for review. No audio has been made, and nothing in the app changes yet.**

## The goal
A real person reads each pasuk. The app plays the right recording for the pasuk on screen. Recordings can be added a few at a time, without redesigning anything.

## One recording per pasuk
The text the app uses has **150 kapitlach and 2,527 pesukim**, so a full set is 2,527 short files.

- **Name:** `audio/<reader>/023/004.mp3` is kapitel 23, pasuk 4.
- **List:** `audio/<reader>/index.json` holds the reader's name as they want it shown, the pronunciation used, and every finished file with its length.
- **Numbering:** follows the app's text. An opening line such as "Mizmor l'David" is part of the pasuk it's printed in, not a separate recording.

## Making sure each recording matches its pasuk
1. An automatic check confirms that every listed file exists, every number is a real pasuk, and no file appears twice.
2. The app compares the number of pesukim in the recorded kapitel with the text on screen. If they differ, it doesn't use the recordings for that kapitel.
3. **A knowledgeable person listens to each recording while following the text** before it goes live. A computer can't confirm that the right words were said correctly.

## How it will work in the app
- The play, pause, previous, next and tap-a-pasuk controls stay the same.
- If a recording exists, the app plays it and shows the reader's name.
- If not, it uses the phone's computer voice, **clearly labeled as a computer voice**.
- Speed, quiet time after each pasuk, and the sleep timer work with both.
- The next recording loads early, so there's no gap.
- A kapitel can be saved for offline use when the person asks. The app won't download everything by itself.

English stays with the computer voice unless English recordings are made too.

## For the person recording
- Record in a quiet room, at the same distance from the microphone each time.
- Leave about half a second of silence before and after each pasuk.
- Send the best-quality originals (WAV if possible). We can make smaller copies for the app.
- Put the kapitel and pasuk number in each file name.
- **Start with kapitel 23 as a test.** It has only 6 pesukim, so problems can be found before recording the other 2,521.

## Size and cost
If a pasuk averages about 8 seconds, the full set is roughly 5.5 hours and 160 MB. That's an estimate, and the test kapitel will give a better one. It should fit on the free hosting the app already uses.

## Questions before recording starts
1. Which pronunciation should the recordings use?
2. How should the Divine Name be said in the recordings? **This needs a knowledgeable person's decision.**
3. Will one person record everything, or could there be a choice of readers?
4. Who will check each recording against the text?
5. Will the reader give written permission? **This project is public, so anyone could download the recordings.**

## Steps
1. Answer the questions above.
2. Record and check kapitel 23.
3. Add recording support to the app, tested with silent stand-in files, as a separate change for review.
4. Add more kapitlach as they're recorded and checked.
