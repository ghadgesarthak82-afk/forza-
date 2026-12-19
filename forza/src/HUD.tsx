import { useEffect, useReducer } from "react";
import {
  MapPin,
  FlagTriangleRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Keyboard,
  ChevronLeft,
  ChevronRight,
  Camera,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { state as g, action, keys, reset } from "./physics";
import { x, place, remaining, lake } from "./route";
const cyan = "#44edff";
const polar = (i: number, r: number) => {
  const a = ((135 + i * 30) * Math.PI) / 180;
  return [130 + r * Math.cos(a), 130 + r * Math.sin(a)];
};
function arc(a: number, b: number, r: number) {
  return `M${polar(a, r)} A${r} ${r} 0 ${b - a > 6 ? 1 : 0} 1 ${polar(b, r)}`;
}
function Dial() {
  return (
    <svg className="dial" viewBox="0 0 260 260">
      <defs>
        <radialGradient id="dial">
          <stop stopColor="#061221" stopOpacity=".78" />
          <stop offset=".78" stopColor="#061221" stopOpacity=".56" />
          <stop offset="1" stopColor="#061221" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="130" cy="130" r="130" fill="url(#dial)" />
      <g fill="none" strokeWidth="4">
        <path stroke="#ffffff68" d={arc(0, 9, 118)} />
        <path
          stroke={cyan}
          d={arc(0, g.rpm / 1000, 118)}
          style={{ filter: "drop-shadow(0 0 4px #1ddcff)" }}
        />
        <path stroke="#ff454b" d={arc(7.55, 9, 118)} />
      </g>
      {Array.from({ length: 91 }, (_, i) => {
        const [a, b] = polar(i / 10, 112),
          [c, d] = polar(i / 10, i % 10 ? (i % 5 ? 108 : 105) : 99),
          [e, f] = polar(i / 10, 87);
        return (
          <g key={i} fill={i > 75 ? "#ff5454" : "white"}>
            <line
              x1={a}
              y1={b}
              x2={c}
              y2={d}
              stroke="currentColor"
              strokeWidth={i % 10 ? 1 : 2.4}
              color={i > 75 ? "#ff454b" : "white"}
            />
            {i % 10 === 0 && (
              <text x={e} y={f + 5} fontSize="15" fontWeight="700">
                {i / 10}
              </text>
            )}
          </g>
        );
      })}
      <g fill="white">
        <text x="130" y="80" fontSize="10" letterSpacing="1" opacity=".8">
          RPM × 1000
        </text>
        <text className="digits" x="127" y="151">
          {Math.round(Math.abs(g.v) * 3.6)}
        </text>
        <text x="130" y="174" fontSize="14" letterSpacing="2" fontWeight="700">
          KM/H
        </text>
        <rect
          x="109"
          y="189"
          width="42"
          height="33"
          rx="6"
          fill="#051f2a"
          stroke={cyan}
          strokeWidth="1.7"
        />
        <text
          x="130"
          y="214"
          fill={cyan}
          fontSize="25"
          fontStyle="italic"
          fontWeight="800"
        >
          {g.v < 0 ? "R" : g.gear}
        </text>
        <text
          x="130"
          y="243"
          fontSize="13"
          fontStyle="italic"
          fontWeight="800"
          letterSpacing="2"
        >
          {g.manual ? "MANUAL" : "AUTO"}
        </text>
      </g>
    </svg>
  );
}
function MapView() {
  const points = Array.from({ length: 91 }, (_, i) => {
    const s = g.s + (i - 45) * 6;
    return [110 + (x(s) - x(g.s) - g.offset) * 0.84, 110 - (s - g.s) * 0.84];
  });
  const route = "M" + points.join(" L");
  return (
    <div className="map">
      <svg viewBox="0 0 220 220">
        <g transform={`rotate(${-g.heading * 57.296} 110 110)`}>
          {Array.from({ length: 28 }, (_, i) => (
            <path
              key={i}
              d={route}
              transform={`translate(${(i - 14) * 13} 0)`}
              stroke="#8aa699"
              opacity=".16"
              fill="none"
            />
          ))}
          {lake(g.s) && (
            <path
              d={
                "M" +
                points
                  .map(([a, b], i) => [
                    a + 42 + 10 * Math.sin(i * 0.32 + g.s / 18),
                    b,
                  ])
                  .join(" L") +
                " L500 -200 L500 400 Z"
              }
              fill="#245476"
              stroke="#488097"
            />
          )}
          <path d={route} stroke="#0a141e" strokeWidth="14" fill="none" />
          <path d={route} stroke="#e4e9e9" strokeWidth="9" fill="none" />
          <path
            d={"M" + points.slice(45).join(" L")}
            stroke={cyan}
            strokeWidth="5"
            fill="none"
          />
          <path
            d="M105 85q-42 -34 -76 -18T-42 10 M88 128Q-18 104 -12 167"
            fill="none"
            stroke="#afbec0"
            strokeWidth="3"
          />
        </g>
        <circle cx="110" cy="110" r="22" fill="#12dafa44" />
        <path
          d="M110 94L122 123L110 118L98 123Z"
          fill="#fff"
          stroke="#13cbe9"
          strokeWidth="2"
        />
      </svg>
      <b style={{ transform: `rotate(${-g.heading}rad) translateY(-50%)` }}>
        N
      </b>
    </div>
  );
}
const controls = [
  ["W / ↑", "Accelerate"],
  ["S / ↓", "Brake / reverse"],
  ["A D / ← →", "Steer"],
  ["SPACE", "Handbrake / drift"],
  ["M", "Auto / manual"],
  ["Q / E", "Shift down / up"],
  ["C", "Change camera"],
  ["R", "Reset car"],
  ["V", "Toggle sound"],
  ["ESC", "Pause / resume"],
];
function Panel() {
  return (
    <div className="overlay">
      <section>
        {!g.finish && (
          <button
            className="close"
            aria-label="Close"
            onClick={() => action("Escape")}
          >
            <X />
          </button>
        )}
        <small>ALPINE DRIVE</small>
        <h1>
          {g.help ? "Controls" : g.finish ? "Destination reached" : "Paused"}
        </h1>
        {g.help ? (
          <>
            {controls.map(([key, label]) => (
              <div className="row" key={key}>
                {label}
                <kbd>{key}</kbd>
              </div>
            ))}
            <button onClick={() => action("KeyH")}>Back</button>
            <p className="text-xs mt-5 text-slate-400">
              <a
                href="https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6"
                target="_blank"
                rel="noreferrer"
              >
                Ferrari 458 Italia by vicent091036
              </a>{" "}
              ·{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 4.0
              </a>
              <br />
              Optimized mesh and modified materials.
            </p>
          </>
        ) : (
          <>
            {!g.finish && (
              <>
                <button onClick={() => action("Escape")}>
                  <Play />
                  Resume
                </button>
                <button onClick={() => action("KeyH")}>
                  <Keyboard />
                  Controls
                </button>
                <button onClick={() => action("KeyV")}>
                  {g.muted ? <VolumeX /> : <Volume2 />}Sound:{" "}
                  {g.muted ? "Off" : "On"}
                </button>
              </>
            )}
            <button onClick={() => reset(true)}>
              <RotateCcw />
              Restart route
            </button>
          </>
        )}
      </section>
    </div>
  );
}
export default function HUD() {
  const [, render] = useReducer((i) => i + 1, 0);
  useEffect(() => {
    const id = setInterval(render, 50);
    return () => clearInterval(id);
  }, []);
  const left = remaining(g.s);
  if (!g.ready)
    return (
      <div className="loading">
        ALPINE DRIVE<small>LOADING ROUTE</small>
      </div>
    );
  return (
    <div className="hud">
      <div className="loc">
        <MapPin />
        <div>
          <strong>{place(g.s)}</strong>
          <span>
            <FlagTriangleRight />
            {left > 1000
              ? (left / 1000).toFixed(1) + " KM"
              : Math.round(left) + " M"}{" "}
            <i /> Alp Grüm
          </span>
        </div>
      </div>
      <div className="status">
        <span>
          <em />
          {g.fps || "–"} FPS
        </span>
        <button onClick={() => action("Escape")} aria-label="Pause">
          <Pause size={18} fill="white" />
        </button>
      </div>
      <MapView />
      <Dial />
      {performance.now() < g.until && <div className="notice">{g.notice}</div>}
      <footer>
        {[
          ["H", "Controls"],
          ["C", "Camera"],
          ["R", "Reset"],
        ].map(([k, label]) => (
          <button key={k} onClick={() => action("Key" + k)}>
            <kbd>{k}</kbd>
            {label}
          </button>
        ))}
      </footer>
      <div className="touch">
        {[ChevronLeft, ChevronRight, Camera, ArrowDown, ArrowUp].map(
          (Icon, i) => {
            const k = ["KeyA", "KeyD", "KeyC", "KeyS", "KeyW"][i];
            return (
              <button
                key={k}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  keys.add(k);
                  action(k);
                }}
                onLostPointerCapture={() => keys.delete(k)}
              >
                <Icon />
              </button>
            );
          },
        )}
      </div>
      {(g.paused || g.help || g.finish) && <Panel />}
    </div>
  );
}
