// opt in with ?latency. shows the time from a pad key press to the first sound at the node feeding the speakers.
// measured inside the audio graph (an analyser tap), so the output device's own delay is not included.
// resolution is a few ms (the tap is polled from a timer).
// standalone: delete this file and its one line in index.html to drop it.
(() => {
  const KEYS = "sdfghjk";
  const ms = [];
  let tap = null, busy = false, note = "press start, then " + [...KEYS].join(" ");

  // whatever gets connected to the speakers also feeds a small analyser
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] instanceof AudioDestinationNode && !tap) {
      tap = new AnalyserNode(this.context, { fftSize: 128 });
      connect.call(this, tap);
    }
    return connect.apply(this, args);
  };

  const box = document.createElement("pre");
  box.id = "latency";
  box.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:1000;margin:0;padding:10px 12px;max-width:46ch;" +
    "background:#000;color:#fff;border:1px solid #555;font:12px/1.5 ui-monospace,Menlo,monospace;" +
    "white-space:pre-wrap;user-select:text;-webkit-user-select:text";
  const render = () => {
    const sorted = [...ms].sort((a, b) => a - b);
    const ctx = tap && tap.context;
    box.textContent = JSON.stringify({
      keyToSoundMs: ms,
      median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
      sampleRate: ctx ? ctx.sampleRate : null,
      baseLatency: ctx ? ctx.baseLatency : null,
      outputLatency: ctx ? ctx.outputLatency : null,
      userAgent: navigator.userAgent,
    }, null, 1) + (note ? "\n" + note : "");
  };
  const mount = () => { document.body.appendChild(box); render(); };
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);

  const samples = new Float32Array(128);
  const peak = () => { tap.getFloatTimeDomainData(samples); let m = 0; for (const v of samples) m = Math.max(m, Math.abs(v)); return m; };

  document.addEventListener("keydown", (e) => {
    if (e.repeat || !KEYS.includes(e.key) || busy) return;
    if (!tap) { note = "no audio yet: press start first"; render(); return; }
    if (peak() > 0.01) { note = "skipped: the previous sound was still ringing"; render(); return; }
    const t0 = performance.now();
    busy = true;
    const timer = setInterval(() => {
      const now = performance.now();
      if (peak() > 0.02) { clearInterval(timer); busy = false; ms.push(Math.round(now - t0)); note = ""; render(); }
      else if (now - t0 > 2000) { clearInterval(timer); busy = false; note = "no sound within 2 s"; render(); }
    }, 1);
  }, true);

  window.__latency = ms;
})();
