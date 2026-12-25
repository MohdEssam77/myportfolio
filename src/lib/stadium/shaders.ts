// Shaders for the stadium. Everything is lit by one idea: `uLights` is how
// far the floodlights are up (0 = blackout, phone torches only), `uDim` how
// much the picture steps back behind the page's text.

const FOG = /* glsl */ `
  uniform float uDim;
  uniform float uLights;
  const vec3 NIGHT = vec3(0.012, 0.045, 0.032);
  vec3 finish(vec3 color, float dist) {
    float haze = clamp((dist - 60.0) / 260.0, 0.0, 0.55);
    color = mix(color, vec3(0.03, 0.10, 0.075) * (0.25 + uLights), haze);
    return mix(NIGHT, color, uDim);
  }
`;

export const FAN_VERT = /* glsl */ `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aCorner;
  layout(location = 1) in vec3 aPos;
  layout(location = 2) in vec2 aFacing;
  layout(location = 3) in vec2 aCell;
  layout(location = 4) in float aSeed;
  layout(location = 5) in float aAlong;

  uniform mat4 uViewProj;
  uniform vec3 uEye;
  uniform vec2 uAspect;     // (aspect, 1) so the cursor bump is round
  uniform float uTime;
  uniform float uLights;
  uniform vec3 uCursor;     // ndc x, ndc y, strength
  uniform float uWave;      // head of the Mexican wave, in laps
  uniform float uWaveOn;
  uniform float uRoar;      // 0..1, a goal has just gone in
  uniform uint uTick;
  uniform uint uFirst;      // where this block starts in the crowd
  uniform float uFlash;     // chance of a camera flash, per fan and tick
  uniform float uFlip;      // seconds since the last tifo change
  uniform float uFlipFrom;  // column the change spreads from
  uniform highp sampler2D uTifoA;
  uniform highp sampler2D uTifoB;

  out vec2 vUv;
  flat out vec4 vCard;      // rgb + how much of a card this fan is
  flat out vec3 vShirt;
  flat out vec3 vSkin;
  flat out float vArms;
  flat out float vGlow;     // camera flash or phone torch
  out float vDist;

  float hash(uint n) {
    n = (n ^ 61u) ^ (n >> 16u); n *= 9u; n ^= n >> 4u; n *= 0x27d4eb2du; n ^= n >> 15u;
    return float(n) / 4294967295.0;
  }

  void main() {
    uint id = uint(gl_InstanceID) + uFirst;
    float seat = length(aFacing);
    vec2 facing = aFacing / seat;

    // Cards: every fan turns theirs over a moment after the neighbours.
    bool pictured = aCell.x >= 0.0 && aCell.x < 512.0;
    vec4 cardA = pictured ? texelFetch(uTifoA, ivec2(aCell), 0) : vec4(0.0);
    vec4 cardB = pictured ? texelFetch(uTifoB, ivec2(aCell), 0) : vec4(0.0);
    float delay = abs(aCell.x - uFlipFrom) * 0.0075 + aSeed * 0.28;
    float turn = clamp((uFlip - delay) / 0.42, 0.0, 1.0);
    vec4 card = turn < 0.5 ? cardA : cardB;
    float open = abs(turn * 2.0 - 1.0);
    if (cardA.a < 0.5 && cardB.a < 0.5) open = 1.0;
    // Fans with the same card before and after keep it up.
    if (distance(cardA, cardB) < 0.02) open = 1.0;
    float up = card.a;

    // Reasons to get up: the wave, the cursor, a goal.
    vec4 seatClip = uViewProj * vec4(aPos + vec3(0.0, 0.8, 0.0), 1.0);
    vec2 ndc = seatClip.xy / seatClip.w;
    float toCursor = length((ndc - uCursor.xy) * uAspect);
    float cursor = uCursor.z * smoothstep(0.24, 0.0, toCursor) * step(0.0, seatClip.w);
    float lap = fract(uWave - aAlong);
    float wave = uWaveOn * smoothstep(0.0, 0.012, lap) * smoothstep(0.075, 0.02, lap);
    float bounce = abs(sin(uTime * (7.0 + aSeed * 3.0) + aSeed * 40.0));
    float roar = uRoar * bounce;
    float rise = max(max(wave, cursor * (0.55 + 0.45 * bounce)), roar);
    float sway = sin(uTime * 1.7 + aSeed * 6.28) * 0.03;

    vArms = clamp(rise * 1.6, 0.0, 1.0);

    // Now and then a camera goes off; with the lights out, phones come up.
    float flash = step(hash(id * 1664525u + uTick * 1013904223u), uFlash) * (1.0 - up * 0.7);
    float torch = step(0.52, aSeed) * (1.0 - smoothstep(0.0, 0.6, uLights));
    vGlow = max(flash, torch * (0.55 + 0.45 * sin(uTime * 2.0 + aSeed * 60.0)));

    vec2 size = mix(vec2(seat * 0.92, 1.15), vec2(seat, 0.98), up);
    size.y *= mix(1.0, max(open, 0.06), up);
    float lift = rise * mix(1.05, 0.55, up);
    if (flash > 0.5) size = vec2(clamp(distance(uEye, aPos) * 0.024, 0.7, 2.6));
    else if (torch > 0.5) size = vec2(0.85);

    vec3 right = vec3(facing.y, 0.0, -facing.x);
    // Cards are held at arm's length, leaning back towards the lights.
    vec3 lean = vec3(facing.x, 0.0, facing.y) * -0.12 * up * aCorner.y;
    vec3 p = aPos + right * (aCorner.x * size.x + sway * (1.0 - up)) + lean;
    p.y += aCorner.y * size.y + lift + (up > 0.5 ? (0.98 - size.y) * 0.5 : 0.0);
    if (flash > 0.5) p.y += 0.7 - size.y * 0.5;

    vUv = vec2(aCorner.x + 0.5, aCorner.y);
    // Cards catch the light a little differently from hand to hand.
    vCard = vec4(card.rgb * (0.93 + 0.14 * fract(aSeed * 7.3)), up);

    float pick = fract(aSeed * 13.7);
    vShirt = pick < 0.34 ? vec3(0.05, 0.09, 0.07)
      : pick < 0.58 ? vec3(0.07, 0.21, 0.155)
      : pick < 0.72 ? vec3(0.62, 0.80, 0.18)
      : pick < 0.84 ? vec3(0.72, 0.76, 0.73)
      : vec3(0.15, 0.19, 0.20);
    vSkin = mix(vec3(0.72, 0.52, 0.40), vec3(0.28, 0.17, 0.11), fract(aSeed * 29.1));
    // The stand gets darker towards the back row, under the roof.
    float shade = mix(1.0, 0.55, smoothstep(12.0, 34.0, aPos.y)) * (0.75 + 0.4 * fract(aSeed * 3.1));
    // Whoever stands up comes into the light.
    shade *= 1.0 + 1.3 * max(wave, cursor);
    vShirt *= shade; vSkin *= shade;
    vCard.rgb *= 1.0 + 0.5 * max(wave, cursor * 0.6);

    vDist = distance(uEye, p);
    gl_Position = uViewProj * vec4(p, 1.0);
  }
`;

export const FAN_FRAG = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUv;
  flat in vec4 vCard;
  flat in vec3 vShirt;
  flat in vec3 vSkin;
  flat in float vArms;
  flat in float vGlow;
  in float vDist;
  out vec4 frag;
  ${FOG}

  void main() {
    if (vGlow > 0.02) {
      float r = length(vUv - 0.5) * 2.0;
      float glow = pow(max(0.0, 1.0 - r), 2.5) * vGlow;
      if (glow < 0.02) discard;
      vec3 c = mix(NIGHT, vec3(0.95, 1.0, 0.94), mix(0.35, 1.0, uDim));
      frag = vec4(c * min(1.0, glow * 2.2), min(1.0, glow * 2.2));
      return;
    }
    vec3 color;
    if (vCard.a > 0.5) {
      // A hairline of shadow between cards, so they read as cards.
      float edge = smoothstep(0.0, 0.1, vUv.y) * smoothstep(0.0, 0.07, min(vUv.x, 1.0 - vUv.x));
      color = vCard.rgb * mix(0.8, 1.0, edge) * mix(0.10, 1.0, uLights);
    } else {
      vec2 head = (vUv - vec2(0.5, 0.80)) * vec2(1.0, 2.1);
      bool isHead = dot(head, head) < 0.055;
      bool isBody = vUv.y < 0.64 && abs(vUv.x - 0.5) < 0.42 - 0.12 * smoothstep(0.45, 0.64, vUv.y);
      bool isArm = vArms > 0.25 && vUv.y > 0.5 && abs(abs(vUv.x - 0.5) - 0.40) < 0.085;
      if (!isHead && !isBody && !isArm) discard;
      color = isHead || (isArm && vUv.y > 0.8) ? vSkin : vShirt * (0.65 + 0.5 * vUv.y);
      color *= mix(0.05, 0.62, uLights);
    }
    // Cards shine through the haze: they are there to be read.
    frag = vec4(finish(color, vCard.a > 0.5 ? 0.0 : vDist), 1.0);
  }
`;

export const BOWL_VERT = /* glsl */ `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aSurf; // along (m), across, surface
  uniform mat4 uViewProj;
  uniform vec3 uEye;
  out vec2 vAt;
  flat out float vSurface;
  out float vDist;
  void main() {
    vAt = aSurf.xy;
    vSurface = aSurf.z;
    vDist = distance(uEye, aPos);
    gl_Position = uViewProj * vec4(aPos, 1.0);
  }
`;

export const BOWL_FRAG = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vAt;
  flat in float vSurface;
  in float vDist;
  out vec4 frag;
  uniform float uTime;
  uniform float uPerimeter;
  uniform float uBoards;    // how bright the pitch-side boards are
  uniform float uBanks;     // banks of floodlights round the roof
  uniform sampler2D uTicker; // one line of LED text, repeated round the ground
  uniform vec2 uTickerSize;  // metres: length of the line, height of a board
  ${FOG}

  void main() {
    vec3 color;
    if (vSurface < 0.5) {
      color = vec3(0.018, 0.045, 0.034) * mix(0.3, 1.0, uLights);
    } else if (vSurface < 2.5) {
      bool ribbon = vSurface < 1.5;
      // A whole number of repeats, so the text has no seam.
      float len = uTickerSize.x * (ribbon ? 1.0 : 0.46);
      float repeats = max(1.0, floor(uPerimeter / len));
      float u = vAt.x / uPerimeter * repeats + uTime * (ribbon ? 0.018 : -0.03);
      float led = texture(uTicker, vec2(u, 1.0 - vAt.y)).r;
      vec3 ink = ribbon ? vec3(1.0, 0.69, 0.13) : vec3(0.78, 1.0, 0.24);
      color = vec3(0.012, 0.03, 0.022) + ink * led * mix(0.5, 1.0, uLights) * (ribbon ? 1.0 : uBoards);
    } else if (vSurface < 3.5) {
      // The underside of the roof: ribs, and light spilling in at the edge.
      float rib = smoothstep(0.46, 0.5, abs(fract(vAt.x / 7.0) - 0.5));
      color = mix(vec3(0.02, 0.05, 0.04), vec3(0.055, 0.12, 0.09), rib);
      color += vec3(0.20, 0.27, 0.17) * pow(vAt.y, 5.0) * uLights;
    } else {
      // Banks of floodlights along the roof edge.
      float bank = step(0.16, fract(vAt.x / uPerimeter * uBanks)) * step(0.2, vAt.y) * step(vAt.y, 0.85);
      float lamp = smoothstep(0.5, 0.15, length(vec2(fract(vAt.x / uPerimeter * uBanks * 12.0) - 0.5, (vAt.y - 0.52) * 0.9)));
      color = vec3(0.02, 0.04, 0.03) + vec3(1.0, 1.0, 0.86) * bank * lamp * uLights * 1.4;
    }
    frag = vec4(finish(color, vSurface > 3.5 ? 0.0 : vDist), 1.0);
  }
`;

export const PITCH_VERT = /* glsl */ `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aAt;
  uniform mat4 uViewProj;
  uniform vec3 uEye;
  out vec2 vAt;
  out float vDist;
  void main() {
    vAt = aAt;
    vec3 p = vec3(aAt.x, 0.0, aAt.y);
    vDist = distance(uEye, p);
    gl_Position = uViewProj * vec4(p, 1.0);
  }
`;

export const PITCH_FRAG = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vAt;
  in float vDist;
  out vec4 frag;
  ${FOG}

  float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }

  // Chalk of constant width, however far away or slanted it is.
  float stroke(float d) {
    float w = max(fwidth(d), 0.001);
    return (1.0 - smoothstep(0.07, 0.07 + w * 1.4, abs(d))) * min(1.0, 0.20 / w);
  }
  float box(vec2 p, vec2 half_) {
    vec2 q = abs(p) - half_;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  }

  void main() {
    vec2 p = vAt;
    vec2 a = abs(p);
    bool inside = a.x < 52.5 && a.y < 34.0;

    float stripe = step(0.5, fract(p.x / 10.5));
    vec3 grass = mix(vec3(0.045, 0.165, 0.112), vec3(0.060, 0.215, 0.145), stripe);
    if (a.x > 56.5 || a.y > 37.8) grass = vec3(0.022, 0.07, 0.052);
    grass *= 0.93 + 0.14 * grain(p * 3.0) * smoothstep(90.0, 20.0, vDist);

    float chalk = stroke(box(p, vec2(52.5, 34.0)));
    if (inside) {
      chalk = max(chalk, stroke(p.x));
      chalk = max(chalk, stroke(length(p) - 9.15));
      chalk = max(chalk, 1.0 - smoothstep(0.22, 0.32, length(p)));
      vec2 g = vec2(52.5 - a.x, p.y);
      chalk = max(chalk, stroke(box(g, vec2(16.5, 20.16))));
      chalk = max(chalk, stroke(box(g, vec2(5.5, 9.16))));
      chalk = max(chalk, 1.0 - smoothstep(0.2, 0.3, length(g - vec2(11.0, 0.0))));
      if (g.x > 16.5) chalk = max(chalk, stroke(length(g - vec2(11.0, 0.0)) - 9.15));
      chalk = max(chalk, stroke(length(vec2(52.5, 34.0) - a) - 1.0));
    }

    // Brighter in the middle, where the four banks of light overlap.
    float pool = 1.25 - 0.55 * smoothstep(0.0, 62.0, length(p * vec2(0.8, 1.15)));
    vec3 color = mix(grass, vec3(0.80, 0.90, 0.83), chalk * 0.62) * pool * mix(0.08, 1.0, uLights);
    frag = vec4(finish(color, vDist), 1.0);
  }
`;

// Soft sprites: the glare of the lamps along the roof.
export const GLOW_VERT = /* glsl */ `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aCorner;
  layout(location = 1) in vec4 aGlow; // position, size
  uniform mat4 uViewProj;
  uniform vec3 uRight;
  uniform vec3 uUp;
  out vec2 vUv;
  void main() {
    vUv = vec2(aCorner.x * 2.0, aCorner.y * 2.0 - 1.0);
    vec3 p = aGlow.xyz + (uRight * vUv.x + uUp * vUv.y) * aGlow.w;
    gl_Position = uViewProj * vec4(p, 1.0);
  }
`;

export const GLOW_FRAG = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 frag;
  uniform float uFlare;
  ${FOG}
  void main() {
    float r = length(vUv);
    float glow = pow(max(0.0, 1.0 - r), 3.0) * 0.34 + pow(max(0.0, 1.0 - r * 3.2), 2.0) * 0.5;
    frag = vec4(vec3(0.86, 1.0, 0.70) * glow * uLights * uFlare * mix(0.3, 1.0, uDim), 0.0);
  }
`;

// Players, ball, shadows: everything that moves on the grass is a sprite.
export const enum Sprite {
  Home = 0,
  Away = 1,
  Star = 2,
  Ball = 3,
  Shadow = 4,
  Marker = 5,
}

export const SPRITE_VERT = /* glsl */ `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aCorner;
  layout(location = 1) in vec3 aPos;
  layout(location = 2) in vec3 aLook; // kind, stride (radians), heading
  uniform mat4 uViewProj;
  uniform vec3 uEye;
  uniform vec3 uRight;
  out vec2 vUv;
  flat out float vKind;
  flat out float vStride;
  out float vDist;
  void main() {
    vUv = vec2(aCorner.x + 0.5, aCorner.y);
    vKind = aLook.x;
    vStride = aLook.y;
    vec3 p = aPos;
    if (vKind > 3.5 && vKind < 4.5) {
      // Four banks of floodlights, four faint shadows per player.
      vec2 along = vec2(cos(aLook.z), sin(aLook.z));
      vec2 side = vec2(-along.y, along.x);
      p.xz += along * aCorner.y * aLook.y + side * aCorner.x * 0.8;
      p.y = 0.02;
    } else {
      vec2 size = vKind < 2.5 ? vec2(1.35, 2.15) : vKind < 3.5 ? vec2(0.5) : vec2(0.9, 0.7);
      // Mirrored when running left.
      float flip = vKind < 2.5 && dot(vec2(cos(aLook.z), sin(aLook.z)), uRight.xz) < 0.0 ? -1.0 : 1.0;
      p += uRight * aCorner.x * size.x * flip + vec3(0.0, aCorner.y * size.y, 0.0);
    }
    vDist = distance(uEye, p);
    gl_Position = uViewProj * vec4(p, 1.0);
  }
`;

export const SPRITE_FRAG = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUv;
  flat in float vKind;
  flat in float vStride;
  in float vDist;
  out vec4 frag;
  ${FOG}

  float limb(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
  }

  void main() {
    vec3 color;
    float light = mix(0.12, 1.0, uLights);
    if (vKind > 3.5 && vKind < 4.5) {
      float a = (1.0 - vUv.y) * smoothstep(0.5, 0.15, abs(vUv.x - 0.5)) * 0.34 * uLights;
      frag = vec4(NIGHT * a, a);
      return;
    }
    if (vKind > 4.5) {
      if (abs(vUv.x - 0.5) > vUv.y * 0.5) discard;
      frag = vec4(finish(vec3(1.0, 0.69, 0.13), 0.0), 1.0);
      return;
    }
    if (vKind > 2.5) {
      vec2 q = vUv - 0.5;
      if (dot(q, q) > 0.25) discard;
      float patch_ = step(0.13, abs(fract(atan(q.y, q.x) * 0.796 + vStride) - 0.5)) + step(length(q), 0.13);
      color = mix(vec3(0.1), vec3(0.98), clamp(patch_, 0.0, 1.0)) * (0.75 + 0.5 * vUv.y);
      frag = vec4(finish(color * light, 0.0), 1.0);
      return;
    }

    // A figure from a few capsules, in units where it is 1.35 x 2.15.
    vec2 p = vec2((vUv.x - 0.5) * 1.35, vUv.y * 2.15);
    float swing = sin(vStride);
    float bend = max(0.0, cos(vStride));
    vec2 hip = vec2(0.0, 0.98);
    float legs = min(
      min(limb(p, hip, vec2(swing * 0.24 + 0.05, 0.52), 0.095), limb(p, vec2(swing * 0.24 + 0.05, 0.52), vec2(swing * 0.42 - bend * 0.14, 0.09), 0.075)),
      min(limb(p, hip, vec2(-swing * 0.24 + 0.05, 0.52), 0.095), limb(p, vec2(-swing * 0.24 + 0.05, 0.52), vec2(-swing * 0.42 - (1.0 - bend) * 0.10, 0.09), 0.075)));
    float torso = limb(p, vec2(0.0, 1.08), vec2(0.05, 1.56), 0.2);
    float arms = min(limb(p, vec2(0.02, 1.62), vec2(-swing * 0.34, 1.22), 0.065), limb(p, vec2(0.04, 1.62), vec2(swing * 0.34 + 0.08, 1.22), 0.065));
    float head = length(p - vec2(0.07, 1.94)) - 0.145;
    float all = min(min(legs, torso), min(arms, head));
    if (all > 0.0) discard;

    bool home = vKind < 0.5 || vKind > 1.5;
    vec3 shirt = home ? vec3(0.78, 1.0, 0.24) : vec3(0.42, 0.47, 0.49);
    vec3 shorts = home ? vec3(0.95) : vec3(0.16, 0.19, 0.21);
    vec3 skin = vec3(0.50, 0.34, 0.25);
    color = skin;
    if (torso < 0.0) color = shirt;
    else if (legs < 0.0) color = p.y > 0.72 ? shorts : p.y < 0.42 ? shirt * 0.8 : skin;
    else if (head < 0.0 && p.y > 1.97) color = vec3(0.07, 0.05, 0.04);
    color *= light * (0.72 + 0.35 * vUv.y);
    frag = vec4(finish(color, 0.0), 1.0);
  }
`;

export const GOAL_VERT = /* glsl */ `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aAt; // net coordinates (m), or -1 for the frame
  uniform mat4 uViewProj;
  uniform vec3 uBulge; // where a ball sits in the net: x side, z, depth
  out vec3 vAt;
  void main() {
    vec3 p = aPos;
    if (aAt.z > 0.5) {
      float near = smoothstep(2.4, 0.0, length(vec2(p.z - uBulge.y, p.y - 1.1)));
      p.x += sign(p.x) * near * uBulge.z * step(0.0, p.x * uBulge.x) * step(53.0, abs(p.x));
    }
    vAt = aAt;
    gl_Position = uViewProj * vec4(p, 1.0);
  }
`;

export const GOAL_FRAG = /* glsl */ `#version 300 es
  precision highp float;
  in vec3 vAt;
  out vec4 frag;
  ${FOG}
  void main() {
    if (vAt.z < 0.5) {
      frag = vec4(finish(vec3(0.96, 1.0, 0.97) * mix(0.2, 1.0, uLights), 0.0), 1.0);
      return;
    }
    // A 14 cm mesh that fades to an even veil when it gets too fine to draw.
    vec2 g = abs(fract(vAt.xy / 0.14) - 0.5);
    vec2 w = fwidth(vAt.xy / 0.14);
    float mesh = max(smoothstep(0.5 - 0.07 - w.x, 0.5, g.x), smoothstep(0.5 - 0.07 - w.y, 0.5, g.y));
    float a = mix(mesh * 0.62, 0.13, smoothstep(0.3, 0.8, max(w.x, w.y))) * mix(0.2, 1.0, uLights);
    frag = vec4(finish(vec3(0.9, 0.97, 0.93), 0.0) * a, a);
  }
`;
