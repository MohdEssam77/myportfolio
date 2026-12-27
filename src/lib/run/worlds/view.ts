// One camera for both worlds. It can start exactly where the page's own camera
// is, straight above the ball, so nobody sees the change from page to world.
import { DirectionalLight, Matrix4, PerspectiveCamera, Vector3 } from "three";
import { mix } from "./kit";

export interface Screen {
  W: number;
  H: number;
  /** Height of the canvas; phones can be taller than the page thinks. */
  fullH: number;
  tall: boolean;
}
/** The ball on the page: pixels from the top left, and its radius. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}
export interface Shot {
  target: Vector3;
  /** Height of the picture at the target, in world units. */
  size: number;
  /** Degrees above the ground, and round to the side. */
  pitch: number;
  yaw: number;
  /** Where the target sits on the screen, -1 to 1. */
  shift: [number, number];
}

const DISTANCE = 1.5; // the same lens as on the page
const back = new Vector3();
const up = new Vector3();

export const createView = () => {
  const camera = new PerspectiveCamera((2 * Math.atan(0.5 / DISTANCE) * 180) / Math.PI, 1, 0.5, 260);
  const look = new Matrix4();
  /** @param k 0: the page's view of the ball at `spot`, 1: the shot. */
  const aim = (screen: Screen, shot: Shot, spot: Spot, ball: Vector3, ballR: number, k: number) => {
    const { W, H, fullH } = screen;
    const unit = ballR / spot.r;
    const size = Math.exp(mix(Math.log(H * unit), Math.log(shot.size), k));
    const pitch = (mix(90, shot.pitch, k) * Math.PI) / 180;
    const yaw = (shot.yaw * k * Math.PI) / 180;
    back.set(Math.sin(yaw) * Math.cos(pitch), -Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch));
    up.set(-Math.sin(yaw) * Math.sin(pitch), Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch));
    const { position } = camera;
    position.set(ball.x + (W / 2 - spot.x) * unit, ball.y - (H / 2 - spot.y) * unit, ball.z - ballR);
    position.lerp(shot.target, k).addScaledVector(back, size * DISTANCE);
    look.lookAt(back, new Vector3(), up);
    camera.quaternion.setFromRotationMatrix(look);
    camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, 0, W, fullH);
    camera.projectionMatrix.elements[8] -= shot.shift[0] * k;
    camera.projectionMatrix.elements[9] -= shot.shift[1] * k * (H / fullH);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    return size;
  };
  return { camera, aim };
};

/** The page's sun moves over to the world's own while you travel. */
export const shine = (sun: DirectionalLight, page: Vector3, x: number, y: number, z: number, k: number) => {
  sun.position.copy(page).normalize().lerp(back.set(x, y, z).normalize(), k).setLength(20).add(sun.target.position);
};

export const createSun = (reach: number) => {
  const sun = new DirectionalLight("#fff1d8", 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 });
  return sun;
};
