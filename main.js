import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { marked } from 'marked';

const isMobile = matchMedia('(max-width: 800px)').matches;
const N = isMobile ? 16000 : 36000;
const SHAPES = 6;

/* ---------------------------------------------------------------- noise */
function hash(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), l(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    l(l(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), l(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v),
    w);
}
function fbm(x, y, z) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s;
}
const gauss = () => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

/* ---------------------------------------------------------------- shapes */
const pos = Array.from({ length: SHAPES }, () => new Float32Array(N * 3));
const aRand = new Float32Array(N * 4);
const aInfo = new Float32Array(N * 4);
for (let i = 0; i < N * 4; i++) aRand[i] = Math.random();

// 0 — Earth (fibonacci sphere, fbm continents) + orbit ring
{
  const R = 2.1, ring = Math.floor(N * 0.06), sphere = N - ring;
  for (let i = 0; i < N; i++) {
    let x, y, z, land = 0;
    if (i < sphere) {
      y = 1 - ((i + 0.5) / sphere) * 2;
      const r = Math.sqrt(1 - y * y), th = i * 2.399963;
      x = Math.cos(th) * r; z = Math.sin(th) * r;
      const n = fbm(x * 1.7 + 10, y * 1.7, z * 1.7);
      land = n > 0.53 ? 1 : 0;
      const k = R * (land ? 1.025 : 1);
      x *= k; y *= k; z *= k;
    } else {
      const a = Math.random() * Math.PI * 2, rr = 3.1 + gauss() * 0.04;
      x = Math.cos(a) * rr; y = gauss() * 0.02; z = Math.sin(a) * rr; land = 2;
    }
    pos[0].set([x, y, z], i * 3);
    aInfo[i * 4] = land;
  }
}

// 1 — Cyclone (log spiral arms + eye wall), local frame in xz
for (let i = 0; i < N; i++) {
  let r, th, y;
  if (Math.random() < 0.16) {
    r = 0.38 + gauss() * 0.05; th = Math.random() * Math.PI * 2; y = gauss() * 0.14;
  } else {
    r = 0.4 + Math.pow(Math.random(), 0.75) * 3.0;
    const arm = Math.floor(Math.random() * 3);
    th = arm * (Math.PI * 2 / 3) + Math.log(r) * 2.4 + gauss() * (0.18 + r * 0.06);
    y = gauss() * 0.1 * (1 - r / 3.6);
  }
  pos[1].set([Math.cos(th) * r, y, Math.sin(th) * r], i * 3);
}

// 2 — Cloth (grid, waved in shader)
{
  const cols = Math.ceil(Math.sqrt(N * 1.5)), rows = Math.ceil(N / cols);
  for (let i = 0; i < N; i++) {
    const u = (i % cols) / (cols - 1), v = Math.floor(i / cols) / (rows - 1);
    pos[2].set([(u - 0.5) * 6.4, 0, (v - 0.5) * 4.2], i * 3);
  }
}

// 3 — Data city: wireframe bar chart (corner edges + top outline)
{
  const G = 12, S = 5.0, cell = S / G, w = cell * 0.36;
  const cols = [];
  for (let gx = 0; gx < G; gx++) for (let gz = 0; gz < G; gz++) {
    const n = fbm(gx * 0.3, gz * 0.3, 3.3);
    let h = Math.pow(n, 3.2) * 14.0 + 0.1;
    if (hash(gx, gz, 9) > 0.93) h += 1.1;
    cols.push([(gx - G / 2 + 0.5) * cell, (gz - G / 2 + 0.5) * cell, h]);
  }
  for (let i = 0; i < N; i++) {
    const [cx, cz, h] = cols[Math.floor(Math.random() * cols.length)];
    let x, y, z;
    if (Math.random() < 0.6) { // vertical corner edges
      x = cx + (Math.random() < 0.5 ? -w : w); z = cz + (Math.random() < 0.5 ? -w : w); y = Math.random() * h;
    } else { // top square outline
      const t = Math.random() * 2 - 1, side = Math.floor(Math.random() * 4);
      x = cx + (side < 2 ? t * w : (side === 2 ? -w : w));
      z = cz + (side < 2 ? (side === 0 ? -w : w) : t * w);
      y = h;
    }
    pos[3].set([x, y, z], i * 3);
  }
}

// 4 — Neural network (nodes + edges with travelling pulses)
{
  const layers = [4, 7, 9, 7, 3];
  const nodes = layers.map((n, li) => Array.from({ length: n }, (_, k) => new THREE.Vector3(
    (li - (layers.length - 1) / 2) * 1.6, (k - (n - 1) / 2) * 0.62, (Math.random() - 0.5) * 0.8)));
  const edges = [];
  for (let l = 0; l < layers.length - 1; l++) for (const a of nodes[l]) for (const b of nodes[l + 1]) edges.push([a, b]);
  const flat = nodes.flat();
  const tmp = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    if (Math.random() < 0.35) {
      const c = flat[Math.floor(Math.random() * flat.length)];
      tmp.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(0.13 * Math.cbrt(Math.random())).add(c);
      aInfo[i * 4 + 1] = -1;
    } else {
      const [a, b] = edges[Math.floor(Math.random() * edges.length)];
      const t = Math.random();
      tmp.lerpVectors(a, b, t);
      aInfo[i * 4 + 1] = t;
    }
    pos[4].set([tmp.x, tmp.y, tmp.z], i * 3);
  }
}

// 5 — Text sampled from a canvas
{
  const c = document.createElement('canvas');
  const W = 1200, H = 300;
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.font = '800 230px "Space Grotesk", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('SAY HI', W / 2, H / 2 + 10);
  const d = g.getImageData(0, 0, W, H).data;
  const px = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 128) px.push([x, y]);
  const scale = (isMobile ? 5.2 : 8.4) / W;
  for (let i = 0; i < N; i++) {
    const [x, y] = px[Math.floor(Math.random() * px.length)] || [W / 2, H / 2];
    pos[5].set([(x - W / 2 + Math.random() * 2) * scale, -(y - H / 2 + Math.random() * 2) * scale, gauss() * 0.06], i * 3);
  }
}

/* ---------------------------------------------------------------- three */
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x04050a, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, isMobile ? 11 : 8.5);

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos[0], 3));
pos.forEach((p, i) => geo.setAttribute('p' + i, new THREE.BufferAttribute(p, 3)));
geo.setAttribute('aRand', new THREE.BufferAttribute(aRand, 4));
geo.setAttribute('aInfo', new THREE.BufferAttribute(aInfo, 4));
geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);

const uniforms = {
  uTime: { value: 0 }, uMorph: { value: 0 }, uIntro: { value: 0 }, uVel: { value: 0 },
  uSize: { value: isMobile ? 26 : 30 }, uPR: { value: PR },
  uMouse: { value: new THREE.Vector3(99, 99, 0) },
  uShockP: { value: new THREE.Vector3() }, uShockT: { value: -100 },
};

const material = new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    uniform float uTime, uMorph, uIntro, uVel, uSize, uPR, uShockT;
    uniform vec3 uMouse, uShockP;
    attribute vec3 p0, p1, p2, p3, p4, p5;
    attribute vec4 aRand, aInfo;
    varying vec3 vCol;
    varying float vAlpha;

    mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
    mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }

    vec3 shape(int i, out vec3 col){
      float t = uTime;
      if(i == 0){
        float land = aInfo.x;
        if(land > 1.5){
          col = vec3(1.0, 0.62, 0.25);
          return rotX(0.42) * (rotY(t * 0.35) * p0);
        }
        float tw = 0.75 + 0.25 * sin(t * 3. + aRand.z * 40.);
        col = land > 0.5 ? mix(vec3(0.25, 1.0, 0.8), vec3(0.95, 1.0, 1.0), aRand.z * 0.6) * tw
                         : vec3(0.05, 0.16, 0.7) * 0.35;
        return rotX(0.35) * (rotY(t * 0.12) * p0);
      }
      if(i == 1){
        vec3 q = p1; float r = length(q.xz);
        q = rotY(t * 1.1 / (0.3 + r * 0.9)) * q;
        q = rotX(1.0) * q;
        col = mix(vec3(0.55, 0.7, 0.8), vec3(0.2, 0.75, 1.0), smoothstep(0.35, 1.8, r));
        col = mix(col, vec3(0.55, 0.3, 1.0), smoothstep(1.8, 3.3, r));
        return q;
      }
      if(i == 2){
        vec3 q = p2;
        q.y = sin(q.x * 1.3 + t * 1.4) * 0.35 + sin(q.z * 2.0 + t * 1.1) * 0.22 + sin((q.x + q.z) * 0.9 - t * 0.8) * 0.2;
        float hl = q.y;
        q = rotY(-0.5) * (rotX(0.85) * q);
        col = mix(vec3(1.0, 0.22, 0.5), vec3(0.4, 0.3, 1.0), (p2.x + 3.2) / 6.4);
        col *= 0.6 + hl * 0.9;
        return q;
      }
      if(i == 3){
        float h = p3.y / 3.0;
        vec3 q = p3 - vec3(0., 1.1, 0.);
        q = rotX(0.28) * (rotY(t * 0.15 + 0.6) * q);
        col = mix(vec3(1.0, 0.3, 0.08), vec3(1.0, 0.8, 0.35), h);
        col = mix(col, vec3(1.0), smoothstep(0.8, 1.2, h));
        return q;
      }
      if(i == 4){
        float e = aInfo.y;
        col = vec3(0.3, 0.8, 1.0) * 0.6;
        if(e >= 0.){
          float pulse = smoothstep(0.07, 0.0, abs(fract(t * 0.45 + aRand.w) - e));
          col = mix(vec3(0.2, 0.3, 0.9) * 0.35, vec3(1.0, 1.0, 1.0) * 1.4, pulse);
        }
        return rotY(sin(t * 0.3) * 0.45) * p4;
      }
      vec3 q = p5;
      q.z += sin(q.x * 1.5 + t * 2.) * 0.12;
      q.y += sin(q.x * 0.9 + t * 1.6) * 0.06;
      col = mix(vec3(0.8), vec3(0.3, 0.85, 1.0), 0.5 + 0.5 * sin(q.x * 0.8 - t * 1.5)) * 0.32;
      return q;
    }

    void main(){
      float m = clamp(uMorph, 0., 5.);
      int i0 = int(floor(m));
      int i1 = min(i0 + 1, 5);
      float f = m - float(i0);
      float dl = aRand.x * 0.35;
      float k = smoothstep(dl, dl + 0.65, f);
      vec3 c0, c1;
      vec3 a = shape(i0, c0);
      vec3 b = shape(i1, c1);
      vec3 p = mix(a, b, k);
      float trans = sin(k * 3.14159);

      // curl-ish turbulence while morphing
      p += trans * vec3(
        sin(aRand.y * 40. + uTime * 1.3 + p.y * 2.),
        cos(aRand.z * 40. + uTime * 1.1 + p.x * 2.),
        sin(aRand.w * 40. + uTime + p.z * 2.)) * (0.5 + aRand.x);
      p += (aRand.xyz - 0.5) * min(abs(uVel), 3.) * 0.5;

      // intro: particles fall in from deep space
      float it = 1. - pow(1. - clamp(uIntro * 1.4 - aRand.x * 0.4, 0., 1.), 3.);
      p = mix(normalize(aRand.yzw - 0.5) * (14. + aRand.x * 10.), p, it);

      vec4 wp = modelMatrix * vec4(p, 1.);

      // mouse repulsion
      vec2 dm = wp.xy - uMouse.xy; float dmL = length(dm);
      wp.xy += dm / (dmL + 1e-4) * smoothstep(1.4, 0.0, dmL) * 0.7;

      // click shockwave
      float st = uTime - uShockT;
      vec3 ds = wp.xyz - uShockP; float dd = length(ds);
      wp.xyz += ds / (dd + 1e-4) * smoothstep(0.9, 0., abs(dd - st * 6.)) * exp(-st * 1.3) * 1.4;

      vec4 mv = viewMatrix * wp;
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * (0.45 + aRand.y * 0.9) * (1. + trans * 0.6) * uPR / -mv.z;
      vCol = mix(c0, c1, k) * (1. + trans * 0.6);
      vAlpha = 0.6;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vCol;
    varying float vAlpha;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      if(d > 0.5) discard;
      float a = pow(1. - d * 2., 1.6);
      gl_FragColor = vec4(vCol, a * vAlpha);
    }`,
});

const group = new THREE.Group();
const points = new THREE.Points(geo, material);
group.add(points);
scene.add(group);

// background star field
{
  const n = 2500, sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(gauss(), gauss(), gauss()).normalize().multiplyScalar(25 + Math.random() * 30);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.08, color: 0x8899cc, transparent: true, opacity: 0.7, depthWrite: false }));
  stars.name = 'stars';
  scene.add(stars);
}

/* ---------------------------------------------------------------- post */
const composer = new EffectComposer(renderer);
composer.setPixelRatio(PR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.5, 0.2);
composer.addPass(bloom);
const rgb = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0.002 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uAmt; varying vec2 vUv;
    void main(){
      vec2 dir = vUv - 0.5;
      float r = texture2D(tDiffuse, vUv + dir * uAmt).r;
      vec4 g = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, vUv - dir * uAmt).b;
      float vig = smoothstep(0.95, 0.25, length(dir));
      gl_FragColor = vec4(vec3(r, g.g, b) * mix(0.45, 1., vig), 1.);
    }`,
});
composer.addPass(rgb);
composer.addPass(new OutputPass());

/* ---------------------------------------------------------------- interaction */
const mouse = new THREE.Vector2(0, 0), mouseSmooth = new THREE.Vector2();
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
let hasMouse = false;
addEventListener('pointermove', e => {
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  hasMouse = true;
});
addEventListener('pointerdown', e => {
  if (e.target.closest('a, button, #readme')) return;
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  if (ray.ray.intersectPlane(plane, hit)) {
    uniforms.uShockP.value.copy(hit);
    uniforms.uShockT.value = uniforms.uTime.value;
  }
});

// scroll → morph
const sections = [...document.querySelectorAll('.sec')];
let tops = [];
const measure = () => { tops = sections.map(s => s.offsetTop); };
measure();
function scrollProgress() {
  const y = scrollY;
  for (let i = 0; i < tops.length - 1; i++) {
    if (y < tops[i + 1]) return i + Math.max(0, (y - tops[i]) / (tops[i + 1] - tops[i]));
  }
  return tops.length - 1;
}
const ease = t => t * t * (3 - 2 * t);
const mapMorph = p => {
  const i = Math.floor(p), f = p - i;
  return Math.min(5, i + ease(Math.min(1, Math.max(0, (f - 0.15) / 0.6))));
};
const OFFX_BASE = [0.55, -0.55, 0.55, -0.55, 0.62, 0];
let OFFX = OFFX_BASE.map(v => v * 4.4);
function layout() {
  const halfW = Math.tan(THREE.MathUtils.degToRad(22.5)) * camera.position.z * camera.aspect;
  OFFX = OFFX_BASE.map(v => isMobile ? 0 : v * halfW);
  // shrink shapes on narrow-but-not-mobile screens so they don't sit on the text
  const k = isMobile ? 1 : Math.min(1, halfW / 5.2);
  SCALE_K = k;
}
let SCALE_K = 1;
const OFFY = isMobile ? [1.2, 1.4, 1.4, 1.4, 1.6, 1.4] : [0, 0, 0, 0, 0, 0.9];
const SCALE = isMobile ? [0.75, 0.7, 0.7, 0.7, 0.75, 1] : [1, 0.82, 0.95, 0.9, 0.9, 1];
const lerpArr = (arr, m) => {
  const i = Math.floor(m), j = Math.min(i + 1, arr.length - 1), f = m - i;
  return arr[i] + (arr[j] - arr[i]) * f;
};

layout();
let pSmooth = 0, prevP = 0, vel = 0;
const clock = new THREE.Clock();
let introStart = null;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  uniforms.uTime.value = t;

  const target = scrollProgress();
  pSmooth += (target - pSmooth) * Math.min(1, dt * 4);
  vel += (((pSmooth - prevP) / Math.max(dt, 1e-3)) - vel) * 0.1;
  prevP = pSmooth;
  uniforms.uVel.value = vel;

  const m = mapMorph(pSmooth);
  uniforms.uMorph.value = m;
  group.position.x += (lerpArr(OFFX, m) - group.position.x) * 0.08;
  group.position.y += (lerpArr(OFFY, m) - group.position.y) * 0.08;
  group.scale.setScalar(lerpArr(SCALE, m) * SCALE_K);

  if (introStart !== null) uniforms.uIntro.value = Math.min(1, (t - introStart) / 2.4);

  mouseSmooth.lerp(mouse, 0.08);
  camera.position.x += (mouseSmooth.x * 0.5 - camera.position.x) * 0.05;
  camera.position.y += (mouseSmooth.y * 0.35 - camera.position.y) * 0.05;
  camera.lookAt(0, 0, 0);
  if (hasMouse) {
    ray.setFromCamera(mouseSmooth, camera);
    if (ray.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.copy(hit);
  }

  scene.getObjectByName('stars').rotation.y = t * 0.01 + pSmooth * 0.15;
  rgb.uniforms.uAmt.value = 0.003 + Math.min(Math.abs(vel), 3) * 0.02;
  bloom.strength = 0.65 + Math.min(Math.abs(vel), 2) * 0.3;

  composer.render();
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  measure();
  layout();
});

/* ---------------------------------------------------------------- DOM fx */
// split hero title into chars
document.querySelectorAll('.split').forEach(el => {
  el.innerHTML = [...el.textContent].map((c, i) => `<span class="char" style="transition-delay:${0.04 * i}s">${c}</span>`).join('');
});

// scramble headings
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';
function scramble(el) {
  const final = el.dataset.text || (el.dataset.text = el.textContent);
  let frameN = 0;
  const total = 28;
  const tick = () => {
    const done = Math.floor((frameN / total) * final.length);
    el.textContent = final.split('').map((c, i) =>
      i < done || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join('');
    if (frameN++ < total) requestAnimationFrame(tick); else el.textContent = final;
  };
  tick();
}

// count-up
function countUp(el) {
  const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || '';
  const t0 = performance.now(), dur = 1600;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    el.textContent = (to * e).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const io = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const s = en.target;
    if (s.classList.contains('in')) return;
    s.classList.add('in');
    s.querySelectorAll('.scramble').forEach(scramble);
    s.querySelectorAll('[data-count]').forEach(countUp);
  });
}, { threshold: 0.3 });

// progress rail
const railLinks = [...document.querySelectorAll('.progress a')];
const railFill = document.querySelector('.progress-line i');
addEventListener('scroll', () => {
  const p = scrollProgress();
  const idx = Math.round(p);
  railLinks.forEach((a, i) => a.classList.toggle('active', i === idx));
  railFill.style.height = (p / (sections.length - 1)) * 100 + '%';
}, { passive: true });

// custom cursor
const cur = document.querySelector('.cursor');
const dot = document.querySelector('.cursor-dot'), ringEl = document.querySelector('.cursor-ring');
let cx = innerWidth / 2, cy = innerHeight / 2, rx = cx, ry = cy;
addEventListener('pointermove', e => { cx = e.clientX; cy = e.clientY; });
(function cursorLoop() {
  rx += (cx - rx) * 0.18; ry += (cy - ry) * 0.18;
  dot.style.transform = `translate(${cx}px,${cy}px)`;
  ringEl.style.transform = `translate(${rx}px,${ry}px)`;
  requestAnimationFrame(cursorLoop);
})();
document.addEventListener('pointerover', e => cur.classList.toggle('hover', !!e.target.closest('a, button, .card')));

// magnetic buttons
document.querySelectorAll('.magnetic').forEach(el => {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.3}px, ${(e.clientY - r.top - r.height / 2) * 0.4}px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
});

// tilt cards
function bindTilt(el) {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(10px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
}
document.querySelectorAll('.tilt').forEach(bindTilt);

// clock + year
const clockEl = document.getElementById('clock');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', second: '2-digit' });
setInterval(() => { clockEl.textContent = fmt.format(new Date()); }, 1000);
document.getElementById('year').textContent = new Date().getFullYear();

// selected repos (curated) + README panel
{
  const picks = [
    ['House_replier', 'AI agent that screens Dutch rental listings and replies to landlords in seconds', 'LLM · Selenium'],
    ['CPVTON_Resleeve', 'Virtual try-on for in-the-wild photos: pose, parsing, warping, synthesis', 'CV · PyTorch'],
    ['Solidity_developer', 'Two AI agents: one writes Solidity, the other audits it. Then deploy from your wallet.', 'LLM · Web3'],
    ['GameSim', 'Multi-agent RL (WoLF, Nash-Q, SARSA) in repeated games', 'MARL'],
  ];
  document.getElementById('repos').innerHTML = picks.map(([n, d, t]) =>
    `<button class="repo" data-repo="${n}">
       <div><b>${n.replace(/_/g, ' ')}</b><p>${d}</p></div><span>${t}<i>README →</i></span></button>`).join('');

  const box = document.getElementById('readme');
  const body = box.querySelector('.readme-body');
  const gh = box.querySelector('.readme-gh');
  const cache = {};
  const open = async name => {
    gh.href = `https://github.com/Lucab95/${name}`;
    body.innerHTML = '<p class="mono">loading…</p>';
    box.classList.add('open');
    box.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    try {
      cache[name] ??= marked.parse(await (await fetch(`projects/${name}.md`)).text());
      body.innerHTML = cache[name];
      const rel = u => u && !/^(https?:|#|mailto:|data:)/.test(u);
      body.querySelectorAll('img').forEach(im => {
        const src = im.getAttribute('src');
        if (rel(src)) im.src = `projects/${name}/${src}`;
        im.loading = 'lazy';
      });
      body.querySelectorAll('a').forEach(a => {
        const href = a.getAttribute('href');
        if (rel(href)) a.href = `projects/${name}/${href}`;
        a.target = '_blank'; a.rel = 'noopener';
      });
    } catch {
      body.innerHTML = `<p>Couldn't load the README. <a href="${gh.href}" target="_blank" rel="noopener">Read it on GitHub ↗</a></p>`;
    }
    body.scrollTop = 0;
  };
  const close = () => {
    box.classList.remove('open');
    box.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };
  document.getElementById('repos').addEventListener('click', e => {
    const b = e.target.closest('[data-repo]');
    if (b) open(b.dataset.repo);
  });
  box.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

/* ---------------------------------------------------------------- boot */
document.body.classList.add('loading');
const loader = document.getElementById('loader');
const countEl = document.getElementById('loader-count'), barEl = document.querySelector('.loader-bar i');
renderer.compile(scene, camera);
requestAnimationFrame(frame);

const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 2000))]);
const t0 = performance.now();
(function loadTick(now) {
  const k = Math.min(1, (now - t0) / 1400);
  const v = Math.floor((1 - Math.pow(1 - k, 3)) * 100);
  countEl.textContent = String(v).padStart(3, '0');
  barEl.style.width = v + '%';
  if (k < 1) return requestAnimationFrame(loadTick);
  fontsReady.then(() => {
    loader.classList.add('done');
    document.body.classList.remove('loading');
    introStart = clock.elapsedTime;
    setTimeout(() => {
      document.querySelector('.title').classList.add('in');
      sections.forEach(s => io.observe(s));
    }, 350);
    setTimeout(() => loader.remove(), 1400);
  });
})(t0);
