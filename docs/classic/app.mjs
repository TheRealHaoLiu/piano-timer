import { createPracticeAudio } from './audio.mjs?v=7';
import { createScreenKeeper } from './screen.mjs';
import { createTimer } from './timer.mjs?v=6';

const byId = (id) => document.getElementById(id);
const defaults = { duration: 15, quiet: 10, penalty: 30, sensitivity: 55, tempo: 80, beats: 4 };
const inputs = Object.fromEntries(Object.keys(defaults).map((key) => [key, byId(key)]));
const sessionInputs = [inputs.duration, inputs.quiet, inputs.penalty];
const backgroundListening = byId('background-listening');
const storageKey = 'piano-timer.settings';
const MAX_MIC_GAP_MS = 1000;

function readPreference(key, value) {
  const input = inputs[key];
  if (value == null || value === '' || !Number.isFinite(Number(value))) return defaults[key];
  if (key === 'beats') {
    return [...input.options].some((option) => option.value === String(value)) ? Number(value) : defaults[key];
  }
  return Math.min(Number(input.max), Math.max(Number(input.min), Math.round(Number(value))));
}

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(storageKey));
  } catch {
    return null;
  }
}

function loadSettings() {
  const saved = readSettings();
  for (const [key, input] of Object.entries(inputs)) input.value = readPreference(key, saved?.[key]);
  backgroundListening.checked = saved?.backgroundListening === true;
}

function saveSettings() {
  const settings = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, readPreference(key, input.value)]));
  settings.backgroundListening = backgroundListening.checked;
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    // Settings still work for the current visit if browser storage is unavailable.
  }
}

function formatClock(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

loadSettings();

const audio = createPracticeAudio();
const timerAction = byId('timer-action');
const timerActionLabel = byId('timer-action-label');
const timerActionIcon = timerAction.querySelector('.icon');
const resetButton = byId('reset');
const sessionState = byId('session-state');
const timeLeft = byId('time-left');
const progress = byId('progress');
const addedTime = byId('added-time');
const settingsHint = byId('settings-hint');
const listening = byId('listening');
const listeningTitle = byId('listening-title');
const listeningHint = byId('listening-hint');
const soundMark = byId('sound-mark');
const quietCount = byId('quiet-count');
const quietTimeLeft = byId('quiet-time-left');
const quietAddition = byId('quiet-addition');
const bpm = byId('bpm');
const tempoDown = byId('tempo-down');
const tempoUp = byId('tempo-up');
const beatLights = byId('beat-lights');
const metronomeAction = byId('metronome-action');
const metronomeActionLabel = byId('metronome-action-label');
const metronomeActionIcon = metronomeAction.querySelector('.icon');
const metronomeError = byId('metronome-error');
const screenWake = byId('screen-wake');
const screenWakeLabel = byId('screen-wake-label');

const screenLabels = {
  off: '',
  locked: 'Screen wake lock is on',
  fallback: 'Keeping screen awake with video',
  pending: 'Turning on screen wake lock…',
  unavailable: 'Screen wake lock unavailable',
};
const screen = createScreenKeeper(byId('wake-video'), (state) => {
  screenWake.hidden = state === 'off';
  screenWake.dataset.state = state;
  setText(screenWakeLabel, screenLabels[state]);
});

const makeTimer = () => createTimer(Number(inputs.duration.value) * 60, Number(inputs.quiet.value), Number(inputs.penalty.value));
const states = {
  ready: ['Ready', 'Start practice'],
  starting: ['Starting', 'Starting microphone…'],
  running: ['In practice', 'Pause practice'],
  paused: ['Paused', 'Resume practice'],
  finished: ['Complete', 'Start again'],
};

let timer = makeTimer();
let microphone;
let lastMicSampleAt;
let starting = false;
let startCanceled = false;
let micError = '';
let pauseMessage = '';
let metronomePlaying = false;
let frame;

function drawTimer(now) {
  const view = timer.view(now);
  const state = starting ? 'starting' : view.state;
  const [stateLabel, actionLabel] = states[state];
  const settingsLocked = ['starting', 'running', 'paused'].includes(state);

  setText(sessionState, state === 'running' && !view.hasPlayed ? 'Listening' : stateLabel);
  sessionState.dataset.state = state;
  setText(timerActionLabel, actionLabel);
  timerActionIcon.className = `icon ${state === 'running' ? 'pause' : 'play'}`;
  timerAction.disabled = starting;
  resetButton.disabled = starting || (state === 'ready' && !micError);
  setText(timeLeft, formatClock(view.remaining));
  progress.value = view.progress;
  addedTime.hidden = view.added === 0;
  setText(addedTime, `+${view.added / 1000}s added`);
  for (const input of sessionInputs) input.disabled = settingsLocked;
  settingsHint.hidden = !settingsLocked;

  let status = 'idle';
  let title = 'Microphone is off';
  let hint = 'Practice time counts while you play.';
  const penalty = Number(inputs.penalty.value);

  if (micError) {
    status = 'error';
    title = 'Microphone unavailable';
    hint = micError;
  } else if (state === 'starting') {
    title = 'Waiting for the microphone';
    hint = 'Allow microphone access to begin.';
  } else if (state === 'running') {
    if (view.recentlyPlaying) {
      status = 'playing';
      title = 'Playing detected';
      hint = 'Practice time counts while you play.';
    } else if (view.penalized) {
      status = 'penalty';
      title = `+${penalty} seconds added`;
      hint = 'Play two notes to continue the practice timer.';
    } else if (view.quietRemaining > 0) {
      status = 'quiet';
      title = 'Quiet countdown';
      hint = 'Play two notes or pause to cancel the penalty.';
    } else if (view.hasPlayed) {
      title = 'Short break';
      hint = 'Practice time is on hold.';
    } else {
      title = 'Waiting for piano';
      hint = 'Play two notes to start counting practice time.';
    }
  } else if (state === 'paused') {
    title = 'Practice paused';
    hint = pauseMessage || 'Resume to start listening again.';
  } else if (state === 'finished') {
    title = 'Practice complete';
    hint = 'You reached your practice goal.';
  }

  listening.dataset.state = status;
  setText(listeningTitle, title);
  setText(listeningHint, hint);
  quietCount.hidden = status !== 'quiet';
  setText(quietTimeLeft, formatClock(view.quietRemaining).replace(/^0/, ''));
  setText(quietAddition, `until +${penalty}s`);
}

function stopListening() {
  microphone?.close();
  microphone = undefined;
  lastMicSampleAt = undefined;
  delete soundMark.dataset.level;
  screen.stop();
}

function pauseTimer(message = '') {
  const now = performance.now();
  timer.pause();
  stopListening();
  pauseMessage = message;
  drawTimer(now);
}

function drawBeat() {
  const active = audio.activeBeat();
  for (const [index, light] of [...beatLights.children].entries()) light.classList.toggle('active', index === active);
}

function samplePractice() {
  if (!microphone) return;
  const now = performance.now();
  if (!microphone.available() || now - lastMicSampleAt > MAX_MIC_GAP_MS) {
    pauseTimer('Microphone tracking was interrupted. Resume to reconnect.');
    return;
  }

  const { level, playing, noteStarted } = microphone.sample(now, Number(inputs.sensitivity.value));
  // Some browsers replace offscreen microphone audio with digital silence.
  if (document.hidden && level < -120) return;
  lastMicSampleAt = now;
  const bars = String(Math.min(4, Math.max(0, Math.ceil((level + 70) / 10))));
  if (soundMark.dataset.level !== bars) soundMark.dataset.level = bars;
  timer.tick(now, playing, noteStarted);
  if (timer.view(now).state === 'finished') stopListening();
  drawTimer(now);
}

function update() {
  frame = undefined;
  if (!document.hidden) samplePractice();
  if (metronomePlaying) drawBeat();
  if (microphone || metronomePlaying) requestFrame();
}

function requestFrame() {
  frame ??= requestAnimationFrame(update);
}

function microphoneMessage(error) {
  if (!window.isSecureContext) return 'Open the HTTPS site to use the microphone.';
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
    return 'Allow microphone access in your browser, then try again.';
  }
  if (error.name === 'NotFoundError') return 'Connect a microphone, then try again.';
  return 'Check your microphone and browser permissions, then try again.';
}

timerAction.addEventListener('click', async () => {
  const now = performance.now();
  const { state } = timer.view(now);
  if (state === 'running') {
    pauseTimer();
    return;
  }
  if (state === 'finished') timer = makeTimer();

  starting = true;
  startCanceled = false;
  micError = '';
  drawTimer(now);
  try {
    const pendingMicrophone = audio.openMicrophone(() => {
      if (document.hidden && backgroundListening.checked) samplePractice();
    });
    screen.start();
    const opened = await pendingMicrophone;
    if (startCanceled || (document.hidden && (!backgroundListening.checked || !opened.canTrackInBackground))) {
      opened.close();
      screen.stop();
      return;
    }
    microphone = opened;
    lastMicSampleAt = performance.now();
    opened.track.addEventListener('ended', () => {
      if (microphone === opened) pauseTimer('The microphone disconnected. Resume to reconnect.');
    }, { once: true });
    timer.start();
    opened.setBackgroundMode(document.hidden);
    screen.refresh();
    requestFrame();
  } catch (error) {
    screen.stop();
    micError = microphoneMessage(error);
  } finally {
    starting = false;
    drawTimer(performance.now());
  }
});

resetButton.addEventListener('click', () => {
  stopListening();
  timer = makeTimer();
  micError = '';
  pauseMessage = '';
  drawTimer(performance.now());
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!microphone) return;
    if (!backgroundListening.checked) pauseTimer('Resume when you’re back on this page.');
    else if (!microphone.canTrackInBackground) pauseTimer('This browser needs the page on screen to listen.');
    else microphone.setBackgroundMode(true);
    return;
  }
  microphone?.setBackgroundMode(false);
  samplePractice();
  if (microphone || starting) screen.refresh();
  if (microphone || metronomePlaying) requestFrame();
});
window.addEventListener('pagehide', () => {
  startCanceled = true;
  if (microphone) pauseTimer('Resume when you’re back on this page.');
  else if (starting) screen.stop();
  if (metronomePlaying) {
    audio.stopMetronome();
    metronomePlaying = false;
    drawMetronome();
  }
});

backgroundListening.addEventListener('change', saveSettings);
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  backgroundListening.checked = readSettings()?.backgroundListening === true;
  if (!backgroundListening.checked && document.hidden && microphone) {
    pauseTimer('Background listening was turned off.');
  }
});

for (const key of ['duration', 'quiet', 'penalty']) {
  const input = inputs[key];
  input.addEventListener('change', () => {
    input.value = readPreference(key, input.value);
    saveSettings();
    timer = makeTimer();
    drawTimer(performance.now());
  });
}
inputs.sensitivity.addEventListener('change', saveSettings);

function drawMetronome() {
  setText(bpm, inputs.tempo.value);
  tempoDown.disabled = inputs.tempo.value === inputs.tempo.min;
  tempoUp.disabled = inputs.tempo.value === inputs.tempo.max;
  setText(metronomeActionLabel, metronomePlaying ? 'Stop metronome' : 'Play metronome');
  metronomeActionIcon.className = `icon ${metronomePlaying ? 'stop' : 'play'}`;
  drawBeat();
}

function changeTempo(value) {
  inputs.tempo.value = readPreference('tempo', value);
  saveSettings();
  drawMetronome();
}

function drawBeatLights() {
  beatLights.replaceChildren();
  for (let index = 0; index < Number(inputs.beats.value); index += 1) {
    const light = document.createElement('span');
    light.className = 'beat';
    beatLights.append(light);
  }
  drawBeat();
}

inputs.tempo.addEventListener('input', () => changeTempo(inputs.tempo.value));
tempoDown.addEventListener('click', () => changeTempo(Number(inputs.tempo.value) - 1));
tempoUp.addEventListener('click', () => changeTempo(Number(inputs.tempo.value) + 1));
inputs.beats.addEventListener('change', () => {
  saveSettings();
  drawBeatLights();
});

metronomeAction.addEventListener('click', async () => {
  if (metronomePlaying) {
    audio.stopMetronome();
    metronomePlaying = false;
  } else {
    metronomeAction.disabled = true;
    metronomeError.hidden = true;
    try {
      await audio.startMetronome(() => Number(inputs.tempo.value), () => Number(inputs.beats.value));
      metronomePlaying = true;
      requestFrame();
    } catch {
      setText(metronomeError, 'Audio could not start. Check your browser and try again.');
      metronomeError.hidden = false;
    } finally {
      metronomeAction.disabled = false;
    }
  }
  drawMetronome();
});

drawTimer(performance.now());
drawBeatLights();
drawMetronome();
