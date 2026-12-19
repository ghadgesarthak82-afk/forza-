import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { world, files } from "./environment";
import { vehicle } from "./vehicle";
import { chase } from "./camera";
import { step, state as g, action, keys } from "./physics";
import { sound, unlock } from "./audio";
import HUD from "./HUD";
function Drive() {
  const model = useLoader(GLTFLoader, "/car.glb", (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const textures = useLoader(
    T.TextureLoader,
    files.map((f) => "/" + f),
  );
  const { scene, camera, setDpr } = useThree();
  const landscape = useMemo(() => world(textures), [textures]);
  const car = useMemo(() => vehicle(model.scene), [model]);
  const sun = useRef<T.DirectionalLight>(null!);
  const timer = useRef({ count: 0, time: 0, low: false, frames: 0 });
  useEffect(() => {
    scene.environment = landscape.env;
    scene.environmentIntensity = 0.67;
    scene.environmentRotation.y = 1.36;
    return () => {
      scene.environment = null;
    };
  }, [landscape, scene]);
  useFrame((_, delta) => {
    let dt = Math.min(0.18, delta);
    if (g.paused || g.help || g.finish) dt = 0;
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n; i++) step(dt / n);
    car.update(dt);
    chase(camera as T.PerspectiveCamera, car.root, dt);
    landscape.update(camera);
    sun.current.position
      .copy(car.root.position)
      .add(new T.Vector3(36, 41, -55));
    sun.current.target = car.root;
    const t = timer.current;
    t.count++;
    t.time += delta;
    if (t.time > 0.6) {
      g.fps = Math.max(1, Math.round(t.count / t.time));
      t.count = t.time = 0;
      const low = Math.abs(g.v) > 0.5 && (g.fps < 26 || (t.low && g.fps < 46));
      if (low !== t.low) {
        t.low = low;
        setDpr(low ? 0.76 : Math.min(1.6, devicePixelRatio));
      }
    }
    t.frames++;
    landscape.mirror.visible = !t.low || t.frames % 2 === 0;
    sun.current.shadow.autoUpdate = !t.low;
    sun.current.shadow.needsUpdate = t.frames % 3 === 0;
    g.ready = true;
    sound();
  });
  return (
    <>
      <fogExp2 attach="fog" args={["#9ba6a7", 0.0035]} />
      <hemisphereLight args={["#d9e8ff", "#817662", 1.19]} />
      <directionalLight
        ref={sun}
        color="#ffe2b0"
        intensity={2.38}
        castShadow
        shadow-mapSize={[1536, 1536]}
        shadow-bias={-0.00028}
        shadow-normalBias={0.026}
        shadow-camera-left={-31}
        shadow-camera-right={31}
        shadow-camera-top={31}
        shadow-camera-bottom={-31}
        shadow-camera-far={160}
      />
      <primitive object={landscape.root} />
      <primitive object={car.root} />
    </>
  );
}
export default function App() {
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.repeat) return;
      unlock();
      keys.add(e.code);
      action(e.code);
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => {
      keys.clear();
      if (Math.abs(g.v) > 1) g.paused = true;
      sound();
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("pointerdown", unlock);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);
  return (
    <main>
      <Canvas
        shadows="percentage"
        dpr={[1, 1.6]}
        gl={{
          antialias: true,
          toneMapping: T.NoToneMapping,
          powerPreference: "high-performance",
        }}
        camera={{ near: 0.09, far: 1300, fov: 49 }}
      >
        <Suspense fallback={null}>
          <Drive />
        </Suspense>
      </Canvas>
      <HUD />
    </main>
  );
}
