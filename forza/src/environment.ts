import * as T from "three";
import { asphalt, strip, wetSurface } from "./road";
import { bridge, edge, lake, span, town, tunnel, x, y } from "./route";
import { state } from "./physics";
const { sin, cos } = Math;
export const files = [
  "alps.jpg",
  "tarmac.jpg",
  "tree.png",
  "bank.jpg",
  "tuft.png",
  "chalet.jpg",
  "inn.jpg",
  "masonry.jpg",
];
function skyDome(map: T.Texture) {
  const sky = new T.Mesh(
    new T.SphereGeometry(900, 60, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { land: { value: map } },
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D land;varying vec3 dir;void main(){vec3 d=normalize(dir);float u=atan(d.x,-d.z)/2.25+.511; float v=.345+asin(d.y)*1.62;gl_FragColor=texture2D(land,vec2(u,v));
#include <colorspace_fragment>
}`,
    }),
  );
  sky.renderOrder = 10;
  return sky;
}
function sign() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const a = c.getContext("2d")!;
  a.lineJoin = "round";
  a.lineWidth = 21;
  a.strokeStyle = "#dc1d08";
  a.fillStyle = "#fff";
  a.beginPath();
  a.moveTo(128, 17);
  a.lineTo(241, 219);
  a.lineTo(15, 219);
  a.closePath();
  a.fill();
  a.stroke();
  a.strokeStyle = "#151824";
  a.beginPath();
  a.moveTo(157, 189);
  a.bezierCurveTo(157, 148, 95, 155, 95, 122);
  a.lineTo(95, 115);
  a.lineTo(132, 91);
  a.stroke();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function world(textures: T.Texture[]) {
  const [alps, tar, tree, bank, grass, chalet, inn, masonry] = textures;
  for (const m of textures) {
    m.colorSpace = T.SRGBColorSpace;
    m.anisotropy = 4;
  }
  alps.wrapS = T.MirroredRepeatWrapping;
  for (const m of [tar, bank]) m.wrapS = m.wrapT = T.RepeatWrapping;
  const env = alps.clone();
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  const sky = skyDome(alps),
    root = new T.Group(),
    wet = wetSurface(tar);
  root.add(sky, wet.mirror);
  const basic = (color: string) =>
      new T.MeshStandardMaterial({ color, roughness: 0.84 }),
    leaf = (map: T.Texture) =>
      new T.MeshBasicMaterial({ map, alphaTest: 0.86, side: T.DoubleSide });
  const paint = basic("#e7e5d8"),
    ground = new T.MeshStandardMaterial({ map: bank, color: "#b6ac82" }),
    shoulder = new T.MeshStandardMaterial({ map: tar, color: "#e8d9c1" }),
    pine = leaf(tree),
    herb = leaf(grass),
    metal = new T.MeshStandardMaterial({
      color: "#aab2b8",
      roughness: 0.38,
      metalness: 0.57,
    }),
    dark = basic("#212129"),
    white = basic("#ded8c6"),
    red = new T.MeshBasicMaterial({ color: "#ff3913" }),
    rock = new T.MeshStandardMaterial({
      map: bank,
      color: "#988e82",
      flatShading: true,
    }),
    wall = new T.MeshStandardMaterial({ map: chalet }),
    hotel = new T.MeshStandardMaterial({ map: inn }),
    brick = new T.MeshStandardMaterial({ map: masonry, color: "#929396" }),
    roof = basic("#583b2d"),
    glow = new T.MeshBasicMaterial({ color: "#ffe3a3" }),
    warning = leaf(sign());
  const box = new T.BoxGeometry(),
    plane = new T.PlaneGeometry(),
    stone = new T.DodecahedronGeometry(1, 1),
    trees = [0, 1, 2].map((i) => {
      const g = plane.clone(),
        uv = g.attributes.uv;
      for (let j = 0; j < 4; j++) uv.setX(j, (uv.getX(j) + i) / 3);
      return g;
    });
  const tiles = new Map<number, T.Group>();
  function build(start: number) {
    const size = 120,
      tile = asphalt(start, size, wet.surface, paint, shoulder);
    let seed = start + 999;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const batches = new Map<
        string,
        {
          m: T.Material;
          g: T.BufferGeometry;
          matrices: T.Matrix4[];
          colors: T.Color[];
        }
      >(),
      dummy = new T.Object3D();
    function put(
      m: T.Material,
      g: T.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      w: number,
      h: number,
      d: number,
      ry = 0,
      rz = 0,
      rx = 0,
      tint = 1,
    ) {
      const id = m.id + "-" + g.id;
      if (!batches.has(id)) batches.set(id, { m, g, matrices: [], colors: [] });
      const batch = batches.get(id)!;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(rx, ry, rz, "YXZ");
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      batch.matrices.push(dummy.matrix.clone());
      batch.colors.push(new T.Color(tint, tint, tint));
    }
    for (const k of [-1, 1]) {
      const elev = (s: number, d: number) => {
        const dist = Math.abs(d) - 5.9;
        if (bridge(s)) return y(s) - 12;
        if (tunnel(s))
          return (
            y(s) + 6.5 + 0.45 * sin(s * 0.23 + d) + Math.min(7, dist * 0.41)
          );
        const hill = town(s)
          ? 0.012
          : k === 1 && lake(s)
            ? -0.55
            : 0.38 + 0.16 * sin(s / 43);
        return (
          y(s) -
          0.056 +
          dist * hill +
          Math.min(1, dist / 4) *
            (0.48 * sin(s * 0.32 + d) +
              0.27 * cos(d * 3 + s) +
              0.5 * cos(s * 0.17))
        );
      };
      const dist = [5.89, 6.5, 7.5, 9, 11, 15, 21, 30, 46, 74];
      for (let i = 1; i < dist.length; i++) {
        const a = k * dist[i - 1],
          b = k * dist[i];
        const mesh = new T.Mesh(
          strip(start, size, Math.min(a, b), Math.max(a, b), elev, 7, 2),
          ground,
        );
        mesh.receiveShadow = true;
        tile.add(mesh);
      }
      for (let j = 0; j < 335; j++) {
        const s = start + rnd() * size;
        if (bridge(s) || tunnel(s)) continue;
        const near = j < 170,
          d = near ? 5.82 + rnd() * 3.7 : 7 + rnd() ** 1.5 * 50,
          px = x(s) + d * k * span(s),
          py = elev(s, d * k);
        if (near) {
          const h = 0.21 + rnd() * 0.58;
          put(
            herb,
            plane,
            px,
            py + h * 0.12,
            -s,
            3 * h,
            h,
            1,
            rnd() * 2 - 1,
            0,
            0,
            0.27 + rnd() * 0.42,
          );
          if (rnd() < 0.11 && !town(s)) {
            const r = 0.18 + rnd() ** 3 * (k === 1 ? 0.48 : 1.6);
            put(
              rock,
              stone,
              px,
              py,
              -s,
              r,
              r * 0.75,
              r * 1.32,
              rnd(),
              rnd(),
              rnd(),
              0.46 + rnd() * 0.72,
            );
          }
        } else if (
          !(k === 1 && lake(s) && !town(s) && s < 195) &&
          (!town(s) || d > 24) &&
          (!(lake(s) && k === 1) || rnd() < 0.28)
        ) {
          const h = 7 + rnd() * 14;
          put(
            pine,
            trees[Math.floor(rnd() * 3)],
            px,
            py + 0.46 * h,
            -s,
            h * (0.27 + rnd() * 0.14),
            h,
            1,
            rnd() * 0.6 - 0.3,
            0,
            0,
            0.31 + rnd() * 0.62,
          );
        }
      }
      const railX = (s: number) => x(s) + k * edge(s) * span(s);
      for (let s = start; s < start + size; s += 2) {
        const px = railX(s),
          py = y(s),
          dx = x(s + 2) + k * edge(s) * span(s + 2) - px,
          dy = y(s + 2) - py;
        if (
          (lake(s) && !town(s) && k === 1) ||
          bridge(s) ||
          (k === -1 && s > 60 && !town(s) && !tunnel(s))
        ) {
          put(metal, box, px, py + 0.39, -s, 0.13, 0.8, 0.13);
          for (const h of [0.54, 0.72])
            put(
              metal,
              box,
              px + dx / 2,
              py + h + dy / 2,
              -s - 1,
              0.12,
              0.15,
              Math.hypot(2, dx) + 0.06,
              -Math.atan(dx / 2),
              0,
              Math.atan(dy / Math.hypot(2, dx)),
            );
          if (s % 10 === 0)
            put(red, box, px - k * 0.076, py + 0.7, -s, 0.055, 0.083, 0.16);
        }
        if (s % 22 === 0 && !town(s) && !tunnel(s)) {
          const ax = x(s) + 5.21 * k * span(s);
          put(white, box, ax, py + 0.53, -s, 0.13, 1.06, 0.12);
          put(dark, box, ax, py + 0.87, -s, 0.138, 0.28, 0.13);
          put(
            k > 0 ? red : paint,
            box,
            ax,
            py + 0.89,
            -s + 0.07,
            0.076,
            0.125,
            0.02,
          );
        }
        if (tunnel(s)) {
          const turn = -Math.atan(dx * 0.5),
            length = Math.hypot(dx, 2) + 0.15;
          put(
            brick,
            box,
            px + dx / 2 + k * 0.16,
            py + 2.7,
            -s - 1,
            0.64,
            6.3,
            length,
            turn,
          );
          put(
            metal,
            box,
            px + dx / 2 - k * 0.26,
            py + 0.79,
            -s - 1,
            0.12,
            0.24,
            length,
            turn,
          );
          put(
            white,
            box,
            px + dx / 2 - k * 0.23,
            py + 0.94,
            -s - 1,
            0.11,
            0.065,
            length,
            turn,
          );
          put(
            brick,
            box,
            px + dx / 2 - k * 0.38,
            py + 4.8,
            -s - 1,
            1.36,
            1.26,
            length,
            turn,
            k * 0.76,
          );
          if (k === 1) {
            put(dark, box, x(s), py + 5.76, -s - 1, 14.5, 1.6, 2.18);
            put(ground, box, x(s), py + 6.65, -s - 1, 14.5, 0.4, 2.2);
          }
          if (!tunnel(s - 2) || !tunnel(s + 2)) {
            for (let i = 0; i < 5; i++) {
              put(
                brick,
                box,
                px + k * (1.32 + i * 2.5),
                py + 2.75,
                -s,
                3,
                7.6,
                2.4,
              );
              put(
                rock,
                stone,
                px + k * (3 + i * 3.5),
                py + 4.84,
                -s - 1,
                3,
                3.7 + i * 0.53,
                4,
                0,
                0,
                0.4,
              );
            }
            put(brick, box, px - k * 2.65, py + 5.84, -s, 8, 1.68, 2.6);
            put(white, box, px - k * 0.16, py + 2.3, -s + 0.96, 0.34, 5, 0.4);
            put(rock, stone, px - k * 2.4, py + 7.48, -s - 2, 4.8, 1.76, 3.8);
          }
          if (s % 8 === 0)
            put(glow, box, px - k * 1.7, py + 4.86, -s, 0.29, 0.12, 1.5);
        }
        if (town(s) && s % 20 === 0) {
          const bx = px + k * (8 + rnd() * 3),
            bh = 5.8 + rnd() * 2,
            facade = rnd() < 0.5 ? wall : hotel;
          put(
            facade,
            box,
            bx,
            py + bh / 2 - 0.25,
            -s,
            9,
            bh + 0.5,
            11,
            0,
            0,
            0,
            0.7 + rnd() * 0.37,
          );
          put(brick, box, bx, py - 0.6, -s, 9.06, 1.7, 11.08);
          for (const side of [-1, 1])
            put(
              roof,
              box,
              bx,
              py + bh + 1,
              -s + side * 2.98,
              10.65,
              0.29,
              6.71,
              0,
              0,
              side * 0.42,
            );
          for (let a = 0; a < 8; a++)
            put(
              roof,
              box,
              bx,
              py + bh + 0.14 + a * 0.28,
              -s,
              9,
              0.3,
              10.6 - a * 1.32,
            );
          put(brick, box, bx + 2, py + bh + 1, -s + 2, 0.8, 3, 0.85);
          put(roof, box, bx - k * 4.82, py + bh * 0.49, -s, 0.89, 0.14, 10.9);
          put(
            roof,
            box,
            bx - k * 5.2,
            py + bh * 0.49 + 0.76,
            -s,
            0.13,
            0.12,
            10.9,
          );
          for (let a = -5; a <= 5; a += 0.5)
            put(
              roof,
              box,
              bx - k * 5.2,
              py + bh * 0.49 + 0.4,
              -s + a,
              0.08,
              0.82,
              0.08,
            );
          put(metal, box, px, py + 3.2, -s, 0.12, 6.4, 0.12);
          put(dark, box, px - k * 0.7, py + 6.4, -s, 1.5, 0.13, 0.33);
          put(glow, box, px - k * 1.15, py + 6.32, -s, 0.62, 0.06, 0.29);
        }
        if (k === 1 && (s === 18 || (s % 180 === 0 && s > 60)) && !tunnel(s)) {
          put(metal, box, px + 0.3, py + 1.37, -s, 0.076, 2.74, 0.076);
          put(
            warning,
            plane,
            px + 0.3,
            py + 2.42,
            -s + 0.054,
            1.37,
            1.37,
            1,
            0.04,
          );
        }
      }
    }
    for (const { g, m, matrices, colors } of batches.values()) {
      const inst = new T.InstancedMesh(g, m, matrices.length);
      matrices.forEach((matrix, i) => {
        inst.setMatrixAt(i, matrix);
        inst.setColorAt(i, colors[i]);
      });
      inst.castShadow = m !== herb && m !== rock;
      inst.receiveShadow = true;
      tile.add(inst);
    }
    return tile;
  }
  let last = -999;
  function update(camera: T.Camera) {
    wet.update();
    sky.position.copy(camera.position);
    for (const [n, t] of tiles) {
      const delta = n * 120 - state.s;
      t.visible = delta < 285 && delta > -155;
      for (const child of t.children)
        if (child instanceof T.InstancedMesh) {
          if (child.material === herb) child.visible = delta < 56;
          else if (child.material === pine) child.visible = delta < 225;
        }
    }
    const section = Math.floor(state.s / 120);
    if (section === last) return;
    last = section;
    for (const [n, t] of tiles) {
      if (n < section - 1 || n > section + 3) {
        root.remove(t);
        tiles.delete(n);
        t.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose();
          else if (o instanceof T.Mesh) o.geometry.dispose();
        });
      }
    }
    for (let n = section - 1; n <= section + 3; n++) {
      if (!tiles.has(n)) {
        const tile = build(n * 120);
        tiles.set(n, tile);
        root.add(tile);
      }
    }
  }
  return { root, env, update, mirror: wet.mirror };
}
