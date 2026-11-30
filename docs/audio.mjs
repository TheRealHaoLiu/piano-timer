import { createPlayingDetector } from './detection.mjs?v=6';

const NORMAL_CLICK_HZ = 3400;
const ACCENT_CLICK_HZ = 3900;
const CLICK_SECONDS = 0.034;

export function createPracticeAudio() {
  let context;
  let captureClockModule;
  let scheduler;
  let nextBeat;
  let beat;
  let clicks = [];

  async function ready() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) throw new Error('Web Audio is unavailable');
    context ??= new AudioContext();
    if (context.state !== 'running') await context.resume();
  }

  async function openCaptureClock(onBackgroundSample) {
    if (!context.audioWorklet) return null;
    try {
      captureClockModule ??= context.audioWorklet.addModule(new URL('./capture-clock.mjs', import.meta.url));
      await captureClockModule;
      const clock = new AudioWorkletNode(context, 'capture-clock');
      clock.port.onmessage = onBackgroundSample;
      return clock;
    } catch {
      captureClockModule = undefined;
      return null;
    }
  }

  function scheduleTick(at, index) {
    const tone = context.createOscillator();
    const envelope = context.createGain();
    tone.frequency.value = index === 0 ? ACCENT_CLICK_HZ : NORMAL_CLICK_HZ;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(index === 0 ? 0.16 : 0.10, at + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + CLICK_SECONDS);
    tone.connect(envelope).connect(context.destination);
    tone.start(at);
    tone.stop(at + CLICK_SECONDS);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
    };
    clicks.push({ at, index, envelope });
  }

  return {
    async openMicrophone(onBackgroundSample) {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone is unavailable');
      // Resume during the tap, while also starting the mic permission request directly.
      void ready().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });

      try {
        await ready();
        const clock = await openCaptureClock(onBackgroundSample);
        const source = context.createMediaStreamSource(stream);
        const filters = [
          new BiquadFilterNode(context, { type: 'highpass', frequency: 42 }),
          new BiquadFilterNode(context, { type: 'lowpass', frequency: 4600 }),
          new BiquadFilterNode(context, { type: 'notch', frequency: NORMAL_CLICK_HZ, Q: 7 }),
          new BiquadFilterNode(context, { type: 'notch', frequency: ACCENT_CLICK_HZ, Q: 7 }),
        ];
        const analyser = context.createAnalyser();
        analyser.fftSize = 2 ** Math.round(Math.log2(context.sampleRate * 0.085));
        analyser.smoothingTimeConstant = 0;
        // Pull the live graph through a silent output on WebKit without mic playback.
        const silentOutput = context.createGain();
        silentOutput.gain.value = 0;
        const graph = [source, ...filters, analyser, silentOutput];
        graph.forEach((node, index) => node.connect(graph[index + 1] ?? context.destination));
        if (clock) analyser.connect(clock).connect(silentOutput);

        const samples = new Float32Array(analyser.fftSize);
        const spectrum = new Float32Array(analyser.frequencyBinCount);
        const detector = createPlayingDetector(context.sampleRate / analyser.fftSize, spectrum.length);
        const track = stream.getAudioTracks()[0];

        return {
          track,
          canTrackInBackground: Boolean(clock),
          setBackgroundMode: (active) => clock?.port.postMessage(active),
          available: () => track.readyState === 'live' && !track.muted && context.state === 'running',
          sample(now, sensitivity) {
            analyser.getFloatTimeDomainData(samples);
            let power = 0;
            for (const sample of samples) power += sample * sample;
            const level = 10 * Math.log10(power / samples.length);
            // The middle of the slider favors a microphone placed beside the piano.
            const threshold = -29 - 36 * (sensitivity / 100) ** 2;
            const loudEnough = level >= threshold;
            if (loudEnough) analyser.getFloatFrequencyData(spectrum);
            return { level, ...detector.sample(now, loudEnough ? spectrum : null, level < threshold - 6) };
          },
          close() {
            if (clock) {
              clock.port.postMessage('stop');
              clock.port.close();
              clock.disconnect();
            }
            graph.forEach((node) => node.disconnect());
            stream.getTracks().forEach((input) => input.stop());
          },
        };
      } catch (error) {
        stream.getTracks().forEach((track) => track.stop());
        throw error;
      }
    },

    async startMetronome(getTempo, getBeats) {
      await ready();
      nextBeat = context.currentTime + 0.025;
      beat = 0;

      const schedule = () => {
        if (context.state !== 'running') return;
        const now = context.currentTime;
        clicks = clicks.filter(({ at }) => at > now - 0.4);
        // Skip missed beats after browser throttling instead of playing a burst.
        if (nextBeat < now) nextBeat = now + 0.015;
        const beatsPerBar = getBeats();
        while (nextBeat < now + 0.085) {
          beat %= beatsPerBar;
          scheduleTick(nextBeat, beat);
          beat += 1;
          nextBeat += 60 / getTempo();
        }
      };

      schedule();
      scheduler = setInterval(schedule, 25);
    },

    stopMetronome() {
      clearInterval(scheduler);
      scheduler = undefined;
      if (!context) return;
      const now = context.currentTime;
      for (const { at, envelope } of clicks) {
        if (at + CLICK_SECONDS > now) envelope.disconnect();
      }
      clicks = [];
    },

    activeBeat() {
      if (scheduler === undefined || context.state !== 'running') return -1;
      const now = context.currentTime;
      return clicks.find(({ at }) => at <= now && at > now - 0.13)?.index ?? -1;
    },
  };
}
