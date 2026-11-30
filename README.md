# Piano Timer

[Open Piano Timer](https://therealhaoliu.github.io/piano-timer/)

1. Set the practice length. The default is 15 minutes.
2. Select **Start practice** and allow microphone access.
3. Play the piano. The timer waits for the first note, counts down while you play, and holds steady when you stop.
4. After five seconds of silence, the penalty countdown appears. It lasts 10 seconds by default, then adds 30 seconds once per quiet stretch. Playing again cancels or resets the countdown.
5. Select **Pause practice** for a penalty-free break. Resuming turns the mic back on and waits for another note. Switching away from the page also pauses practice.

The metronome has its own play button, tempo, and beats per bar. It can run while the practice timer is paused.

The timer requests a screen wake lock while practice is active, including during quiet stretches. On iPhone and iPad it also tries an inline video fallback if the native lock is unavailable. The current wake status appears below the microphone status.

The microphone looks for sustained tones in the piano’s frequency range and filters out brief clicks. It can miss very short or faint notes, and other sustained sounds can sometimes register as playing. Adjust **Mic sensitivity** for your instrument and room. The site processes microphone audio in the browser and saves only your settings locally.

## Run locally

Run `python3 -m http.server --directory docs 8000` from the repository root and open `http://localhost:8000`. Microphone access requires HTTPS or localhost.

Run the timer tests with `node --test`.
