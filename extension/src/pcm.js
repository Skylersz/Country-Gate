// Run on the audio rendering thread. Never copy input into the output.
class CaptionFrames extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(1024);
    this.index = 0;
  }
  process(inputs) {
    const audio = inputs[0]?.[0];
    if (audio) for (const sample of audio) {
      this.samples[this.index++] = sample;
      if (this.index === this.samples.length) {
        this.port.postMessage(this.samples);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor('countrygate-frames', CaptionFrames);
