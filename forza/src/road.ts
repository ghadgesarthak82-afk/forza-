import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { span, x, y, width, grade, yaw } from "./route";
import { state } from "./physics";
export function strip(
  start: number,
  len: number,
  left: number,
  right: number,
  height: (s: number, d: number) => number,
  scale = 6,
  step = 1,
) {
  const p = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= len; i += step) {
    const s = start + i;
    for (const d of [left, right]) {
      p.push(x(s) + d * span(s), height(s, d), -s);
      uv.push(d / scale, s / scale);
    }
    if (i) {
      const a = p.length / 3 - 4;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
export function wetSurface(map: T.Texture) {
  const mirror = new Reflector(new T.PlaneGeometry(0.01, 0.01), {
    textureWidth: 768,
    textureHeight: 432,
    multisample: 0,
  });
  mirror.frustumCulled = false;
  mirror.renderOrder = -100;
  const mat = mirror.material as T.ShaderMaterial;
  mat.colorWrite = false;
  mat.depthWrite = false;
  const surface = new T.MeshStandardMaterial({
    map,
    roughness: 0.71,
    color: "#aeb7c2",
    bumpMap: map,
    bumpScale: 0.015,
  });
  surface.onBeforeCompile = (sh) => {
    sh.uniforms.wetMap = mat.uniforms.tDiffuse;
    sh.uniforms.projector = mat.uniforms.textureMatrix;
    sh.uniforms.grit = { value: map };
    sh.vertexShader =
      "varying vec3 roadPos;\n" +
      sh.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n roadPos=(modelMatrix*vec4(position,1.)).xyz;",
      );
    sh.fragmentShader =
      "uniform sampler2D wetMap;uniform sampler2D grit;uniform mat4 projector;varying vec3 roadPos;\n" +
      sh.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec4 p=projector*vec4(roadPos,1.);
 vec2 uvR=p.xy/p.w;
 float grain=texture2D(grit,vMapUv*2.3).r;
 float damp=texture2D(grit,vMapUv*0.51).g;
 float puddle=1.-smoothstep(.027,.061,damp);
 uvR+=vec2(grain-.08,texture2D(grit,vMapUv*vec2(.85,4.)).g-.08)*vec2(.049,.32)*(1.-.76*puddle);
 vec3 ref=texture2D(wetMap,uvR).rgb;
 float distR=distance(roadPos,cameraPosition);
 float fresnel=clamp(1.-abs(normalize(roadPos-cameraPosition).y),0.,1.);
 float amount=(.065+.26*puddle+.24*pow(fresnel,5.))*(1.-smoothstep(28.,68.,distR));
 outgoingLight=mix(outgoingLight,ref,amount);
 #include <opaque_fragment>`,
      );
  };
  const project = new T.Matrix4();
  const inv = new T.Matrix4();
  const before = mirror.onBeforeRender;
  mirror.onBeforeRender = function (...args) {
    surface.visible = false;
    try {
      before.apply(mirror, args);
    } finally {
      surface.visible = true;
    }
    project
      .copy(mat.uniforms.textureMatrix.value)
      .multiply(inv.copy(mirror.matrixWorld).invert());
    mat.uniforms.textureMatrix.value.copy(project);
  };
  function update() {
    const s = state.s;
    mirror.position.set(x(s), y(s) - 0.015, -s);
    mirror.rotation.set(-Math.PI / 2 + grade(s), -yaw(s), 0, "YXZ");
  }
  return { mirror, surface, update };
}
export function asphalt(
  start: number,
  len: number,
  road: T.Material,
  paint: T.Material,
  shoulder: T.Material,
) {
  const group = new T.Group();
  function lane(
    a: number,
    b: number,
    mat: T.Material,
    h: number,
    from = start,
    size = len,
  ) {
    const m = new T.Mesh(
      strip(from, size, a, b, (s) => y(s) + h),
      mat,
    );
    m.receiveShadow = true;
    group.add(m);
  }
  lane(-width, width, road, 0);
  for (const k of [-1, 1]) {
    lane(k * 4.52 - 0.073, k * 4.52 + 0.073, paint, 0.012);
    lane(k * 5.38 - 0.54, k * 5.38 + 0.54, shoulder, -0.01);
  }
  for (let s = start; s < start + len; s += 10)
    lane(-0.08, 0.08, paint, 0.012, s, 4);
  return group;
}
