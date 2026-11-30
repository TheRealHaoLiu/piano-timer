# Piano Timer

[Open Piano Timer](https://therealhaoliu.github.io/piano-timer/)

1. Set the practice length. The default is 15 minutes.
2. Select **Start practice** and allow microphone access.
3. Play the piano. When the room goes quiet, the countdown shows how long you have before time is added. By default, 10 quiet seconds add 30 seconds to the practice timer, once per quiet stretch. Playing again resets the quiet countdown.
4. Select **Pause practice** when taking a break. Resuming starts a fresh quiet countdown. Switching away from the page also pauses practice.

The metronome has its own play button, tempo, and beats per bar. It can run while the practice timer is paused.

The microphone listens for sound in the piano’s frequency range, so nearby voices or other sounds can also register as playing. Adjust **Mic sensitivity** for your instrument and room. The site processes microphone audio in the browser and saves only your settings locally.

## Run locally

Run `python3 -m http.server --directory docs 8000` from the repository root and open `http://localhost:8000`. Microphone access requires HTTPS or localhost.

Run the timer tests with `node --test`.
