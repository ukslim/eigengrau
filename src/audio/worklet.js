// AudioWorklet host for the wasm synth. Loaded as raw text into a Blob URL: no imports.
class DemoSynthProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.ok = false;
    this.reported = false;
    this.viewL = null;
    this.viewR = null;
    this.port.onmessage = (e) => this.onMessage(e.data);
    try {
      const src = options.processorOptions.wasm;
      const module = src instanceof WebAssembly.Module ? src : new WebAssembly.Module(src);
      const instance = new WebAssembly.Instance(module, { env: { abort() {} } });
      this.x = instance.exports;
      this.x.init(sampleRate);
      this.lp = this.x.leftPtr() >>> 0;
      this.rp = this.x.rightPtr() >>> 0;
      this.refreshViews();
      this.ok = true;
    } catch (err) {
      this.report(err);
    }
  }

  report(err) {
    if (this.reported) return;
    this.reported = true;
    this.port.postMessage({ type: 'error', message: String((err && err.message) || err) });
  }

  refreshViews() {
    const buf = this.x.memory.buffer;
    this.viewL = new Float32Array(buf, this.lp, 128);
    this.viewR = new Float32Array(buf, this.rp, 128);
  }

  onMessage(msg) {
    if (!this.ok || !msg) return;
    try {
      switch (msg.type) {
        case 'events': {
          const d = msg.data;
          for (let i = 0; i + 7 < d.length; i += 8) {
            this.x.schedule(Math.round(d[i] * sampleRate), d[i + 1] | 0, d[i + 2], d[i + 3], d[i + 4], d[i + 5], d[i + 6], d[i + 7]);
          }
          break;
        }
        case 'tempo':
          this.x.setTempo(msg.bpm);
          break;
        case 'master':
          this.x.setMaster(msg.gain);
          break;
        case 'clear':
          this.x.clear();
          break;
      }
    } catch (err) {
      this.report(err);
    }
  }

  process(_inputs, outputs) {
    const out = outputs[0];
    if (!this.ok || !out || !out[0]) return true;
    try {
      const left = out[0];
      const right = out.length > 1 ? out[1] : null;
      const total = left.length;
      for (let off = 0; off < total; off += 128) {
        const n = total - off < 128 ? total - off : 128;
        this.x.render(currentFrame + off, n);
        // memory growth detaches the old buffer
        if (this.viewL.byteLength === 0) this.refreshViews();
        if (n === 128) {
          left.set(this.viewL, off);
          if (right) right.set(this.viewR, off);
        } else {
          for (let i = 0; i < n; i++) {
            left[off + i] = this.viewL[i];
            if (right) right[off + i] = this.viewR[i];
          }
        }
      }
    } catch (err) {
      // a wasm trap leaves the synth in an unknown state: go silent, never throw
      this.ok = false;
      this.report(err);
    }
    return true;
  }
}

registerProcessor('demo-synth', DemoSynthProcessor);
