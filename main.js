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
  const lampMats = [];
  function station(i) {
    const x = i * SP, z = zf(x), a = -Math.atan(dzf(x));
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = a;
    const len = i === N - 1 ? 22 : 15;
    const plat = shadowy(new T.Mesh(new T.BoxGeometry(len, 0.9, 3), std('#d8cfbd'))); plat.position.set(0, 0.45, -3.1); g.add(plat);
    const edge = new T.Mesh(new T.BoxGeometry(len, 0.04, 0.35), std('#e9c43a')); edge.position.set(0, 0.92, -1.85); g.add(edge);
    for (let k = -1; k <= 1; k += 2) { const post = shadowy(new T.Mesh(new T.BoxGeometry(0.22, 3.2, 0.22), std('#3c4c46'))); post.position.set(k * len * 0.3, 2.5, -3.6); g.add(post); }
    const roof = shadowy(new T.Mesh(new T.BoxGeometry(len * 0.8, 0.18, 2.6), std(i % 2 ? '#3f6a57' : '#b5452f'))); roof.position.set(0, 4.15, -3.2); roof.rotation.x = 0.08; g.add(roof);
    const s = ST[i];
    const sign = new T.Mesh(new T.PlaneGeometry(4.4, 1.72), new T.MeshBasicMaterial({ map: signTexture(s[0], s[1], s[2], ST[(i + N - 1) % N][2], ST[(i + 1) % N][2]) }));
    sign.position.set(len * 0.2, 2.2, -2.2); g.add(sign);
    const back = shadowy(new T.Mesh(new T.BoxGeometry(4.6, 1.9, 0.12), std('#2f3a37'))); back.position.set(len * 0.2, 2.2, -2.29); g.add(back);
    for (let k = -1; k <= 1; k += 2) { const lg = new T.Mesh(new T.BoxGeometry(0.12, 1.4, 0.12), std('#2f3a37')); lg.position.set(len * 0.2 + k * 1.9, 0.9, -2.3); g.add(lg); }
    const lm = new T.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb050', emissiveIntensity: 0 }); lampMats.push(lm);
    for (let k = -1; k <= 1; k += 2) { const l = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.5, 8), lm); l.position.set(k * len * 0.3, 3.6, -3.3); g.add(l); }
    // a bench and a flower box
    const bench = shadowy(new T.Mesh(new T.BoxGeometry(1.8, 0.12, 0.5), std('#8a5a3a'))); bench.position.set(-len * 0.2, 1.4, -3.9); g.add(bench);
    const fb = shadowy(new T.Mesh(new T.BoxGeometry(1.6, 0.4, 0.5), std('#7a5a3c'))); fb.position.set(len * 0.42, 1.1, -4.2); g.add(fb);
    const fl = new T.Mesh(new T.IcosahedronGeometry(0.42, 0), std(i % 2 ? '#e8708a' : '#f0b13a')); fl.scale.set(1.8, 0.7, 0.6); fl.position.set(len * 0.42, 1.45, -4.2); g.add(fl);
    scene.add(g);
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
  [[-14, -12, '#efe3cb', '#a8432f'], [-7, -17, '#f6ecd8', '#3f6a57'], [8, -13, '#eadbbf', '#a8432f'], [15, -18, '#f3e9d5', '#46536b'], [23, -12, '#ecdfc6', '#3f6a57'], [-22, -16, '#f1e4cc', '#46536b']].forEach(([dx, dz, wall, roofC]) => {
    const x = dx, z = zf(x) + dz, y = height(x, z);
    box(4, 3, 4, wall, x, y + 1.5, z);
    const roof = shadowy(new T.Mesh(new T.ConeGeometry(3.4, 2, 4), std(roofC))); roof.position.set(x, y + 4, z); roof.rotation.y = Math.PI / 4; scene.add(roof);
  });

  /* --- Origins: campus with a clock tower --- */
  {
    const x = SP + 6, z = zf(x) - 20, y = height(x, z);
    box(16, 6, 7, '#c06d50', x, y + 3, z);
    box(4, 14, 4, '#b5604a', x, y + 7, z + 0.5);
    const face = new T.Mesh(new T.CircleGeometry(1.3, 24), new T.MeshStandardMaterial({ color: '#fbf6ea' })); face.position.set(x, y + 11.5, z + 2.55); scene.add(face);
    const hand = new T.Mesh(new T.BoxGeometry(0.12, 1, 0.05), std('#222')); hand.position.set(x, y + 11.8, z + 2.6); scene.add(hand);
    const cap = shadowy(new T.Mesh(new T.ConeGeometry(3.2, 3, 4), std('#3f6a57'))); cap.position.set(x, y + 15.5, z + 0.5); cap.rotation.y = Math.PI / 4; scene.add(cap);
    box(10, 4, 6, '#cc8366', x - 14, y + 2, z + 3);
  }

  /* --- Day job: towers with lit windows --- */
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 10) { if (rand() < 0.55) { g.fillStyle = rand() < 0.8 ? '#ffd58a' : '#bfe6ff'; g.fillRect(x, y, 6, 6); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; return t;
  })();
  const towerMats = [];
  const towerMat = (c, rx, ry) => { const tx = winTex.clone(); tx.needsUpdate = true; tx.repeat.set(rx, ry); const m = new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.1, flatShading: true, emissive: '#ffc070', emissiveMap: tx, emissiveIntensity: 0 }); towerMats.push(m); return m; };
  const towerCols = ['#e2d6c0', '#a9c0d2', '#d2bea2', '#8aa2b6', '#ece4d3'];
  for (let i = 0; i < 34; i++) {
    const x = cityX - 26 + rand() * 60, z = zf(x) - 16 - rand() * 34;
    const h = 6 + Math.pow(rand(), 1.4) * 24 * smooth(40, 8, Math.abs(x - cityX - 4) + Math.abs(z - zf(x) + 25) * 0.3);
    const w = 3 + rand() * 4, d = 3 + rand() * 4;
    const b = box(w, h, d, towerMat(towerCols[i % 5], Math.max(1, w / 4), Math.max(1, h / 8)), x, h / 2, z);
    if (h > 14) box(w * 0.5, 1.2, d * 0.5, '#7e8a92', x, h + 0.6, z);
  }
  const bigX = cityX + 6, bigZ = zf(cityX + 6) - 26;
  box(5, 36, 5, towerMat('#9cb6ca', 1.2, 4.5), bigX, 18, bigZ); box(0.3, 8, 0.3, '#888888', bigX, 40, bigZ);
  const beacon = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), new T.MeshBasicMaterial({ color: '#ff3b2a' }));
  beacon.position.set(bigX, 44.2, bigZ); scene.add(beacon);

  /* --- Writing: lighthouse, paper boats, paper planes --- */
  {
    const x = seaX + 12, z = zf(x) - 30;
    const rock = shadowy(new T.Mesh(new T.DodecahedronGeometry(5, 0), std('#8c8276'))); rock.position.set(x, -1.5, z); rock.scale.set(1.3, 0.6, 1); scene.add(rock);
    for (let k = 0; k < 5; k++) { const seg = shadowy(new T.Mesh(new T.CylinderGeometry(1.25 - k * 0.12, 1.37 - k * 0.12, 2.2, 14), std(k % 2 ? '#c0392b' : '#f6f1e6'))); seg.position.set(x, 1.6 + k * 2.2, z); scene.add(seg); }
    const lampM = new T.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd36b', emissiveIntensity: 1 }); lampMats.push(lampM);
    const lamp = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 1.2, 10), lampM); lamp.position.set(x, 12.6, z); scene.add(lamp);
    const capL = shadowy(new T.Mesh(new T.ConeGeometry(1.1, 1.2, 10), std('#2f3a37'))); capL.position.set(x, 13.8, z); scene.add(capL);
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
    const fuji = shadowy(new T.Mesh(new T.ConeGeometry(52, 44, 11, 3, true), std('#7f88b6'))); fuji.position.set(fujiX, 20, fz); scene.add(fuji);
    const cap = new T.Mesh(new T.ConeGeometry(17, 14.4, 11, 1, true), std('#f6f3f2')); cap.position.set(fujiX, 35.2, fz + 0.4); scene.add(cap);
    const x = fujiX - 10, z = zf(x) - 9, y = height(x, z), red = std('#d1442d');
    box(0.7, 7, 0.7, red, x - 2.6, y + 3.5, z); box(0.7, 7, 0.7, red, x + 2.6, y + 3.5, z);
    box(8, 0.6, 0.9, red, x, y + 5.6, z); box(8.8, 0.7, 1, '#2b2522', x, y + 7.2, z); box(0.5, 1.4, 0.6, red, x, y + 6.3, z);
  }

  /* --- images: project billboards at the Workshop, photo prints at Detours --- */
  const loader = new T.TextureLoader();
  const loadTex = src => { const t = loader.load(src); t.anisotropy = 4; return t; };
  [['img/lightbend.jpg', 2], ['img/uploadsaathi.jpg', 11], ['img/looseleaf.jpg', 20], ['img/crackjlpt.jpg', 29]].forEach(([src, dx], i) => {
    const x = 3 * SP + dx, z = zf(x) - 8.5 - (i % 2) * 2.5, g = new T.Group();
    g.position.set(x, height(x, z), z); g.rotation.y = -0.05 - i * 0.07;
    const frame = shadowy(new T.Mesh(new T.BoxGeometry(7.4, 4.4, 0.3), std('#2c2724'))); frame.position.y = 5.2; g.add(frame);
    const pic = new T.Mesh(new T.PlaneGeometry(7, 3.94), new T.MeshBasicMaterial({ map: loadTex(src) })); pic.position.set(0, 5.2, 0.16); g.add(pic);
    for (let k = -1; k <= 1; k += 2) { const leg = shadowy(new T.Mesh(new T.BoxGeometry(0.25, 3.2, 0.25), std('#2c2724'))); leg.position.set(k * 2.6, 1.6, 0); g.add(leg); }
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
  const clouds = new T.Group();
  { const cm = std('#ffffff', { roughness: 1 }), cg = new T.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 30; i++) {
      const cl = new T.Group(), x = X0 + rand() * (X1 - X0), z = -45 - rand() * 90, y = 24 + rand() * 18;
      for (let k = 0; k < 4; k++) { const b = new T.Mesh(cg, cm); b.position.set(k * 2.4 - 3.6 + rand(), rand() * 1.2, rand() * 1.5); b.scale.setScalar(1.6 + rand() * 1.8); cl.add(b); }
      cl.position.set(x, y, z); cl.userData.v = 0.3 + rand() * 0.5; clouds.add(cl);
    } }
  scene.add(clouds);
  const balloons = [[70, 22, -40, '#cf3f28'], [205, 26, -50, '#2b4f8e'], [330, 20, -30, '#e9b23a']].map(([x, y, z, c]) => {
    const g = new T.Group();
    const env = new T.Mesh(new T.SphereGeometry(2.6, 12, 10), std(c)); env.scale.set(1, 1.15, 1); g.add(env);
    const band = new T.Mesh(new T.SphereGeometry(2.62, 12, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), std('#f6eedb')); band.scale.set(1, 1.15, 1); g.add(band);
    const bask = new T.Mesh(new T.BoxGeometry(0.9, 0.7, 0.9), std('#8a5a3a')); bask.position.y = -3.9; g.add(bask);
    g.traverse(o => { o.castShadow = true; });
    g.position.set(x, y, z); g.userData = { y, x }; scene.add(g); return g;
  });
  const birdG = triGeo([0, 0, 0, -0.9, 0.25, -0.2, -0.2, 0, 0.25, 0, 0, 0, 0.9, 0.25, -0.2, 0.2, 0, 0.25]);
  const birdPos = birdG.attributes.position;
  const birdM = new T.MeshBasicMaterial({ color: '#3b3530', side: T.DoubleSide });
  const birds = Array.from({ length: 9 }, (_, k) => { const b = new T.Mesh(birdG.clone(), birdM); b.userData.k = k; scene.add(b); return b; });

  /* --- the train: a cream and vermilion streamliner with two coaches --- */
  const train = [], wheels = [];
  const cream = std('#f6eedb', { flatShading: false, roughness: 0.45 }), verm = std('#c8432c', { flatShading: false, roughness: 0.45 }), dark = std('#2b2f33', { flatShading: false, roughness: 0.7 });
  const winMat = new T.MeshStandardMaterial({ color: '#2a3540', roughness: 0.25, metalness: 0.3, emissive: '#ffcf7a', emissiveIntensity: 0 });
  function car(kind) {
    const g = new T.Group(), Lc = 5.2;
    const body = shadowy(new T.Mesh(new T.BoxGeometry(Lc, 1.7, 1.9), cream)); body.position.y = 1.55; g.add(body);
    const roof = shadowy(new T.Mesh(new T.BoxGeometry(Lc, 0.32, 1.7), dark)); roof.position.y = 2.55; g.add(roof);
    const band = new T.Mesh(new T.BoxGeometry(Lc + 0.02, 0.36, 1.94), verm); band.position.y = 1.0; g.add(band);
    const win = new T.Mesh(new T.BoxGeometry(Lc * 0.86, 0.5, 1.95), winMat); win.position.y = 1.85; g.add(win);
    const skirt = shadowy(new T.Mesh(new T.BoxGeometry(Lc - 0.4, 0.4, 1.6), dark)); skirt.position.y = 0.55; g.add(skirt);
    for (let k = -1; k <= 1; k += 2) for (let s = -1; s <= 1; s += 2) {
      const w = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.2, 14), dark); w.rotation.x = Math.PI / 2; w.position.set(k * 1.7, 0.5, s * 0.78); g.add(w); wheels.push(w);
    }
    if (kind === 'loco') {
      const nose = shadowy(new T.Mesh(new T.SphereGeometry(1, 22, 14, 0, Math.PI), cream)); nose.rotation.y = Math.PI / 2; nose.scale.set(0.96, 0.95, 1.5); nose.position.set(Lc / 2, 1.55, 0); g.add(nose);
      const nb = new T.Mesh(new T.SphereGeometry(1, 22, 8, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.2), verm); nb.rotation.y = Math.PI / 2; nb.scale.set(0.98, 0.97, 1.52); nb.position.set(Lc / 2, 1.55, 0); g.add(nb);
      const lamp = new T.Mesh(new T.SphereGeometry(0.18, 10, 8), new T.MeshBasicMaterial({ color: '#fff4cf' })); lamp.position.set(Lc / 2 + 1.45, 1.75, 0); g.add(lamp);
      const chim = shadowy(new T.Mesh(new T.CylinderGeometry(0.22, 0.3, 0.7, 10), dark)); chim.position.set(Lc / 2 - 0.4, 2.95, 0); g.add(chim);
      const ws = new T.Mesh(new T.BoxGeometry(0.5, 0.45, 1.5), winMat); ws.position.set(Lc / 2 + 0.6, 2.0, 0); ws.rotation.z = -0.6; g.add(ws);
    }
    if (kind === 'tail') {
      for (let s = -1; s <= 1; s += 2) { const tl = new T.Mesh(new T.SphereGeometry(0.13, 8, 6), new T.MeshBasicMaterial({ color: '#ff3b2a' })); tl.position.set(-Lc / 2 - 0.05, 1.2, s * 0.6); g.add(tl); }
    }
    scene.add(g); return g;
  }
  train.push(car('loco'), car(''), car('tail'));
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

  /* --- resize, pointer --- */
  const anchor = new T.Vector3(), v3 = new T.Vector3(), sd = new T.Vector3(), look = new T.Vector3(), camPos = new T.Vector3(), lookS = new T.Vector3(), tg = new T.Vector3();
  let W = 0, H = 0, portrait = false;
  function resize() {
    W = innerWidth; H = innerHeight; portrait = W / H < 0.9;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.fov = portrait ? 55 : 40; camera.updateProjectionMatrix();
    measure();
  }
  addEventListener('resize', resize); resize();
  if (document.fonts) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.querySelector('main'));
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / W - 0.5; mouse.ty = e.clientY / H - 0.5; }, { passive: true });

  /* --- riding round the loop: going back to Departure from the far end goes forward --- */
  let trainS = Sx(progress()), lastS = trainS, dist = 0, prevT = performance.now(), joint = 0, wasMoving = false, still = 0, first = true;
  const dbg = location.search.includes('debug');
  let loopMode = false, lastP = progress(), pStill = 0;
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const idx = stops.findIndex(s => '#' + s.id === a.getAttribute('href'));
    if (idx >= 0 && idx <= 1 && sToP(trainS) > N - 1.6) { loopMode = true; pStill = 0; }
  });
  function placeCar(g, s) {
    const u = (((s % L) + L) % L) / L;
    curve.getPointAt(u, v3); curve.getTangentAt(u, tg);
    g.position.set(v3.x, 0.12, v3.z); g.rotation.y = -Math.atan2(tg.z, tg.x);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - prevT) / 1000); prevT = now; const t = now / 1000;
    const p = progress();
    if (Math.abs(p - lastP) > 1e-4) pStill = 0; else pStill += dt;
    lastP = p;
    if (loopMode && pStill > 1.5 && p > 1.2) loopMode = false;        // they scrolled somewhere else instead
    let target = loopMode ? S[0] + L : Sx(p);
    if (!loopMode && trainS > L) trainS -= L;
    let step = (target - trainS) * (reduce ? 1 : 1 - Math.exp(-dt * 2.6));
    if (loopMode) step = Math.max(step, Math.min(target - trainS, 6 * dt));
    const maxV = reduce ? 1e9 : 110 * dt;
    step = Math.max(-maxV, Math.min(maxV, step));
    trainS += step;
    if (loopMode && trainS >= S[0] + L - 0.05) { trainS = S[0]; lastS -= L; loopMode = false; }
    const vel = (trainS - lastS) / Math.max(dt, 1e-3); lastS = trainS; dist += Math.abs(vel * dt);
    const speed = Math.min(1, Math.abs(vel) / 40);
    const cp = sToP(trainS);
    train.forEach((g, k) => placeCar(g, trainS - k * 5.6));
    wheels.forEach(w => { w.rotation.y = dist / 0.34; });

    // camera: outside the loop's front, a little above; follows the train all the way round
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const tp = train[0].position, tx = tp.x - 2.8 * Math.cos(train[0].rotation.y), tz = tp.z;
    const orbit = Math.sin(cp * 1.3) * 3, rear = smooth(18, 48, tz);          // on the line round the back
    if (portrait) { v3.set(tx - 1 + orbit, 15 + speed * 1.5 + rear * 6, tz + 34); look.set(tx + 1, -7 + rear * 5, tz - 6); }
    else { v3.set(tx - 13 + orbit + mouse.x * 4, 12.5 + speed * 1.5 - mouse.y * 2.5 + rear * 7, tz + 30 + rear * 6); look.set(tx - 9, 3, tz - 8 - rear * 10); }
    // smooth the camera's offset from the train, not its world position, so it never falls behind
    anchor.set(tx, 0, tz); v3.sub(anchor); look.sub(anchor);
    if (first || reduce) { camPos.copy(v3); lookS.copy(look); } else { const a = 1 - Math.exp(-dt * 5); camPos.lerp(v3, a); lookS.lerp(look, a * 1.2); }
    first = false;
    camera.position.copy(camPos).add(anchor); camera.lookAt(look.copy(lookS).add(anchor));
    sky.position.copy(camera.position);

    // light and colour
    lerpC(cp, 'top', skyU.uTop.value); lerpC(cp, 'hor', skyU.uHor.value);
    lerpC(cp, 'sun', sun.color); sun.intensity = lerpN(cp, 'si');
    lerpC(cp, 'hs', hemi.color); lerpC(cp, 'hg', hemi.groundColor);
    scene.fog.color.copy(skyU.uHor.value);
    const az = lerpN(cp, 'az'), el = lerpN(cp, 'el');
    sd.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.6 + 0.4).normalize();
    skyU.uSun.value.copy(sd); skyU.uSunC.value.copy(sun.color);
    sun.target.position.set(tx - 4, 0, tz - 6);
    sun.position.copy(sun.target.position).addScaledVector(sd, 100);
    skyU.uStars.value = lerpN(cp, 'stars'); skyU.uTime.value = t;
    waterU.uTime.value = t; waterU.uHor.value.copy(skyU.uHor.value);
    const lights = lerpN(cp, 'lights');
    winMat.emissiveIntensity = 0.12 + lights * 1.1;
    lampMats.forEach(m => { m.emissiveIntensity = 0.2 + lights * 1.6; });
    towerMats.forEach(m => { m.emissiveIntensity = 0.3 + lights * 1.4; });
    beacon.visible = Math.sin(t * 3) > 0.2;
    bhU.uTime.value = t; bhU.uA.value = weight(cp, 3, 0.9); bh.lookAt(camera.position); bh.visible = bhU.uA.value > 0.01;
    petU.uTime.value = t; petU.uA.value = weight(cp, 5, 0.8) * 0.9;

    // living details
    clouds.children.forEach(c => { c.position.x += c.userData.v * dt; if (c.position.x > X1 + 20) c.position.x = X0 - 20; });
    balloons.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * 0.4 + i * 2) * 1.2; b.position.x = b.userData.x + Math.sin(t * 0.05 + i) * 12; b.rotation.y = t * 0.1 + i; });
    boats.forEach((b, i) => { b.position.y = -0.25 + Math.sin(t * 1.4 + i) * 0.12; b.rotation.z = Math.sin(t * 1.1 + i) * 0.08; b.rotation.y = i; });
    planes.forEach(pl => { const k = pl.userData.k, a = t * 0.35 + k * 2.1, r = 9 + k * 2.5;
      pl.position.set(seaX - 4 + Math.cos(a) * r, 7 + k * 1.5 + Math.sin(t * 1.3 + k) * 0.8, zf(seaX) - 16 + Math.sin(a) * r * 0.6);
      pl.rotation.set(Math.sin(t + k) * 0.2, -a, Math.cos(a) * 0.35); });
    prints.forEach(g => { g.position.y = g.userData.y + Math.sin(t * 0.9 + g.userData.k) * 0.25; g.rotation.y = Math.sin(t * 0.5 + g.userData.k) * 0.18; g.rotation.z = Math.sin(t * 0.7 + g.userData.k * 2) * 0.04; });
    birds.forEach(b => {
      const k = b.userData.k, row = Math.floor((k + 1) / 2), side = k % 2 ? 1 : -1;
      const fx = ((t * 6 + 200) % 700) - 300 + tx * 0.6;
      b.position.set(fx - row * 1.8, 17 + Math.sin(t * 0.7) * 1.5 + row * 0.3, tz - 26 + side * row * 1.6);
      const flap = Math.sin(t * 9 + k) * 0.45, arr = b.geometry.attributes.position;
      arr.setY(1, 0.25 + flap); arr.setY(4, 0.25 + flap); arr.needsUpdate = true;
      b.rotation.y = -Math.PI / 2;
    });
    const loco = train[0], hx = Math.cos(loco.rotation.y), hz = -Math.sin(loco.rotation.y);
    const cx = loco.position.x + hx * 2.2, cz = loco.position.z + hz * 2.2;
    puffs.forEach(m => {
      m.userData.t += dt * (0.35 + speed * 0.6); if (m.userData.t > 1) m.userData.t -= 1;
      const u = m.userData.t, back2 = u * (2 + speed * 6);
      m.position.set(cx - hx * back2, 3.3 + u * 4.5, cz - hz * back2 + Math.sin(u * 6 + m.id) * 0.4);
      m.scale.setScalar(0.5 + u * 1.8); m.material.opacity = 0.75 * (1 - u) * (u < 0.08 ? u / 0.08 : 1);
    });

    renderer.render(scene, camera);

    // rail clacks, arrival chime (by scrolling or by the station buttons), LED board
    const j = Math.floor(trainS / 12);
    if (j !== joint) { if (soundOn()) clack(0.4 + speed); joint = j; }
    if (audio) audio.rumble.gain.value += ((soundOn() ? 0.04 + speed * 0.5 : 0) - audio.rumble.gain.value) * 0.1;
    const moving = Math.abs(vel) > 1.5;
    if (moving) { wasMoving = true; still = 0; } else if (wasMoving && (still += dt) > 0.3) { wasMoving = false; if (Math.abs(cp - Math.round(cp)) < 0.04) { if (soundOn()) chime(); if (dbg) window.__chimes = (window.__chimes || 0) + 1; } }
    updateBoard(cp, moving, vel);
    if (dbg) window.__line = { s: trainS, L, cp, loopMode, x: train[0].position.x, z: train[0].position.z, cam: camera.position.toArray().map(v => +v.toFixed(1)), scr: train[0].position.clone().project(camera).toArray().map(v => +v.toFixed(2)) };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
}
