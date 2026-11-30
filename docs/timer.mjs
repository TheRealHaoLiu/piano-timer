export function createTimer(durationSeconds, quietSeconds, penaltySeconds) {
  const duration = durationSeconds * 1000;
  const quietLimit = quietSeconds * 1000;
  const penalty = penaltySeconds * 1000;
  let state = 'ready';
  let remaining = duration;
  let endsAt = 0;
  let quietUntil = 0;
  let penalized = false;
  let added = 0;

  return {
    start(now) {
      if (state !== 'ready' && state !== 'paused') return;
      endsAt = now + remaining;
      quietUntil = now + quietLimit;
      penalized = false;
      state = 'running';
    },

    pause(now) {
      if (state !== 'running') return;
      remaining = Math.max(0, endsAt - now);
      state = remaining > 0 ? 'paused' : 'finished';
    },

    tick(now, playing) {
      if (state !== 'running') return;
      const quietExpired = now > quietUntil || (now === quietUntil && !playing);
      if (!penalized && quietExpired && quietUntil <= endsAt) {
        endsAt += penalty;
        added += penalty;
        penalized = true;
      }
      if (now >= endsAt) {
        remaining = 0;
        state = 'finished';
        return;
      }
      if (playing) {
        quietUntil = now + quietLimit;
        penalized = false;
      }
      remaining = endsAt - now;
    },

    view(now) {
      return {
        state,
        remaining,
        added,
        penalized,
        quietRemaining: state === 'running' && !penalized ? Math.max(0, quietUntil - now) : 0,
        progress: 1 - remaining / (duration + added),
      };
    },
  };
}
