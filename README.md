# Piano Timer

[Open Piano Timer](https://therealhaoliu.github.io/piano-timer/)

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

Run `python3 -m http.server --directory docs 8000` from the repository root and open `http://localhost:8000`. Microphone access requires HTTPS or localhost.

Run the timer tests with `node --test`.
