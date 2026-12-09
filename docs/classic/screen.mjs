export function createScreenKeeper(video, showStatus) {
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let session;

  function report() {
    if (!session) showStatus('off');
    else if (session.lock) showStatus('locked');
    else if (session.videoPlaying && !video.paused) showStatus('fallback');
    else if (session.requesting || session.startingVideo) showStatus('pending');
    else showStatus('unavailable');
  }

  async function playFallback(current) {
    if (!appleMobile || document.hidden || current.lock || current.startingVideo || !video.paused) return;
    current.startingVideo = true;
    report();
    try {
      await video.play();
      current.videoPlaying = true;
    } catch {
      // The status shows if inline playback and the native wake lock are unavailable.
    } finally {
      current.startingVideo = false;
      if (session === current) report();
    }
  }

  async function requestLock(current) {
    if (!navigator.wakeLock || current.lock || current.requesting) return;
    current.requesting = true;
    report();
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (session !== current || document.hidden) {
        await lock.release();
        return;
      }
      if (lock.released) return;
      current.lock = lock;
      video.pause();
      lock.addEventListener('release', () => {
        if (session !== current) return;
        current.lock = undefined;
        void playFallback(current);
        report();
      }, { once: true });
    } catch {
      // Safari can decline a lock in an inactive tab or when the battery is low.
    } finally {
      current.requesting = false;
      if (session === current) report();
    }
  }

  function refresh() {
    if (!session || document.hidden) return;
    void requestLock(session);
    // Prime inline playback during the initial tap, before the permission prompt.
    void playFallback(session);
    report();
  }

  video.addEventListener('pause', report);
  video.addEventListener('playing', report);

  return {
    start() {
      session ??= {};
      refresh();
    },
    refresh,
    stop() {
      const lock = session?.lock;
      session = undefined;
      video.pause();
      if (lock) void lock.release().catch(() => {});
      report();
    },
  };
}
