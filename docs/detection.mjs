const MAX_SAMPLE_GAP_MS = 100;
const MIN_PLAYING_CONFIRMATION_MS = 32;
const PEAK_COUNT = 6;
const MIN_PEAK_FRACTION = 0.54;
const MIN_TRACKED_PEAK_FRACTION = 0.021;
const MIN_HARMONIC_HZ = 155;

export function createPlayingDetector(binWidth, binCount) {
  const first = Math.max(1, Math.ceil(42 / binWidth));
  const last = Math.min(binCount - 3, Math.floor(4800 / binWidth));
  const power = new Float64Array(last + 3);
  const peaks = new Float64Array(PEAK_COUNT);
  const peakBins = new Uint16Array(PEAK_COUNT);
  let tracked = [];
  let toneStartedAt;
  let chordStartedAt;
  let playingStartedAt;
  let lastToneAt;

  function collectPeaks(spectrum) {
    let total = 0;
    let upper = 0;
    for (let bin = first - 1; bin <= last + 2; bin += 1) {
      power[bin] = 10 ** (spectrum[bin] / 10);
      if (bin >= first && bin <= last) total += power[bin];
      if (bin * binWidth >= MIN_HARMONIC_HZ && bin <= last) upper += power[bin];
    }
    if (total === 0) return null;

    // Notes and chords concentrate energy around a few narrow frequency peaks.
    peaks.fill(0);
    for (let bin = first; bin <= last; bin += 1) {
      if (power[bin] <= power[bin - 1] || power[bin] < power[bin + 1]) continue;
      const band = power[bin - 1] + power[bin] + power[bin + 1];
      const insertion = peaks.findIndex((peak) => peak < band);
      if (insertion === -1) continue;
      peaks.copyWithin(insertion + 1, insertion, -1);
      peakBins.copyWithin(insertion + 1, insertion, -1);
      peaks[insertion] = band;
      peakBins[insertion] = bin;
    }
    return peaks.reduce((sum, peak) => sum + peak, 0) >= total * MIN_PEAK_FRACTION
      ? { total, upperFraction: upper / total } : null;
  }

  return {
    sample(now, spectrum) {
      const shape = spectrum && collectPeaks(spectrum);
      if (!shape) {
        tracked = [];
        toneStartedAt = undefined;
        chordStartedAt = undefined;
        playingStartedAt = undefined;
        return false;
      }

      const { total, upperFraction } = shape;
      const consecutive = now - lastToneAt <= MAX_SAMPLE_GAP_MS;
      const previous = consecutive ? tracked : [];
      if (!consecutive || toneStartedAt === undefined) toneStartedAt = now;
      if (!consecutive) {
        chordStartedAt = undefined;
        playingStartedAt = undefined;
      }
      tracked = [];
      lastToneAt = now;
      let playing = false;
      let chordFraction = 0;
      let chordPeaks = 0;
      for (let index = 0; index < PEAK_COUNT && peaks[index] >= MIN_TRACKED_PEAK_FRACTION * total; index += 1) {
        const bin = peakBins[index];
        const left = spectrum[bin - 1];
        const center = spectrum[bin];
        const right = spectrum[bin + 1];
        // Estimate the peak between FFT bins so a gliding sound cannot look like a held note.
        const offset = 0.5 * (left - right) / (left - 2 * center + right);
        const pitch = (bin + (Number.isFinite(offset) ? offset : 0)) * binWidth;
        // Use overtones to identify bass notes amid low-frequency rumbles.
        if (pitch < MIN_HARMONIC_HZ) continue;
        const tolerance = Math.max(binWidth * 0.25, pitch * 0.004);
        const match = previous.find((peak) => Math.abs(peak.pitch - pitch) <= tolerance);
        const peakFraction = peaks[index] / total;
        const clearSince = upperFraction >= 0.86 && peakFraction >= 0.22
          ? (match?.clearSince ?? now) : undefined;
        const tone = { pitch: match?.pitch ?? pitch, since: match?.since ?? now, clearSince };
        tracked.push(tone);

        const heldFor = now - tone.since;
        const clearNote = clearSince !== undefined && now - clearSince >= 30;
        const weakHarmonic = heldFor >= 135 && now - toneStartedAt >= 150;
        const narrowTreble = pitch >= 2400 && peakFraction >= 0.027 && heldFor >= 30
          && power[bin - 2] + power[bin + 2] < 0.6 * power[bin];
        playing ||= clearNote || weakHarmonic || narrowTreble;
        if (heldFor >= 65 && peakFraction >= 0.08) {
          chordFraction += peakFraction;
          chordPeaks += 1;
        }
      }

      if (upperFraction >= 0.86 && chordPeaks >= 2 && chordFraction >= 0.4) chordStartedAt ??= now;
      else chordStartedAt = undefined;
      if (playing || (chordStartedAt !== undefined && now - chordStartedAt >= 32)) playingStartedAt ??= now;
      else playingStartedAt = undefined;
      return playingStartedAt !== undefined && now - playingStartedAt >= MIN_PLAYING_CONFIRMATION_MS;
    },
  };
}
