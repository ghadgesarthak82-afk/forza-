import { clamp, edge, end, grade, span, x, yaw } from "./route";
export const keys = new Set<string>();
export const state = {
  s: 0,
  offset: 2.25,
  v: 0,
  heading: 0,
  slip: 0,
  turn: 0,
  roll: 0,
  pitch: 0,
  gear: 1,
  rpm: 930,
  shift: 0,
  manual: false,
  braking: false,
  cam: 0,
  paused: false,
  muted: false,
  notice: "",
  until: 0,
  fps: 0,
  finish: false,
  ready: false,
  help: false,
};
const g = state,
  limits = [16, 20, 32, 45, 57, 70, 82, 96];
export function notify(text: string) {
  g.notice = text;
  g.until = performance.now() + 1850;
}
export function reset(restart = false) {
  if (restart) g.s = 0;
  Object.assign(g, {
    v: 0,
    heading: yaw(g.s),
    offset: 2.25,
    slip: 0,
    turn: 0,
    roll: 0,
    pitch: 0,
    gear: 1,
    rpm: 930,
    shift: 0,
    finish: false,
    paused: false,
    help: false,
  });
  keys.clear();
  notify(restart ? "Route restarted" : "Back on road");
}
function shift(n: number) {
  if (g.shift > 0 || n < 1 || n > 7 || g.v < 0) return;
  if (g.v > limits[n]) {
    notify("Rev limit");
    return;
  }
  g.gear = n;
  g.shift = 0.18;
}
export function action(k: string) {
  if (k === "Escape" || k === "KeyP") {
    if (g.help) g.help = false;
    else if (!g.finish) g.paused = !g.paused;
    keys.clear();
    return;
  }
  if (k === "KeyH") {
    g.help = !g.help;
    keys.clear();
    return;
  }
  if (k === "KeyV") {
    g.muted = !g.muted;
    return;
  }
  if (g.paused || g.help || g.finish) return;
  if (k === "KeyC") g.cam = (g.cam + 1) % 3;
  if (k === "KeyR") reset();
  if (k === "KeyM") {
    g.manual = !g.manual;
    notify(g.manual ? "Manual transmission" : "Automatic transmission");
  }
  if (k === "KeyE" || k === "KeyQ") {
    g.manual = true;
    shift(g.gear + (k === "KeyE" ? 1 : -1));
  }
}
const down = (a: string, b = "") => keys.has(a) || keys.has(b);
export const throttle = () => down("KeyW", "ArrowUp");
export function step(dt: number) {
  const gas = throttle(),
    back = down("KeyS", "ArrowDown"),
    hand = down("Space"),
    steer = +down("KeyD", "ArrowRight") - +down("KeyA", "ArrowLeft");
  const v = Math.abs(g.v),
    road = yaw(g.s),
    off = Math.abs(g.offset) / span(g.s) > 4.9;
  g.shift = Math.max(0, g.shift - dt);
  if (!g.manual) {
    if (g.v > limits[g.gear] * 0.94) shift(g.gear + 1);
    else if (g.v < limits[g.gear - 1] * 0.68) shift(g.gear - 1);
  }
  g.braking = hand || (back && g.v >= 0) || (gas && g.v < 0);
  let a = hand
    ? -Math.sign(g.v) * 12
    : gas
      ? g.v < 0
        ? 14
        : g.shift > 0
          ? 0
          : 10.8 / (1 + g.v * 0.013)
      : back
        ? g.v > 0
          ? -15
          : -5.5
        : 0;
  a -= Math.sign(g.v) * (0.62 + v * v * 0.00061 + (off ? 4 : 0));
  if (v > 0.5) a -= 9.81 * Math.sin(grade(g.s));
  if (g.v >= limits[g.gear] && a > 0) a = -0.6;
  g.v = clamp(g.v + a * dt, -16, 96);
  if ((hand || (!back && !gas)) && v < 0.22) g.v = 0;
  const smooth = (a: number, b: number, n: number) =>
    a + (b - a) * (1 - Math.exp(-n * dt));
  g.rpm = smooth(
    g.rpm,
    clamp(
      850 + (v / limits[g.v < 0 ? 0 : g.gear]) * 7600 + (gas ? 240 : 0),
      900,
      8700,
    ),
    12,
  );
  g.turn = smooth(g.turn, steer, 8);
  const force =
    g.turn * clamp(v / 8) * Math.sign(g.v) * (1.28 / (1 + v * 0.025));
  g.slip = smooth(g.slip, force * (hand ? 0.62 : 0.07), hand ? 3 : 6);
  g.heading += force * dt;
  const h = g.heading - g.slip,
    ds = g.v * Math.cos(h) * dt;
  g.offset += g.v * Math.sin(h) * dt - (x(g.s + ds) - x(g.s));
  g.s += ds;
  if (g.s < -10) {
    g.s = -10;
    g.v = 0;
    g.heading = yaw(g.s);
  }
  const next = yaw(g.s);
  g.heading += 0.36 * (next - road);
  g.heading = smooth(g.heading, next, clamp(v / 7) * (steer ? 0.42 : 2.65));
  g.heading = clamp(g.heading, -1.3, 1.3);
  const limit = (edge(g.s) - 1.05) * span(g.s);
  if (Math.abs(g.offset) > limit) {
    g.offset = Math.sign(g.offset) * limit;
    g.v *= 0.72;
    g.heading = next - Math.sign(g.offset) * 0.12 * Math.sign(g.v);
    g.slip = 0;
    g.turn = 0;
    notify("Roadside impact");
  }
  g.roll = smooth(g.roll, force * 0.047, 6);
  g.pitch = smooth(g.pitch, a * 0.002, 6);
  if (g.s >= end) {
    g.s = end;
    g.finish = true;
    keys.clear();
  }
}
