const ROWS = [697, 770, 852, 941];
const COLS = [1209, 1336, 1477];
let ctx;

/** The real two-tone beep of a phone key. */
export function beep(key) {
  const i = '123456789*0#'.indexOf(key);
  if (i < 0) return;
  ctx ??= new AudioContext();
  ctx.resume();
  const gain = new GainNode(ctx, { gain: 0.06 });
  gain.connect(ctx.destination);
  for (const frequency of [ROWS[Math.floor(i / 3)], COLS[i % 3]]) {
    const o = new OscillatorNode(ctx, { frequency });
    o.connect(gain);
    o.start();
    o.stop(ctx.currentTime + 0.14);
  }
}
