import { state as g, throttle } from "./physics";
let ctx: AudioContext, gain: GainNode, filter: BiquadFilterNode;
const voices: OscillatorNode[] = [];
export function unlock() {
  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    return;
  }
  if (!window.AudioContext) return;
  ctx = new AudioContext();
  gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.connect(gain);
  for (let i = 0; i < 4; i++) {
    const o = ctx.createOscillator();
    o.type = i < 2 ? "sawtooth" : "triangle";
    o.connect(filter);
    o.start();
    voices.push(o);
  }
}
export function sound() {
  if (!ctx) return;
  const t = ctx.currentTime,
    loud = throttle() && !g.shift;
  gain.gain.setTargetAtTime(
    g.muted || g.help || g.paused || g.finish || !g.ready
      ? 0
      : loud
        ? 0.047
        : 0.024,
    t,
    0.05,
  );
  filter.frequency.setTargetAtTime(110 + g.rpm * (loud ? 0.23 : 0.08), t, 0.06);
  voices.forEach((o, i) =>
    o.frequency.setTargetAtTime((g.rpm / 60) * [2, 2.018, 4, 1][i], t, 0.025),
  );
}
