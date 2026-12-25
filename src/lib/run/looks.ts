// Light and materials. No image files: everything is worked out here.
import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type WebGLRenderer,
} from "three";

const INK = "#0d1511";
export const GOLD = "#ffc93c";

/** What the ball reflects: open sky above, grass below and a low sun. */
export const surroundings = (renderer: WebGLRenderer, warm = false) => {
  const scene = new Scene();
  scene.add(
    new Mesh(
      new SphereGeometry(50, 32, 24),
      new ShaderMaterial({
        side: BackSide,
        vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: `varying vec3 p; void main(){
          vec3 sky = ${warm ? "mix(vec3(.75,.62,.42), vec3(1.25,1.2,1.1), smoothstep(-.1, .7, p.z))" : "mix(vec3(.62,.72,.7), vec3(.9,.96,1.), smoothstep(0., .8, p.z))"};
          vec3 grass = ${warm ? "vec3(.2,.2,.08)" : "vec3(.0,.16,.07)"};
          gl_FragColor = vec4(mix(grass, sky, smoothstep(-.12, .12, p.z)), 1.);
        }`,
      }),
    ),
  );
  const lamp = (x: number, y: number, z: number, w: number, h: number, power: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(power, power, power * 0.94) }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  lamp(14, 18, 22, 11, 11, 16);
  lamp(-24, -6, 14, 5, 22, 3.2);
  const pmrem = new PMREMGenerator(renderer);
  const map = pmrem.fromScene(scene, 0.015).texture;
  pmrem.dispose();
  return map;
};

// Fine leather grain, tiled.
const grain = () => {
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  let seed = 17;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dots = Array.from({ length: 420 }, () => [random() * n, random() * n, 2.2 + random() * 2.6]);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let h = 1;
      for (const [cx, cy, r] of dots) {
        const dx = Math.abs(x - cx);
        const dy = Math.abs(y - cy);
        const d = Math.hypot(Math.min(dx, n - dx), Math.min(dy, n - dy)) / r;
        if (d < 1) h = Math.min(h, d * d);
      }
      data.set([h * 255, h * 255, h * 255, 255], (y * n + x) * 4);
    }
  const texture = new DataTexture(data, n, n);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
};

// The shirt number, printed on some of the dark panels.
const printed = (text: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.fillStyle = INK;
  c.fillRect(0, 0, 256, 256);
  c.translate(128, 128);
  // Panels are seen from outside here, so the print is mirrored back; a corner
  // of the pentagon points up.
  c.scale(-1, 1);
  c.rotate(Math.PI / 2);
  c.fillStyle = "#ffffff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = '900 104px "Archivo Variable", sans-serif';
  c.fillText(text, 0, 8);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

export const materials = (renderer: WebGLRenderer, number: string) => {
  const bumpMap = grain();
  const leather = (color: string, map: CanvasTexture | null = null) =>
    new MeshPhysicalMaterial({
      color,
      map,
      vertexColors: true,
      roughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.38,
      bumpMap,
      bumpScale: 0.5,
    });
  return {
    white: leather("#fbfbf6"),
    ink: leather(INK),
    number: leather("#ffffff", printed(number)),
    edge: new MeshPhysicalMaterial({ color: "#d9d7cc", vertexColors: true, roughness: 0.9 }),
    lining: new MeshPhysicalMaterial({ color: "#e9e6da", roughness: 0.9 }),
    gold: new MeshPhysicalMaterial({
      color: GOLD,
      metalness: 1,
      roughness: 0.27,
      vertexColors: true,
      envMap: surroundings(renderer, true),
      envMapIntensity: 1.25,
    }),
    seam: new MeshPhysicalMaterial({ color: "#8a5a08", metalness: 1, roughness: 0.45 }),
  };
};

/** A soft shadow on the grass: a circle, or a flat hexagon for loose panels. */
export const shadowMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uRadius: { value: 0.5 },
      uBlur: { value: 0.1 },
      uAlpha: { value: 0.4 },
      uHex: { value: 0 },
    },
    vertexShader: "varying vec2 p; void main(){ p = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      varying vec2 p;
      uniform float uRadius, uBlur, uAlpha, uHex;
      void main(){
        vec2 q = abs(p);
        float d = mix(length(p), max(q.y / .866, q.x + q.y * .5774), uHex);
        float a = uAlpha * (1. - smoothstep(uRadius - uBlur, uRadius + uBlur, d));
        gl_FragColor = vec4(vec3(0., .07, .03), a);
      }`,
  });
