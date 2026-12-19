import * as T from "three";
import { state as g } from "./physics";
import { grade, yaw } from "./route";
export function chase(camera: T.PerspectiveCamera, car: T.Group, dt: number) {
  const speed = Math.abs(g.v);
  const angle = g.heading * 0.62 + yaw(g.s) * 0.38;
  const length = [6.45, 8.25, 5.46][g.cam] + Math.min(0.65, speed * 0.011);
  const pitch = grade(g.s);
  const h = [2.02, 3.32, 1.38][g.cam] - pitch * length;
  camera.position.set(
    car.position.x - Math.sin(angle) * length,
    car.position.y + h - g.pitch * 3,
    car.position.z + Math.cos(angle) * length,
  );
  camera.rotation.set(
    -[0.137, 0.212, 0.086][g.cam] + pitch,
    -angle,
    -g.roll * 0.42,
    "YXZ",
  );
  camera.fov = T.MathUtils.damp(
    camera.fov,
    49 + Math.min(speed * 0.155, 12) + Math.max(0, 1.32 - camera.aspect) * 26,
    5,
    dt,
  );
  camera.updateProjectionMatrix();
}
