const NORMAL_CLICK_HZ = 3400;
const ACCENT_CLICK_HZ = 3900;
const CLICK_SECONDS = 0.034;

export function createPracticeAudio() {
  let context;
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

  function nearClick() {
    const now = context.currentTime;
    const latency = (context.baseLatency ?? 0) + (context.outputLatency ?? 0);
    return clicks.some(({ at }) => now >= at && now < at + Math.min(0.22, latency + 0.11));
  }

  return {
    async openMicrophone() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone is unavailable');
      await ready();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
      });

      try {
        await ready();
        const source = context.createMediaStreamSource(stream);
        // Listen in the piano's lower harmonics and attenuate our high-frequency clicks.
        const highPass = new BiquadFilterNode(context, { type: 'highpass', frequency: 55 });
        const lowPass = new BiquadFilterNode(context, { type: 'lowpass', frequency: 2000 });
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(highPass).connect(lowPass).connect(analyser);

        const samples = new Float32Array(analyser.fftSize);
        const track = stream.getAudioTracks()[0];

        return {
          track,
          available: () => track.readyState === 'live' && !track.muted && context.state === 'running',
          playing(sensitivity) {
            if (nearClick()) return false;
            analyser.getFloatTimeDomainData(samples);
            let power = 0;
            for (const sample of samples) power += sample * sample;
            const thresholdDb = -29 - sensitivity * 0.36;
            return power / samples.length >= 10 ** (thresholdDb / 10);
          },
          close() {
            source.disconnect();
            highPass.disconnect();
            lowPass.disconnect();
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
      // A click that already played may still reach the microphone.
      clicks = clicks.filter(({ at }) => at <= now);
    },

    activeBeat() {
      if (scheduler === undefined || context.state !== 'running') return -1;
      const now = context.currentTime;
      return clicks.findLast(({ at }) => at <= now && at > now - 0.13)?.index ?? -1;
    },
  };
}
