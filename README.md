# Piano Timer

[Open Piano Time](https://therealhaoliu.github.io/piano-timer/) · [Classic timer](https://therealhaoliu.github.io/piano-timer/classic/)

## Piano Time (main page)

A single-page practice timer. Press **Start**, stay quiet for two seconds while it learns the room, then play. The clock runs only while you play. After a short rest allowance a warning counts down; if it runs out, a penalty is added. A row of piano keys shows the mic level, and the yellow line marks "loud enough to count". It can also listen to a digital piano over USB MIDI (Chrome), cheers near the end, and keeps a short history of recent sessions. A metronome (40–220 BPM, 2/3/4/6 beats, accented first beat) runs with or without a session; the mic ignores a short window around each click and notches out the click pitches, so the metronome never counts as playing. All rules are in **Settings** and are remembered on the device. Once a session starts, the rules, the yellow sensitivity line and **Test sounds** are locked until the session ends, pauses included. **Pause** needs a grown-up PIN, which is set in **Settings**. With no PIN, Pause is off during sessions. Resuming never needs the PIN, and three wrong tries lock Pause for the rest of the session.

## Classic timer (`/classic/`)

1. Set the practice length. The default is 15 minutes.
2. Select **Start practice** and allow microphone access.
3. Play the piano. The timer waits for two distinct notes within about two seconds, counts down while you play, and holds steady when you stop.
4. After five seconds of silence, the penalty countdown appears. It lasts 10 seconds by default, then adds 30 seconds once per quiet stretch. Play two notes to resume and cancel the warning.
5. Select **Pause practice** for a penalty-free break. Resuming turns the mic back on and waits for you to start playing.

Turn on **Keep listening in background** in **Practice settings** to keep the mic active during practice when switching tabs or apps. The switch starts off and your browser remembers your choice. Microphone permission is controlled separately by the browser. If iOS or the browser interrupts capture, the timer pauses without adding a penalty and you can resume from the page.

The metronome has its own play button, tempo, and beats per bar. It can run while the practice timer is paused.

The timer requests a screen wake lock while practice is active, including during quiet stretches. On iPhone and iPad it also tries an inline video fallback if the native lock is unavailable. The current wake status appears below the microphone status.

Place the phone beside the piano. The default mic sensitivity favors nearby piano tones over quieter room sounds. The detector filters out brief clicks and can miss very short or faint notes. Loud, sustained sounds can sometimes register as playing. Adjust **Mic sensitivity** if needed. The site processes microphone audio in the browser and saves only your settings locally.

## Run locally

Run `python3 -m http.server --directory docs 8000` from the repository root and open `http://localhost:8000` (classic at `/classic/`). Microphone access requires HTTPS or localhost.

Run the timer tests with `node --test`.
