import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlayingDetector } from '../docs/classic/detection.mjs';

const binCount = 1024;
const chord = new Float32Array(binCount).fill(-90);
for (const bin of [11, 14, 17, 22, 28, 34]) {
  chord[bin - 1] = -41;
  chord[bin] = -35;
  chord[bin + 1] = -41;
}

test('sustained piano-like tones register as playing', () => {
  const detector = createPlayingDetector(23.4375, binCount);
  for (let now = 0; now <= 140; now += 20) assert.equal(detector.sample(now, chord).playing, false);
  assert.deepEqual(detector.sample(160, chord), { playing: true, noteStarted: true });
  assert.deepEqual(detector.sample(180, chord), { playing: true, noteStarted: false });
  assert.equal(detector.sample(200, null).playing, false);
});

test('a fading chord reports one attack and a fresh strike reports another', () => {
  const detector = createPlayingDetector(23.4375, binCount);
  let notes = 0;
  for (let now = 0; now <= 1000; now += 20) {
    const elapsedSinceStrike = now < 500 ? now : now - 500;
    const fading = chord.map((bin) => bin - elapsedSinceStrike * 0.035);
    if (detector.sample(now, fading).noteStarted) notes += 1;
    if (now === 480) assert.equal(notes, 1);
  }
  assert.equal(notes, 2);
});

test('a low resonance alone does not count as a piano note', () => {
  const detector = createPlayingDetector(23.4375, binCount);
  const thump = new Float32Array(binCount).fill(-90);
  thump[3] = -32;
  thump[4] = -25;
  thump[5] = -30;
  for (let now = 0; now <= 200; now += 20) assert.equal(detector.sample(now, thump).playing, false);
});

test('a brief upper peak over a low thump does not count as playing', () => {
  const detector = createPlayingDetector(23.4375, binCount);
  const tone = new Float32Array(binCount).fill(-90);
  tone[21] = -44;
  tone[22] = -35;
  tone[23] = -44;
  const thump = tone.slice();
  thump[4] = -26;
  thump[5] = -30;

  for (const now of [0, 20, 40]) assert.equal(detector.sample(now, thump).playing, false);
  assert.equal(detector.sample(60, tone).playing, false);
  assert.equal(detector.sample(80, thump).playing, false);
});

test('brief tonal clicks and repeated broadband clicks do not register', () => {
  const detector = createPlayingDetector(23.4375, binCount);
  const noise = Float32Array.from({ length: binCount }, (_, bin) => bin % 2 ? -32 : -35);
  for (const onset of [0, 160, 320, 480]) {
    assert.equal(detector.sample(onset, chord).playing, false);
    assert.equal(detector.sample(onset + 20, chord).playing, false);
    for (const offset of [40, 60, 80, 100, 120]) {
      assert.equal(detector.sample(onset + offset, noise).playing, false);
    }
  }
});
