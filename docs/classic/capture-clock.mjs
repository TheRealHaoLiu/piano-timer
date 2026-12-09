class CaptureClock extends AudioWorkletProcessor {
  constructor() {
    super();
    this.active = false;
    this.stopped = false;
    this.nextReport = 0;
    this.port.onmessage = ({ data }) => {
      this.stopped = data === 'stop';
      this.active = data === true;
    };
  }

  process() {
    if (this.stopped) return false;
    if (this.active && currentFrame >= this.nextReport) {
      this.port.postMessage(null);
      this.nextReport = currentFrame + sampleRate * 0.02;
    }
    return true;
  }
}

registerProcessor('capture-clock', CaptureClock);
