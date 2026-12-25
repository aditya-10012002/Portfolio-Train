/* Aditya Line — a little 3D railway through Aditya's world.
   Scrolling drives the train from station to station; the line is a loop, so after the
   Terminus the train rides on round the back of the world to Departure. */
{
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stops = [...document.querySelectorAll('.stop')];
const routeLinks = [...document.querySelectorAll('.route a')];
const led = document.getElementById('led');
const ledK = document.querySelector('.led-k');
const names = ['Departure · 出発', 'Origins · 原点', 'Day job · 本業', 'Workshop · 工房', 'Writing · 書斎', 'Detours · 寄り道', 'Terminus · 終点'];
const N = stops.length;

/* ---------- scroll → progress (0 … N-1) ----------
   The train arrives as a section's top comes into view, waits there while you read it,
   and leaves as its end goes by. */
let marks = [];
function measure() {
  const vh = innerHeight;
  marks = stops.map(s => {
    const t = s.offsetTop, h = s.offsetHeight, m = Math.min(h, vh) / 2;
    return { a: t + m - vh / 2 - 110, d: Math.max(t + m - vh / 2 - 110, t + h - m - vh / 2 - 20) };
  });
}
function progress() {
  const y = scrollY;
  if (y + innerHeight >= document.documentElement.scrollHeight - 4) return N - 1;
  if (y <= marks[0].d) return 0;
  for (let i = 0; i < N - 1; i++) {
    if (y <= marks[i].d) return i;
    if (y < marks[i + 1].a) return i + (y - marks[i].d) / (marks[i + 1].a - marks[i].d);
  }
  return N - 1;
}
let lastLed = '';
function updateBoard(cp, moving, dir) {
  const here = Math.round(cp) % N;
  const stopped = !moving || Math.abs(cp - Math.round(cp)) < 0.12;
  const target = stopped ? here : (dir > 0 ? Math.ceil(cp) : Math.floor(cp)) % N;
  const k = stopped ? 'ただいま' : '次は', t = names[Math.max(0, target)];
  if (k + t !== lastLed) { ledK.textContent = k; led.textContent = t; lastLed = k + t; }
  routeLinks.forEach((a, i) => a.classList.toggle('on', i === here));
}

/* ---------- sound: synthesised, only after a click ---------- */
const sndBtn = document.getElementById('snd');
let audio = null;
const soundOn = () => sndBtn.getAttribute('aria-pressed') === 'true';
function makeAudio() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 4; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(lp).connect(g).connect(ctx.destination); src.start();
  const white = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate), w = white.getChannelData(0);
  for (let i = 0; i < w.length; i++) w[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / w.length, 4);
  return { ctx, rumble: g, white };
}
function clack(s) {
  if (!audio) return;
  const { ctx, white } = audio;
  [0, 0.11].forEach(off => {
    const n = ctx.createBufferSource(); n.buffer = white;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4;
    const g = ctx.createGain(); g.gain.value = 0.22 * s;
    n.connect(bp).connect(g).connect(ctx.destination); n.start(ctx.currentTime + off);
  });
}
function chime() {
  if (!audio) return;
  const { ctx } = audio;
  [[659.25, 0], [523.25, 0.32]].forEach(([f, t]) => {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ctx.createGain(); const at = ctx.currentTime + t;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.12, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 1.2);
  });
}
function whoosh() {                               // the rush of air going into a tunnel
  if (!audio) return;
  const { ctx } = audio, len = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const n = ctx.createBufferSource(); n.buffer = b;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
  const g = ctx.createGain(), t0 = ctx.currentTime;
  bp.frequency.setValueAtTime(240, t0); bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.38); bp.frequency.exponentialRampToValueAtTime(300, t0 + 0.9);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.26, t0 + 0.34); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
  n.connect(bp).connect(g).connect(ctx.destination); n.start(t0); n.stop(t0 + 0.95);
}
function pinpon() {                               // the two-note chime before the doors close
  if (!audio) return;
  const { ctx } = audio;
  [[987.77, 0], [783.99, 0.26]].forEach(([f, t]) => {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(), at = ctx.currentTime + t;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.08, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.8);
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 0.85);
  });
}
function hiss(s = 1) {                            // a door's air and a soft thud as it stops
  if (!audio) return;
  const { ctx } = audio, len = Math.floor(ctx.sampleRate * 0.6), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const n = ctx.createBufferSource(); n.buffer = b;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  const g = ctx.createGain(), t0 = ctx.currentTime; g.gain.value = 0.07 * s;
  n.connect(lp).connect(g).connect(ctx.destination); n.start(t0);
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(110, t0 + 0.42); o.frequency.exponentialRampToValueAtTime(55, t0 + 0.6);
  const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t0 + 0.42); og.gain.linearRampToValueAtTime(0.1 * s, t0 + 0.44); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62);
  o.connect(og).connect(ctx.destination); o.start(t0 + 0.42); o.stop(t0 + 0.65);
}
// Sound is on by default. Browsers only let a page play sound after the visitor's first
// click, tap or key press, so the audio starts then. A visitor who turns it off is remembered.
const SKEY = 'aditya-line-sound';
function setSnd(on) {
  sndBtn.setAttribute('aria-pressed', on);
  sndBtn.textContent = on ? 'Sound on' : 'Sound off';
  try { localStorage.setItem(SKEY, on ? 'on' : 'off'); } catch (e) {}
}
let wantSound = true;
try { wantSound = localStorage.getItem(SKEY) !== 'off'; } catch (e) {}
setSnd(wantSound);
async function startAudio() {
  try {
    if (!audio) audio = makeAudio();
    if (audio.ctx.state !== 'running') await audio.ctx.resume();
    return true;
  } catch (e) { sndBtn.textContent = 'No sound here'; sndBtn.disabled = true; return false; }
}
const unlock = () => {
  ['pointerdown', 'keydown', 'touchend'].forEach(t => removeEventListener(t, unlock, true));
  if (soundOn()) startAudio();
};
['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, unlock, true));
sndBtn.addEventListener('click', async () => {
  const on = !soundOn();
  setSnd(on);
  if (on) { if (await startAudio()) chime(); }
  else if (audio) { try { await audio.ctx.suspend(); } catch (e) {} }
});

/* ---------- WebGL ---------- */
const canvas = document.getElementById('view');
let renderer = null;
try {
  if (!window.THREE) throw new Error('no three');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { root.classList.add('no-gl'); }

if (!renderer) {
  addEventListener('resize', measure); measure();
  const tick = () => updateBoard(progress(), false, 0);
  addEventListener('scroll', tick, { passive: true }); tick();
} else {
  const T = THREE;
  const mobile = matchMedia('(max-width: 900px)').matches;
  const dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42, 1, 0.5, 900);
  const SP = 60;                                   // world units between stations
  const X0 = -130, X1 = (N - 1) * SP + 150;
  const zf = x => 4.5 * Math.sin(x * 0.045) + 3 * Math.sin(x * 0.013 + 1);
  const dzf = x => 4.5 * 0.045 * Math.cos(x * 0.045) + 3 * 0.013 * Math.cos(x * 0.013 + 1);
  const rand = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const C = h => new T.Color(h);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const weight = (p, i, s = 1.1) => smooth(0, 1, 1 - Math.abs(p - i) * s);
  const std = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0, flatShading: true }, o));
  const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  // many small static parts merged into one mesh, coloured per vertex: one draw call instead of dozens
  const batchMat = std('#ffffff', { vertexColors: true }), batchMatSmooth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, flatShading: false });
  function Batch() {
    const pos = [], nor = [], col = [], uvs = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), n = new T.Vector3(), sv = new T.Vector3(), pv = new T.Vector3(), m3 = new T.Matrix3(), c = new T.Color();
    const B = {
      add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uvs2) {
        q.setFromEuler(e.set(rx, ry, rz)); m4.compose(pv.set(x, y, z), q, sv.set(sx, sy, sz)); return B.addM(geo, color, m4, uvs2);
      },
      addM(geo, color, m, uvScale) {            // uvScale: [u, v] to repeat a texture on this part, as texture.repeat would
        const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv;
        m3.getNormalMatrix(m); c.set(color);
        for (let k = 0; k < P.count; k++) {
          v.fromBufferAttribute(P, k).applyMatrix4(m); pos.push(v.x, v.y, v.z);
          n.fromBufferAttribute(Nn, k).applyMatrix3(m3).normalize(); nor.push(n.x, n.y, n.z);
          col.push(c.r, c.g, c.b);
          if (U) uvs.push(U.getX(k) * (uvScale ? uvScale[0] : 1), U.getY(k) * (uvScale ? uvScale[1] : 1)); else uvs.push(0, 0);
        }
        if (g !== geo) g.dispose(); geo.dispose();
        return B;
      },
      count() { return pos.length / 3; },
      mesh(mat = batchMat, shadow = true) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
        g.computeBoundingSphere();
        const m = new T.Mesh(g, mat); if (shadow) shadowy(m); return m;
      }
    };
    return B;
  }

  /* --- the loop: the stations on the front line, a return line round the back --- */
  const RZ = 58;                                   // the return line runs behind the camera
  const ctl = [];
  for (let x = -40; x <= 400; x += 10) ctl.push(new T.Vector3(x, 0, zf(x)));
  ctl.push(new T.Vector3(422, 0, 6), new T.Vector3(440, 0, 22), new T.Vector3(438, 0, 42), new T.Vector3(418, 0, RZ - 2));
  for (let x = 400; x >= -20; x -= 20) ctl.push(new T.Vector3(x, 0, RZ + 2.5 * Math.sin(x * 0.03)));
  ctl.push(new T.Vector3(-46, 0, RZ - 3), new T.Vector3(-66, 0, 42), new T.Vector3(-68, 0, 20), new T.Vector3(-56, 0, zf(-56) + 2));
  const curve = new T.CatmullRomCurve3(ctl, true, 'centripetal');
  const L = curve.getLength();
  const pts = curve.getSpacedPoints(Math.round(L));          // about one point per unit
  const dS = L / (pts.length - 1);
  // where each station sits along the loop
  const S = [];
  for (let i = 0; i < N; i++) {
    let best = 0, bd = 1e9;
    pts.forEach((p, k) => { if (p.z < 25) { const d = Math.abs(p.x - i * SP); if (d < bd) { bd = d; best = k; } } });
    S.push(best * dS);
  }
  const Sx = p => { const i = Math.min(N - 2, Math.max(0, Math.floor(p))); return S[i] + (S[i + 1] - S[i]) * (p - i); };
  const ret = L - (S[N - 1] - S[0]);                         // length of the way round the back
  function sToP(s) {
    s = ((s % L) + L) % L;
    if (s >= S[0] && s <= S[N - 1]) { for (let i = 0; i < N - 1; i++) if (s <= S[i + 1]) return i + (s - S[i]) / (S[i + 1] - S[i]); }
    return N - 1 + (((s - S[N - 1]) % L + L) % L) / ret;
  }
  // distance to the line, via buckets of sample points
  const buckets = new Map();
  pts.forEach(p => { const k = Math.floor(p.x / 10); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(p); });
  function lineDist(x, z) {
    const k = Math.floor(x / 10); let d2 = 1e9;
    for (let j = k - 2; j <= k + 2; j++) { const b = buckets.get(j); if (b) for (const p of b) { const dx = p.x - x, dz = p.z - z, q = dx * dx + dz * dz; if (q < d2) d2 = q; } }
    return Math.sqrt(d2);
  }

  /* --- light and colour per station: bright, warm, never black --- */
  const PAL = [
    { top: C('#86bfe6'), hor: C('#ffe4bf'), sun: C('#fff0d4'), si: 1.05, hs: C('#e4f1ff'), hg: C('#9c8a64'), az: -0.9, el: 0.32, lights: 0.05, stars: 0 },
    { top: C('#6fb2e5'), hor: C('#eef4f2'), sun: C('#ffffff'), si: 1.1, hs: C('#e6f4ff'), hg: C('#8d9a68'), az: -0.4, el: 0.75, lights: 0, stars: 0 },
    { top: C('#5f9ed8'), hor: C('#f8e7c9'), sun: C('#fff1da'), si: 1.05, hs: C('#e0ecff'), hg: C('#958a6a'), az: 0.4, el: 0.55, lights: 0.35, stars: 0 },
    { top: C('#3d4482'), hor: C('#f5a37c'), sun: C('#ffb27a'), si: 0.85, hs: C('#b4b8e6'), hg: C('#7b5f58'), az: 0.9, el: 0.14, lights: 1, stars: 0.55 },
    { top: C('#4c5e9e'), hor: C('#ffb98e'), sun: C('#ffa46f'), si: 0.85, hs: C('#c8cdee'), hg: C('#7c6a60'), az: 0.75, el: 0.1, lights: 0.85, stars: 0.25 },
    { top: C('#84a3d8'), hor: C('#ffd3c4'), sun: C('#ffdcc8'), si: 0.95, hs: C('#eeedfc'), hg: C('#9a7f78'), az: -0.6, el: 0.2, lights: 0.15, stars: 0 },
    { top: C('#5f80c6'), hor: C('#ffcb8f'), sun: C('#ffd08c'), si: 0.95, hs: C('#dbe2f6'), hg: C('#8a7358'), az: 0.8, el: 0.16, lights: 0.65, stars: 0.1 }
  ];
  const palIdx = p => { const i = Math.floor(p), f = smooth(0, 1, p - i); return [((i % N) + N) % N, (((i + 1) % N) + N) % N, f]; };
  const lerpC = (p, k, out) => { const [i, j, f] = palIdx(p); return out.copy(PAL[i][k]).lerp(PAL[j][k], f); };
  const lerpN = (p, k) => { const [i, j, f] = palIdx(p); return PAL[i][k] + (PAL[j][k] - PAL[i][k]) * f; };

  /* --- sky dome with sun glow and stars --- */
  const skyU = { uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uSun: { value: new T.Vector3() }, uSunC: { value: new T.Color() }, uStars: { value: 0 }, uTime: { value: 0 } };
  const sky = new T.Mesh(new T.SphereGeometry(500, 32, 16), new T.ShaderMaterial({
    uniforms: skyU, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uSun, uSunC; uniform float uStars, uTime;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){ float y = max(vD.y, -0.1);
        vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.55, y));
        c = mix(c, uHor * 1.06, exp(-abs(y) * 14.0) * 0.5);
        float s = max(dot(vD, normalize(uSun)), 0.0);
        c += uSunC * (smoothstep(0.9985, 0.9992, s) * 0.9 + pow(s, 14.0) * 0.3 + pow(s, 3.0) * 0.1);
        vec3 g = floor(vD * 260.0); float r = h(g);
        float st = step(0.9975, r) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 50.0)) * smoothstep(0.1, 0.5, y);
        c += vec3(st) * uStars;
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new T.Fog(0xffffff, 90, 340);

  const hemi = new T.HemisphereLight(0xffffff, 0x887755, 0.55);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 36, bottom: -36, near: 1, far: 220 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* --- terrain: hills, far mountains, the sea, and a flat bed for the line --- */
  const seaX = 4 * SP, cityX = 2 * SP, fujiX = 5 * SP + 6;
  const hills = (x, z) => 2.6 * Math.sin(x * 0.07 + z * 0.05) * Math.cos(z * 0.09 - x * 0.02) + 1.6 * Math.sin(x * 0.19 + 1.3) * Math.sin(z * 0.17) + 0.8 * Math.sin(x * 0.41 + z * 0.37);
  const seaW = (x, z) => smooth(70, 35, Math.abs(x - seaX)) * smooth(-6, -16, z - zf(x));
  function height(x, z) {
    const d = lineDist(x, z);
    let hgt = (hills(x, z) + 2.4) * smooth(5, 20, d);
    if (z < 0) hgt += Math.max(0, -z - 45) * 0.35 * (0.6 + 0.4 * Math.sin(x * 0.05 + z * 0.02));
    else if (z < RZ + 50) hgt *= 0.3;
    else hgt = hgt * 0.6 + (z - RZ - 50) * 0.3;
    hgt *= 1 - 0.85 * smooth(45, 20, Math.abs(x - cityX)) * smooth(3, 8, Math.abs(z - zf(x))) * (z < zf(x) ? 1 : 0);
    // flat ground under each station's platform, which runs back about ten units from the line
    { const si = Math.round(x / SP), lz = z - zf(x); if (si >= 0 && si < N) hgt *= 1 - smooth(si === N - 1 ? 14 : 12, si === N - 1 ? 12 : 10, Math.abs(x - si * SP)) * smooth(-13, -10.5, lz) * smooth(1, -1, lz); }
    return hgt * (1 - seaW(x, z)) - 3.2 * seaW(x, z);
  }
  {
    const W = X1 - X0, D = 330, sx = mobile ? 200 : 290, sz = mobile ? 110 : 150;
    const g = new T.PlaneGeometry(W, D, sx, sz);
    g.rotateX(-Math.PI / 2);
    g.translate((X0 + X1) / 2, 0, -D / 2 + 140);
    const pos = g.attributes.position, col = [];
    const grass = C('#97ae6c'), dark = C('#61804a'), sand = C('#ead8a8'), rock = C('#a09382'), snow = C('#f4f1ea'), bed = C('#cdb994');
    const c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = height(x, z);
      pos.setY(i, y);
      if (y < -0.3) c.copy(sand);
      else if (lineDist(x, z) < 3.2) c.copy(bed);
      else if (y > 14) c.copy(rock).lerp(snow, smooth(18, 24, y));
      else c.copy(grass).lerp(dark, Math.min(1, Math.max(0, smooth(2, 8, y) * 0.8 + Math.sin(x * 0.3) * Math.sin(z * 0.27) * 0.15)));
      if (y > -0.3 && y < 0.25 && seaW(x, z) > 0.2) c.copy(sand);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const ground = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
    ground.receiveShadow = true;
    scene.add(ground);
  }

  /* --- the sea, with foam where it meets the shore --- */
  const waterU = { uTime: { value: 0 }, uDeep: { value: C('#2f7f95') }, uShal: { value: C('#86cfc9') }, uHor: { value: new T.Color() } };
  const water = new T.Mesh(new T.PlaneGeometry(220, 190, 1, 1), new T.ShaderMaterial({
    uniforms: waterU, transparent: true,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 uDeep, uShal, uHor;
      void main(){ float w = sin(vW.x * 0.6 + uTime * 1.2) * sin(vW.z * 0.5 - uTime * 0.9) + sin(vW.x * 1.7 - vW.z * 1.3 + uTime * 2.0) * 0.5;
        vec3 c = mix(uShal, uDeep, smoothstep(-10.0, -60.0, vW.z));
        c += vec3(1.0) * smoothstep(1.15, 1.45, w) * 0.35;
        c = mix(c, uHor, smoothstep(90.0, 320.0, length(vW - cameraPosition)));
        gl_FragColor = vec4(c, 0.94);
      }`
  }));
  water.rotation.x = -Math.PI / 2; water.position.set(seaX, -0.55, -105);
  scene.add(water);

  /* --- the line: ballast, sleepers, rails, telegraph poles --- */
  {
    const n = pts.length - 1, tan = [];
    for (let k = 0; k <= n; k++) { const a = pts[(k - 1 + n) % n], b = pts[(k + 1) % n]; tan.push(new T.Vector3().subVectors(b, a).setY(0).normalize()); }
    const ribbon = (half, y, color, rough, metal, off = 0) => {
      const pos = [], idx = [];
      for (let k = 0; k <= n; k++) {
        const p = pts[k], t = tan[k], px = -t.z, pz = t.x;
        pos.push(p.x + px * (off - half), y, p.z + pz * (off - half), p.x + px * (off + half), y, p.z + pz * (off + half));
        if (k > 0) { const b = (k - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide }));
      m.receiveShadow = true; scene.add(m); return m;
    };
    ribbon(1.7, 0.06, '#b9a585', 1, 0);
    ribbon(0.07, 0.32, '#d4d8de', 0.35, 0.6, -0.62);
    ribbon(0.07, 0.32, '#d4d8de', 0.35, 0.6, 0.62);
    const sleepers = curve.getSpacedPoints(Math.round(L / 0.9));
    const sl = new T.InstancedMesh(new T.BoxGeometry(0.42, 0.16, 2.3), std('#6e4c36'), sleepers.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s1 = new T.Vector3(1, 1, 1), v = new T.Vector3();
    sleepers.forEach((p, i) => {
      const t = curve.getTangentAt(i / (sleepers.length - 1));
      e.set(0, -Math.atan2(t.z, t.x), 0); q.setFromEuler(e);
      m4.compose(v.set(p.x, 0.16, p.z), q, s1); sl.setMatrixAt(i, m4);
    });
    sl.receiveShadow = true; scene.add(sl);
    // telegraph poles on the far side of the front line, with sagging wires
    const poleXs = []; for (let x = -30; x <= 410; x += 14) if (Math.abs(((x % SP) + SP) % SP - 0) > 8 && Math.abs(((x % SP) + SP) % SP - SP) > 8) poleXs.push(x);
    const poleM = std('#6b5040');
    const polesI = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.13, 5.6, 6), poleM, poleXs.length);
    const armsI = new T.InstancedMesh(new T.BoxGeometry(0.12, 0.12, 1.4), poleM, poleXs.length);
    const wire = [];
    poleXs.forEach((x, i) => {
      const z = zf(x) - 4.2;
      m4.makeTranslation(x, 2.8, z); polesI.setMatrixAt(i, m4);
      m4.makeTranslation(x, 5.2, z); armsI.setMatrixAt(i, m4);
      if (i > 0) {
        const x0 = poleXs[i - 1], z0 = zf(x0) - 4.2;
        if (x - x0 < 20) for (const off of [-0.55, 0.55]) for (let k = 0; k < 8; k++) {
          const a = k / 8, b = (k + 1) / 8, sag = u => -1.1 * 4 * u * (1 - u);
          wire.push(x0 + (x - x0) * a, 5.3 + sag(a), z0 + (z - z0) * a + off, x0 + (x - x0) * b, 5.3 + sag(b), z0 + (z - z0) * b + off);
        }
      }
    });
    polesI.castShadow = armsI.castShadow = true;
    scene.add(polesI, armsI);
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wire, 3));
    scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#3b332c', transparent: true, opacity: 0.55 })));
  }

  /* --- station name signs (駅名標), drawn on canvas --- */
  function signTexture(kanji, kana, rom, prev, next) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 400;
    const g = c.getContext('2d');
    const draw = () => {
      g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, 1024, 400);
      g.fillStyle = '#1c1a17'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 34px "Zen Kaku Gothic New", sans-serif'; g.fillText(kana.split('').join(' '), 512, 52);
      g.font = '900 150px "Zen Kaku Gothic New", sans-serif'; g.fillText(kanji, 512, 160);
      g.font = '700 46px "Zen Kaku Gothic New", sans-serif'; g.fillText(rom, 512, 262);
      g.fillStyle = '#1f7a4a'; g.fillRect(0, 312, 1024, 88);
      g.fillStyle = '#ffffff'; g.font = '700 36px "Zen Kaku Gothic New", sans-serif';
      g.textAlign = 'left'; g.fillText(prev ? '← ' + prev : '', 30, 357);
      g.textAlign = 'right'; g.fillText(next ? next + ' →' : '', 994, 357);
    };
    draw();
    const tex = new T.CanvasTexture(c); tex.anisotropy = 4;
    if (document.fonts) document.fonts.ready.then(() => { draw(); tex.needsUpdate = true; });
    return tex;
  }
  const ST = [['出発', 'しゅっぱつ', 'Departure'], ['原点', 'げんてん', 'Origins'], ['本業', 'ほんぎょう', 'Day job'], ['工房', 'こうぼう', 'Workshop'], ['書斎', 'しょさい', 'Writing'], ['寄り道', 'よりみち', 'Detours'], ['終点', 'しゅうてん', 'Terminus']];

  /* --- stations: platform, canopy, sign, lanterns --- */
  const lampMats = [], signW = [], stInfo = [];    // signW: where each station's sign stands, for the driver's glance; stInfo: for life.js
  function station(i) {
    const x = i * SP, z = zf(x), a = -Math.atan(dzf(x));
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = a;
    const len = i === N - 1 ? 22 : 18;
    const SB = Batch();
    SB.add(new T.BoxGeometry(len, 0.9, 3), '#d8cfbd', 0, 0.45, -3.1);
    SB.add(new T.BoxGeometry(len, 0.04, 0.35), '#e9c43a', 0, 0.92, -1.85);
    for (let k = -1; k <= 1; k += 2) SB.add(new T.BoxGeometry(0.22, 3.2, 0.22), '#3c4c46', k * len * 0.3, 2.5, -3.6);
    SB.add(new T.BoxGeometry(len * 0.8, 0.18, 2.6), i % 2 ? '#3f6a57' : '#b5452f', 0, 4.15, -3.2, 0.08);
    const s = ST[i];
    // the station's name board beside the driver's car (a group of its own: while you walk the coaches it stands by the cab instead)
    const signMap = signTexture(s[0], s[1], s[2], ST[(i + N - 1) % N][2], ST[(i + 1) % N][2]);
    const signG = new T.Group(), sign = new T.Mesh(new T.PlaneGeometry(4.4, 1.72), new T.MeshBasicMaterial({ map: signMap }));
    sign.position.set(len * 0.2, 2.2, -2.2); signG.add(sign); g.add(signG);
    signW.push(sign.getWorldPosition(new T.Vector3()));
    const FB = Batch();
    FB.add(new T.BoxGeometry(4.6, 1.9, 0.12), '#2f3a37', len * 0.2, 2.2, -2.29);
    for (let k = -1; k <= 1; k += 2) FB.add(new T.BoxGeometry(0.12, 1.4, 0.12), '#2f3a37', len * 0.2 + k * 1.9, 0.9, -2.3);
    signG.add(FB.mesh());
    g.add(SB.mesh());
    const lm = new T.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb050', emissiveIntensity: 0 }); lampMats.push(lm);
    const LB = Batch();
    for (let k = -1; k <= 1; k += 2) LB.add(new T.CylinderGeometry(0.22, 0.22, 0.5, 8), '#ffffff', k * len * 0.3, 3.6, -3.3);
    lm.vertexColors = true; g.add(LB.mesh(lm, false));
    // a bench and a flower box (life.js replaces these with each station's own furniture)
    const EB = Batch();
    EB.add(new T.BoxGeometry(1.8, 0.12, 0.5), '#8a5a3a', -len * 0.2, 1.4, -3.9);
    EB.add(new T.BoxGeometry(1.6, 0.4, 0.5), '#7a5a3c', len * 0.42, 1.1, -4.2);
    EB.add(new T.IcosahedronGeometry(0.42, 0), i % 2 ? '#e8708a' : '#f0b13a', len * 0.42, 1.45, -4.2, 0, 0, 0, 1.8, 0.7, 0.6);
    const extras = EB.mesh(); g.add(extras);
    scene.add(g);
    stInfo.push({ x, z, a, len, extras: [extras], signG, signMap, signX: len * 0.2 });
  }
  for (let i = 0; i < N; i++) station(i);

  /* --- trees and sakura --- */
  const treeSpots = [], sakuraSpots = [];
  for (let i = 0; i < (mobile ? 520 : 820); i++) {
    const x = X0 + rand() * (X1 - X0), z = -110 + rand() * 230;
    const d = lineDist(x, z);
    if (d < 7 || seaW(x, z) > 0.05 || (Math.abs(x - cityX) < 40 && z < zf(x))) continue;
    if (z > zf(x) + 20 && z < RZ + 55 && Math.abs(z - RZ) > 5) continue;      // keep the camera's view clear
    const y = height(x, z); if (y > 13) continue;
    (Math.abs(x - fujiX) < 45 && z < 30 && rand() < 0.6 ? sakuraSpots : treeSpots).push([x, y, z, 0.7 + rand() * 0.8]);
  }
  {
    const mk = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, n)); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
    const trunks = mk(new T.CylinderGeometry(0.12, 0.18, 1, 5), std('#7a5a3c'), treeSpots.length + sakuraSpots.length);
    const cones = mk(new T.ConeGeometry(1, 2.6, 6), std('#ffffff'), treeSpots.length);
    const balls = mk(new T.IcosahedronGeometry(1.1, 0), std('#ffffff'), sakuraSpots.length);
    const m4 = new T.Matrix4(), col = new T.Color();
    let k = 0;
    treeSpots.forEach(([x, y, z, s], i) => {
      m4.makeScale(s, s * 1.2, s); m4.setPosition(x, y + 0.6 * s, z); trunks.setMatrixAt(k++, m4);
      m4.makeScale(s, s, s); m4.setPosition(x, y + 2.1 * s, z); cones.setMatrixAt(i, m4);
      cones.setColorAt(i, col.set(['#5e8a4a', '#78a05a', '#4f7a43', '#8aa85e'][i % 4]));
    });
    sakuraSpots.forEach(([x, y, z, s], i) => {
      m4.makeScale(s, s * 1.4, s); m4.setPosition(x, y + 0.7 * s, z); trunks.setMatrixAt(k++, m4);
      m4.makeScale(s * 1.2, s, s * 1.2); m4.setPosition(x, y + 2 * s, z); balls.setMatrixAt(i, m4);
      balls.setColorAt(i, col.set(i % 2 ? '#f4b6c6' : '#f8d2dc'));
    });
  }
  const box = (w, h, d, c, x, y, z, ry = 0) => { const m = shadowy(new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'string' ? std(c) : c)); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };

  /* --- Departure: a little town --- */
  { const HB = Batch();
    [[-14, -12, '#efe3cb', '#a8432f'], [-7, -17, '#f6ecd8', '#3f6a57'], [8, -13, '#eadbbf', '#a8432f'], [15, -18, '#f3e9d5', '#46536b'], [23, -12, '#ecdfc6', '#3f6a57'], [-22, -16, '#f1e4cc', '#46536b']].forEach(([dx, dz, wall, roofC]) => {
      const x = dx, z = zf(x) + dz, y = height(x, z);
      HB.add(new T.BoxGeometry(4, 3, 4), wall, x, y + 1.5, z);
      HB.add(new T.ConeGeometry(3.4, 2, 4), roofC, x, y + 4, z, 0, Math.PI / 4);
    });
    scene.add(HB.mesh()); }

  /* --- Origins: campus with a clock tower --- */
  {
    const x = SP + 6, z = zf(x) - 20, y = height(x, z), CB = Batch();
    CB.add(new T.BoxGeometry(16, 6, 7), '#c06d50', x, y + 3, z);
    CB.add(new T.BoxGeometry(4, 14, 4), '#b5604a', x, y + 7, z + 0.5);
    CB.add(new T.CircleGeometry(1.3, 24), '#fbf6ea', x, y + 11.5, z + 2.55);
    CB.add(new T.BoxGeometry(0.12, 1, 0.05), '#222222', x, y + 11.8, z + 2.6);
    CB.add(new T.ConeGeometry(3.2, 3, 4), '#3f6a57', x, y + 15.5, z + 0.5, 0, Math.PI / 4);
    CB.add(new T.BoxGeometry(10, 4, 6), '#cc8366', x - 14, y + 2, z + 3);
    scene.add(CB.mesh());
  }

  /* --- Day job: towers with lit windows --- */
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 10) { if (rand() < 0.55) { g.fillStyle = rand() < 0.8 ? '#ffd58a' : '#bfe6ff'; g.fillRect(x, y, 6, 6); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; return t;
  })();
  // all the towers in one mesh: each keeps its own colour (per vertex) and its own window repeat (in its UVs)
  const towerMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, flatShading: true, emissive: '#ffc070', emissiveMap: winTex, emissiveIntensity: 0 });
  const towerMats = [towerMat], TWB = Batch(), RFB = Batch();
  const towerCols = ['#e2d6c0', '#a9c0d2', '#d2bea2', '#8aa2b6', '#ece4d3'];
  for (let i = 0; i < 34; i++) {
    const x = cityX - 26 + rand() * 60, z = zf(x) - 16 - rand() * 34;
    const h = 6 + Math.pow(rand(), 1.4) * 24 * smooth(40, 8, Math.abs(x - cityX - 4) + Math.abs(z - zf(x) + 25) * 0.3);
    const w = 3 + rand() * 4, d = 3 + rand() * 4;
    TWB.add(new T.BoxGeometry(w, h, d), towerCols[i % 5], x, h / 2, z, 0, 0, 0, 1, 1, 1, [Math.max(1, w / 4), Math.max(1, h / 8)]);
    if (h > 14) RFB.add(new T.BoxGeometry(w * 0.5, 1.2, d * 0.5), '#7e8a92', x, h + 0.6, z);
  }
  const bigX = cityX + 6, bigZ = zf(cityX + 6) - 26;
  TWB.add(new T.BoxGeometry(5, 36, 5), '#9cb6ca', bigX, 18, bigZ, 0, 0, 0, 1, 1, 1, [1.2, 4.5]); RFB.add(new T.BoxGeometry(0.3, 8, 0.3), '#888888', bigX, 40, bigZ);
  scene.add(TWB.mesh(towerMat), RFB.mesh());
  const beacon = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), new T.MeshBasicMaterial({ color: '#ff3b2a' }));
  beacon.position.set(bigX, 44.2, bigZ); scene.add(beacon);

  /* --- Writing: lighthouse, paper boats, paper planes --- */
  {
    const x = seaX + 12, z = zf(x) - 30;
    const LB = Batch();
    LB.add(new T.DodecahedronGeometry(5, 0), '#8c8276', x, -1.5, z, 0, 0, 0, 1.3, 0.6, 1);
    for (let k = 0; k < 5; k++) LB.add(new T.CylinderGeometry(1.25 - k * 0.12, 1.37 - k * 0.12, 2.2, 14), k % 2 ? '#c0392b' : '#f6f1e6', x, 1.6 + k * 2.2, z);
    const lampM = new T.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd36b', emissiveIntensity: 1 }); lampMats.push(lampM);
    const lamp = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 1.2, 10), lampM); lamp.position.set(x, 12.6, z); scene.add(lamp);
    LB.add(new T.ConeGeometry(1.1, 1.2, 10), '#2f3a37', x, 13.8, z);
    scene.add(LB.mesh());
  }
  const paperM = new T.MeshStandardMaterial({ color: '#fbf7ec', side: T.DoubleSide, flatShading: true });
  const triGeo = arr => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
  const boatG = triGeo([-1, 0, 0, 1, 0, 0, 0, 0.9, 0, -1, 0, 0, 0, -0.35, 0.35, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, -0.35, -0.35]);
  const boats = [[seaX - 8, -22], [seaX + 2, -40], [seaX - 18, -48]].map(([x, dz]) => { const b = new T.Mesh(boatG, paperM); b.position.set(x, -0.2, zf(x) + dz); b.scale.setScalar(1.4); b.castShadow = true; scene.add(b); return b; });
  const planeG = triGeo([0, 0, -1.2, 0, 0, 1, -0.9, 0.05, 0.8, 0, 0, -1.2, 0.9, 0.05, 0.8, 0, 0, 1, 0, 0, -1.2, 0, -0.35, 0.8, 0, 0, 1]);
  const planes = [0, 1, 2].map(k => { const p = new T.Mesh(planeG, paperM); p.castShadow = true; p.userData.k = k; scene.add(p); return p; });

  /* --- Detours: Fuji and a torii --- */
  {
    const fz = -120;
    const FB = Batch();
    FB.add(new T.ConeGeometry(52, 44, 11, 3, true), '#7f88b6', fujiX, 20, fz);
    FB.add(new T.ConeGeometry(17, 14.4, 11, 1, true), '#f6f3f2', fujiX, 35.2, fz + 0.4);
    scene.add(FB.mesh());
    const x = fujiX - 10, z = zf(x) - 9, y = height(x, z), red = '#d1442d', TB = Batch();
    TB.add(new T.BoxGeometry(0.7, 7, 0.7), red, x - 2.6, y + 3.5, z); TB.add(new T.BoxGeometry(0.7, 7, 0.7), red, x + 2.6, y + 3.5, z);
    TB.add(new T.BoxGeometry(8, 0.6, 0.9), red, x, y + 5.6, z); TB.add(new T.BoxGeometry(8.8, 0.7, 1), '#2b2522', x, y + 7.2, z); TB.add(new T.BoxGeometry(0.5, 1.4, 0.6), red, x, y + 6.3, z);
    scene.add(TB.mesh());
  }

  /* --- images: project billboards at the Workshop, photo prints at Detours --- */
  const loader = new T.TextureLoader();
  const loadTex = src => { const t = loader.load(src); t.anisotropy = 4; return t; };
  [['img/lightbend.jpg', 2], ['img/uploadsaathi.jpg', 11], ['img/looseleaf.jpg', 20], ['img/crackjlpt.jpg', 29]].forEach(([src, dx], i) => {
    const x = 3 * SP + dx, z = zf(x) - 10.5 - (i % 2) * 2.5, g = new T.Group();
    g.position.set(x, height(x, z), z); g.rotation.y = -0.05 - i * 0.07;
    const BB = Batch();
    BB.add(new T.BoxGeometry(7.4, 4.4, 0.3), '#2c2724', 0, 5.2, 0);
    for (let k = -1; k <= 1; k += 2) BB.add(new T.BoxGeometry(0.25, 3.2, 0.25), '#2c2724', k * 2.6, 1.6, 0);
    g.add(BB.mesh());
    const pic = new T.Mesh(new T.PlaneGeometry(7, 3.94), new T.MeshBasicMaterial({ map: loadTex(src) })); pic.position.set(0, 5.2, 0.16); g.add(pic);
    const lampB = new T.Mesh(new T.BoxGeometry(5, 0.15, 0.4), new T.MeshStandardMaterial({ color: '#333', emissive: '#ffd98a', emissiveIntensity: 0 })); lampB.position.set(0, 7.55, 0.3); g.add(lampB); lampMats.push(lampB.material);
    scene.add(g);
  });
  const prints = [];
  [['img/kyoto.jpg', 16 / 9], ['img/shrine.jpg', 1], ['img/kanazawa.jpg', 16 / 9]].forEach(([src, ar], i) => {
    const g = new T.Group(), h = 3.1, w = h * ar;
    const frame = shadowy(new T.Mesh(new T.BoxGeometry(w + 0.5, h + 1.1, 0.08), std('#fbf8f2', { flatShading: false }))); frame.position.y = -0.25; g.add(frame);
    const pic = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: loadTex(src) })); pic.position.z = 0.05; g.add(pic);
    const x = fujiX - 4 + i * 6.8, z = zf(x) - 6.5;
    g.position.set(x, 6 + (i % 2) * 1.6, z); g.userData = { y: g.position.y, k: i };
    scene.add(g); prints.push(g);
  });

  /* --- the black hole over the Workshop (a nod to Lightbend) --- */
  const bhU = { uTime: { value: 0 }, uA: { value: 0 } };
  const bh = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShaderMaterial({
    uniforms: bhU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime, uA;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 q = (vUv - 0.5) * 7.0; float r = length(q);
        vec2 qd = vec2(q.x, q.y / 0.24); float rd = length(qd); float ang = atan(qd.y, qd.x);
        float streak = 0.6 + 0.4 * vn(vec2(ang * 3.0 + uTime * 0.6, rd * 3.0));
        float disk = smoothstep(1.15, 1.5, rd) * smoothstep(3.3, 1.7, rd) * streak * (1.0 + 0.7 * cos(ang));
        vec3 hot = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.95, 0.82), smoothstep(2.5, 1.3, rd));
        float ring = exp(-pow((r - 1.1) * 7.0, 2.0)) * 1.3;
        float arch = exp(-pow((r - 1.45) * 3.0, 2.0)) * smoothstep(0.0, 0.9, abs(q.y) / max(r, 0.001));
        float shadow = smoothstep(1.03, 0.97, r);
        float front = step(q.y, 0.0);
        vec3 c = hot * (arch + ring) * (1.0 - shadow) + hot * disk * mix(1.0 - shadow, 1.0, front) * 1.2;
        float a = clamp(max(shadow, max(disk, arch + ring) * 1.1) + exp(-r * 0.9) * 0.15, 0.0, 1.0);
        c += vec3(1.0, 0.6, 0.35) * exp(-r * 0.9) * 0.2;
        gl_FragColor = vec4(c, a * uA);
      }`
  }));
  bh.position.set(3 * SP + 30, 15, zf(3 * SP) - 62);
  scene.add(bh);

  /* --- clouds, hot air balloons, birds --- */
  // all thirty clouds are one mesh; each frame only their x positions move
  const cloudX = [], cloudV = [];
  const clouds = (() => {
    const CB = Batch(), spans = [];
    for (let i = 0; i < 30; i++) {
      const x = X0 + rand() * (X1 - X0), z = -45 - rand() * 90, y = 24 + rand() * 18, a = [];
      for (let k = 0; k < 4; k++) a.push([k * 2.4 - 3.6 + rand(), rand() * 1.2, rand() * 1.5, 1.6 + rand() * 1.8]);
      cloudX.push(x); cloudV.push(0.3 + rand() * 0.5);
      a.forEach(([bx, by, bz, sc]) => { const before = CB.count(); CB.add(new T.IcosahedronGeometry(1, 0), '#ffffff', bx, y + by, z + bz, 0, 0, 0, sc, sc, sc); spans.push([i, before, CB.count()]); });
    }
    const m = CB.mesh(std('#ffffff', { roughness: 1 }), false), P = m.geometry.attributes.position;
    const owner = new Uint8Array(P.count), base = new Float32Array(P.count);
    spans.forEach(([i, a, b]) => { for (let k = a; k < b; k++) { owner[k] = i; base[k] = P.getX(k); } });
    m.userData = { P, owner, base }; m.frustumCulled = false; P.setUsage(T.DynamicDrawUsage);
    return m;
  })();
  scene.add(clouds);
  const balloons = [[70, 22, -40, '#cf3f28'], [205, 26, -50, '#2b4f8e'], [330, 20, -30, '#e9b23a']].map(([x, y, z, c]) => {
    const g = new T.Group(), BB = Batch();
    BB.add(new T.SphereGeometry(2.6, 12, 10), c, 0, 0, 0, 0, 0, 0, 1, 1.15, 1);
    BB.add(new T.SphereGeometry(2.62, 12, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), '#f6eedb', 0, 0, 0, 0, 0, 0, 1, 1.15, 1);
    BB.add(new T.BoxGeometry(0.9, 0.7, 0.9), '#8a5a3a', 0, -3.9, 0);
    const bm = BB.mesh(); bm.receiveShadow = false; g.add(bm);
    g.position.set(x, y, z); g.userData = { y, x }; scene.add(g); return g;
  });
  const birdG = triGeo([0, 0, 0, -0.9, 0.25, -0.2, -0.2, 0, 0.25, 0, 0, 0, 0.9, 0.25, -0.2, 0.2, 0, 0.25]);
  const birdPos = birdG.attributes.position;
  const birdM = new T.MeshBasicMaterial({ color: '#3b3530', side: T.DoubleSide });
  const birdBase = birdG.attributes.position.array;
  const birds = (() => { const g = new T.BufferGeometry(), a = new Float32Array(9 * 18); g.setAttribute('position', new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage));
    const m = new T.Mesh(g, birdM); m.frustumCulled = false; scene.add(m); return m; })();

  /* --- the train: a cream and vermilion streamliner with two coaches --- */
  const train = [], wheels = [];
  const trainMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, flatShading: false }), lampBasic = new T.MeshBasicMaterial({ vertexColors: true });
  const winMat = new T.MeshStandardMaterial({ color: '#2a3540', roughness: 0.25, metalness: 0.3, emissive: '#ffcf7a', emissiveIntensity: 0 });
  function car(kind) {
    // each car is three meshes: the painted body, its glass, and its lamps
    const g = new T.Group(), Lc = 5.2, PB = Batch(), GB = Batch(), KB = Batch();
    const CR = '#f6eedb', VM = '#c8432c', DK = '#2b2f33';
    PB.add(new T.BoxGeometry(Lc, 1.7, 1.9), CR, 0, 1.55, 0);
    PB.add(new T.BoxGeometry(Lc, 0.32, 1.7), DK, 0, 2.55, 0);
    PB.add(new T.BoxGeometry(Lc + 0.02, 0.36, 1.94), VM, 0, 1.0, 0);
    GB.add(new T.BoxGeometry(Lc * 0.86, 0.5, 1.95), '#ffffff', 0, 1.85, 0);
    PB.add(new T.BoxGeometry(Lc - 0.4, 0.4, 1.6), DK, 0, 0.55, 0);
    for (let k = -1; k <= 1; k += 2) for (let s = -1; s <= 1; s += 2) PB.add(new T.CylinderGeometry(0.34, 0.34, 0.2, 14), DK, k * 1.7, 0.5, s * 0.78, Math.PI / 2);
    if (kind === 'loco') {
      PB.add(new T.SphereGeometry(1, 22, 14, 0, Math.PI), CR, Lc / 2, 1.55, 0, 0, Math.PI / 2, 0, 0.96, 0.95, 1.5);
      PB.add(new T.SphereGeometry(1, 22, 8, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.2), VM, Lc / 2, 1.55, 0, 0, Math.PI / 2, 0, 0.98, 0.97, 1.52);
      KB.add(new T.SphereGeometry(0.18, 10, 8), '#fff4cf', Lc / 2 + 1.45, 1.75, 0);
      PB.add(new T.CylinderGeometry(0.22, 0.3, 0.7, 10), DK, Lc / 2 - 0.4, 2.95, 0);
      GB.add(new T.BoxGeometry(0.5, 0.45, 1.5), '#ffffff', Lc / 2 + 0.6, 2.0, 0, 0, 0, -0.6);
    }
    // side doorways (dark recesses); the leaves themselves are one instanced mesh for the whole train
    const dx = kind === 'loco' ? [-1.6] : [1.3, -1.3];
    dx.forEach(x => { for (const s of [-1, 1]) PB.add(new T.BoxGeometry(0.86, 1.47, 0.02), '#1d2024', x, 1.47, s * 0.952); });
    g.userData.doors = dx;
    if (kind === 'tail') for (let s = -1; s <= 1; s += 2) KB.add(new T.SphereGeometry(0.13, 8, 6), '#ff3b2a', -Lc / 2 - 0.05, 1.2, s * 0.6);
    g.add(PB.mesh(trainMat), GB.mesh(winMat, false));
    if (KB.count()) g.add(KB.mesh(lampBasic, false));
    scene.add(g); return g;
  }
  train.push(car('loco'), car(''), car('tail'));
  // door leaves: two per doorway, both sides; the platform side (the car's -z) slides open at stations
  const leafSlots = [];
  train.forEach((g, k) => g.userData.doors.forEach(x => { for (const s of [-1, 1]) for (const e of [-1, 1]) leafSlots.push({ k, x, s, e }); }));
  const trainLeaves = new T.InstancedMesh(new T.BoxGeometry(0.42, 1.45, 0.03), new T.MeshStandardMaterial({ color: '#ece2cc', roughness: 0.5 }), leafSlots.length);
  trainLeaves.frustumCulled = false; trainLeaves.castShadow = true; scene.add(trainLeaves);
  let outDoor = 0;
  const _lm = new T.Matrix4(), _lp = new T.Vector3(), _lq = new T.Quaternion(), _ls = new T.Vector3(1, 1, 1);
  function placeLeaves() {
    trainLeaves.visible = train[0].visible;
    if (!trainLeaves.visible) return;
    leafSlots.forEach((l, n) => {
      const g = train[l.k], slide = l.s < 0 ? outDoor * 0.41 : 0;
      _lm.compose(_lp.set(l.x + l.e * (0.215 + slide), 1.47, l.s * 0.968), _lq, _ls).premultiply(g.matrix);
      trainLeaves.setMatrixAt(n, _lm);
    });
    trainLeaves.instanceMatrix.needsUpdate = true;
  }
  const puffs = [], puffG = new T.IcosahedronGeometry(0.5, 1);
  for (let i = 0; i < 14; i++) { const m = new T.Mesh(puffG, new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, roughness: 1, depthWrite: false })); m.userData.t = i / 14; scene.add(m); puffs.push(m); }

  /* --- sakura petals at Detours --- */
  const petalN = 260, pPos = new Float32Array(petalN * 3), pSeed = new Float32Array(petalN);
  for (let i = 0; i < petalN; i++) { pPos[i * 3] = fujiX - 30 + rand() * 60; pPos[i * 3 + 1] = rand() * 14; pPos[i * 3 + 2] = zf(fujiX) - 18 + rand() * 30; pSeed[i] = rand() * 100; }
  const pGeo = new T.BufferGeometry(); pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pGeo.setAttribute('aS', new T.BufferAttribute(pSeed, 1));
  const petU = { uTime: { value: 0 }, uA: { value: 0 }, uPR: { value: dpr } };
  const petals = new T.Points(pGeo, new T.ShaderMaterial({
    uniforms: petU, transparent: true, depthWrite: false,
    vertexShader: `attribute float aS; uniform float uTime, uPR; varying float vS;
      void main(){ vec3 p = position; float t = uTime * 0.6 + aS;
        p.y = mod(p.y - uTime * 0.9 - aS, 14.0); p.x += sin(t) * 1.5; p.z += cos(t * 0.7) * 1.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(90.0 / -mv.z, 1.5, 9.0) * uPR; vS = aS; }`,
    fragmentShader: `uniform float uA; varying float vS;
      void main(){ vec2 d = gl_PointCoord - 0.5; float e = length(vec2(d.x * 1.6, d.y)); if (e > 0.5) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.82), vec3(1.0, 0.88, 0.92), fract(vS)), uA * smoothstep(0.5, 0.25, e)); }`
  }));
  petals.frustumCulled = false;
  scene.add(petals);

  /* --- the driver's view: a cab of its own, drawn over the world from the same eye --- */
  const cabScene = new T.Scene(), cabCam = new T.PerspectiveCamera(50, 1, 0.05, 10), cabRoot = new T.Group();
  cabScene.add(cabRoot);
  const cabHemi = new T.HemisphereLight(0xffffff, 0x3a3128, 0.8), cabSun = new T.DirectionalLight(0xffffff, 0.6), cabLamp = new T.PointLight('#ffcf8a', 0, 3);
  cabSun.position.set(0.4, 1, 0.5); cabLamp.position.set(0, 0.5, -0.6);
  cabScene.add(cabHemi, cabSun, cabLamp);
  const headL = new T.SpotLight('#fff0c8', 0, 90, 0.4, 0.6, 1);   // the headlamp on the line ahead, at dusk and night
  scene.add(headL, headL.target);
  const cm = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o));
  const mWall = cm('#8db3a1'), mTrim = cm('#f1e8d2'), mRubber = cm('#23211f', { roughness: 0.9 }), mDashF = cm('#456457'), mDashT = cm('#2c3934', { roughness: 0.95 });
  const mBrass = cm('#c79c46', { metalness: 0.75, roughness: 0.32 }), mBlack = cm('#1c1b1a', { roughness: 0.35 }), mChrome = cm('#d8dcdf', { metalness: 0.9, roughness: 0.22 });
  const mRed = cm('#c8432c', { roughness: 0.6 }), mGold = cm('#e4b84c', { metalness: 0.6, roughness: 0.38 }), mNeedle = cm('#c8432c', { roughness: 0.4 });
  const mLampC = cm('#fff3d6', { emissive: '#ffcf86', emissiveIntensity: 0 });
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g);
    const t = new T.CanvasTexture(c); t.anisotropy = 4;
    if (document.fonts) document.fonts.ready.then(() => { g.clearRect(0, 0, w, h); draw(g); t.needsUpdate = true; });
    return t;
  }
  const dialFace = (g, label) => {
    g.fillStyle = '#f4ecd6'; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
    g.strokeStyle = g.fillStyle = '#1c1a17'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 16px "Zen Kaku Gothic New", sans-serif'; g.fillText(label, 128, 210);
  };
  const speedTex = canvasTex(256, 256, g => {
    dialFace(g, 'km/h  速度');
    g.strokeStyle = '#c8432c'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 110, (135 + 100 / 120 * 270) * Math.PI / 180, (135 + 270) * Math.PI / 180); g.stroke();
    g.strokeStyle = '#1c1a17';
    for (let v = 0; v <= 120; v += 5) {
      const a = (135 + v / 120 * 270) * Math.PI / 180, big = v % 20 === 0, r0 = big ? 94 : 104;
      g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * 117, 128 + Math.sin(a) * 117); g.stroke();
      if (big) { g.font = '600 21px "IBM Plex Sans", sans-serif'; g.fillText(v, 128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74); }
    }
  });
  const clockTex = canvasTex(256, 256, g => {
    dialFace(g, '時計');
    for (let k = 0; k < 60; k++) {
      const a = k / 60 * Math.PI * 2, big = k % 5 === 0, r0 = big ? 100 : 110;
      g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.stroke();
    }
    g.font = '600 22px "IBM Plex Sans", sans-serif';
    for (let h = 1; h <= 12; h++) { const a = (h / 12 * 360 - 90) * Math.PI / 180; g.fillText(h, 128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80); }
  });
  const plateTex = canvasTex(512, 128, g => {
    g.fillStyle = '#c79c46'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#7a5a22'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
    g.fillStyle = '#3b2a10'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 40px "Zen Kaku Gothic New", sans-serif'; g.fillText('アディティヤ線  1001', 256, 50);
    g.font = '700 22px "IBM Plex Sans", sans-serif'; g.fillText('ADITYA LINE · DRIVER', 256, 94);
  });
  const glassTex = canvasTex(256, 256, g => {
    const gr = g.createLinearGradient(0, 256, 256, 0);
    gr.addColorStop(0.28, 'rgba(255,255,255,0)'); gr.addColorStop(0.36, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.42, 'rgba(255,255,255,0)');
    gr.addColorStop(0.47, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.53, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
  const mSpeed = cm('#ffffff', { map: speedTex, emissive: '#ffffff', emissiveMap: speedTex, emissiveIntensity: 0.1 });
  const mClock = cm('#ffffff', { map: clockTex, emissive: '#ffffff', emissiveMap: clockTex, emissiveIntensity: 0.1 });
  const mPlate = cm('#ffffff', { map: plateTex, metalness: 0.4, roughness: 0.4 });
  const mGlass = new T.MeshBasicMaterial({ map: glassTex, transparent: true, opacity: 0.05, depthWrite: false });

  // A point in the cab's own space (the eye at the origin) that shows at screen spot (nx, ny), d units ahead.
  const P = (nx, ny, d) => { const v = new T.Vector3(nx, ny, 0.5).applyMatrix4(cabCam.projectionMatrixInverse); return v.multiplyScalar(-d / v.z); };
  const cabParts = new T.Group(); cabRoot.add(cabParts);
  const cabBits = {};
  function rrect(s, x0, y0, x1, y1, r) {             // a rounded rectangle path, as a Shape or a hole
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
  }
  function slab(shape, depth, z, mat) { const m = new T.Mesh(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 }), mat); m.position.z = z; cabParts.add(m); return m; }
  function layoutCab() {
    cabParts.children.slice().forEach(o => { cabParts.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); });
    const D = 1, hh = P(0, 1, D).y - P(0, 0, D).y;           // half the screen's height, measured 1 unit ahead
    const dashTop = portrait ? -0.46 : -0.52, wb = dashTop + 0.07, wt = portrait ? 0.84 : 0.8;
    const a = P(-0.965, wb, D), b = P(0.965, wt, D), r = 0.16 * hh, far = 6 * hh * Math.max(1, camera.aspect);
    // the bulkhead with the windscreen cut out of it, the rubber seal and a cream trim round the glass
    const wall = rrect(new T.Shape(), -far, -far, far, far, 0); wall.holes.push(rrect(new T.Path(), a.x, a.y, b.x, b.y, r));
    slab(wall, 0.06, -D - 0.06, mWall);
    const t = 0.03 * hh, s = 0.012 * hh;
    const trim = rrect(new T.Shape(), a.x - t, a.y - t, b.x + t, b.y + t, r + t); trim.holes.push(rrect(new T.Path(), a.x, a.y, b.x, b.y, r));
    slab(trim, 0.004, -D, mTrim);
    const seal = rrect(new T.Shape(), a.x, a.y, b.x, b.y, r); seal.holes.push(rrect(new T.Path(), a.x + s, a.y + s, b.x - s, b.y - s, r - s));
    slab(seal, 0.02, -D - 0.04, mRubber);
    const glass = new T.Mesh(new T.ShapeGeometry(rrect(new T.Shape(), a.x, a.y, b.x, b.y, r)), mGlass); glass.position.z = -D - 0.03; cabParts.add(glass);
    // the dashboard: a slab across the bottom, its dark top running back under the glass
    const Df = 0.82, top = P(0, dashTop, Df).y, bot = -3 * hh;
    const dash = new T.Mesh(new T.BoxGeometry(2 * far, top - bot, 0.36), [mDashF, mDashF, mDashT, mDashF, mDashF, mDashF]);
    dash.position.set(0, (top + bot) / 2, -Df - 0.18); cabParts.add(dash);
    const lip = new T.Mesh(new T.CylinderGeometry(0.011 * hh, 0.011 * hh, 2 * far, 8), mChrome); lip.rotation.z = Math.PI / 2; lip.position.set(0, top, -Df); cabParts.add(lip);
    // the gauges: speed and a clock that keeps the visitor's own time, with a brass plate between
    const gcx = portrait ? 0.08 : Math.min(0.72, vpx + 0.04), gy = dashTop - (dashTop + 1) * 0.44;
    const c0 = P(gcx, gy, Df), R = Math.min(0.2 * (top - P(0, -1, Df).y), 0.16 * hh * Math.min(1, camera.aspect * 1.2));
    const gauge = (x, mat) => {
      const g = new T.Group(); g.position.set(x, c0.y, -Df + 0.004);
      const face = new T.Mesh(new T.CircleGeometry(R, 40), mat); g.add(face);
      const bez = new T.Mesh(new T.TorusGeometry(R * 1.04, R * 0.09, 8, 40), mBrass); g.add(bez);
      const hub = new T.Mesh(new T.CircleGeometry(R * 0.09, 16), mBlack); hub.position.z = 0.003; g.add(hub);
      cabParts.add(g); return g;
    };
    const hand = (g, len, w, mat, z) => { const gm = new T.BoxGeometry(len, w, 0.002); gm.translate(len * 0.4, 0, 0); const m = new T.Mesh(gm, mat); m.position.z = z; g.add(m); return m; };
    const spd = gauge(c0.x - R * 1.35, mSpeed), clk = gauge(c0.x + R * 1.35, mClock);
    cabBits.needle = hand(spd, R * 0.92, R * 0.05, mNeedle, 0.002);
    cabBits.hourH = hand(clk, R * 0.55, R * 0.07, mBlack, 0.002); cabBits.minH = hand(clk, R * 0.82, R * 0.045, mBlack, 0.0025);
    const plate = new T.Mesh(new T.PlaneGeometry(R * 3.2, R * 0.8), mPlate); plate.position.set(c0.x - R * 4.9, c0.y + R * 0.15, -Df + 0.003); cabParts.add(plate);
    // the master controller lever on the dashboard top, leaning with the throttle
    const lv = new T.Group(); lv.position.set(c0.x + R * 4.3, top, -Df - 0.09);
    const base = new T.Mesh(new T.BoxGeometry(R * 1.3, R * 0.4, R * 1.1), mBlack); base.position.y = R * 0.2; lv.add(base);
    const arm = new T.Group(); arm.position.y = R * 0.4; lv.add(arm);
    const rod = new T.Mesh(new T.CylinderGeometry(R * 0.07, R * 0.07, R * 1.5, 10), mChrome); rod.position.y = R * 0.75; arm.add(rod);
    const knob = new T.Mesh(new T.SphereGeometry(R * 0.26, 16, 12), mBlack); knob.position.y = R * 1.55; arm.add(knob);
    cabParts.add(lv); cabBits.lever = arm;
    // a wiper at rest along the bottom of the glass
    const wp = P(Math.min(0.5, gcx - 0.1), wb + 0.035, D - 0.02), wl = 0.62 * hh;
    const wiper = new T.Group(); wiper.position.copy(wp); wiper.rotation.z = 0.07;
    const wArm = new T.Mesh(new T.BoxGeometry(wl, 0.012 * hh, 0.006), mBlack); wArm.position.x = wl / 2; wiper.add(wArm);
    const blade = new T.Mesh(new T.BoxGeometry(wl * 0.8, 0.02 * hh, 0.01), mRubber); blade.position.set(wl * 0.55, 0.012 * hh, -0.004); wiper.add(blade);
    const pivot = new T.Mesh(new T.CylinderGeometry(0.025 * hh, 0.025 * hh, 0.02, 12), mChrome); pivot.rotation.x = Math.PI / 2; wiper.add(pivot);
    cabParts.add(wiper);
    // a roof lamp, and an omamori charm hanging from the roof that swings with the train
    const rl = P(Math.min(0.6, vpx), wt + (1 - wt) * 0.55, 0.9);
    const lamp = new T.Mesh(new T.SphereGeometry(0.05 * hh, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mLampC); lamp.rotation.x = Math.PI; lamp.position.copy(rl); cabParts.add(lamp);
    const cp0 = P(portrait ? 0.45 : Math.min(0.86, vpx + 0.3), wt + 0.02, 0.9), sl = 0.22 * hh;
    const charm = new T.Group(); charm.position.copy(cp0);
    const str = new T.Mesh(new T.BoxGeometry(0.0035 * hh, sl, 0.0035 * hh), mGold); str.position.y = -sl / 2; charm.add(str);
    const pouch = new T.Mesh(new T.BoxGeometry(0.055 * hh, 0.08 * hh, 0.014 * hh), mRed); pouch.position.y = -sl - 0.04 * hh; charm.add(pouch);
    const knot = new T.Mesh(new T.SphereGeometry(0.012 * hh, 10, 8), mGold); knot.position.y = -sl + 0.002 * hh; charm.add(knot);
    cabParts.add(charm); cabBits.charm = charm;
  }

  /* --- resize, pointer --- */
  const anchor = new T.Vector3(), v3 = new T.Vector3(), sd = new T.Vector3(), look = new T.Vector3(), camPos = new T.Vector3(), lookS = new T.Vector3(), tg = new T.Vector3();
  let W = 0, H = 0, portrait = false;
  let cab = false, vpx = 0, vpy = 0;                 // driver's view on?  vp: where the line ahead meets the horizon (screen, -1 … 1)
  let walking = false, walk = null;                  // walking through the coaches?  walk: the coaches (walk.js)
  function computeVp() {
    if (portrait) { vpx = 0.1; vpy = 0.36; }
    else if (W <= 900) { vpx = 0; vpy = 0.3; }
    else {                                           // into the open part of the screen, beside the reading column
      const col = document.querySelector('.stop .col'), r = col ? col.getBoundingClientRect().right : W * 0.42;
      const fx = Math.min(0.5, Math.max(-0.7, 2 * r / W - 1));
      vpx = fx + (1 - fx) * 0.58; vpy = 0.05;
    }
  }
  function applyProj() {
    if (walking && walk) {                           // inside the coaches: a wider eye; on phones the view sits above the card
      camera.fov = portrait ? 74 : (W <= 900 ? 66 : 60);
      camera.updateProjectionMatrix();
      if (portrait) { camera.projectionMatrix.elements[9] = -0.28; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
      walk.setProjection(camera.projectionMatrix, camera.projectionMatrixInverse);
      return;
    }
    camera.fov = cab ? (portrait ? 68 : 52) : (portrait ? 55 : 40);
    camera.updateProjectionMatrix();
    if (!cab) return;
    const e = camera.projectionMatrix.elements; e[8] = -vpx; e[9] = -vpy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    cabCam.projectionMatrix.copy(camera.projectionMatrix); cabCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    layoutCab();
  }
  function resize() {
    W = innerWidth; H = innerHeight; portrait = W / H < 0.9;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; computeVp(); applyProj();
    measure();
  }
  addEventListener('resize', resize); resize();
  if (document.fonts) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.querySelector('main'));
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / W - 0.5; mouse.ty = e.clientY / H - 0.5; }, { passive: true });

  /* --- riding round the loop: going back to Departure from the far end goes forward --- */
  const ACC = 42;                                   // how fast the train can pick up speed (units per second, each second)
  let runV = 0;
  let trainS = Sx(progress()), lastS = trainS, dist = 0, prevT = performance.now(), joint = 0, wasMoving = false, still = 0, first = true;
  const dbg = location.search.includes('debug');
  let loopMode = false, lastP = progress(), pStill = 0;
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const idx = stops.findIndex(s => '#' + s.id === a.getAttribute('href'));
    if (idx >= 0 && idx <= 1 && sToP(trainS) > N - 1.6) { loopMode = true; pStill = 0; }
  });

  /* --- switching between the outside view and the driver's view, through a short tunnel --- */
  const viewBtn = document.getElementById('viewbtn'), tunnel = document.getElementById('tunnel');
  const fine = matchMedia('(pointer: fine)').matches;
  const EYE = -8.5;                                  // the driver's eye, along the line from the train's marker: stopped, the platform and its sign are just ahead
  const eye = new T.Vector3(), fLook = new T.Vector3(), fA = new T.Vector3(), fB = new T.Vector3(), cabE = new T.Euler(0, 0, 0, 'YXZ');
  // stopped at a station, the camera leans in to here (station-local: camera x, y, z, then where it looks)
  const LEANW = [-10.5, 11.3, 24, -6, 3, -9], LEANP = [0, 13.5, 27, 1.5, -4, -6];
  let lean2 = 0;
  let fSnap = true, lean = 0, glance = 0, hYaw = 0, hPitch = 0, jolt = 0, joltV = 0, swZ = 0, swZv = 0, swX = 0, swXv = 0, accS = 0, prevVel = 0, needle = 0;
  const uAt = s => (((s % L) + L) % L) / L;
  function setCab(on) {
    cab = on; first = true; fSnap = true;
    train.forEach(g => { g.visible = !on; }); puffs.forEach(m => { m.visible = !on; });
    applyProj();
    root.classList.toggle('in-cab', on);
    if (viewBtn) { viewBtn.setAttribute('aria-pressed', on); viewBtn.querySelector('span').textContent = on ? 'Outside view' : "Driver's view"; }
  }
  let switching = false;
  function toggleView() {
    if (switching) return;
    const to = !cab;
    if (viewBtn) viewBtn.classList.remove('new');
    try { localStorage.setItem('aditya-line-cab-seen', '1'); } catch (e) {}
    if (reduce || !tunnel) { setCab(to); return; }
    switching = true;
    if (soundOn()) whoosh();
    tunnel.style.setProperty('--vx', ((vpx + 1) / 2 * 100) + '%'); tunnel.style.setProperty('--vy', ((1 - vpy) / 2 * 100) + '%');
    tunnel.classList.add('shut');
    setTimeout(() => { setCab(to); tunnel.classList.remove('shut'); switching = false; }, 400);
  }
  if (viewBtn) {
    viewBtn.hidden = false;
    try { if (!localStorage.getItem('aditya-line-cab-seen')) viewBtn.classList.add('new'); } catch (e) {}
    viewBtn.addEventListener('click', toggleView);
    addEventListener('keydown', e => {
      if ((e.key === 'v' || e.key === 'V') && !walking && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) toggleView();
    });
  }
  function placeCar(g, s) {
    const u = (((s % L) + L) % L) / L;
    curve.getPointAt(u, v3); curve.getTangentAt(u, tg);
    g.position.set(v3.x, 0.12, v3.z); g.rotation.y = -Math.atan2(tg.z, tg.x);
  }

  /* --- walking through the coaches while the train runs on by itself --- */
  const walkBtn = document.getElementById('walkbtn'), doorsEl = document.getElementById('doors'), toast = document.getElementById('toast');
  const VW = 12;                                     // the train's easy pace while you walk (it slows through stations)
  let stopAt = -1, stopTarget = null, arrivedT = 0, toastT = 0;
  // while you walk, the train keeps a real timetable: it stops at every station, waits with its doors open, then runs on
  const DWELL = 12;
  let svcTarget = null, svcK = -1, dwellT = -1;      // dwellT < 0: running; >= 0: seconds stood at svcK
  let chimeT = -1, doorsClosing = false, prevSvc = null;   // prevSvc: the station just left, so its board can slide away behind             // when the departure chime rang; the doors shut from then
  // where a point in the coaches is in the world (and at station k), from where the walker stands and the world eye this frame
  const wEye = new T.Vector3(), wTg = new T.Vector3(1, 0, 0), _cw = { x: 0, z: 0 };
  function coachToLocal(k, px, pz) {
    const p = walk.pos(), along = p.z - pz, side = px - p.x;
    const wx = wEye.x + wTg.x * along - wTg.z * side, wz = wEye.z + wTg.z * along + wTg.x * side;
    const inf = stInfo[k], dx = wx - inf.x, dz = wz - inf.z, c = Math.cos(inf.a), sn = Math.sin(inf.a);
    _cw.x = dx * c - dz * sn; _cw.z = dx * sn + dz * c; return { x: _cw.x, z: _cw.z };
  }
  // where the board beside the cab stands on station svcK's platform, so people there keep behind it rather than walk through it
  function walkSignZone() {
    if (svcK < 0 || !walk._signs) return null;
    const b = walk._signs()[0]; if (!b || !b.vis) return null;
    const p = walk.pos(), at = (px, pz) => dwellT >= 0 ? coachToLocal(svcK, px, pz) : { x: walk.offset() + (p.z - pz), z: px - p.x };
    const a = at(b.x + 0.1, b.z - 2.3), c = at(b.x + 0.1, b.z + 2.3), zb = Math.min(a.z, c.z);
    if (!(zb > -8 && zb < -1.6)) return null;   // nowhere on this platform
    return { cx: (a.x + c.x) / 2, half: Math.abs(a.x - c.x) / 2, zb };
  }
  // the coach doors that open onto the platform at station k (while the train stands there, or as it comes in)
  function coachDoorsAt(k) {
    const out = [], ids = new Set();
    if (!walk || !walk.doorPoints || k < 0) { if (walk && walk.setUsable) walk.setUsable(ids); return out; }
    const inf = stInfo[k], p = walk.pos();
    let ds = ((trainS - S[k]) % L + L) % L; if (ds > L / 2) ds -= L;
    walk.doorPoints().forEach(d => {
      // stood at the platform: exactly where the world shows it; coming in: where it will be when the train stops
      const q = dwellT >= 0 ? coachToLocal(k, d.x, d.z) : { x: walk.offset() + (p.z - d.z), z: d.x - p.x };
      if (Math.abs(q.x) <= inf.len / 2 - 0.7) { out.push({ id: d.id, x: q.x, z: q.z }); ids.add(d.id); }
    });
    walk.setUsable(ids);
    return out;
  }
  const walkEnv = { hor: new T.Color('#ffe4bf'), sunC: new T.Color('#ffffff'), sunI: 1, sunDir: new T.Vector3(0, 1, 0), lights: 0, lat: 0, jolt: 0, joltV: 0, acc: 0, heading: 0 };
  if (window.AdityaWalk && walkBtn) {
    try { walk = window.AdityaWalk(T, { reduce, mobile, canvas, onDoor: () => { if (soundOn()) hiss(0.6); }, onCab: walkToCab,
      // a rider stepped out of a coach door onto the platform: the station's people carry them on from the same spot
      onAlight: (look, px, pz) => { if (life && svcK >= 0) { const q = coachToLocal(svcK, px, pz); life.alightAt(svcK, look, q.x, q.z); } } }); }
    catch (e) { walk = null; console.warn('coach walk unavailable', e); }
    if (dbg && walk) window.__walk = walk;
  }
  /* --- life at the stations: furniture, signals, people, pigeons and a cat (life.js) --- */
  let life = null;
  if (window.AdityaLife) {
    try {
      life = window.AdityaLife(T, {
        scene, stations: stInfo, N, reduce, mobile, getAudio: () => audio, soundOn,
        seatCount: () => (walk && walk.seatCount ? walk.seatCount() : 0),
        seatsFor: id => (walk && walk.seatsFor ? walk.seatsFor(id) : []),
        onRiders: list => { if (walk && walk.setRiders) walk.setRiders(list); }
      });
      stInfo.forEach(s => s.extras.forEach(m => { m.visible = false; }));
      if (dbg) window.__life = life;
    } catch (e) { life = null; console.warn('station life unavailable', e); }
  }
  function setWalkBtn(on, label) {
    walkBtn.setAttribute('aria-pressed', on);
    walkBtn.querySelector('span').textContent = label || (on ? 'Step off' : 'Walk the coaches');
    walkBtn.classList.toggle('stopping', !!label);
  }
  function showToast(text) {
    clearTimeout(toastT); toast.textContent = text; toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('on'));
    toastT = setTimeout(() => { toast.classList.remove('on'); toastT = setTimeout(() => { toast.hidden = true; }, 500); }, 5200);
  }
  // the next station the train can stop at from its speed, and where that is along the line ahead
  function nextStation() {
    const need = Math.max(4, runV * runV / 10) + 1;
    let k = 0, bd = 1e9;
    for (let i = 0; i < N; i++) { let d = S[i] - trainS; while (d < need) d += L; if (d < bd) { bd = d; k = i; } }
    return { k, target: trainS + bd };
  }
  function pickStop() {
    if (stopTarget !== null) return { k: stopAt, target: stopTarget };
    if (svcTarget !== null) return { k: svcK, target: dwellT >= 0 ? trainS : svcTarget };   // it is stopping there anyway
    const need = Math.max(4, runV * runV / 10) + 1;
    let k = 0, bd = 1e9;
    for (let i = 0; i < N; i++) { let d = S[i] - trainS; while (d < need) d += L; if (d < bd) { bd = d; k = i; } }
    return { k, target: trainS + bd };
  }
  function shut(then, ms = 480) {                    // the doors slide shut over the screen, then open on the new view
    if (reduce || !doorsEl) { then(); switching = false; return; }
    doorsEl.classList.add('shut');
    setTimeout(() => { then(); requestAnimationFrame(() => { doorsEl.classList.remove('shut'); setTimeout(() => { switching = false; }, 460); }); }, ms);
  }
  function enterWalk() {
    if (switching || walking || !walk) return;
    switching = true;
    walkBtn.classList.remove('new');
    try { localStorage.setItem('aditya-line-walk-seen', '1'); } catch (e) {}
    if (soundOn()) { pinpon(); setTimeout(() => { if (soundOn()) hiss(); }, 380); }
    shut(() => {
      if (cab) setCab(false);
      walking = true; stopTarget = null; stopAt = -1; arrivedT = 0; loopMode = false; chimeT = -1; doorsClosing = false; prevSvc = null;
      const off = trainS - lastS; trainS = ((trainS % L) + L) % L; lastS = trainS - off;
      runV = Math.min(runV, 20);
      // boarded at a platform: the train waits there first, a little less than a full stop
      svcTarget = null; svcK = -1; dwellT = -1;
      for (let i = 0; i < N; i++) { const d = trainS - S[i]; if (Math.abs(d) < 1.5 && Math.abs(runV) < 1) { svcK = i; svcTarget = trainS = S[i]; lastS = trainS; runV = 0; dwellT = DWELL * 0.45; } }
      train.forEach(g => { g.visible = false; }); puffs.forEach(m => { m.visible = false; });
      root.classList.add('walking'); walk.enter(); applyProj(); lastLed = '';
      setWalkBtn(true);
    }, 700);
  }
  function stepOff() {
    if (!walking || stopTarget !== null || switching) return;
    const p = pickStop(); stopAt = p.k; stopTarget = p.target;
    const name = ST[stopAt][2];
    setWalkBtn(true, 'Stopping at ' + name);
    walk.notice(`This train stops at ${name}. You'll step off there.`);
  }
  // back out of the coaches: on the platform at station k, or into the driver's seat
  function finishWalk(k, toCab) {
    walking = false; stopTarget = null; stopAt = -1; arrivedT = 0; svcTarget = null; svcK = -1; dwellT = -1; chimeT = -1; doorsClosing = false;
    if (trainS >= L) { trainS -= L; lastS -= L; }
    if (toCab && k === 0 && trainS > S[0] + 0.5) { loopMode = true; pStill = 0; }
    root.classList.remove('walking'); walk.leave();
    train.forEach(g => { g.visible = true; }); puffs.forEach(m => { m.visible = true; });
    measure();
    const y = k === 0 ? 0 : k === N - 1 ? root.scrollHeight : Math.max(0, Math.round((marks[k].a + marks[k].d) / 2));
    root.style.scrollBehavior = 'auto'; scrollTo(0, y); root.style.scrollBehavior = '';
    lastP = progress(); pStill = 0; first = true; fSnap = true; lastLed = '';
    setWalkBtn(false); applyProj();
  }
  function walkToCab() {
    if (!walking || switching) return;
    const { k } = pickStop();
    switching = true;
    if (soundOn()) whoosh();
    tunnel.style.setProperty('--vx', '50%'); tunnel.style.setProperty('--vy', '45%');
    const go = () => {
      finishWalk(k, true); setCab(true);
      showToast(`You're driving. The next stop is ${ST[k][2]}; after that, scroll to run the line.`);
    };
    if (reduce) { go(); switching = false; return; }
    tunnel.classList.add('shut');
    setTimeout(() => { go(); tunnel.classList.remove('shut'); switching = false; }, 400);
  }
  if (walk) {
    walkBtn.hidden = false;
    try { if (!localStorage.getItem('aditya-line-walk-seen')) walkBtn.classList.add('new'); } catch (e) {}
    walkBtn.addEventListener('click', () => { if (walking) stepOff(); else enterWalk(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && walking) stepOff(); });
  }
  let lastWalkLed = '', signsWalking = false;
  function walkBoard(cp) {
    let k, t;
    const ci = Math.round(cp), near = Math.abs(cp - ci) < 0.1;
    if (stopTarget !== null) { k = trainS >= stopTarget - 0.05 ? 'ただいま' : '次は'; t = names[stopAt]; }
    else if (near && runV <= 3) { k = 'ただいま'; t = names[((ci % N) + N) % N]; }
    else if (svcK >= 0) { k = '次は'; t = names[svcK]; }                 // the train stops everywhere now: the board names the next stop
    else { k = '次は'; t = names[Math.ceil(cp) % N]; }
    if (k + t !== lastWalkLed) { ledK.textContent = k; led.textContent = t; lastWalkLed = k + t; walk.setLed(k, t.split(' · ')[0]); }
    routeLinks.forEach(a => a.classList.remove('on'));
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - prevT) / 1000); prevT = now; const t = now / 1000;
    const p = progress();
    if (Math.abs(p - lastP) > 1e-4) pStill = 0; else pStill += dt;
    lastP = p;
    if (loopMode && pStill > 1.5 && p > 1.2) loopMode = false;        // they scrolled somewhere else instead
    if (walking) {
      // while you walk, the train runs on by itself: easy through stations, and to a stop when you step off
      let want;
      if (stopTarget !== null) { const d = stopTarget - trainS; want = d > 0.03 ? Math.min(d > 150 ? 48 : VW, Math.sqrt(10 * d)) : 0; }
      else {
        if (svcTarget === null) { const n = nextStation(); svcTarget = n.target; svcK = n.k; dwellT = -1; }
        if (dwellT >= 0) {
          want = 0; dwellT += dt;
          // once everyone is off and on (or after a long wait), the chime rings and the doors shut; then off we go
          if (chimeT < 0 && dwellT >= DWELL - 2.4 && (!(walk.busy && walk.busy()) || dwellT > DWELL + 8)) {
            chimeT = dwellT; doorsClosing = true;
            if (soundOn()) { pinpon(); setTimeout(() => { if (soundOn()) hiss(0.6); }, 900); }
          }
          if (chimeT >= 0 && dwellT > chimeT + 2.4) { prevSvc = { k: svcK, target: svcTarget }; svcTarget = null; svcK = -1; dwellT = -1; chimeT = -1; doorsClosing = false; walk.notice(''); }
        } else { const d = svcTarget - trainS; want = d > 0.03 ? Math.min(d > 150 ? 30 : VW, Math.sqrt(7 * d)) : 0; }
      }
      if (reduce) runV = want;
      else runV += Math.max(-9 * dt, Math.min((stopTarget !== null ? (stopTarget - trainS > 150 ? 10 : 6) : 3.5) * dt, want - runV));
      trainS += runV * dt;
      if (stopTarget !== null && (trainS >= stopTarget || (stopTarget - trainS < 0.03 && runV < 0.6))) { trainS = stopTarget; runV = 0; }
      if (stopTarget === null && svcTarget !== null && dwellT < 0 && (trainS >= svcTarget || (svcTarget - trainS < 0.03 && runV < 0.6))) {
        trainS = svcTarget; runV = 0; dwellT = 0;
        if (soundOn()) hiss(0.7);
        walk.notice(`Now at ${ST[svcK][2]}. The doors are open.`);
      }
      if (stopTarget === null && trainS >= L) { trainS -= L; lastS -= L; if (svcTarget !== null) svcTarget -= L; if (prevSvc) prevSvc.target -= L; }
    } else {
    let target = loopMode ? S[0] + L : Sx(p);
    if (!loopMode && trainS > L) trainS -= L;
    let step = (target - trainS) * (reduce ? 1 : 1 - Math.exp(-dt * 2.6));
    if (loopMode) step = Math.max(step, Math.min(target - trainS, 6 * dt));
    const maxV = reduce ? 1e9 : 110 * dt;
    step = Math.max(-maxV, Math.min(maxV, step));
    // pulling away: the train builds speed gently, as it slows gently on arrival
    if (!reduce && dt > 0) {
      const want = step / dt;
      if (Math.sign(want) === Math.sign(runV) && Math.abs(want) <= Math.abs(runV)) runV = want;     // easing off or arriving
      else runV += Math.max(-ACC * dt, Math.min(ACC * dt, want - runV));                           // speeding up, from a stop too
      step = runV * dt;
    }
    trainS += step;
    if (loopMode && trainS >= S[0] + L - 0.05) { trainS = S[0]; lastS -= L; loopMode = false; }
    }
    const vel = (trainS - lastS) / Math.max(dt, 1e-3); lastS = trainS; dist += Math.abs(vel * dt);
    const speed = Math.min(1, Math.abs(vel) / 40);
    const cp = sToP(trainS);
    train.forEach((g, k) => { placeCar(g, trainS - k * 5.6); g.updateMatrix(); });
    // the station name boards: on the platforms, except while you walk the coaches, when they stand beside the cab
    if (signsWalking !== walking) { signsWalking = walking; stInfo.forEach(si => { si.signG.visible = !walking; }); }
    if (walking && walk.setSigns) walk.setSigns([
      svcK >= 0 && svcTarget !== null ? { map: stInfo[svcK].signMap, offset: svcTarget - trainS } : null,
      prevSvc ? { map: stInfo[prevSvc.k].signMap, offset: prevSvc.target - trainS, leaving: true } : null
    ]);
    { const want = life && life.doorsOpen({ shut: doorsClosing }) ? 1 : 0;
      outDoor = reduce ? want : Math.max(0, Math.min(1, outDoor + Math.sign(want - outDoor) * dt * 1.6));
      if (walking && walk.setDoors) walk.setDoors(want);
      placeLeaves(); }
    wheels.forEach(w => { w.rotation.y = dist / 0.34; });

    // camera: outside the loop's front, a little above; follows the train all the way round
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const tp = train[0].position, tx = tp.x - 2.8 * Math.cos(train[0].rotation.y), tz = tp.z;
    // rail joints give the train (and the driver) a small bump
    joltV += (-jolt * 160 - joltV * 12) * dt; jolt += joltV * dt;
    if (walking) {
      // inside the coaches: the world's eye rides in the hidden train and turns with the walker's head
      const se = trainS + walk.offset();
      curve.getTangentAt(uAt(se), tg); curve.getTangentAt(uAt(se + 12), fB);
      let dh = Math.atan2(fB.z, fB.x) - Math.atan2(tg.z, tg.x); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const acc = (vel - prevVel) / Math.max(dt, 1e-3); prevVel = vel; accS += (acc - accS) * Math.min(1, dt * 4);
      Object.assign(walkEnv, { lat: dh / 12 * vel * Math.abs(vel), jolt, joltV, acc: accS, heading: Math.atan2(tg.z, tg.x) });
      const w = walk.update(dt, walkEnv);
      curve.getPointAt(uAt(trainS + w.s), eye); curve.getTangentAt(uAt(trainS + w.s), tg);
      wEye.copy(eye); wTg.copy(tg).setY(0).normalize();
      eye.y = 2.45 + w.bob;                          // the coach floor stands level with the platforms
      fA.set(eye.x + tg.x, eye.y, eye.z + tg.z);
      camera.position.copy(eye); camera.lookAt(fA);
      camera.rotateY(w.yaw); camera.rotateX(w.pitch); camera.rotateZ(w.roll);
    } else if (!cab) {
    const orbit = Math.sin(cp * 1.3) * 3, rear = smooth(18, 48, tz);          // on the line round the back
    if (portrait) { v3.set(tx - 1 + orbit, 15 + speed * 1.5 + rear * 6, tz + 34); look.set(tx + 1, -7 + rear * 5, tz - 6); }
    else { v3.set(tx - 13 + orbit + mouse.x * 4, 12.5 + speed * 1.5 - mouse.y * 2.5 + rear * 7, tz + 30 + rear * 6); look.set(tx - 9, 3, tz - 8 - rear * 10); }
    // smooth the camera's offset from the train, not its world position, so it never falls behind
    anchor.set(tx, 0, tz); v3.sub(anchor); look.sub(anchor);
    // stopped at a station, the camera leans in a little on the platform, where the people are
    const atSt = Math.abs(vel) < 0.6 && Math.abs(cp - Math.round(cp)) < 0.05 && rear < 0.05 && Math.round(cp) % N !== 3;   // not at the Workshop: its tickets cover the screen and the billboards are the view
    lean2 = reduce ? (atSt ? 1 : 0) : lean2 + ((atSt ? 1 : 0) - lean2) * Math.min(1, dt * (atSt ? 0.7 : 2.2));
    if (lean2 > 0.001) {
      // to a framing set from the station itself, so every platform looks the same however the line curves there
      const ci = ((Math.round(cp) % N) + N) % N, sx = ci * SP, sz = zf(sx), a = -Math.atan(dzf(sx)), ca = Math.cos(a), sa = Math.sin(a);
      const P = portrait ? LEANP : LEANW, at = (lx, y, lz, out) => out.set(sx + lx * ca + lz * sa - anchor.x, y, sz - lx * sa + lz * ca - anchor.z);
      at(P[0] + mouse.x * 3, P[1] - mouse.y * 1.5, P[2], fA); at(P[3], P[4], P[5], fB);
      v3.lerp(fA, lean2); look.lerp(fB, lean2);
    }
    if (first || reduce) { camPos.copy(v3); lookS.copy(look); } else { const a = 1 - Math.exp(-dt * 5); camPos.lerp(v3, a); lookS.lerp(look, a * 1.2); }
    first = false;
    camera.position.copy(camPos).add(anchor); camera.lookAt(look.copy(lookS).add(anchor));
    } else {
      // the driver's eye: on the line, looking ahead round the curve
      const se = trainS + EYE;
      curve.getPointAt(uAt(se), eye); curve.getTangentAt(uAt(se), tg);
      const h1 = Math.atan2(tg.z, tg.x);
      curve.getPointAt(uAt(se + 15), fA); curve.getPointAt(uAt(se + 32), fB); fA.add(fB).multiplyScalar(0.5); fA.y = 1.6;
      curve.getTangentAt(uAt(se + 12), fB);
      let dh = Math.atan2(fB.z, fB.x) - h1; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const lat = dh / 12 * vel * Math.abs(vel);                                 // how hard the curve pushes sideways
      const acc = (vel - prevVel) / Math.max(dt, 1e-3); prevVel = vel; accS += (acc - accS) * Math.min(1, dt * 4);
      if (!reduce) lean += (Math.max(-0.04, Math.min(0.04, lat * 0.00022)) - lean) * Math.min(1, dt * 3);
      const bob = reduce ? 0 : Math.sin(dist * 1.9) * 0.012 * speed + jolt * 0.12;
      eye.y = 2.45 + bob;
      if (fSnap || reduce) fLook.copy(fA); else fLook.lerp(fA, 1 - Math.exp(-dt * 6));
      camera.position.copy(eye); camera.lookAt(fLook);
      // stopped at a station, the driver glances at the platform sign; with a mouse, you can look around the cab
      const ci = Math.round(cp), atSt = Math.abs(cp - ci) < 0.05 && Math.abs(vel) < 3;
      glance += ((atSt ? 1 : 0) - glance) * Math.min(1, dt * (atSt ? 0.9 : 2.5));
      let gy = 0;
      if (glance > 0.001) {
        const sw = signW[((ci % N) + N) % N], dx = sw.x - eye.x, dz = sw.z - eye.z, fx = fLook.x - eye.x, fz = fLook.z - eye.z;
        gy = Math.max(-0.5, Math.min(0.5, Math.atan2(fz * dx - fx * dz, fx * dx + fz * dz)));
      }
      const ty = glance * gy * 0.6 - (fine ? mouse.x * 0.24 : 0), tpch = -(fine ? mouse.y * 0.1 : 0) - glance * 0.03;
      if (fSnap || reduce) { hYaw = ty; hPitch = tpch; } else { hYaw += (ty - hYaw) * Math.min(1, dt * 3); hPitch += (tpch - hPitch) * Math.min(1, dt * 3); }
      camera.rotateZ(lean); camera.rotateY(hYaw); camera.rotateX(hPitch);
      cabCam.quaternion.setFromEuler(cabE.set(hPitch, hYaw, 0));
      cabRoot.position.y = reduce ? 0 : -jolt * 0.01;
      // the headlamp lights the line ahead as the day goes
      headL.position.set(eye.x + tg.x * 3, 1.3, eye.z + tg.z * 3);
      curve.getPointAt(uAt(se + 34), headL.target.position);
      // the gauges, the lever and the charm
      const kmh = Math.min(118, Math.abs(vel) * 1.5);
      needle += (kmh - needle) * Math.min(1, dt * 5);
      if (cabBits.needle) {
        cabBits.needle.rotation.z = -(135 + needle / 120 * 270) * Math.PI / 180;
        const d = new Date(), mi = d.getMinutes() + d.getSeconds() / 60, hr = (d.getHours() % 12) + mi / 60;
        cabBits.minH.rotation.z = -(mi / 60 * 360 - 90) * Math.PI / 180;
        cabBits.hourH.rotation.z = -(hr / 12 * 360 - 90) * Math.PI / 180;
        cabBits.lever.rotation.z += (-speed * 0.7 * Math.sign(vel || 1) - cabBits.lever.rotation.z) * Math.min(1, dt * 4);
        if (!reduce) {
          swZv += (-swZ * 22 - swZv * 1.6 + lat * 0.006 + joltV * 0.3) * dt; swZ += swZv * dt;
          swXv += (-swX * 22 - swXv * 1.6 - accS * 0.02) * dt; swX += swXv * dt;
        }
        cabBits.charm.rotation.z = Math.max(-0.6, Math.min(0.6, swZ)) - lean; cabBits.charm.rotation.x = Math.max(-0.5, Math.min(0.5, swX));
      }
      fSnap = false;
    }
    sky.position.copy(camera.position);

    // light and colour
    lerpC(cp, 'top', skyU.uTop.value); lerpC(cp, 'hor', skyU.uHor.value);
    lerpC(cp, 'sun', sun.color); sun.intensity = lerpN(cp, 'si');
    lerpC(cp, 'hs', hemi.color); lerpC(cp, 'hg', hemi.groundColor);
    scene.fog.color.copy(skyU.uHor.value);
    const az = lerpN(cp, 'az'), el = lerpN(cp, 'el');
    sd.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.6 + 0.4).normalize();
    skyU.uSun.value.copy(sd); skyU.uSunC.value.copy(sun.color);
    if (cab || walking) sun.target.position.set(eye.x + tg.x * 22, 0, eye.z + tg.z * 22); else sun.target.position.set(tx - 4, 0, tz - 6);
    sun.position.copy(sun.target.position).addScaledVector(sd, 100);
    skyU.uStars.value = lerpN(cp, 'stars'); skyU.uTime.value = t;
    waterU.uTime.value = t; waterU.uHor.value.copy(skyU.uHor.value);
    const lights = lerpN(cp, 'lights');
    winMat.emissiveIntensity = 0.12 + lights * 1.1;
    lampMats.forEach(m => { m.emissiveIntensity = 0.2 + lights * 1.6; });
    towerMats.forEach(m => { m.emissiveIntensity = 0.3 + lights * 1.4; });
    headL.intensity = cab ? 0.2 + lights * 2.4 : 0;
    if (walking) { walkEnv.hor.copy(skyU.uHor.value); walkEnv.sunC.copy(sun.color); walkEnv.sunI = sun.intensity; walkEnv.sunDir.copy(sd); walkEnv.lights = lights; }
    if (cab) {
      cabHemi.color.copy(hemi.color); cabHemi.intensity = 0.55 + sun.intensity * 0.25;
      cabSun.color.copy(sun.color); cabSun.intensity = sun.intensity * 0.5;
      cabLamp.intensity = lights * 0.9; mLampC.emissiveIntensity = 0.1 + lights * 1.4;
      mSpeed.emissiveIntensity = mClock.emissiveIntensity = 0.08 + lights * 0.55;
    }
    beacon.visible = Math.sin(t * 3) > 0.2;
    bhU.uTime.value = t; bhU.uA.value = weight(cp, 3, 0.9); bh.lookAt(camera.position); bh.visible = bhU.uA.value > 0.01;
    petU.uTime.value = t; petU.uA.value = weight(cp, 5, 0.8) * 0.9; petals.visible = petU.uA.value > 0.01;

    // living details
    for (let i = 0; i < cloudX.length; i++) { cloudX[i] += cloudV[i] * dt; if (cloudX[i] > X1 + 20) cloudX[i] = X0 - 20; }
    { const { P, owner, base } = clouds.userData, a = P.array; for (let k = 0; k < P.count; k++) a[k * 3] = base[k] + cloudX[owner[k]]; P.needsUpdate = true; }
    balloons.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * 0.4 + i * 2) * 1.2; b.position.x = b.userData.x + Math.sin(t * 0.05 + i) * 12; b.rotation.y = t * 0.1 + i; });
    boats.forEach((b, i) => { b.position.y = -0.25 + Math.sin(t * 1.4 + i) * 0.12; b.rotation.z = Math.sin(t * 1.1 + i) * 0.08; b.rotation.y = i; });
    planes.forEach(pl => { const k = pl.userData.k, a = t * 0.35 + k * 2.1, r = 9 + k * 2.5;
      pl.position.set(seaX - 4 + Math.cos(a) * r, 7 + k * 1.5 + Math.sin(t * 1.3 + k) * 0.8, zf(seaX) - 16 + Math.sin(a) * r * 0.6);
      pl.rotation.set(Math.sin(t + k) * 0.2, -a, Math.cos(a) * 0.35); });
    prints.forEach(g => { g.position.y = g.userData.y + Math.sin(t * 0.9 + g.userData.k) * 0.25; g.rotation.y = Math.sin(t * 0.5 + g.userData.k) * 0.18; g.rotation.z = Math.sin(t * 0.7 + g.userData.k * 2) * 0.04; });
    { const BA = birds.geometry.attributes.position, a = BA.array, fx = ((t * 6 + 200) % 700) - 300 + tx * 0.6;
      for (let k = 0; k < 9; k++) {
        const row = Math.floor((k + 1) / 2), side = k % 2 ? 1 : -1, flap = Math.sin(t * 9 + k) * 0.45;
        const px = fx - row * 1.8, py = 17 + Math.sin(t * 0.7) * 1.5 + row * 0.3, pz = tz - 26 + side * row * 1.6;
        for (let v = 0; v < 6; v++) {          // rotation.y = -PI/2: local (x, y, z) -> world (-z, y, x)
          const lx = birdBase[v * 3], ly = (v === 1 || v === 4) ? 0.25 + flap : birdBase[v * 3 + 1], lz = birdBase[v * 3 + 2], o = (k * 6 + v) * 3;
          a[o] = px - lz; a[o + 1] = py + ly; a[o + 2] = pz + lx;
        }
      }
      BA.needsUpdate = true; }
    const loco = train[0], hx = Math.cos(loco.rotation.y), hz = -Math.sin(loco.rotation.y);
    const cx = loco.position.x + hx * 2.2, cz = loco.position.z + hz * 2.2;
    puffs.forEach(m => {
      m.userData.t += dt * (0.35 + speed * 0.6); if (m.userData.t > 1) m.userData.t -= 1;
      const u = m.userData.t, back2 = u * (2 + speed * 6);
      m.position.set(cx - hx * back2, 3.3 + u * 4.5, cz - hz * back2 + Math.sin(u * 6 + m.id) * 0.4);
      m.scale.setScalar(0.5 + u * 1.8); m.material.opacity = 0.75 * (1 - u) * (u < 0.08 ? u / 0.08 : 1);
    });

    if (dbg && window.__cam) { const c = window.__cam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); }
    if (life) {
      try { life.update(dt, t, { trainS, vel, S, L, walking, cab, cabEye: EYE, stopTarget, stopAt, lights, camera, shut: doorsClosing, walkDoors: walking ? coachDoorsAt(svcK) : null, walkSign: walking ? walkSignZone() : null, svcK }); }
      catch (e) { console.warn('station life stopped', e); life = null; }
    }
    if (!(dbg && window.__noRender)) {                // (tests only: run the logic without drawing)
    renderer.render(scene, camera);
    if (cab) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(cabScene, cabCam); renderer.autoClear = true; }
    else if (walking) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(walk.scene, walk.cam); renderer.autoClear = true; }
    }

    // rail clacks, arrival chime (by scrolling or by the station buttons), LED board
    const j = Math.floor(trainS / 12);
    if (j !== joint) { if (soundOn()) clack(0.4 + speed); joint = j; joltV -= 0.9 * speed; }
    if (audio) audio.rumble.gain.value += ((soundOn() ? 0.04 + speed * 0.5 : 0) - audio.rumble.gain.value) * 0.1;
    const moving = Math.abs(vel) > 1.5;
    if (moving) { wasMoving = true; still = 0; } else if (wasMoving && (still += dt) > 0.3) { wasMoving = false; if (Math.abs(cp - Math.round(cp)) < 0.04) { if (soundOn()) chime(); if (dbg) window.__chimes = (window.__chimes || 0) + 1; } }
    if (walking) {
      walkBoard(cp);
      // arrived where you're stepping off: the chime, a moment, then the doors
      if (stopTarget !== null && trainS === stopTarget) { arrivedT += dt; if (arrivedT > 1.2 && !switching) { switching = true; const k = stopAt; if (soundOn()) hiss(); shut(() => finishWalk(k, false), 520); } }
      else arrivedT = 0;
    } else updateBoard(cp, moving, vel);
    if (dbg) { window.__c2l = (px, pz) => coachToLocal(svcK, px, pz); window.__wsz = () => walking ? walkSignZone() : null; window.__cam3 = camera; if (window.__each) try { window.__each(); } catch (e) { (window.__errs = window.__errs || []).push(String(e)); } }
    if (dbg) window.__line = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, s: trainS, L, cp, loopMode, cab, walking, stopAt, walk: walk && walking ? walk.debug() : null, life: life ? life.debug() : null, lean2: +lean2.toFixed(2), vel: +vel.toFixed(2), svcK, dwellT: +dwellT.toFixed(1), x: train[0].position.x, z: train[0].position.z, cam: camera.position.toArray().map(v => +v.toFixed(1)), scr: train[0].position.clone().project(camera).toArray().map(v => +v.toFixed(2)) };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
}
