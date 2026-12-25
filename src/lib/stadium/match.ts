import type { Stage } from "./stage";
import { MAX_SPRITES, SPRITE_FLOATS } from "./engine";
import { GOAL, PITCH } from "./geometry";
import { Sprite } from "./shaders";
import { clamp } from "./math";

// The match itself. The home side (lime, attacking +x) keeps the ball for
// ninety minutes; the opponent runs after it and never gets there. Reaching
// a new section of the page is a goal, so that is when they finally shoot.

type Player = {
  home: boolean;
  star: boolean;
  baseX: number;
  baseZ: number;
  x: number;
  z: number;
  heading: number;
  stride: number;
  mood: number; // everyone wanders a little, at their own pace
};

// 4-4-2, as fractions of half a pitch.
const SHAPE: [number, number][] = [
  [-0.94, 0],
  [-0.6, -0.72],
  [-0.66, -0.24],
  [-0.66, 0.24],
  [-0.6, 0.72],
  [-0.1, -0.78],
  [-0.18, -0.26],
  [-0.18, 0.26],
  [-0.1, 0.78],
  [0.42, -0.24],
  [0.42, 0.26],
];

const SHADOW_ANGLES = [0.7, 2.45, 3.85, 5.6];

export const createMatch = (stage: Stage, onGoal: () => void) => {
  const { scene } = stage;

  const players: Player[] = [true, false].flatMap((home) =>
    SHAPE.map(([fx, fz], i) => {
      const dir = home ? 1 : -1;
      const x = fx * PITCH.x * dir;
      const z = fz * PITCH.z * 0.86;
      // #17 plays up front.
      return {
        home,
        star: home && i === 10,
        baseX: x,
        baseZ: z,
        x,
        z,
        heading: home ? 0 : Math.PI,
        stride: i,
        mood: i * 1.7,
      };
    }),
  );
  const home = players.filter((p) => p.home);
  const outfield = home.slice(1);

  const ball = { x: 0, y: 0.25, z: 0, spin: 0 };
  let holder: Player = home[7];
  type Flight = {
    from: [number, number, number];
    to: [number, number, number];
    t: number;
    time: number;
    loft: number;
    goal: boolean;
  };
  let flight: Flight | null = null;
  let receiver: Player | null = null;
  let hold = 1; // seconds until the next pass
  let shots = 0; // goals the page still owes the crowd
  let celebrate = 0;

  const kick = (
    to: [number, number, number],
    speed: number,
    loft: number,
    goal = false,
  ) => {
    const from: [number, number, number] = [ball.x, ball.y, ball.z];
    const distance = Math.hypot(to[0] - from[0], to[2] - from[2]);
    flight = {
      from,
      to,
      t: 0,
      time: Math.max(0.35, distance / speed),
      loft,
      goal,
    };
  };

  const shoot = (
    y = 0.5 + Math.random() * 1.3,
    z = 1.4 + Math.random() * 1.5,
  ) => {
    receiver = null;
    const side = Math.random() < 0.5 ? -1 : 1;
    kick([GOAL.line + 1.4, y, z * side], 27, 1.2, true);
  };

  const pass = () => {
    const options = outfield.filter((p) => {
      const d = Math.hypot(p.x - holder.x, p.z - holder.z);
      return p !== holder && d > 7 && d < 34;
    });
    const next =
      options[Math.floor(Math.random() * options.length)] ?? outfield[4];
    receiver = next;
    const d = Math.hypot(next.x - ball.x, next.z - ball.z);
    kick([next.x, 0.25, next.z], 17, d > 22 ? d * 0.14 : 0.15);
  };

  const run = (p: Player, x: number, z: number, speed: number, dt: number) => {
    const dx = x - p.x;
    const dz = z - p.z;
    const d = Math.hypot(dx, dz);
    const v = Math.min(speed, d * 1.6);
    if (d > 0.05) {
      p.x += (dx / d) * v * dt;
      p.z += (dz / d) * v * dt;
      if (v > 0.6) p.heading = Math.atan2(dz, dx);
    }
    p.stride += v * dt * 2.3;
  };

  const play = (dt: number) => {
    if (celebrate > 0) {
      celebrate -= dt;
      scene.bulge[2] *= Math.exp(-dt * 0.8);
      ball.y = Math.max(0.25, ball.y - dt * 2.2);
      // Everyone in lime runs to the scorer.
      home
        .slice(1)
        .forEach((p, i) =>
          run(p, 44 + (i % 4) * 1.6, -16 + (i % 3) * 1.8 + i * 0.3, 7.5, dt),
        );
      players
        .filter((p) => !p.home)
        .forEach((p) => run(p, p.baseX, p.baseZ, 1.4, dt));
      if (celebrate <= 0) {
        // Back to the middle, and the same side has the ball again.
        scene.bulge = [1, 0, 0];
        holder = home[7];
        ball.x = holder.x = -1;
        ball.z = holder.z = 0;
        hold = 1.2;
      }
      return;
    }

    if (flight) {
      flight.t = Math.min(1, flight.t + dt / flight.time);
      const { from, to, t, loft } = flight;
      const ease = 1 - (1 - t) ** 1.5;
      // Passes are led to where the receiver is running.
      const aimX = receiver ? to[0] + (receiver.x - to[0]) * t : to[0];
      const aimZ = receiver ? to[2] + (receiver.z - to[2]) * t : to[2];
      ball.x = from[0] + (aimX - from[0]) * ease;
      ball.z = from[2] + (aimZ - from[2]) * ease;
      ball.y = from[1] + (to[1] - from[1]) * ease + loft * 4 * t * (1 - t);
      ball.spin += dt * 5;
      if (t === 1) {
        if (flight.goal) {
          scene.bulge = [1, ball.z, 0.9];
          celebrate = 4.2;
          onGoal();
        } else if (receiver) {
          holder = receiver;
          hold = 0.5 + Math.random() * 1.3;
        }
        flight = null;
        receiver = null;
      }
    } else {
      // At the holder's feet.
      ball.x +=
        (holder.x + Math.cos(holder.heading) * 0.7 - ball.x) *
        Math.min(1, dt * 12);
      ball.z +=
        (holder.z + Math.sin(holder.heading) * 0.7 - ball.z) *
        Math.min(1, dt * 12);
      ball.y = 0.25;
      ball.spin += dt * 1.5;
      hold -= dt;
      if (shots > 0) {
        shots--;
        shoot();
      } else if (hold <= 0) pass();
    }

    const t = scene.time;
    const pressing = players
      .filter((p) => !p.home)
      .sort(
        (a, b) =>
          Math.hypot(a.x - ball.x, a.z - ball.z) -
          Math.hypot(b.x - ball.x, b.z - ball.z),
      )
      .slice(0, 2);
    for (const p of players) {
      const wanderX = Math.sin(t * 0.35 + p.mood) * 4;
      const wanderZ = Math.cos(t * 0.28 + p.mood * 1.3) * 3.5;
      let x = clamp(
        p.baseX + ball.x * 0.42 + wanderX,
        -PITCH.x + 2,
        PITCH.x - 2,
      );
      let z = clamp(
        p.baseZ + ball.z * 0.24 + wanderZ,
        -PITCH.z + 1,
        PITCH.z - 1,
      );
      let speed = 4.6;
      if (Math.abs(p.baseX) > PITCH.x * 0.9) {
        x = p.baseX;
        z = ball.z * 0.1;
        speed = 2;
      } else if (p === holder && !flight) {
        x = Math.min(p.x + 4, 34);
        speed = 3.6;
      } else if (pressing.includes(p)) {
        // Always a step too late.
        const angle = Math.atan2(p.z - ball.z, p.x - ball.x);
        x = ball.x + Math.cos(angle) * 2.6;
        z = ball.z + Math.sin(angle) * 2.6;
        speed = 5.4;
      }
      run(p, x, z, speed, dt);
    }
  };

  const write = () => {
    const out = scene.sprites;
    let n = 0;
    const add = (
      x: number,
      y: number,
      z: number,
      kind: Sprite,
      stride: number,
      heading: number,
    ) => {
      if (n >= MAX_SPRITES) return;
      out.set([x, y, z, kind, stride, heading], n++ * SPRITE_FLOATS);
    };
    // Nobody walks through the lens, least of all when it is on the grass.
    const [ex, ey, ez] = scene.camera.eye;
    const reach = ey < 5 ? 24 : 13;
    const seen = players.filter(
      (p) => Math.hypot(p.x - ex, ey - 1, p.z - ez) > reach,
    );
    for (const p of seen)
      for (const a of SHADOW_ANGLES) add(p.x, 0, p.z, Sprite.Shadow, 2.6, a);
    add(ball.x, 0, ball.z, Sprite.Shadow, 0.7, 1.2);
    seen
      .sort(
        (a, b) =>
          Math.hypot(b.x - ex, b.z - ez) - Math.hypot(a.x - ex, a.z - ez),
      )
      .forEach((p) => {
        add(
          p.x,
          0,
          p.z,
          p.star ? Sprite.Star : p.home ? Sprite.Home : Sprite.Away,
          p.stride,
          p.heading,
        );
        if (p.star)
          add(
            p.x,
            2.5 + Math.sin(scene.time * 4) * 0.12,
            p.z,
            Sprite.Marker,
            0,
            0,
          );
      });
    add(ball.x, ball.y - 0.25, ball.z, Sprite.Ball, ball.spin, 0);
    scene.spriteCount = n;
  };

  document.addEventListener("matchday:phase", () => {
    if (!celebrate && !flight?.goal) shots = 1;
  });
  // An offer sent from the transfer desk ends up in the net in front of it.
  document.addEventListener("matchday:offer", () => {
    celebrate = 0;
    ball.x = 38;
    ball.y = 0.25;
    ball.z = 0.4;
    // Top corner, where the form doesn't cover it.
    shoot(1.75, 3.3);
  });

  stage.onFrame((dt) => {
    if (dt > 0) play(dt);
    write();
  });
};
