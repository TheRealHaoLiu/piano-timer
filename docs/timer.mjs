const NOTE_GAP_MS = 180;
const PLAYING_STATUS_MS = 1500;
const NOTE_PAIR_WINDOW_MS = 2400;
const QUIET_GRACE_MS = 5000;

export function createTimer(durationSeconds, quietSeconds, penaltySeconds) {
  const duration = durationSeconds * 1000;
  const penaltyAfter = QUIET_GRACE_MS + quietSeconds * 1000;
  const penalty = penaltySeconds * 1000;
  let state = 'ready';
  let remaining = duration;
  let lastPlayingAt;
  let firstNoteAt;
  let penalized = false;
  let added = 0;

  function acceptsPlaying(now, sincePlaying, playing, noteStarted) {
    if (!playing) return false;
    if (lastPlayingAt !== undefined && sincePlaying < PLAYING_STATUS_MS) return true;
    if (!noteStarted) return false;
    if (firstNoteAt !== undefined && now - firstNoteAt <= NOTE_PAIR_WINDOW_MS) return true;
    firstNoteAt = now;
    return false;
  }

  return {
    start() {
      if (state !== 'ready' && state !== 'paused') return;
      lastPlayingAt = undefined;
      firstNoteAt = undefined;
      penalized = false;
      state = 'running';
    },

    pause() {
      if (state !== 'running') return;
      state = 'paused';
    },

    tick(now, playing, noteStarted) {
      if (state !== 'running') return;
      const sincePlaying = now - (lastPlayingAt ?? now);
      const accepted = acceptsPlaying(now, sincePlaying, playing, noteStarted);
      const quietExpired = sincePlaying > penaltyAfter || (sincePlaying === penaltyAfter && !accepted);
      if (!penalized && quietExpired) {
        remaining += penalty;
        added += penalty;
        penalized = true;
      }
      if (!accepted) return;

      if (sincePlaying <= NOTE_GAP_MS) remaining = Math.max(0, remaining - sincePlaying);
      firstNoteAt = undefined;
      lastPlayingAt = now;
      penalized = false;
      if (remaining === 0) state = 'finished';
    },

    view(now) {
      const hasPlayed = lastPlayingAt !== undefined;
      const sincePlaying = now - (lastPlayingAt ?? now);
      return {
        state,
        remaining,
        added,
        hasPlayed,
        recentlyPlaying: state === 'running' && hasPlayed && sincePlaying < PLAYING_STATUS_MS,
        penalized,
        quietRemaining: state === 'running' && !penalized && sincePlaying >= QUIET_GRACE_MS
          ? Math.max(0, penaltyAfter - sincePlaying) : 0,
        progress: 1 - remaining / (duration + added),
      };
    },
  };
}
