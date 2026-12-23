// Champagne metal ribbon (multi-strand, iridescent) rendered with three.js for the scene transition.
// Geometry and studio lighting follow the "Champagne Ribbon" builder the user picked.
import * as THREE from 'three';
const V3 = THREE.Vector3;
const W = 1080, H = 1920;

const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, W / H, 0.05, 100);
camera.position.set(0, 0, 6); camera.lookAt(0, 0, 0);

function spectrumTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 256, 0);
  ['#120a06', '#ff3b1f', '#ffa400', '#fff06a', '#52ff8f', '#2fd0ff', '#5464ff', '#c25cff', '#120a06'].forEach((s, i, a) => grd.addColorStop(i / (a.length - 1), s));
  g.fillStyle = grd; g.fillRect(0, 0, 256, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function gradientTexture() {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#f3ecf2'); grd.addColorStop(0.4, '#c9bfb8'); grd.addColorStop(0.6, '#8a7a68'); grd.addColorStop(0.85, '#4a3d30'); grd.addColorStop(1, '#241c14');
  g.fillStyle = grd; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildEnvironment() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.MeshBasicMaterial({ map: gradientTexture(), side: THREE.BackSide })));
  const spec = spectrumTexture();
  const panel = (w, h, rgb, k, pos, rotZ = 0, map = null) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb).multiplyScalar(k), map, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(...pos); m.lookAt(0, 0, 0); m.rotateZ(rotZ); env.add(m);
  };
  const band = (el, az, thick, k, rgb, roll = 0, map = null) => {
    const e = THREE.MathUtils.degToRad(el), a = THREE.MathUtils.degToRad(az);
    panel(thick, 22, rgb, k, [12 * Math.cos(e) * Math.sin(a), 12 * Math.sin(e), 12 * Math.cos(e) * Math.cos(a)], Math.PI / 2 + roll, map);
  };
  panel(14, 4, [1, .95, .88], 2.2, [0, 10, 2]);
  panel(9, 3.5, [1, .7, .4], 1.5, [7, -3, 2]);
  panel(7, 7, [1, .96, .9], 1.8, [-7, 5, -7]);
  panel(5, 2, [.95, .8, .6], 1.8, [-6, -4, 3], 0.5);
  [[62, 10, .12], [40, -25, -.2], [18, 30, .25], [-12, -10, -.1], [-38, 20, .15], [-60, -30, 0], [78, 0, 0]].forEach(([el, az, r], i) => {
    band(el, az, 0.4, 6, [1, .97, .93], r);
    band(el - 7, az, 2.6, 1.5 + (i % 2) * 0.4, [1, 1, 1], r, spec);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.1, 100, rt).update(renderer, env);
  const tex = pmrem.fromCubemap(rt.texture).texture; rt.dispose(); pmrem.dispose(); return tex;
}
scene.environment = buildEnvironment();

const material = new THREE.MeshPhysicalMaterial({
  color: '#f0dcbf', metalness: 1, roughness: 0.12,
  iridescence: 0.45, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 620],
  anisotropy: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
});

function profile(w, t, r, seg, crown) {
  r = Math.max(0.0005, Math.min(r, t * 0.49, w * 0.49));
  const hw = w / 2 - r, K = 14, out = [];
  const face = (sgn) => {
    for (let k = 1; k < K; k++) {
      const x = sgn > 0 ? hw - (2 * hw * k) / K : -hw + (2 * hw * k) / K, q = x / (w / 2);
      const y = sgn * (t / 2 + crown * (1 - q * q) - crown * (1 - (hw / (w / 2)) ** 2));
      const dydx = sgn * (-2 * crown * x / ((w / 2) ** 2)), l = Math.hypot(dydx, 1);
      out.push([x, y, -sgn * dydx / l, sgn / l]);
    }
  };
  const corner = (cx, cy, a0) => { for (let k = 0; k <= seg; k++) { const a = a0 + (k / seg) * Math.PI / 2; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } };
  corner(hw, t / 2 - r, 0); face(1); corner(-hw, t / 2 - r, Math.PI / 2); corner(-hw, -t / 2 + r, Math.PI); face(-1); corner(hw, -t / 2 + r, Math.PI * 1.5);
  return out;
}

// a long diagonal band with a gentle S, face turned to the camera; 4 strands with thin gaps
function buildRibbon({ pts, width = 5.4, strands = 4, gap = 0.06, thick = 0.07, stagger = 0.03, roll = 0, twist = 0.25 }) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'centripetal');
  const N = 400, P = curve.getSpacedPoints(N), len = curve.getLength();
  const T = P.map((p, i) => new V3().subVectors(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]).normalize());
  const NN = [], BB = []; let n = null;
  for (let i = 0; i <= N; i++) {
    const t = T[i];
    if (!n) { n = new V3(0, 0, 1).addScaledVector(t, -t.z).normalize(); } else n.addScaledVector(t, -t.dot(n)).normalize();
    const b = new V3().crossVectors(n, t), th = THREE.MathUtils.degToRad(roll) + twist * Math.PI * 2 * (i / N);
    const nn = n.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
    NN.push(nn); BB.push(new V3().crossVectors(nn, t));
  }
  const sw = (width - gap * (strands - 1)) / strands, prof = profile(sw, thick, thick * 0.45, 5, sw * 0.035), M = prof.length;
  const pos = [], nor = [], idx = [];
  for (let s = 0; s < strands; s++) {
    const ox = -width / 2 + sw / 2 + s * (sw + gap), oy = (s - (strands - 1) / 2) * stagger, base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const p = P[i], nn = NN[i], bb = BB[i];
      for (const [x, y, nx, ny] of prof) {
        const X = ox + x, Y = oy + y;
        pos.push(p.x + bb.x * X + nn.x * Y, p.y + bb.y * X + nn.y * Y, p.z + bb.z * X + nn.z * Y);
        nor.push(bb.x * nx + nn.x * ny, bb.y * nx + nn.y * ny, bb.z * nx + nn.z * ny);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = base + i * M + j, b = base + i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

// path runs bottom-left to top-right, slightly bowed, close to the lens
const ribbon = buildRibbon({ pts: [[-7, -9, 0.6], [-2.4, -3.2, 0.1], [0, 0, -0.1], [2.6, 3.0, 0.2], [7, 9, -0.4]] });
const pivot = new THREE.Group(); pivot.add(ribbon); scene.add(pivot);
const perp = new V3(1, -1, 0).normalize();

// p: 0..1 across the transition. 0 = ribbon fully off to the upper-left, 0.5 = covering the frame, 1 = gone to the lower-right
function render(p) {
  const s = (p - 0.5) * 2;                        // -1 .. 1
  pivot.position.copy(perp).multiplyScalar(s * 5.8);
  pivot.position.z = 1.1 - 0.6 * Math.abs(s);      // swells toward the lens at the middle
  pivot.rotation.z = -s * 0.12;
  scene.environmentRotation.y = 0.4 + p * 1.6;     // highlights travel along the metal as it passes
  renderer.render(scene, camera);
  return cv;
}
// warm up once at load: compiles the shaders and uploads the geometry now, so the first frame of the pass doesn't stall playback
renderer.compile(scene, camera); render(0.5); render(0);
window.RIB = { render };
window.dispatchEvent(new Event('ribbon-ready'));
