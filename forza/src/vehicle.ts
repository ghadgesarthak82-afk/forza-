import * as T from "three";
import { state as g } from "./physics";
import { x, y, grade } from "./route";
export function vehicle(source: T.Group) {
  const car = source.clone(),
    root = new T.Group();
  root.add(car);
  const wheels: T.Object3D[] = [];
  const lights = new T.MeshStandardMaterial({
    color: 0xb50000,
    emissive: 0xff0701,
    emissiveIntensity: 1.4,
  });
  const paint = new T.MeshPhysicalMaterial({
    color: 0x080b10,
    metalness: 0.66,
    roughness: 0.215,
    clearcoat: 1,
    clearcoatRoughness: 0.108,
    envMapIntensity: 0.69,
  });
  car.traverse((o) => {
    if (o.name.startsWith("wheel_")) wheels.push(o);
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = o.name === "body" || o.name.startsWith("tire");
    const name = o.material.name;
    if (o.name === "body") o.material = paint;
    else if (o.name === "lights_red") o.material = lights;
    else if (o.name === "glass")
      o.material = new T.MeshPhysicalMaterial({
        color: 0x081018,
        roughness: 0.09,
        metalness: 0.49,
        transparent: true,
        opacity: 0.78,
      });
    else if (name === "Leather_red" || name === "Tires" || o.name === "trim")
      o.material = new T.MeshStandardMaterial({
        color: 0x101014,
        roughness: 0.62,
      });
    else if (o.name.startsWith("rim"))
      o.material = new T.MeshStandardMaterial({
        color: 0x444449,
        metalness: 0.86,
        roughness: 0.24,
      });
  });
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const a = c.getContext("2d")!,
    r = a.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "white");
  r.addColorStop(0.55, "#ffffffdf");
  r.addColorStop(1, "#ffffff00");
  a.fillStyle = r;
  a.fillRect(0, 0, 128, 128);
  const falloff = new T.CanvasTexture(c);
  const ao = new T.Mesh(
    new T.PlaneGeometry(3.6, 6.6),
    new T.MeshBasicMaterial({
      color: 0x000000,
      map: falloff,
      transparent: true,
      depthWrite: false,
    }),
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.038;
  root.add(ao);
  const glow = new T.SpriteMaterial({
    map: falloff,
    color: 0xff1300,
    transparent: true,
    blending: T.AdditiveBlending,
    opacity: 0.24,
    depthWrite: false,
  });
  for (const k of [-1, 1]) {
    const light = new T.Sprite(glow);
    light.scale.set(0.62, 0.36, 1);
    light.position.set(k * 0.75, 0.86, 2.14);
    root.add(light);
  }
  function update(dt: number) {
    root.position.set(x(g.s) + g.offset, y(g.s) + 0.014, -g.s);
    root.rotation.set(grade(g.s), -g.heading, 0, "YXZ");
    car.rotation.z = g.roll;
    car.rotation.x = g.pitch;
    car.position.y =
      Math.sin(g.s * 1.48) * Math.min(0.006, Math.abs(g.v) * 0.00032);
    lights.emissiveIntensity = g.braking ? 4 : 1.1;
    glow.opacity = g.braking ? 0.65 : 0.19;
    wheels.forEach((w) => (w.rotation.x -= (g.v * dt) / 0.358));
  }
  return { root, update };
}
