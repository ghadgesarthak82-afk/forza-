export const end = 4800;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const { cos, sin, atan } = Math;
export const x = (s: number) =>
  27 * (cos(s / 49) - 1) +
  46 * (cos(s / 116) - 1) +
  10 * (cos(s / 34) - 1) * smooth((s - 110) / 130);
export const y = (s: number) =>
  (8 * sin((s - 240) / 105) + 2 * sin(s / 48)) * smooth((s - 140) / 180) +
  25 * (smooth((s - 680) / 560) - smooth((s - 1680) / 550)) +
  38 * (smooth((s - 2700) / 640) - smooth((s - 3670) / 730));
export const slope = (s: number) => (x(s + 1) - x(s - 1)) / 2;
export const yaw = (s: number) => atan(slope(s));
export const grade = (s: number) =>
  atan((y(s + 1) - y(s - 1)) / 2 / Math.hypot(1, slope(s)));
export const tunnel = (s: number) =>
  (s > 1480 && s < 1720) || (s > 3350 && s < 3500);
export const bridge = (s: number) =>
  (s > 492 && s < 660) || (s > 2540 && s < 2710);
export const town = (s: number) =>
  (s > 880 && s < 1230) || (s > 2100 && s < 2480) || s > 4500;
export const lake = (s: number) =>
  s < 760 || (s > 1900 && s < 2850) || s > 4100;
export const place = (s: number) =>
  s < 800
    ? "Lake Silvaplana"
    : s < 1360
      ? "Champfèr"
      : s < 1950
        ? "Suvretta Pass"
        : s < 2540
          ? "St. Moritz"
          : s < 2900
            ? "Lake Staz"
            : s < 4060
              ? "Bernina Pass"
              : s < 4500
                ? "Lake Bianco"
                : "Alp Grüm";
export const width = 4.85;
export const span = (s: number) => Math.hypot(1, slope(s));
export const edge = (s: number) =>
  bridge(s) || tunnel(s) ? 5.35 : town(s) ? 6 : lake(s) ? 5.65 : 7.5;
const distances = new Float32Array(end + 1);
for (let i = end - 1; i >= 0; i--) distances[i] = distances[i + 1] + span(i);
export const remaining = (s: number) => distances[clamp(Math.floor(s), 0, end)];
