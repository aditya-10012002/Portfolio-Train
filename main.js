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
  if (marks[0]) marks[0].d = Math.max(marks[0].d, 4);          // at the top of the page, the train is exactly at Departure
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
// how far through a station's words the visitor has read (0 … 1): the camera walks slowly round the platform with it
function readK() {
  const y = scrollY;
  for (let i = 0; i < N; i++) if (y <= marks[i].d + 1 || i === N - 1) { const m = marks[i], end = i === N - 1 ? document.documentElement.scrollHeight - innerHeight : m.d; return end - m.a > 160 ? Math.min(1, Math.max(0, (y - m.a) / (end - m.a))) : 0; }
  return 0;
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
// browsers let sound start only from a touch or a key, and phones count a tap only once the finger lifts: so keep trying until it runs
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
const listen = on => GESTURES.forEach(t => (on ? addEventListener : removeEventListener)(t, unlock, true));
function unlock() {
  if (!soundOn()) return;
  startAudio().then(() => { if (audio && audio.ctx.state === 'running') listen(false); });
}
listen(true);
// no sound from a tab nobody is looking at; it comes back with the visitor
document.addEventListener('visibilitychange', () => {
  if (!audio) return;
  if (document.hidden) { audio.ctx.suspend().catch(() => {}); return; }
  if (soundOn()) { listen(true); audio.ctx.resume().catch(() => {}); }
});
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
  const dbg = location.search.includes('debug');

  /* --- auto quality: the picture is as sharp as this device can draw smoothly ---
     Frame times are watched all the while. If they slip, the detail steps down (sharpness first, then how often and how
     finely shadows are drawn); when there has been room to spare for a while, it steps back up. */
  const QK = 'aditya-line-quality', topPR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  const TIERS = [{ pr: 1, sm: mobile ? 1024 : 2048, still: 3, run: 1 }, { pr: 0.82, sm: 1024, still: 3, run: 1 }, { pr: 0.66, sm: 1024, still: 4, run: 2 }, { pr: 0.5, sm: 512, still: 6, run: 3 }];
  const quality = (() => {
    const fixed = /[?&]q=(\d)/.exec(location.search);
    let tier = 0, buf = [], warm = 80, good = 0, wait = 8, trial = false, before = 0, tried = 0, home = 0, floor = 21.5, n = 0;
    try { tier = Math.min(2, +localStorage.getItem(QK) || 0); } catch (e) {}
    if (fixed) tier = Math.min(TIERS.length - 1, +fixed[1]); else if (dbg && !location.search.includes('auto')) tier = 0;
    const off = fixed || (dbg && !location.search.includes('auto'));
    const Qy = {
      get tier() { return tier; }, onChange: null,
      apply() { root.classList.toggle('plain', tier > 0); renderer.setPixelRatio(Math.max(0.6, topPR * TIERS[tier].pr)); if (Qy.onChange) Qy.onChange(TIERS[tier]); },
      set(k) { k = Math.max(0, Math.min(TIERS.length - 1, k)); if (k === tier) return; tier = k; try { localStorage.setItem(QK, k); } catch (e) {} Qy.apply(); warm = 12; buf.length = 0; },
      // is it time to draw the shadows again? every frame while the train runs, now and then while it stands
      shadows(moving) { const t = TIERS[tier], e = moving ? t.run : t.still; return n++ % e === 0; },
      watch(ms) {
        if (off) return;
        if (ms > 250 || document.hidden) { warm = 20; buf.length = 0; return; }     // the tab was away: that says nothing about speed
        if (warm > 0) { warm--; return; }
        buf.push(ms); if (buf.length < 48) return;
        buf.sort((a, b) => a - b); const mid = buf[24], slow = buf[38]; buf.length = 0;
        if (tried && mid > before * 0.92) {
          // stepping down didn't help: this screen or battery mode simply runs at that pace, so keep the good picture
          if (tried >= 2 || tier === TIERS.length - 1) { floor = Math.max(floor, before * 1.15); tried = 0; Qy.set(home); return; }
        } else if (tried) tried = 0;
        if (mid > floor) {
          good = 0;
          if (trial) { trial = false; wait = Math.min(60, wait * 3); }
          if (tier < TIERS.length - 1) { if (!tried) { before = mid; home = tier; } tried++; Qy.set(tier + 1); }
        } else {
          trial = false;
          if (tier > 0 && slow < floor * 0.86) { if (++good >= wait) { good = 0; trial = true; Qy.set(tier - 1); } } else good = 0;
        }
      }
    };
    return Qy;
  })();
  quality.apply();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  window.AdityaFilm(T);                              // film-like light on every surface (sky.js)
  window.AdityaDepth.air(T);                         // haze with height and distance (depth.js)

  let petU = null;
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
  const batchCut = std('#ffffff', { vertexColors: true });            // the same paint, for what may stand between the lens and a platform (depth.js)
  const batchMat = std('#ffffff', { vertexColors: true }), batchMatSmooth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, flatShading: false });
  // grade: a part's sides darken a little toward the ground, as they would with the light of the sky cut off down there (outside things only)
  function Batch(grade = 0) {
    const pos = [], nor = [], col = [], uvs = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), n = new T.Vector3(), sv = new T.Vector3(), pv = new T.Vector3(), m3 = new T.Matrix3(), c = new T.Color();
    const B = {
      add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uvs2) {
        q.setFromEuler(e.set(rx, ry, rz)); m4.compose(pv.set(x, y, z), q, sv.set(sx, sy, sz)); return B.addM(geo, color, m4, uvs2);
      },
      addM(geo, color, m, uvScale) {            // uvScale: [u, v] to repeat a texture on this part, as texture.repeat would
        const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv;
        m3.getNormalMatrix(m); c.set(color);
        let y0 = 0, y1 = 0; if (grade) { y0 = 1e9; y1 = -1e9; for (let k = 0; k < P.count; k++) { const y = v.fromBufferAttribute(P, k).applyMatrix4(m).y; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        for (let k = 0; k < P.count; k++) {
          v.fromBufferAttribute(P, k).applyMatrix4(m); pos.push(v.x, v.y, v.z);
          n.fromBufferAttribute(Nn, k).applyMatrix3(m3).normalize(); nor.push(n.x, n.y, n.z);
          const q = grade && y1 - y0 > 0.7 && n.y < 0.9 ? 1 - grade * (1 - (v.y - y0) / (y1 - y0)) : 1;
          col.push(c.r * q, c.g * q, c.b * q);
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
  const sOfX = x => { let best = 0, bd = 1e9; pts.forEach((p, k) => { if (p.z < 25) { const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = k; } } }); return best * dS; };
  const plan = window.AdityaSights.plan(zf, dzf, RZ, SP, N);  // where the river, the lane and the tunnel go (sights.js)
  // distance to the line, via buckets of sample points
  const buckets = new Map();
  pts.forEach(p => { const k = Math.floor(p.x / 10); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(p); });
  function lineDist(x, z) {
    const k = Math.floor(x / 10); let d2 = 1e9;
    for (let j = k - 2; j <= k + 2; j++) { const b = buckets.get(j); if (b) for (const p of b) { const dx = p.x - x, dz = p.z - z, q = dx * dx + dz * dz; if (q < d2) d2 = q; } }
    return Math.sqrt(d2);
  }

  // how far something stands from the middle of the nearer track, all the way round the loop: whatever is built beside the line asks here first
  function trackGap(x, z) {
    let bd = 1e9, bi = -1;
    const k = Math.floor(x / 10); for (let j = k - 2; j <= k + 2; j++) { const b = buckets.get(j); if (b) for (const p of b) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < bd) { bd = q; bi = pts.indexOf(p); } } }
    if (bi < 0) return 1e9;
    const n = pts.length - 1, a = pts[(bi - 1 + n) % n], b = pts[(bi + 1) % n], tx = b.x - a.x, tz = b.z - a.z, v = ((x - a.x) * -tz + (z - a.z) * tx) / Math.hypot(tx, tz);
    return bd > 400 ? Math.sqrt(bd) : Math.min(Math.abs(v), Math.abs(v - plan.OFF));
  }
  // a spot beside the rails: ds along the line from station i, v out from the middle of the track (minus: the driver's left)
  function beside(i, ds, v) {
    const u = (((S[i] + ds) / L) % 1 + 1) % 1, p = curve.getPointAt(u), t = curve.getTangentAt(u), l = Math.hypot(t.x, t.z), x = p.x - t.z / l * v, z = p.z + t.x / l * v;
    return { x, z, y: Math.max(-0.4, Math.min(0, height(x, z))), yaw: -Math.atan2(t.z, t.x) };
  }

  /* --- the sky, the sun and the moon as they stand over the visitor's city now (place.js), leaned toward each station's mood (sky.js) --- */
  const place = window.AdityaPlace; let placeWas = place.now;
  const sky = window.AdityaSky(T);
  scene.add(sky.dome);
  scene.fog = new T.Fog(0xffffff, 90, 340);

  const hemi = new T.HemisphereLight(0xffffff, 0x887755, 0.55);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(TIERS[quality.tier].sm, TIERS[quality.tier].sm);
  quality.onChange = q => {
    if (sun.shadow.mapSize.x !== q.sm) { sun.shadow.mapSize.set(q.sm, q.sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    renderer.shadowMap.needsUpdate = true; if (petU) petU.uPR.value = renderer.getPixelRatio();
  };
  // the shadow map moves in whole texels, so shadow edges hold still while the train runs
  const _r = new T.Vector3(), _u = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function placeSun(dir) {
    const tx = 88 / sun.shadow.mapSize.x, ty = 72 / sun.shadow.mapSize.y, p = sun.target.position;
    _r.crossVectors(UP, dir).normalize(); _u.crossVectors(dir, _r);
    const a = p.dot(_r), b = p.dot(_u), c = p.dot(dir);
    p.set(0, 0, 0).addScaledVector(_r, Math.round(a / tx) * tx).addScaledVector(_u, Math.round(b / ty) * ty).addScaledVector(dir, c);
    sun.position.copy(p).addScaledVector(dir, 100);
  }
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 36, bottom: -36, near: 1, far: 220 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* --- terrain: hills, far mountains, the sea, and a flat bed for the line --- */
  const seaNight = C('#27356b'), white1 = C('#ffffff'), moonC = C('#cfdcff');
  const seaX = 4 * SP, cityX = 2 * SP, fujiX = 5 * SP + 6, campusX = SP + 6;
  const hills = (x, z) => 2.6 * Math.sin(x * 0.07 + z * 0.05) * Math.cos(z * 0.09 - x * 0.02) + 1.6 * Math.sin(x * 0.19 + 1.3) * Math.sin(z * 0.17) + 0.8 * Math.sin(x * 0.41 + z * 0.37);
  const seaW = (x, z) => smooth(70, 35, Math.abs(x - seaX)) * smooth(-6, -16, z - zf(x));
  function height(x, z) {
    const d = lineDist(x, z);
    let hgt = (hills(x, z) + 2.4) * (z < zf(x) && x > -40 && x < 402 ? smooth(5, 20, d) : smooth(9, 23, d));   // flat a little further out on the side of the second track
    if (z < 0) hgt += Math.max(0, -z - 45) * 0.25 * (0.6 + 0.4 * Math.sin(x * 0.05 + z * 0.02));
    else if (z < RZ + 50) hgt *= 0.3;
    else hgt = hgt * 0.6 + (z - RZ - 50) * 0.3;
    hgt *= 1 - 0.85 * smooth(45, 20, Math.abs(x - cityX)) * smooth(3, 8, Math.abs(z - zf(x))) * (z < zf(x) ? 1 : 0);
    // flat ground under each station's platform, which runs back about ten units from the line
    { const si = Math.round(x / SP), lz = z - zf(x); if (si >= 0 && si < N) hgt *= 1 - smooth(si === N - 1 ? 14 : 12, si === N - 1 ? 12 : 10, Math.abs(x - si * SP)) * smooth(-13, -10.5, lz) * smooth(1, -1, lz); }
    const rw = plan.riverW(x, z); hgt *= 1 - plan.roadW(x, z); hgt = hgt * (1 - rw) - 3.1 * rw;
    return hgt * (1 - seaW(x, z)) - 3.2 * seaW(x, z);
  }
  // the colours of the land, season by season: open grass, the darker slopes, shore, rock and the far snow
  const LAND = { spring: ['#6c8c58', '#45693f'], summer: ['#5f7f52', '#36583a'], autumn: ['#928654', '#6f6340'], winter: ['#87805c', '#625f47'] };
  const painted = [], landC = new T.Color(), landA = C('#000000'), landB = C('#000000'), sandC = C('#dcc896'), rockC = C('#8f8c88'), snowC = C('#f4f1ea'), bedC = C('#8f8468');
  function paintLand(se) {
    landA.set(LAND[se][0]); landB.set(LAND[se][1]);
    painted.forEach(m => {
      const P = m.geometry.attributes.position, K = m.geometry.attributes.color;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), y = P.getY(i), sea = seaW(x, z);
        if (y < -0.3) landC.copy(sea > 0.02 ? sandC : bedC);
        else if (y > 14) landC.copy(rockC).lerp(snowC, smooth(18, 24, y));
        else landC.copy(landA).lerp(landB, Math.min(1, Math.max(0, smooth(2, 8, y) * 0.8 + Math.sin(x * 0.3) * Math.sin(z * 0.27) * 0.15)));
        if (y > -0.3 && y < 0.25 && sea > 0.2) landC.copy(sandC);
        K.setXYZ(i, landC.r, landC.g, landC.b);
      }
      K.needsUpdate = true;
    });
  }
  const groundMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  {
    const W = X1 - X0, D = 330, sx = mobile ? 200 : 290, sz = mobile ? 110 : 150;
    const g = new T.PlaneGeometry(W, D, sx, sz);
    g.rotateX(-Math.PI / 2);
    g.translate((X0 + X1) / 2, 0, -D / 2 + 140);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    // laid in tiles, so the land behind you or out of sight is never worked out
    const NX = 10, NZ = 5, P = g.attributes.position.array, N3 = g.attributes.normal.array, row = sx + 1;
    for (let cz = 0; cz < NZ; cz++) for (let cx = 0; cx < NX; cx++) {
      const x0 = Math.round(sx * cx / NX), x1 = Math.round(sx * (cx + 1) / NX), z0 = Math.round(sz * cz / NZ), z1 = Math.round(sz * (cz + 1) / NZ), w = x1 - x0 + 1, h = z1 - z0 + 1;
      const tp = new Float32Array(w * h * 3), tn = new Float32Array(w * h * 3), idx = [];
      for (let j = 0; j < h; j++) {
        const at = ((z0 + j) * row + x0) * 3; tp.set(P.subarray(at, at + w * 3), j * w * 3); tn.set(N3.subarray(at, at + w * 3), j * w * 3);
        if (j) for (let i = 1; i < w; i++) { const d = j * w + i, c = d - 1, u = d - w, l = u - 1; idx.push(l, c, u, c, d, u); }
      }
      const t = new T.BufferGeometry(); t.setAttribute('position', new T.BufferAttribute(tp, 3)); t.setAttribute('normal', new T.BufferAttribute(tn, 3)); t.setAttribute('color', new T.BufferAttribute(new Float32Array(w * h * 3), 3)); t.setIndex(idx);
      const tile = new T.Mesh(t, groundMat); tile.receiveShadow = true; tile.matrixAutoUpdate = false; painted.push(tile); scene.add(tile);
      tile.renderOrder = 3;                            // drawn after everything that stands on it, so what they hide is never worked out
    }
  }

  /* --- the sea, with foam where it meets the shore --- */
  const waterU = { uTime: { value: 0 }, uDeep: { value: C('#2f7f95') }, uShal: { value: C('#86cfc9') }, uHor: { value: new T.Color() }, uTop: { value: new T.Color() }, uLitC: { value: new T.Color() }, uLit: { value: new T.Vector3(0, 1, 0) }, uAmb: { value: new T.Color('#ffffff') }, uLitA: { value: 0 } };
  const water = new T.Mesh(new T.PlaneGeometry(220, 190, 1, 1), new T.ShaderMaterial({
    uniforms: waterU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime, uLitA; uniform vec3 uDeep, uShal, uHor, uTop, uLitC, uLit, uAmb;
      void main(){ float w = sin(vW.x * 0.6 + uTime * 1.2) * sin(vW.z * 0.5 - uTime * 0.9) + sin(vW.x * 1.7 - vW.z * 1.3 + uTime * 2.0) * 0.5;
        float far = length(vW - cameraPosition); vec3 V = (vW - cameraPosition) / far;
        // ripples: three crossing swells, bent by a slower one so they never line up
        vec2 q = vW.xz + vec2(sin(vW.z * 0.21 + uTime * 0.5), sin(vW.x * 0.17 - uTime * 0.4)) * 2.2;
        float a1 = dot(q, vec2(0.83, 0.55)) * 1.1 + uTime * 1.3, a2 = dot(q, vec2(-0.42, 0.91)) * 1.7 - uTime * 1.1, a3 = dot(q, vec2(0.97, -0.24)) * 2.9 + uTime * 1.9;
        vec2 rp = vec2(0.83, 0.55) * cos(a1) * 0.05 + vec2(-0.42, 0.91) * cos(a2) * 0.045 + vec2(0.97, -0.24) * cos(a3) * 0.035;
        vec3 n = normalize(vec3(rp.x, 1.0, rp.y) * vec3(1.0 - smoothstep(60.0, 240.0, far) * 0.6, 1.0, 1.0 - smoothstep(60.0, 240.0, far) * 0.6));
        vec3 R = reflect(V, n); float fr = pow(1.0 - max(dot(-V, n), 0.0), 3.0);
        vec3 c = mix(uShal, uDeep, smoothstep(-10.0, -60.0, vW.z)) * uAmb;
        c = mix(c, mix(uHor, uTop, clamp(R.y * 2.2, 0.0, 1.0)), fr * 0.75);
        c += (vec3(0.25) + uAmb * 0.75) * smoothstep(1.15, 1.45, w) * 0.3;
        // the path of light the sun or the moon lays on the sea
        float g = max(dot(R, uLit), 0.0); c += uLitC * (pow(g, 40.0) * 0.35 + smoothstep(0.985, 0.999, g) * 0.75) * uLitA;
        c = mix(c, uHor, smoothstep(110.0, 340.0, far));
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  water.rotation.x = -Math.PI / 2; water.position.set(seaX, -0.55, -105); water.renderOrder = 2.5;     // drawn just before the ground, so the sea bed under it costs nothing
  scene.add(water);

  /* --- the line: ballast, sleepers, rails, telegraph poles --- */
  let bed = null; const sleeperMat = std('#6e4c36'), sleeperParts = [];
  {
    const n = pts.length - 1, tan = [];
    for (let k = 0; k <= n; k++) { const a = pts[(k - 1 + n) % n], b = pts[(k + 1) % n]; tan.push(new T.Vector3().subVectors(b, a).setY(0).normalize()); }
    const ribbon = (half, y, color, rough, metal, offs = [0], rag = 0) => {     // offs: one strip for each distance to the side; rag: a stony, uneven edge, and none of it on the bridges
      const pos = [], idx = [];
      const join = rag && offs.length > 1 ? 0.45 : 0;                       // the two beds of stones meet between the tracks
      for (const off of offs) for (let k = 0; k <= n; k++) {
        const p = pts[k], t = tan[k], px = -t.z, pz = t.x, j = k % n, a = half + (off ? join : 0) + rag * (Math.sin(j * 2.3 + off) + Math.sin(j * 5.1 + 1)), b = half + (off ? 0 : join) + rag * (Math.sin(j * 1.9 + 2) + Math.sin(j * 4.3 + off)), at = pos.length / 3;
        pos.push(p.x + px * (off - a), y, p.z + pz * (off - a), p.x + px * (off + b), y, p.z + pz * (off + b));
        if (k > 0 && !(rag && plan.overRiver(p.x, p.z))) idx.push(at - 2, at - 1, at, at - 1, at + 1, at);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide }));
      m.receiveShadow = true; scene.add(m); return m;
    };
    const O2 = plan.OFF;                             // the second track, for trains the other way
    bed = ribbon(2.15, 0.06, '#b9a585', 1, 0, [0, O2], 0.09);
    // close by, the bed is broken stone; further off than a few coaches a stone is smaller than a pixel, and it is one even colour again
    bed.material.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vSt;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vSt = vec3(position.x, position.z, -mvPosition.z);');
      sh.fragmentShader = 'varying vec3 vSt;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float near = smoothstep(46.0, 12.0, vSt.z);
          if (near > 0.01) { vec2 q = vSt.xy * 3.4; q += vec2(sin(q.y * 0.9 + 1.0), sin(q.x * 1.1)) * 0.4; q += (q.x + q.y) * 0.366; vec2 id = floor(q), f = q - id; float up = step(f.y, f.x), h = fract(sin(dot(id + up * 0.37, vec2(12.9898, 78.233))) * 43758.5453);
            diffuseColor.rgb *= 1.0 + near * ((h - 0.5) * 0.42 + (up - 0.5) * 0.10); } }`);
    };
    // the rails stand up from the sleepers: a bright top and a rusty side each way
    {
      const pos = [], nor = [], col = [], idx = [], top = C('#dfe3e8'), side = C('#7d5a48');
      for (const off of [-0.62, 0.62, O2 - 0.62, O2 + 0.62]) for (const [a, ya, b, yb, nx, ny, c] of [[-0.06, 0.33, 0.06, 0.33, 0, 1, top], [0.06, 0.33, 0.085, 0.22, 1, 0.2, side], [-0.085, 0.22, -0.06, 0.33, -1, 0.2, side]]) for (let k = 0; k <= n; k++) {
        const p = pts[k], t = tan[k], px = -t.z, pz = t.x, at = pos.length / 3;
        if (ny < 1 && p.z > 30) continue;                 // nobody comes that near on the way round the back
        pos.push(p.x + px * (off + a), ya, p.z + pz * (off + a), p.x + px * (off + b), yb, p.z + pz * (off + b));
        for (let q = 0; q < 2; q++) { nor.push(px * nx, ny, pz * nx); col.push(c.r, c.g, c.b); }
        if (k > 0 && !(ny < 1 && pts[k - 1].z > 30)) idx.push(at - 2, at - 1, at, at - 1, at + 1, at);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45 })); m.receiveShadow = true; scene.add(m);
    }
    const sleepers = curve.getSpacedPoints(Math.round(L / 0.9));
    // in stretches, so only those near the camera are drawn
    const slG = new T.BoxGeometry(0.42, 0.16, 2.3), PER = 60, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s1 = new T.Vector3(1, 1, 1), v = new T.Vector3();
    slG.setIndex([...slG.index.array].filter((_, k) => Math.floor(k / 6) !== 3));       // nobody sees the underside
    for (let i0 = 0; i0 < sleepers.length; i0 += PER) {
      const part = sleepers.slice(i0, i0 + PER), sl = new T.InstancedMesh(slG, sleeperMat, part.length * 2);
      part.forEach((p, j) => {
        const t = curve.getTangentAt((i0 + j) / (sleepers.length - 1)), l = Math.hypot(t.x, t.z);
        e.set(0, -Math.atan2(t.z, t.x), 0); q.setFromEuler(e);
        m4.compose(v.set(p.x, 0.16, p.z), q, s1); sl.setMatrixAt(j, m4);
        m4.setPosition(p.x - t.z / l * O2, 0.16, p.z + t.x / l * O2); sl.setMatrixAt(j + part.length, m4);
      });
      sl.receiveShadow = true; scene.add(sl); sleeperParts.push([sl, part[Math.floor(part.length / 2)]]);
    }
    // telegraph poles on the far side of the front line, with sagging wires
    const poleXs = []; for (let x = -30; x <= 410; x += 14) if (Math.abs(((x % SP) + SP) % SP - 0) > 8 && Math.abs(((x % SP) + SP) % SP - SP) > 8 && !plan.overRiver(x, 0) && !plan.inTunnel(x, zf(x), 1)) poleXs.push(x);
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

  const glow = window.AdityaGlow(T, { scene });     // lamplight after dark, and the engine's steam (glow.js)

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
    const SB = Batch(0.3);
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
    // seen from outside, the name stands on a smaller board at the far end instead, on the back fence, where it hides nobody; it reads from both sides
    const signO = new T.Group(), OB = Batch(), ox = len / 2 - 1.4, sm = new T.MeshBasicMaterial({ map: signMap });
    OB.add(new T.BoxGeometry(2.66, 1.12, 0.1), '#2f3a37', 0, 1.86, 0); for (let k = -1; k <= 1; k += 2) OB.add(new T.BoxGeometry(0.1, 2.44, 0.1), '#2f3a37', k * 1.28, 1.2, 0);
    for (const k of [1, -1]) { const f = new T.Mesh(new T.PlaneGeometry(2.54, 0.992), sm); f.position.set(0, 1.86, k * 0.056); if (k < 0) f.rotation.y = Math.PI; signO.add(f); }
    signO.add(OB.mesh()); signO.position.set(ox, 0, -8.79); signO.visible = false; g.add(signO);
    g.add(SB.mesh());
    const lm = new T.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb050', emissiveIntensity: 0 }); lampMats.push(lm);
    const LB = Batch();
    for (let k = -1; k <= 1; k += 2) LB.add(new T.CylinderGeometry(0.22, 0.22, 0.5, 8), '#ffffff', k * len * 0.3, 3.6, -3.3);
    lm.vertexColors = true; g.add(LB.mesh(lm, false));
    for (let k = -1; k <= 1; k += 2) {
      const lx = k * len * 0.3, at = (px, pz) => [x + px * Math.cos(a) + pz * Math.sin(a), z - px * Math.sin(a) + pz * Math.cos(a)], h = at(lx, -3.3), q = at(lx, -4.6);
      glow.halo(h[0], 3.6, h[1], 2.6, '#ffb45e', 0.8); glow.pool(q[0], 0.95, q[1], 4.4, '#ff9f45', 0.5, 3.0);
    }
    // a bench and a flower box (life.js replaces these with each station's own furniture)
    const EB = Batch();
    EB.add(new T.BoxGeometry(1.8, 0.12, 0.5), '#8a5a3a', -len * 0.2, 1.4, -3.9);
    EB.add(new T.BoxGeometry(1.6, 0.4, 0.5), '#7a5a3c', len * 0.42, 1.1, -4.2);
    EB.add(new T.IcosahedronGeometry(0.42, 0), i % 2 ? '#e8708a' : '#f0b13a', len * 0.42, 1.45, -4.2, 0, 0, 0, 1.8, 0.7, 0.6);
    const extras = EB.mesh(); g.add(extras);
    scene.add(g);
    stInfo.push({ x, z, a, len, extras: [extras], signG, signO, signMap, signX: len * 0.2 });
  }
  for (let i = 0; i < N; i++) station(i);

  /* --- trees and sakura --- */
  const treeSpots = [], sakuraSpots = [];
  for (let i = 0; i < (mobile ? 520 : 820); i++) {
    const x = X0 + rand() * (X1 - X0); let z = -110 + rand() * 230;
    // the strip where the outside camera travels stays open: what would grow there stands a little further back, behind it
    { const v = z - zf(x); if (x > -45 && x < 405 && v > 6.9 && v < 20) z = zf(x) + 31 + (v - 7) * 0.2; }
    const d = lineDist(x, z);
    if (d < 7 || seaW(x, z) > 0.05 || (Math.abs(x - cityX) < 40 && z < zf(x))) continue;
    if (z > zf(x) + 20 && z < RZ + 55 && Math.abs(z - RZ) > 5 && !(z - zf(x) > 30 && z - zf(x) < 34)) continue;      // keep the camera's view clear
    if (Math.abs(x - (SP - 1)) < 19 && Math.abs(z - (zf(SP + 6) - 19)) < 8) continue;      // not inside the campus
    const y = height(x, z); if (y > 13) continue;
    if (trackGap(x, z) < 5) { rand(); rand(); continue; }      // nor so near the second track that a branch would brush a train
    (Math.abs(x - fujiX) < 45 && z < 30 && rand() < 0.6 ? sakuraSpots : treeSpots).push([x, y, z, 0.7 + rand() * 0.8]);
  }
  for (const l of [treeSpots, sakuraSpots]) for (let i = l.length; i--;) if (Math.abs(l[i][0] - (campusX - 5.5)) < 16.5 && Math.abs(l[i][2] - (zf(campusX) - 26.5)) < 8) l.splice(i, 1);      // nor where the campus stands now
  // what the train passes between stations: the second track's express, a level crossing, a bridge, a tunnel (sights.js)
  const uAt = s => (((s % L) + L) % L) / L;
  const sights = window.AdityaSights(T, { scene, Batch: () => Batch(0.22), batchMat, groundMat, glow, plan, curve, L, uAt, sOfX, reduce, waterU });
  const depth = window.AdityaDepth(T, { scene, N, reduce, mobile, station: k => ({ x: k * SP, z: zf(k * SP), a: -Math.atan(dzf(k * SP)) }), side: (x, z) => { const d = dzf(x), l = Math.hypot(1, d); return [(z - zf(x)) / l, -d / l, 1 / l]; }, ground: (x, z) => Math.max(height(x, z), plan.inHill(x, z, 3) ? plan.moundTop(x, z) : -9) });      // what makes the outside view deep (depth.js)
  painted.push(...sights.hillPaint); sights.hillPaint.forEach(m => { m.renderOrder = 3; }); bed.renderOrder = 2;
  const places = window.AdityaSound({ audio: () => audio, on: soundOn });      // the sound of each place (sound.js)
  // the seasons, the weather, the woods and the grass (nature.js)
  let paintFields = null;
  const nature = window.AdityaNature(T, {
    hill: plan.moundTop, hillX: (plan.TUN[0] + plan.TUN[1]) / 2, scene, mobile, reduce, zf, height, lineDist, trackGap, RZ, SP, seaW, onPlant: (x, z, s) => depth.shade(x, z, 0.5 * s, 0.5 * s, 0, 1.5 * s, 0.62), trees: treeSpots, sakura: sakuraSpots, free: plan.free, onSeason: se => { paintLand(se); if (paintFields) paintFields(se); },
    onPlatform: (x, z) => { const i = Math.round(x / SP), d = z - zf(x); return i >= 0 && i < N && Math.abs(x - i * SP) < (i === N - 1 ? 12 : 10) && d > -13 && d < 0; }
  });
  nature.weathered(groundMat, { ripple: true, shine: 0.3 }); nature.weathered(batchMat, { minY: 1.5 }); nature.weathered(batchCut, { minY: 1.5 }); depth.clear(batchCut); depth.clear(glow.paneMat); nature.weathered(bed.material, { amount: 0.6, key: 'bed' }); nature.weathered(sleeperMat, { amount: 0.5 });
  const box = (w, h, d, c, x, y, z, ry = 0) => { const m = shadowy(new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'string' ? std(c) : c)); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };

  /* --- across the line: rice fields and a few farmhouses, which you see once the view is turned round --- */
  const fields = { rows: [], mesh: null };
  {
    const P = [], Nn = [], Q = [], FM = Batch(0.2), quad = (a, b, c, d) => { for (const v of [a, b, c, a, c, d]) P.push(...v), Nn.push(0, 1, 0); };
    const plot = (x, z, w, d, k) => {
      if (![[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([a, b]) => plan.free(x + a * w / 2, z + b * d / 2, 1.5) && trackGap(x + a * w / 2, z + b * d / 2) > 5)) return;
      let y = -9, y0 = 9; for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) { const h = height(x + a * w / 2, z + b * d / 2); y = Math.max(y, h); y0 = Math.min(y0, h); } y += 0.1;
      FM.add(new T.BoxGeometry(w + 0.7, y - y0 + 0.5, d + 0.7), '#7b8a52', x, (y + y0 - 0.5) / 2 + 0.06, z);      // the bank round it
      const n = Math.max(6, Math.round(d / 0.8)); for (let i = 0; i < n; i++) { const za = z - d / 2 + i / n * d, zb = za + d / n; quad([x - w / 2, y + 0.075, zb], [x + w / 2, y + 0.075, zb], [x + w / 2, y + 0.075, za], [x - w / 2, y + 0.075, za]); Q.push([i % 2, k]); }
    };
    for (let bx = -26, k = 0; bx < 386; bx += 21, k++) {
      const z0 = zf(bx) + 41, w = 15 + (k * 7 % 4); if (k % 5 !== 3) { plot(bx, z0, w, 5.2, k % 3); if (z0 + 6 < RZ - 6) plot(bx + 1.5, z0 + 6, w - 3, 4.6, (k + 1) % 3); }
      if (k % 3 !== 1) { const z1 = RZ + 13 + (k * 5 % 7); plot(bx + 4, z1, w + 1, 7, (k + 2) % 3); plot(bx + 2, z1 + 8.4, w - 2, 6.6, k % 3); if (k % 2) plot(bx + 6, z1 + 16.4, w, 6.4, (k + 1) % 3); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(P.length), 3));
    fields.rows = Q; fields.mesh = new T.Mesh(g, nature.weathered(std('#ffffff', { vertexColors: true }), { key: 'field' })); fields.mesh.receiveShadow = true; scene.add(fields.mesh);
    // low farmhouses with wide roofs, and a scarecrow
    [[-12, 46, 0.1], [52, 49, -0.12], [196, 47, 0.08], [262, 45, -0.1], [352, 48, 0.12], [118, RZ + 44, 0], [230, RZ + 41, 0.1], [20, RZ + 46, -0.1], [318, RZ + 45, 0.05]].forEach(([x, dz, ry], i) => {
      const z = dz > RZ ? dz : zf(x) + dz; if (!plan.free(x, z, 5) || trackGap(x, z) < 7) return; const y = height(x, z), c = Math.cos(ry), sn = Math.sin(ry), at = (a, b) => [x + a * c + b * sn, z - a * sn + b * c];
      FM.add(new T.BoxGeometry(7, 2.4, 4.2), i % 2 ? '#e9dcc2' : '#d9c6a4', x, y + 1.2, z, 0, ry); FM.add(new T.BoxGeometry(7.2, 2.6, 4.4), '#8f8372', x, y - 1.1, z, 0, ry); FM.add(new T.CylinderGeometry(0.62, 1, 1.9, 4, 1), i % 3 ? '#5f5646' : '#465a62', x, y + 3.3, z, 0, ry + Math.PI / 4, 0, 5.4, 1, 5.4);
      const e = at(-5.4, 0.8), ey = height(e[0], e[1]); FM.add(new T.BoxGeometry(2.6, 1.8, 2.8), '#a88d63', e[0], ey + 0.9, e[1], 0, ry); FM.add(new T.ConeGeometry(2.3, 1.1, 4), '#6f6353', e[0], ey + 2.3, e[1], 0, ry + Math.PI / 4);
      for (const k of [-1.9, 0, 1.9]) { const f = at(k, -2.12), b = at(k, 2.12); glow.pane(f[0], y + 1.35, f[1], 1.1, 1.1, ry + Math.PI); glow.pane(b[0], y + 1.35, b[1], 1.1, 1.1, ry); } const q = at(0, -4); glow.pool(q[0], y + 0.12, q[1], 3, '#ffa64f', 0.2);
      depth.shade(x, z, 7, 4.2, ry, 1.6, 0.8); depth.roof(x, z, 4.2, 3, y + 4.4);
    });
    [[7, 40], [214, 41]].forEach(([x, dz]) => { const z = zf(x) + dz, y = height(x, z); FM.add(new T.BoxGeometry(0.1, 2.2, 0.1), '#7a5a3c', x, y + 1.1, z); FM.add(new T.BoxGeometry(1.5, 0.12, 0.12), '#7a5a3c', x, y + 1.6, z); FM.add(new T.BoxGeometry(0.62, 0.8, 0.3), '#35558c', x, y + 1.42, z); FM.add(new T.IcosahedronGeometry(0.24, 0), '#ead7b5', x, y + 2.05, z); FM.add(new T.ConeGeometry(0.52, 0.3, 9), '#d8b45c', x, y + 2.3, z); });
    scene.add(FM.mesh());
  }
  // young rice in water in spring, green in summer, gold in autumn, stubble in winter
  paintFields = se => {
    const C2 = { spring: [['#8fb6bd', '#9ec4c6'], ['#86adb8', '#97b98f'], ['#94bbc0', '#8fb488']], summer: [['#6d9c45', '#7dad4e'], ['#75a549', '#669440'], ['#83b154', '#709f46']], autumn: [['#d3ae48', '#e0bf5c'], ['#c79f3f', '#d8b551'], ['#a9914e', '#b79f58']], winter: [['#93835c', '#a3936a'], ['#8b7b56', '#9b8b63'], ['#99895f', '#8d7d58']] }[se], a = fields.mesh.geometry.attributes.color, q = new T.Color();
    fields.rows.forEach(([odd, k], i) => { q.set(C2[k][odd]); for (let v = 0; v < 6; v++) a.setXYZ(i * 6 + v, q.r, q.g, q.b); }); a.needsUpdate = true;
  };
  paintFields(nature.S.season || 'spring');

  /* --- Departure: a little town --- */
  { const HB = Batch(0.26);
    [[-14, -12, '#efe3cb', '#a8432f'], [-7, -17, '#f6ecd8', '#3f6a57'], [8, -13, '#eadbbf', '#a8432f'], [15, -18, '#f3e9d5', '#46536b'], [23, -12, '#ecdfc6', '#3f6a57'], [-22, -16, '#f1e4cc', '#46536b']].forEach(([dx, dz, wall, roofC]) => {
      const x = dx, z = zf(x) + dz, y = height(x, z);
      HB.add(new T.BoxGeometry(4, 3, 4), wall, x, y + 1.5, z); HB.add(new T.BoxGeometry(4.2, 3, 4.2), '#a79a86', x, y - 1.42, z);   // on a stone footing, down into the slope
      HB.add(new T.ConeGeometry(3.4, 2, 4), roofC, x, y + 4, z, 0, Math.PI / 4); depth.shade(x, z, 4.2, 4.2, 0, 1.6, 0.8);
      for (const s of [-1, 1]) { glow.pane(x + s * 0.95, y + 1.75, z + 2.02, 0.85, 0.85); glow.pane(x + s * 2.02, y + 1.75, z + 0.6, 0.8, 0.85, s * Math.PI / 2); glow.pane(x + s * 0.95, y + 1.75, z - 2.02, 0.7, 0.75, Math.PI); }
      depth.roof(x, z, 2.6, 2.6, y + 5);
      glow.pool(x, y + 0.12, z + 3.0, 2.2, '#ffa64f', 0.2);
    });
    scene.add(HB.mesh(batchCut)); }

  /* --- Origins: campus with a clock tower --- */
  const campusHands = [], campusInk = depth.clear(new T.MeshBasicMaterial({ color: '#221d19' }));
  {
    const x = campusX, z = zf(x) - 28, y = height(x, z) - 1, CB = Batch(0.26);
    CB.add(new T.BoxGeometry(16, 6, 7), '#c06d50', x, y + 3, z); CB.add(new T.BoxGeometry(16.4, 8, 7.4), '#a79a86', x, y - 3.9, z); CB.add(new T.BoxGeometry(10.4, 8, 6.4), '#a79a86', x - 14, y - 3.9, z + 3);
    CB.add(new T.BoxGeometry(4, 14, 4), '#b5604a', x, y + 7, z + 0.5);
    // its clock keeps the line's time, like every other one, and has a face on both sides
    for (const k of [1, -1]) {
      const cz = z + 0.5 + k * 2.03, at = new T.Group(); CB.add(new T.CircleGeometry(1.42, 28), '#2f3a37', x, y + 11.5, cz, 0, k < 0 ? Math.PI : 0); CB.add(new T.CircleGeometry(1.3, 28), '#fbf6ea', x, y + 11.5, cz + k * 0.03, 0, k < 0 ? Math.PI : 0);
      for (let h = 0; h < 12; h++) { const a = h * Math.PI / 6; CB.add(new T.BoxGeometry(h % 3 ? 0.05 : 0.1, h % 3 ? 0.14 : 0.22, 0.02), '#2b2522', x + Math.sin(a) * 1.1, y + 11.5 + Math.cos(a) * 1.1, cz + k * 0.05, 0, 0, -a); }
      at.position.set(x, y + 11.5, cz + k * 0.08); if (k < 0) at.rotation.y = Math.PI;
      const hand = (w, l) => { const g = new T.BoxGeometry(w, l, 0.04); g.translate(0, l / 2 - 0.12, 0); const m = new T.Mesh(g, campusInk); at.add(m); return m; }; campusHands.push([hand(0.15, 0.78), hand(0.1, 1.12)]); scene.add(at);
    }
    CB.add(new T.ConeGeometry(3.2, 3, 4), '#3f6a57', x, y + 15.5, z + 0.5, 0, Math.PI / 4);
    CB.add(new T.BoxGeometry(10, 4, 6), '#cc8366', x - 14, y + 2, z + 3); depth.shade(x, z, 16.4, 7.4, 0, 2, 0.8); depth.shade(x - 14, z + 3, 10.4, 6.4, 0, 2, 0.8);
    for (let r = 0; r < 2; r++) { for (let k = 0; k < 7; k++) if (Math.abs(k - 3) > 0.5) glow.pane(x - 6.3 + k * 2.1, y + 1.7 + r * 2.4, z + 3.52, 1.05, 1.35); for (let k = 0; k < 4; k++) glow.pane(x - 17.3 + k * 2.2, y + 1.15 + r * 1.75, z + 6.02, 1.0, 1.0); }
    for (let r = 0; r < 3; r++) glow.pane(x, y + 2.4 + r * 2.6, z + 2.52, 0.9, 1.4);
    for (let r = 0; r < 2; r++) { for (let k = 0; k < 7; k++) glow.pane(x - 6.3 + k * 2.1, y + 1.7 + r * 2.4, z - 3.52, 1.05, 1.35, Math.PI); for (let k = 0; k < 4; k++) glow.pane(x - 17.3 + k * 2.2, y + 1.15 + r * 1.75, z - 0.02, 1.0, 1.0, Math.PI); for (const [px, pz, w] of [[8.02, 0, 1], [-19.02, 3, 0.9]]) for (let k = -1; k <= 1; k++) glow.pane(x + px, y + 1.5 + r * 2.1 * w, z + pz + k * 1.9, 1.0, 1.1, Math.sign(px) * Math.PI / 2); }
    depth.roof(x, z, 8.4, 3.8, y + 6); depth.roof(x - 14, z + 3, 5.2, 3.2, y + 4);
    glow.halo(x, y + 11.5, z + 2.9, 4, '#ffe2a0', 0.5);
    scene.add(CB.mesh(batchCut));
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
  depth.clear(towerMat);
  const towerMats = [towerMat], TWB = Batch(0.34), RFB = Batch();
  const towerCols = ['#e2d6c0', '#a9c0d2', '#d2bea2', '#8aa2b6', '#ece4d3'];
  for (let i = 0; i < 34; i++) {
    const x = cityX - 26 + rand() * 60, z = zf(x) - 16 - rand() * 34;
    const h = 6 + Math.pow(rand(), 1.4) * 24 * smooth(40, 8, Math.abs(x - cityX - 4) + Math.abs(z - zf(x) + 25) * 0.3);
    const w = 3 + rand() * 4, d = 3 + rand() * 4;
    TWB.add(new T.BoxGeometry(w, h, d), towerCols[i % 5], x, h / 2, z, 0, 0, 0, 1, 1, 1, [Math.max(1, w / 4), Math.max(1, h / 8)]);
    depth.shade(x, z, w, d, 0, 2.4, 0.7);
    if (h > 14) RFB.add(new T.BoxGeometry(w * 0.5, 1.2, d * 0.5), '#7e8a92', x, h + 0.6, z);
  }
  const bigX = cityX + 6, bigZ = zf(cityX + 6) - 26;
  TWB.add(new T.BoxGeometry(5, 36, 5), '#9cb6ca', bigX, 18, bigZ, 0, 0, 0, 1, 1, 1, [1.2, 4.5]); RFB.add(new T.BoxGeometry(0.3, 8, 0.3), '#888888', bigX, 40, bigZ);
  scene.add(TWB.mesh(towerMat), RFB.mesh(batchCut));
  const beacon = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), new T.MeshBasicMaterial({ color: '#ff3b2a' }));
  beacon.position.set(bigX, 44.2, bigZ); scene.add(beacon);

  /* --- Writing: lighthouse, paper boats, paper planes --- */
  {
    const x = seaX + 12, z = zf(x) - 30;
    const LB = Batch();
    LB.add(new T.DodecahedronGeometry(5, 0), '#8c8276', x, -1.5, z, 0, 0, 0, 1.3, 0.6, 1);
    for (let k = 0; k < 5; k++) LB.add(new T.CylinderGeometry(1.25 - k * 0.12, 1.37 - k * 0.12, 2.2, 14), k % 2 ? '#c0392b' : '#f6f1e6', x, 1.6 + k * 2.2, z);
    LB.add(new T.CylinderGeometry(1.12, 0.95, 0.5, 14), '#2f3a37', x, 11.75, z);      // the gallery under the lamp
    const lampM = new T.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd36b', emissiveIntensity: 1 }); lampMats.push(lampM);
    const lamp = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 1.2, 10), lampM); lamp.position.set(x, 12.6, z); scene.add(lamp);
    LB.add(new T.ConeGeometry(1.1, 1.2, 10), '#2f3a37', x, 13.8, z);
    depth.clear(lampM); const tower = LB.mesh(batchCut); glow.halo(x, 12.6, z, 11, '#ffe39a', 1); scene.add(tower); glow.beam(x, 12.7, z);
  }
  const paperM = new T.MeshStandardMaterial({ color: '#fbf7ec', side: T.DoubleSide, flatShading: true });
  const triGeo = arr => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
  const boatG = triGeo([-1, 0, 0, 1, 0, 0, 0, 0.9, 0, -1, 0, 0, 0, -0.35, 0.35, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, -0.35, -0.35]);
  const boats = [[seaX + 9, -22], [seaX + 2, -40], [seaX - 4, -52]].map(([x, dz]) => { const b = new T.Mesh(boatG, paperM); b.position.set(x, -0.2, zf(x) + dz); b.scale.setScalar(1.4); b.castShadow = true; scene.add(b); return b; });
  const planeG = triGeo([0, 0, -1.2, 0, 0, 1, -0.9, 0.05, 0.8, 0, 0, -1.2, 0.9, 0.05, 0.8, 0, 0, 1, 0, 0, -1.2, 0, -0.35, 0.8, 0, 0, 1]);
  const planes = [0, 1, 2].map(k => { const p = new T.Mesh(planeG, paperM); p.castShadow = true; p.userData.k = k; scene.add(p); return p; });

  /* --- Detours: Fuji and a torii --- */
  {
    const fz = -120;
    const FB = Batch();
    FB.add(new T.ConeGeometry(52, 44, 11, 3, true), '#7f88b6', fujiX, 20, fz);
    FB.add(new T.ConeGeometry(17, 14.4, 11, 1, true), '#f6f3f2', fujiX, 35.2, fz + 0.4);
    { const m = nature.weathered(std('#ffffff', { vertexColors: true }), { minY: 1.5, key: 'fuji' }); depth.farOff(m, 0.66); const f = FB.mesh(m); f.frustumCulled = false; f.receiveShadow = f.castShadow = false; scene.add(f); }
    const x = fujiX - 10, z = zf(x) - 9, y = height(x, z), red = '#d1442d', TB = Batch(0.3);
    TB.add(new T.BoxGeometry(0.7, 7, 0.7), red, x - 2.6, y + 3.5, z); TB.add(new T.BoxGeometry(0.7, 7, 0.7), red, x + 2.6, y + 3.5, z);
    TB.add(new T.BoxGeometry(8, 0.6, 0.9), red, x, y + 5.6, z); TB.add(new T.BoxGeometry(8.8, 0.7, 1), '#2b2522', x, y + 7.2, z); TB.add(new T.BoxGeometry(0.5, 1.4, 0.6), red, x, y + 6.3, z);
    scene.add(TB.mesh(batchCut)); for (const s of [-1, 1]) depth.shade(x + s * 2.6, z, 0.7, 0.7, 0, 0.9, 0.8);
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
    // behind: the timber it is built on
    for (let k = -2; k <= 2; k++) BB.add(new T.BoxGeometry(0.2, 4.2, 0.16), '#8a6a4a', k * 1.7, 5.2, -0.22); for (const q of [3.6, 5.2, 6.8]) BB.add(new T.BoxGeometry(7.2, 0.2, 0.12), '#6f5439', 0, q, -0.34);
    for (let k = -1; k <= 1; k += 2) BB.add(new T.BoxGeometry(0.18, 4.6, 0.18), '#6f5439', k * 2.6, 2.1, -1.0, 0.42);
    g.add(BB.mesh(batchCut));
    const pic = new T.Mesh(new T.PlaneGeometry(7, 3.94), new T.MeshBasicMaterial({ map: loadTex(src) })); pic.position.set(0, 5.2, 0.16); g.add(pic);
    const lampB = new T.Mesh(new T.BoxGeometry(5, 0.15, 0.4), new T.MeshStandardMaterial({ color: '#333', emissive: '#ffd98a', emissiveIntensity: 0 })); lampB.position.set(0, 7.55, 0.3); g.add(lampB); lampMats.push(lampB.material);
    scene.add(g); for (const k of [-1, 1]) depth.shade(x + k * 2.6, z, 0.3, 0.3, 0, 0.8, 0.7);
    glow.halo(x, g.position.y + 7.5, z + 0.7, 3.2, '#ffd98a', 0.45); glow.pool(x, g.position.y + 0.15, z + 1.6, 4, '#ffd08a', 0.2, 2.4);
  });
  const prints = [];
  // the back of a print: paper, and where it was taken in his hand, as under the ones on the page
  const backMat = (words, ar) => {
    const c = document.createElement('canvas'); c.width = Math.round(300 * ar); c.height = 340; const g = c.getContext('2d'), tex = new T.CanvasTexture(c);
    const draw = () => { g.fillStyle = '#ece3cf'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = 'rgba(120,96,66,.28)'; g.lineWidth = 2; for (let y = 96; y < 300; y += 52) { g.beginPath(); g.moveTo(34, y); g.lineTo(c.width - 34, y); g.stroke(); } g.fillStyle = '#2b4f8e'; g.font = '500 44px Caveat, cursive'; g.textAlign = 'left'; words.split(', ').forEach((w, k) => g.fillText(w, 42, 88 + k * 52)); tex.needsUpdate = true; };
    draw(); if (document.fonts) document.fonts.ready.then(draw); return new T.MeshBasicMaterial({ map: tex });
  };
  [['img/kyoto.jpg', 16 / 9, 'Kyoto, 2024'], ['img/shrine.jpg', 1, 'Utatsuyama trail'], ['img/kanazawa.jpg', 16 / 9, 'Higashi Chaya, Kanazawa']].forEach(([src, ar, cap], i) => {
    const g = new T.Group(), h = 3.1, w = h * ar;
    const frame = shadowy(new T.Mesh(new T.BoxGeometry(w + 0.5, h + 1.1, 0.08), std('#fbf8f2', { flatShading: false }))); frame.position.y = -0.25; g.add(frame);
    const pic = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: loadTex(src) })); pic.position.z = 0.05; g.add(pic);
    depth.clear(frame.material); const bk = new T.Mesh(new T.PlaneGeometry(w + 0.46, h + 1.06), backMat(cap, w / h)); bk.position.set(0, -0.25, -0.05); bk.rotation.y = Math.PI; g.add(bk);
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
  // big, flat-bottomed heaps far off over the hills, each its own mesh, so only those in the sky you see are drawn
  const clouds = (() => {
    const R = X1 - X0 + 260, all = [];
    const mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
    // a cloud lets light through: its shaded side stays bright
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directDiffuse *= 0.8; reflectedLight.indirectDiffuse *= 1.9;'); };
    mat.customProgramCacheKey = () => 'cloud'; depth.farOff(mat, 0.42);
    for (let i = 0; i < 18; i++) {
      const x = X0 - 130 + (i + rand()) / 18 * R, far = i % 3 ? 1 : 0, z = far ? -150 - rand() * 95 : -95 - rand() * 40, y = (far ? 46 : 38) + rand() * 24, big = (far ? 1.5 : 0.95) * (0.75 + rand() * 0.6), v = 0.35 + rand() * 0.5, n = 6 + Math.floor(rand() * 4);
      const CB = Batch();
      for (let k = 0; k < n; k++) {
        const u = n > 1 ? k / (n - 1) * 2 - 1 : 0, r = (3.3 - 1.7 * u * u + rand() * 1.1) * big;
        CB.add(new T.IcosahedronGeometry(1, 1), '#ffffff', u * 9.5 * big + rand() * 1.5, y + r * 0.42 + rand() * 0.8, z + (rand() - 0.5) * 5 * big, rand() * 3, rand() * 3, 0, r * 1.15, r * 0.82, r);
      }
      const m = CB.mesh(mat, false); m.renderOrder = 4; m.frustumCulled = false; m.userData = { x: x - (X0 - 130), v }; all.push(m); scene.add(m);
    }
    return { material: mat, drift(t) { all.forEach(m => { m.position.x = (m.userData.x + t * m.userData.v) % R + X0 - 130; m.visible = depth.sees(m, camera); }); } };
  })();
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

  /* --- the train: a cream and vermilion streamliner with two coaches (train.js) --- */
  const cars = window.AdityaTrain(T, { scene, Batch, reduce }), train = cars.cars;
  let outDoor = 0;
  const headH = [-1, 1].map(() => glow.halo(0, 0, 0, 2.9, '#fff0c8', 0.8)), tailH = [glow.halo(0, 0, 0, 1.4, '#ff3b2a', 1), glow.halo(0, 0, 0, 1.4, '#ff3b2a', 1)];
  glow.spill(train, 5.2);

  /* --- sakura petals at Detours --- */
  const petalN = 260, pPos = new Float32Array(petalN * 3), pSeed = new Float32Array(petalN);
  for (let i = 0; i < petalN; i++) { pPos[i * 3] = fujiX - 30 + rand() * 60; pPos[i * 3 + 1] = rand() * 14; pPos[i * 3 + 2] = zf(fujiX) - 18 + rand() * 30; pSeed[i] = rand() * 100; }
  const pGeo = new T.BufferGeometry(); pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pGeo.setAttribute('aS', new T.BufferAttribute(pSeed, 1));
  petU = { uTime: { value: 0 }, uA: { value: 0 }, uPR: { value: renderer.getPixelRatio() } };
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
  // one spotlight does two jobs after dark: the lamps of the platform you're at, and the headlamp on the line ahead in the cab
  // (a driver dims the headlamp coming into a station, and so does this one: that is when it changes over)
  const headL = new T.SpotLight('#fff0c8', 0, 90, 0.4, 0.6, 1);
  scene.add(headL, headL.target);
  let spotHead = false, spotK = 0;
  function practical(dt, cp, lights, headWanted) {
    const near = Math.abs(cp - Math.round(cp)), head = headWanted && near > 0.12;
    if (head !== spotHead) { spotK = Math.max(0, spotK - dt * 2.2); if (spotK === 0) { spotHead = head; } } else spotK = Math.min(1, spotK + dt * 1.6);
    if (reduce) { spotHead = head; spotK = 1; }
    if (spotHead) { headL.color.set('#fff0c8'); headL.angle = 0.4; headL.penumbra = 0.6; headL.distance = 90; headL.intensity = (0.2 + lights * 5) * spotK; }
    else {
      const inf = stInfo[((Math.round(cp) % N) + N) % N], c = Math.cos(inf.a), s = Math.sin(inf.a), at = (lx, y, lz, v) => v.set(inf.x + lx * c + lz * s, y, inf.z - lx * s + lz * c);
      at(0, 5.6, -3.6, headL.position); at(0, 0, -5.4, headL.target.position);
      headL.color.set('#ffb765'); headL.angle = 1.25; headL.penumbra = 0.9; headL.distance = 17; headL.intensity = smooth(0.25, 1, lights) * 2.6 * (1 - smooth(0.3, 0.48, near)) * spotK * (1 - smooth(0.72, 0.96, sky.out.day * (1 - 0.6 * nature.S.gloom)));      // in full daylight nobody would see it
    }
    // out by day, it is taken out of the scene altogether: every surface is then drawn without asking about it, which saves a good quarter of the work.
    // (the shaders for the other case are made ready bit by bit once the page has settled: see ready)
    headL.visible = headL.intensity >= 0.01;
    if (headL.intensity < 0.01) { headL.angle = 0.02; headL.distance = 0.01; }
  }
  // one surface every few frames, so that when the lamps next go on or off nothing has to wait
  const bench = new T.Scene(); let todo = null, turn = 0;
  function ready() {
    if (turn++ % 5 || (todo && !todo.length)) return;
    if (!todo) { const seen = new Set(); todo = []; scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) { const k = o.material.uuid + !!o.isInstancedMesh; if (!seen.has(k)) { seen.add(k); todo.push(o); } } }); }
    const t0 = Date.now(), was = headL.visible, lamps = scene.children.filter(l => l.isLight); headL.visible = !was; bench.fog = scene.fog;
    do { const o = todo.shift(); bench.children = lamps.concat({ material: o.material, isInstancedMesh: o.isInstancedMesh, instanceColor: o.instanceColor, receiveShadow: o.receiveShadow, geometry: o.geometry, visible: true, layers: o.layers, traverse(f) { f(this); }, traverseVisible(f) { f(this); } }); renderer.compile(bench, camera); } while (todo.length && Date.now() - t0 < 3);
    headL.visible = was;
  }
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
  const cabWetU = { uT: { value: 0 }, uR: { value: 0 }, uV: { value: 0 }, uHi: { value: new T.Color('#dfe8f0') }, uLo: { value: new T.Color('#33404a') }, uW: { value: new T.Vector4(0, 0, 1, 1.9) }, uK: { value: 1 } }, cabWet = window.AdityaWetGlass(T, cabWetU, true);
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
    const glass = new T.Mesh(new T.ShapeGeometry(rrect(new T.Shape(), a.x, a.y, b.x, b.y, r)), mGlass); glass.position.z = -D - 0.03; glass.layers.set(1); cabParts.add(glass);
    const rain = new T.Mesh(glass.geometry, cabWet); rain.position.z = -D - 0.028; rain.renderOrder = 2; rain.layers.set(1); cabParts.add(rain); cabBits.rain = rain; cabWetU.uK.value = 0.62 / hh;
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
    // a wiper, at rest along the bottom of the glass until it rains
    const wp = P(Math.min(0.5, gcx - 0.1), wb + 0.035, D - 0.02), wl = 0.62 * hh;
    const wiper = new T.Group(); wiper.position.copy(wp); wiper.rotation.z = 0.07;
    const wArm = new T.Mesh(new T.BoxGeometry(wl, 0.012 * hh, 0.006), mBlack); wArm.position.x = wl / 2; wiper.add(wArm);
    const blade = new T.Mesh(new T.BoxGeometry(wl * 0.8, 0.02 * hh, 0.01), mRubber); blade.position.set(wl * 0.55, 0.012 * hh, -0.004); wiper.add(blade);
    const pivot = new T.Mesh(new T.CylinderGeometry(0.025 * hh, 0.025 * hh, 0.02, 12), mChrome); pivot.rotation.x = Math.PI / 2; wiper.add(pivot);
    cabParts.add(wiper); cabBits.wiper = wiper; cabWetU.uW.value.set(wp.x * (D + 0.028) / (D - 0.02), wp.y * (D + 0.028) / (D - 0.02), wl * 1.0, 1.9);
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
  const v3 = new T.Vector3(), sd = new T.Vector3(), tg = new T.Vector3();
  let W = 0, H = 0, portrait = false;
  let cab = false, vpx = 0, vpy = 0;                 // driver's view on?  vp: where the line ahead meets the horizon (screen, -1 … 1)
  let seated = false;                                // sitting at a coach window?
  let walking = false, walk = null;                  // walking through the coaches?  walk: the coaches (walk.js)
  let cards = null;                                  // the words beside the train (cards.js)
  function computeVp() {
    const words = cards ? cards.share() : 0.52;       // how much of a phone's screen they cover
    if (portrait) { vpx = 0.1; vpy = 0.1 + 0.26 * Math.min(1, words / 0.52); }
    else if (W <= 900) { vpx = 0; vpy = 0.3; }
    else {                                           // into the open part of the screen, beside the reading column
      const col = document.querySelector('.stop .col'), r = cards ? cards.right : col ? col.getBoundingClientRect().right : W * 0.42;
      const fx = Math.min(0.5, Math.max(-0.7, 2 * r / W - 1));
      vpx = fx + (1 - fx) * 0.58; vpy = 0.05;
    }
  }
  function applyProj() {
    camera.near = 0.5; camera.far = 900;            // (outside, the rig brings both in: depth.js)
    if (walking && walk && seated) {                 // in the window seat: the whole screen is the view
      camera.fov = portrait ? 66 : (W <= 900 ? 58 : 54);
      camera.updateProjectionMatrix(); walk.setProjection(camera.projectionMatrix, camera.projectionMatrixInverse);
      return;
    }
    if (walking && walk) {                           // inside the coaches: a wider eye; on phones the view sits above the card
      camera.fov = portrait ? 74 : (W <= 900 ? 66 : 60);
      camera.updateProjectionMatrix();
      if (portrait) { camera.projectionMatrix.elements[9] = -0.28; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
      walk.setProjection(camera.projectionMatrix, camera.projectionMatrixInverse);
      return;
    }
    if (!cab) return;                                // outside, the camera's own rig sets the lens (depth.js)
    camera.fov = portrait ? 68 : 52;
    camera.updateProjectionMatrix();
    const e = camera.projectionMatrix.elements; e[8] = -vpx; e[9] = -vpy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    cabCam.projectionMatrix.copy(camera.projectionMatrix); cabCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    layoutCab();
  }
  /* --- the words beside the train: what they leave free of the picture --- */
  function room() {
    const r = q => { const c = document.querySelector(q); return c ? c.getBoundingClientRect().right : W * 0.42; };
    depth.measure(W, H, cards ? cards.right : r('.stop .col'), cards ? cards.share() : 0.52);
    const w0 = cards && cards.board ? 0 : r('.stop .col.wide'); root.style.setProperty('--open', (W / H < 0.9 || w0 > W * 0.9 || !w0 ? W / 2 : Math.min(W - 160, (w0 + W) / 2)) + 'px');
  }
  const lens = () => { if (cab && W) { computeVp(); applyProj(); } else computeVp(); };
  // the place on the page where the train stands at station k
  const pageY = k => k === 0 ? 0 : Math.min(marks[k].d, Math.max(marks[k].a, stops[k].offsetTop - 70));
  const jump = y => { root.style.scrollBehavior = 'auto'; scrollTo(0, Math.max(0, Math.round(y))); root.style.scrollBehavior = ''; };
  if (window.AdityaCards) {
    cards = window.AdityaCards({
      stops, reduce, place: progress, relayout: () => { measure(); if (W) { room(); lens(); } }, onFoot: () => { if (!cards) return; depth.foot(cards.share()); if (W) lens(); }, go: k => scrollTo({ top: pageY(k) }),
      reveal: e => { const r = e.getBoundingClientRect(), k = stops.findIndex(s => s.contains(e)); jump(Math.min(marks[k].d, Math.max(pageY(k), scrollY + (r.top + r.bottom - innerHeight) / 2))); },
      restore: p => { const i = Math.min(N - 1, Math.floor(p + 1e-4)), f = p - i; jump(f < 1e-3 || i === N - 1 ? pageY(i) : marks[i].d + f * (marks[i + 1].a - marks[i].d)); }
    });
  }
  // someone sent to a station by a link lands there, however the page's fonts and pictures settle meanwhile
  {
    const k = stops.findIndex(s => '#' + s.id === location.hash); let came = ''; try { came = performance.getEntriesByType('navigation')[0].type; } catch (e) {}
    if (k > 0 && came === 'navigate') {
      let on = true; const land = () => { if (on) { measure(); jump(pageY(k)); } }, off = () => { on = false; };
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, off, { once: true, passive: true }));
      if (document.fonts) document.fonts.ready.then(land); addEventListener('load', () => { land(); setTimeout(land, 500); setTimeout(off, 600); });
    }
  }
  function resize() {
    // on phones the canvas is as tall as the screen with the address bar away, so the bar sliding in and out doesn't make the view jump
    const w = innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === W && h === H) { measure(); return; }
    W = w; H = h; portrait = W / H < 0.9;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; computeVp(); applyProj();
    if (cards) cards.size();
    room();
    measure();
  }
  addEventListener('resize', resize); resize();
  if (document.fonts) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.querySelector('main'));
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !cab) return; mouse.tx = e.clientX / W - 0.5; mouse.ty = e.clientY / H - 0.5; }, { passive: true });
  const onScene = e => e.target === canvas || (e.target.closest && e.target.closest('main') && !e.target.closest('.col'));

  /* --- looking round, from outside: drag the scene, or swipe sideways, and the view goes all the way round the train (depth.js turns it).
     Up and down stays with the page. The left and right arrow keys do the same; once the train is off again the view comes home by itself --- */
  const hint = document.getElementById('lookhint'), looking = () => !cab && !(root.classList.contains('walking')) && !root.classList.contains('xp-on');
  let hand = null, letGo = -1e4;
  const lookSeen = () => { if (hint) { hint.classList.remove('on'); setTimeout(() => { hint.hidden = true; }, 700); } try { localStorage.setItem('aditya-line-look-seen', '1'); } catch (e) {} };
  const drop = still => { if (!hand) return; const h = hand; hand = null; root.classList.remove('looking'); if (h.on) { letGo = performance.now(); depth.turn.drop(still || performance.now() - h.t > 90); } };
  addEventListener('pointerdown', e => {
    if (hand || !e.isPrimary || !looking() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const touch = e.pointerType !== 'mouse';
    if (touch ? !(e.target === canvas || (e.target.closest && e.target.closest('main') && !e.target.closest('input, [contenteditable]'))) : !onScene(e)) return;
    hand = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), on: false, touch };
  }, { passive: true });
  addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.id) return;
    if (!looking()) { drop(true); return; }
    if (!hand.on) {
      const dx = Math.abs(e.clientX - hand.x0), dy = Math.abs(e.clientY - hand.y0);
      if (hand.touch ? dx < 12 || dx < dy * 1.2 : Math.max(dx, dy) < 5) return;
      hand.on = true; hand.x = e.clientX; hand.y = e.clientY; hand.t = performance.now(); depth.turn.grab(); root.classList.add('looking'); lookSeen();
      try { root.setPointerCapture(e.pointerId); } catch (x) {}
      const sel = window.getSelection && getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges();
    }
    const now = performance.now(), dt = (now - hand.t) / 1000;
    depth.turn.move((e.clientX - hand.x) / Math.max(420, Math.min(W, 1500)) * (hand.touch ? 210 : 230), hand.touch ? 0 : (e.clientY - hand.y) / H * 24, dt); hand.x = e.clientX; hand.y = e.clientY; hand.t = now;
  }, { passive: true });
  addEventListener('pointerup', e => { if (hand && e.pointerId === hand.id) drop(false); }, { passive: true });
  addEventListener('pointercancel', e => { if (hand && e.pointerId === hand.id) drop(true); }, { passive: true });
  addEventListener('blur', () => { drop(true); depth.turn.key(0); });
  // a press on the open scene doesn't start marking the words beside it, and the end of a drag is no click
  addEventListener('mousedown', e => { if (e.button === 0 && looking() && onScene(e)) { e.preventDefault(); const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); } });
  addEventListener('click', e => { if (performance.now() - letGo < 250) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('keydown', e => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !looking() || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    e.preventDefault(); depth.turn.key(e.key === 'ArrowLeft' ? -1 : 1); lookSeen();
  });
  addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') depth.turn.key(0); });
  // a word about it, once: when the train has come in and the visitor has had a moment to look
  if (hint) {
    let seen = false; try { seen = !!localStorage.getItem('aditya-line-look-seen'); } catch (e) {}
    if (!seen) { let n = 0; const id = setInterval(() => { if (opening.on || !looking() || document.hidden || root.classList.contains('looking') || progress() > N - 1.5) return; if (++n < 3) return; clearInterval(id); if (hint.classList.contains('done')) return; hint.hidden = false; void hint.offsetWidth; hint.classList.add('on', 'done'); const off = setInterval(() => { if (progress() > N - 1.5) hint.classList.remove('on'); }, 300); setTimeout(() => hint.classList.remove('on'), 9000); setTimeout(() => { hint.hidden = true; clearInterval(off); }, 9800); }, 1000); }
  }

  /* --- riding round the loop: going back to Departure from the far end goes forward --- */
  const ACC = 42;                                   // how fast the train can pick up speed (units per second, each second)
  let runV = 0;
  let trainS = Sx(progress()), lastS = trainS, dist = 0, prevT = performance.now(), joint = 0, wasMoving = false, still = 0, first = true;
  let loopMode = false, lastP = progress(), pStill = 0;
  /* --- the opening shot: the mist lifts, and the train comes in to Departure. Once a visit, and only from the top of the page --- */
  const mist = document.getElementById('mist'), opening = { on: false, t: 0, D: 66, k: 1, x: 0, z: 0 };
  {
    let seen = false; try { seen = !!sessionStorage.getItem('aditya-line-opened'); sessionStorage.setItem('aditya-line-opened', '1'); } catch (e) {}
    opening.on = !reduce && !location.hash && progress() < 0.02 && (dbg ? /[?&]opening/.test(location.search) : !seen);
    if (opening.on) {
      trainS = lastS = S[0] + L - opening.D; loopMode = true;
      const p = curve.getPointAt(uAt(S[0])), h = curve.getTangentAt(uAt(S[0])), l = Math.hypot(h.x, h.z); opening.x = p.x - 2.8 * h.x / l; opening.z = p.z; opening.hx = h.x / l; opening.hz = h.z / l;
    }
  }
  // the visitor moves on before it's over: the train just keeps going
  function endOpening() {
    if (!opening.on) return;
    opening.on = false;
    if (loopMode && trainS > S[0] + L / 2) { trainS -= L; lastS -= L; loopMode = false; }
  }
  let drawn = 0;
  function liftMist() {
    if (!mist || drawn > 2 || ++drawn < 3) return;                    // a couple of frames first, while the shaders settle
    mist.classList.add(opening.on ? 'up' : 'quick'); setTimeout(() => mist.remove(), opening.on ? 4200 : 700);
  }
  document.addEventListener('click', e => {
    // a station picked by name. From the far end, Departure is reached by riding on round the loop; every other trip goes the shorter way
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || walking || a.matches('[data-seat], [data-express-close]')) return;
    const idx = stops.findIndex(s => '#' + s.id === a.getAttribute('href'));
    if (idx === 0 && !atDeparture() && sToP(trainS) > N - 1.6) { loopMode = true; pStill = 0; }
    else if (idx > 0 && !opening.on) loopMode = false;
  });
  // standing at Departure counts as the start of the loop and, by a hair, as the end of it
  const atDeparture = () => { const on = (((trainS - S[0]) % L) + L) % L; return on < 0.5 || on > L - 0.5; };

  /* --- switching between the outside view and the driver's view, through a short tunnel --- */
  const viewBtn = document.getElementById('viewbtn'), tunnel = document.getElementById('tunnel');
  const fine = matchMedia('(pointer: fine)').matches;
  const EYE = -8.5;                                  // the driver's eye, along the line from the train's marker: stopped, the platform and its sign are just ahead
  const eye = new T.Vector3(), fLook = new T.Vector3(), fA = new T.Vector3(), fB = new T.Vector3(), cabE = new T.Euler(0, 0, 0, 'YXZ');
  let fSnap = true, lean = 0, glance = 0, hYaw = 0, hPitch = 0, jolt = 0, joltV = 0, swZ = 0, swZv = 0, swX = 0, swXv = 0, accS = 0, prevVel = 0, needle = 0;
  function setCab(on) {
    cab = on; first = true; fSnap = true; drop(true); depth.turn.home();
    train.forEach(g => { g.visible = !on; });
    applyProj();
    root.classList.toggle('in-cab', on);
    if (viewBtn) { viewBtn.setAttribute('aria-pressed', on); viewBtn.querySelector('span').textContent = on ? 'Outside view' : "Driver's view"; }
    document.querySelectorAll('[data-ride=cab]').forEach(b => { b.setAttribute('aria-pressed', on); b.querySelector('b').textContent = on ? 'Outside view' : "Driver's view"; b.querySelector('span').textContent = on ? 'leave the cab' : 'from the cab'; });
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
    viewBtn.hidden = false; document.querySelectorAll('[data-ride=cab]').forEach(b => { b.hidden = false; });
    try { if (!localStorage.getItem('aditya-line-cab-seen')) viewBtn.classList.add('new'); } catch (e) {}
    viewBtn.addEventListener('click', toggleView);
    addEventListener('keydown', e => {
      if ((e.key === 'v' || e.key === 'V') && !walking && !root.classList.contains('xp-on') && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) toggleView();
    });
  }
  // the tickets on the first screen, and the express: its real one comes by on the second track
  document.querySelectorAll('[data-ride]').forEach(b => { const to = document.getElementById(b.dataset.ride === 'cab' ? 'viewbtn' : 'walkbtn'); if (to) b.addEventListener('click', () => to.click()); });
  addEventListener('aditya-express', () => { if (!reduce) sights.express.call(); });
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
      if (Math.abs(q.x) <= inf.len / 2 - 0.7) { out.push({ id: d.id, x: q.x, z: q.z, near: Math.abs(d.z - p.z) < 1.5 }); ids.add(d.id); }
    });
    walk.setUsable(ids);
    const free = out.filter(d => !d.near);                      // nobody boards through the door you're standing at, if there's another
    return free.length ? free : out;
  }
  const walkEnv = { hor: new T.Color('#ffe4bf'), sunC: new T.Color('#ffffff'), sunI: 1, sunDir: new T.Vector3(0, 1, 0), lights: 0, lat: 0, jolt: 0, joltV: 0, acc: 0, heading: 0 };
  if (window.AdityaWalk && walkBtn) {
    try { walk = window.AdityaWalk(T, { reduce, mobile, canvas, onDoor: () => { if (soundOn()) hiss(0.6); }, onCab: walkToCab, onStand: () => leaveSeat(), onCat: on => life && life.catAboard ? life.catAboard(on) : null, always: dbg,
      // a rider stepped out of a coach door onto the platform: the station's people carry them on from the same spot
      onAlight: (look, px, pz) => { if (life && svcK >= 0) { const q = coachToLocal(svcK, px, pz); life.alightAt(svcK, look, q.x, q.z); } } }); }
    catch (e) { walk = null; console.warn('coach walk unavailable', e); }
    if (dbg && walk) window.__walk = walk;
    if (dbg) { window.__depth = depth; window.__curve = curve; window.__sky = sky; window.__nature = nature; window.__sights = sights; window.__cars = cars; const w = /[?&]wx=(\w+):(\w+)/.exec(location.search); if (w) nature.choose(w[1], w[2]); }
  }
  /* --- the small Aditya's photos: each one he takes slides in as a print and develops --- */
  const SHOTS = [['japan/lookout', 'japan/mountain-evening', 'japan/valley-sunset'], ['japan/temple-2024', 'japan/stone', 'japan/utsunomiya'], ['japan/city-sea', 'japan/arcade-night', 'japan/express-seats'], ['japan/arcade-night', 'japan/red-signal', 'japan/mountain-evening'],
    ['japan/city-sea', 'kanazawa', 'japan/valley-sunset'], ['shrine', 'japan/jizo', 'kyoto', 'japan/temple-dusk'], ['japan/express-arriving', 'japan/red-signal', 'japan/express-seats']];
  const shotEl = document.getElementById('shot'), shotN = SHOTS.map(() => 0);
  let shotT = 0;
  // is the print lying over words someone may be reading?
  const overWords = () => { const x = shotEl.offsetLeft, y = shotEl.offsetTop, w = shotEl.offsetWidth, h = shotEl.offsetHeight; return !seated && (cards && cards.board ? [cards.col()] : [...document.querySelectorAll('.stop .col > *')]).some(e => { const b = e.getBoundingClientRect(); return b.left < x + w && b.right > x && b.top < y + h && b.bottom > y; }); };
  function takeShot(k, root, asked) {
    if (life) life.shutter();
    if (!shotEl || (walking && !seated)) return;
    const id = SHOTS[k][shotN[k]++ % SHOTS[k].length], src = `img/${id}.jpg`, thumb = src.replace('img/japan/', 'img/japan/t/');
    const card = document.querySelector(`#coaches [data-img="${src}"] h3`), cap = card ? card.textContent : ((document.querySelector(`.prints img[src="${src}"] + figcaption`) || {}).textContent || '');
    // it flies in from where he stands
    v3.setFromMatrixPosition(root.matrixWorld); v3.y += 1; v3.project(camera);
    shotEl.style.setProperty('--fx', Math.round((v3.x + 1) / 2 * W) + 'px'); shotEl.style.setProperty('--fy', Math.round((1 - v3.y) / 2 * H) + 'px');
    const im = new Image();
    im.onload = () => {
      clearTimeout(shotT); shotEl.classList.remove('on', 'dev'); shotEl.hidden = false;
      if (!asked && overWords()) { shotEl.hidden = true; return; }
      shotEl.querySelector('img').src = thumb; shotEl.querySelector('img').alt = cap; shotEl.querySelector('.cap').textContent = cap;
      void shotEl.offsetWidth; shotEl.classList.add('on', 'dev');
      shotT = setTimeout(putAway, 11000);
    };
    im.src = thumb;
  }
  function putAway() { clearTimeout(shotT); shotEl.classList.remove('on'); shotT = setTimeout(() => { shotEl.hidden = true; }, 600); }
  if (shotEl) { shotEl.addEventListener('click', putAway); addEventListener('scroll', () => { if (shotEl.classList.contains('on') && overWords()) putAway(); }, { passive: true }); }
  // tap him (in the scene, not on the words) and he takes one for you
  const ndc = e => [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2];
  // (iPhones send no click for a tap on the open scene, so a finger's tap is read from the touch itself)
  let downAt = null, fingerT = -1e4;
  const tapped = e => { if (life && !walking && performance.now() - letGo > 250 && onScene(e) && !life.tapAt(e.clientX, e.clientY, { camera })) life.pointer(...ndc(e), true); };
  addEventListener('click', e => { if (performance.now() - fingerT > 700) tapped(e); });
  addEventListener('pointerdown', e => { downAt = e.pointerType === 'touch' && e.isPrimary ? [e.clientX, e.clientY, e.timeStamp] : null; }, { passive: true });
  addEventListener('pointerup', e => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 12 && e.timeStamp - downAt[2] < 500) { fingerT = performance.now(); tapped(e); } downAt = null; }, { passive: true });
  let hovT = 0;
  addEventListener('pointermove', e => {
    if (!life || walking || (hand && hand.on) || e.pointerType === 'touch' || e.timeStamp - hovT < 80) return; hovT = e.timeStamp;
    const open = onScene(e); if (open) life.pointer(...ndc(e), false);
    const q = open && life.meAt(camera); root.classList.toggle('on-me', !!q && Math.hypot(q.x - e.clientX, q.y - e.clientY) < q.r);
  }, { passive: true });

  /* --- the hour: the line runs on the visitor's own time (place.js), and they can look at another part of the day --- */
  const hourBtn = document.getElementById('hourbtn'), hourBox = document.getElementById('hourbox'), hourT = document.getElementById('hourt'), hourR = document.getElementById('hourr'), hourNow = document.getElementById('hournow'), placeL = document.getElementById('placel'), placeF = document.getElementById('placef'), placeC = document.getElementById('placec');
  const fmt = m => { m = Math.floor(m) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  let hourShown = '', meShown = -1, skyShown = '', moonShown = false, placeSaid = null;
  const skyBtns = [...document.querySelectorAll('#hourbox [data-se], #hourbox [data-sk]')], wetBtn = document.getElementById('wetbtn');
  function hourUi() {
    const m = sky.clock.minutes(), own = nature.chosen, live = sky.clock.live() && !own, P = place.now, text = sky.clock.live() ? `${fmt(m)}${P.city ? ' in ' + P.city : ', your time'}` : `Showing ${fmt(m)}`;
    const [pSe, pSk] = nature.picked, now = nature.S.season + nature.S.sky + nature.S.icy + pSe + pSk + place.state;
    if (now !== skyShown || P !== placeSaid) {
      skyShown = now; placeSaid = P; const words = P.wx ? place.sky(P.wx).words : ''; wetBtn.textContent = nature.S.icy || (pSe || (P.wx && P.wx.t < 2.5 && nature.S.season)) === 'winter' ? 'Snow' : 'Rain'; hourShown = '';
      // what they picked, or what it is there; a tree in full leaf at Christmas in Hyderabad is no "summer"
      const seNow = pSe || (nature.S.season === place.calendar(P) ? nature.S.season : '');
      skyBtns.forEach(b => b.setAttribute('aria-pressed', (b.dataset.se || b.dataset.sk) === (b.dataset.se ? seNow : nature.S.sky)));
      hourBtn.classList.toggle('wet', nature.S.sky === 'wet' && !nature.S.icy); hourBtn.classList.toggle('snowy', nature.S.sky === 'wet' && nature.S.icy);
      placeL.textContent = P.wx ? `${P.city ? `Now in ${P.city}` : 'Now where you are'}: ${place.degrees(P)}, ${words}.` : place.state === 'known' ? `${P.city ? `The sun and the season are those of ${P.city}` : 'The sun and the season are your own'}. The weather there can't be read just now, so the line makes up its own.` : 'The clock and the sun follow your time zone, and the line makes up its own weather.';
      placeC.hidden = !P.wx; placeF.hidden = place.state !== 'known';
      if (window.AdityaPeople) window.AdityaPeople.season = nature.S.season;           // scarves in winter, straw hats in summer
    }
    if (text !== hourShown) {
      hourShown = text; hourT.textContent = text; hourBtn.classList.toggle('away', !live); hourNow.hidden = live;
      if (document.activeElement !== hourR || live) hourR.value = m; hourR.setAttribute('aria-valuetext', fmt(m));
    }
    const moon = sky.out.el < -2; if (moon !== moonShown) hourBtn.classList.toggle('moon', moonShown = moon);
    // a little camera on the route map, over the station where the small Aditya is
    const k = life ? life.meStation() : -1;
    if (k !== meShown) { meShown = k; routeLinks.forEach((a, i) => { a.classList.toggle('me', i === k); if (i === k) a.title = 'The small photographer is at this station'; else a.removeAttribute('title'); }); }
  }
  if (hourBtn) {
    const dock = document.getElementById('dock'); dock.hidden = false;
    // the slider wears the colours of that place's day, from its midnight to its midnight
    const DAYC = [[-14, '#16275c'], [-7, '#23386f'], [-2.5, '#d9928f'], [3, '#ffc98f'], [9, '#cfe0ea'], [18, '#8cc4ee'], [45, '#6fb4ea']], ca = new T.Color(), cb = new T.Color(); let dayKey = '';
    const paintDay = () => {
      const E = sky.parts().heights, key = E[0] + ' ' + E[144]; if (key === dayKey) return; dayKey = key;
      hourR.style.setProperty('--day', E.filter((_, i) => i % 6 === 0).concat(E[0]).map((e, i) => { let k = 0; while (k < DAYC.length - 2 && e > DAYC[k + 1][0]) k++; const [a, u] = DAYC[k], [b, v] = DAYC[k + 1]; return '#' + ca.set(u).lerp(cb.set(v), Math.min(1, Math.max(0, (e - a) / (b - a)))).getHexString() + ' ' + (i / 48 * 100).toFixed(1) + '%'; }).join());
    };
    const show = on => { if (on) paintDay(); hourBox.hidden = !on; dock.classList.toggle('open', on); hourBtn.setAttribute('aria-expanded', on); };
    // the dock steps aside while there are words under it
    const all = [...document.querySelectorAll('.stop .col > :not(.hero-pic)')], pills = [hourBtn, document.getElementById('seatbtn')]; let asideT = 0;
    const aside = () => {
      asideT = 0; const words = cards && cards.board ? [cards.col()] : all, r = pills.map(b => b.getBoundingClientRect()).filter(b => b.width);
      dock.classList.toggle('aside', words.some(w => { const b = w.getBoundingClientRect(); return r.some(p => b.left < p.right && b.right > p.left && b.top < p.bottom + 4 && b.bottom > p.top - 4); }));
    }, soon = () => { if (!asideT) asideT = setTimeout(aside, 120); };
    addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon); addEventListener('load', soon); soon();
    if (window.ResizeObserver) new ResizeObserver(soon).observe(document.body);     // fonts and pictures arriving move the words
    hourBtn.addEventListener('click', () => show(hourBox.hidden));
    hourR.addEventListener('input', () => { sky.clock.set(+hourR.value); hourUi(); });
    hourBox.addEventListener('click', e => {
      const b = e.target.closest('[data-m], [data-se], [data-sk]'); if (!b) return;
      if (b.dataset.m) sky.clock.set(sky.parts()[b.dataset.m], !reduce); else if (b.dataset.se) nature.choose(b.dataset.se); else nature.choose(undefined, b.dataset.sk);
    });
    hourNow.addEventListener('click', () => { sky.clock.set(null, !reduce); nature.choose(null, null); });
    addEventListener('pointerdown', e => { if (!hourBox.hidden && !e.target.closest('.hour')) show(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !hourBox.hidden) { e.preventDefault(); show(false); hourBtn.focus(); } });
  }
  /* --- life at the stations: furniture, signals, people, pigeons and a cat (life.js) --- */
  let life = null;
  if (window.AdityaPeople) window.AdityaPeople.season = nature.S.season;
  if (window.AdityaLife) {
    try {
      life = window.AdityaLife(T, {
        scene, stations: stInfo, N, reduce, mobile, glow, beside, clock: sky.clock, onShot: takeShot, getAudio: () => audio, soundOn,
        seatCount: () => (walk && walk.seatCount ? walk.seatCount() : 0),
        seatKept: k => !!(walk && walk.seatKept && walk.seatKept(k)),
        seatsFor: id => (walk && walk.seatsFor ? walk.seatsFor(id) : []),
        onRiders: list => { if (walk && walk.setRiders) walk.setRiders(list); cars.setRiders(list, walking || first); }
      });
      stInfo.forEach(s => s.extras.forEach(m => { m.visible = false; }));
      if (dbg) window.__life = life;
      if (window.AdityaNews) life.setNews(window.AdityaNews);
      addEventListener('aditya-news', e => life.setNews(e.detail));
    } catch (e) { life = null; console.warn('station life unavailable', e); }
  }
  glow.build(); depth.build(train, cars.len, stInfo); depth.matte(scene);
  nature.begin(0);
  // the visitor's city, or its weather, is known: before the mist has lifted it is simply so, after that the light and the weather ease over to it
  addEventListener('aditya-place', () => {
    const unseen = drawn < 3, p = place.now, w = placeWas; placeWas = p;
    if (p.lat !== w.lat || p.lon !== w.lon || p.tz !== w.tz) sky.settle(p, !unseen && !reduce);
    nature.moved(unseen);
  });
  function setWalkBtn(on, label) {
    walkBtn.setAttribute('aria-pressed', on);
    walkBtn.querySelector('span').textContent = label || (on ? 'Step off' : 'Walk the coaches');
    walkBtn.classList.toggle('stopping', !!label);
    if (seatBtn && !seated) seatBtn.querySelector('span').textContent = on ? 'Sit down' : 'Window seat';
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
    shut(() => { board(); setWalkBtn(true); }, 700);
  }
  // into the coaches: the train is yours to walk through (or to sit in) and keeps its own timetable
  function board() {
      if (cab) setCab(false);
      opening.on = false;
      walking = true; drop(true); depth.turn.home(); stopTarget = null; stopAt = -1; arrivedT = 0; loopMode = false; chimeT = -1; doorsClosing = false; prevSvc = null;
      const off = trainS - lastS; trainS = ((trainS % L) + L) % L; lastS = trainS - off;
      runV = Math.min(runV, 20);
      // boarded at a platform: the train waits there first, a little less than a full stop
      svcTarget = null; svcK = -1; dwellT = -1;
      for (let i = 0; i < N; i++) { const d = trainS - S[i]; if (Math.abs(d) < 1.5 && Math.abs(runV) < 1) { svcK = i; svcTarget = trainS = S[i]; lastS = trainS; runV = 0; dwellT = DWELL * 0.45; } }
      train.forEach(g => { g.visible = false; });
      root.classList.add('walking'); walk.enter(); applyProj(); lastLed = '';
  }

  /* --- the window seat: the words fade, the train keeps its timetable, and any key, tap or click brings the visitor back --- */
  const seatBtn = document.getElementById('seatbtn'), veil = document.getElementById('veil'), seatUi = document.getElementById('seatui'), seatLine = document.getElementById('seatline'), seatHint = document.getElementById('seathint');
  let seatFrom = 'out', stirT = 0, lineT = 0, hintT = 0;
  function fade(then) {
    if (reduce || !veil) { then(); switching = false; return; }
    veil.classList.add('on'); setTimeout(() => { then(); requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.remove('on'); setTimeout(() => { switching = false; }, 380); })); }, 420);
  }
  function setSeated(on) {
    seated = on; root.classList.toggle('seated', on); seatUi.hidden = !on; root.classList.remove('stir');
    seatBtn.querySelector('span').textContent = on ? 'Get up' : walking ? 'Sit down' : 'Window seat';
    applyProj(); clearTimeout(hintT); clearTimeout(lineT); seatLine.classList.remove('on');
    if (on) { seatHint.classList.add('on'); hintT = setTimeout(() => seatHint.classList.remove('on'), 6500); } else seatHint.classList.remove('on');
  }
  function enterSeat() {
    if (switching || !walk || seated) return;
    try { localStorage.setItem('aditya-line-seat-seen', '1'); } catch (e) {}
    seatBtn.classList.remove('new');
    if (walking) { if (stopTarget !== null) return; seatFrom = 'walk'; walk.sit(false); setSeated(true); return; }
    switching = true; seatFrom = 'out';
    fade(() => { board(); walk.sit(true, walk.frontCar); setSeated(true); });
  }
  function leaveSeat() {
    if (!seated || switching) return;
    if (seatFrom === 'walk') { walk.stand(); setSeated(false); return; }
    switching = true;
    fade(() => { const { k } = pickStop(); setSeated(false); finishWalk(k, true); setSeated(false); });
  }
  // moving the mouse shows the few controls again for a moment; they fade once it rests
  function stir() { if (!seated) return; root.classList.add('stir'); clearTimeout(stirT); stirT = setTimeout(() => { if (!hourBox || hourBox.hidden) root.classList.remove('stir'); else stir(); }, 2600); }
  function sayStation(k) { if (!seated) return; seatLine.textContent = names[k]; seatLine.classList.add('on'); clearTimeout(lineT); lineT = setTimeout(() => seatLine.classList.remove('on'), 6000); }
  if (walk && seatBtn) {
    seatBtn.hidden = false; document.querySelectorAll('[data-needs-seat]').forEach(b => { b.hidden = false; });
    try { if (!localStorage.getItem('aditya-line-seat-seen')) seatBtn.classList.add('new'); } catch (e) {}
    seatBtn.addEventListener('click', () => { if (seated) leaveSeat(); else enterSeat(); });
    document.querySelectorAll('[data-seat]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); enterSeat(); }));
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || Math.hypot(e.movementX || 0, e.movementY || 0) > 2) stir(); }, { passive: true });     // a mouse, or a finger that drags to look around
    addEventListener('focusin', stir);
    addEventListener('keydown', e => {
      if (!seated || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      if (e.key === 'Tab') { stir(); return; }
      if (e.target.closest && e.target.closest('.dock, .cab')) { stir(); if (e.key !== 'Escape') return; }      // the controls that are showing work as usual
      e.preventDefault(); leaveSeat();
    });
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
    train.forEach(g => { g.visible = true; });
    measure();
    const y = k === 0 ? 0 : k === N - 1 ? root.scrollHeight : Math.max(0, Math.round((marks[k].a + marks[k].d) / 2));
    root.style.scrollBehavior = 'auto'; scrollTo(0, y); root.style.scrollBehavior = '';
    lastP = progress(); pStill = 0; first = true; fSnap = true; lastLed = '';
    setWalkBtn(false); applyProj();
    if (seatBtn) seatBtn.querySelector('span').textContent = 'Window seat';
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
    walkBtn.hidden = false; document.querySelectorAll('[data-ride=walk]').forEach(b => { b.hidden = false; });
    try { if (!localStorage.getItem('aditya-line-walk-seen')) walkBtn.classList.add('new'); } catch (e) {}
    walkBtn.addEventListener('click', () => { if (walking) stepOff(); else enterWalk(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && walking && !seated && !e.defaultPrevented) stepOff(); });
  }
  let campusMin = -1, lastWalkLed = '', signsFor = -1, dusky = null;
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
    quality.watch(now - prevT);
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
        } else { const d = svcTarget - trainS; want = d > 0.03 ? Math.min(d > 150 ? (seated ? 18 : 30) : seated ? 10 : VW, Math.sqrt((seated ? 5 : 7) * d)) : 0; }
      }
      if (reduce) runV = want;
      else runV += Math.max(-9 * dt, Math.min((stopTarget !== null ? (stopTarget - trainS > 150 ? 10 : 6) : seated ? 2.4 : 3.5) * dt, want - runV));
      trainS += runV * dt;
      if (stopTarget !== null && (trainS >= stopTarget || (stopTarget - trainS < 0.03 && runV < 0.6))) { trainS = stopTarget; runV = 0; }
      if (stopTarget === null && svcTarget !== null && dwellT < 0 && (trainS >= svcTarget || (svcTarget - trainS < 0.03 && runV < 0.6))) {
        trainS = svcTarget; runV = 0; dwellT = 0;
        if (soundOn()) hiss(0.7);
        walk.notice(`Now at ${ST[svcK][2]}. The doors are open.`); sayStation(svcK);
      }
      if (stopTarget === null && trainS >= L) { trainS -= L; lastS -= L; if (svcTarget !== null) svcTarget -= L; if (prevSvc) prevSvc.target -= L; }
    } else {
    let target = loopMode ? S[0] + L : Sx(p);
    if (opening.on && p > 0.12) { endOpening(); target = Sx(p); }
    if (!loopMode) { const far = trainS - target > L / 2 ? -L : target - trainS > L / 2 ? L : 0; trainS += far; lastS += far; }       // on the way round the back: on or back, whichever is shorter
    let step = (target - trainS) * (reduce ? 1 : 1 - Math.exp(-dt * 2.6));
    if (loopMode) step = Math.max(step, Math.min(target - trainS, 6 * dt));
    const maxV = reduce ? 1e9 : 110 * dt;
    step = Math.max(-maxV, Math.min(maxV, step));
    // pulling away: the train builds speed gently, as it slows gently on arrival
    if (!reduce && dt > 0) {
      const want = step / dt;
      if (Math.sign(want) === Math.sign(runV) && Math.abs(want) <= Math.abs(runV)) runV = want;     // easing off or arriving
      else runV += Math.max(-ACC * dt, Math.min(ACC * dt, want - runV));                           // speeding up, from a stop too
      if (opening.on) runV = Math.min(27, Math.sqrt(11 * Math.max(0, target - trainS)) + 0.3);     // braking all the way in
      step = runV * dt;
    }
    trainS += step;
    if (loopMode && trainS >= S[0] + L - 0.05) { trainS = S[0]; lastS -= L; loopMode = false; opening.on = false; }
    }
    const vel = (trainS - lastS) / Math.max(dt, 1e-3); lastS = trainS; dist += Math.abs(vel * dt);
    const speed = Math.min(1, Math.abs(vel) / 40);
    const cp = sToP(trainS); if (cards && !walking) cards.update(p, cp);
    train.forEach((g, k) => { placeCar(g, trainS - k * 5.6); g.updateMatrix(); });
    // the station name boards: on the platforms, except while you walk the coaches, when they stand beside the cab
    { const v = walking ? 2 : cab ? 1 : 0; if (signsFor !== v) { signsFor = v; stInfo.forEach(si => { si.signG.visible = v === 1; si.signO.visible = v === 0; }); } }      // beside the driver's cab, or at the far end; in the coaches walk.js has its own
    if (walking && walk.setSigns) walk.setSigns([
      svcK >= 0 && svcTarget !== null ? { map: stInfo[svcK].signMap, offset: svcTarget - trainS } : null,
      prevSvc ? { map: stInfo[prevSvc.k].signMap, offset: prevSvc.target - trainS, leaving: true } : null
    ]);
    { const want = life && life.doorsOpen({ shut: doorsClosing }) ? 1 : 0;
      outDoor = reduce ? want : Math.max(0, Math.min(1, outDoor + Math.sign(want - outDoor) * dt * 1.6));
      if (walking && walk.setDoors) walk.setDoors(want);
      cars.update(dt, t, { outDoor, lights: sky.out.lights, hor: sky.out.hor, jolt }); }

    // camera: outside the loop's front, a little above; follows the train all the way round
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const tp = train[0].position, tx = opening.on ? opening.x : tp.x - 2.8 * Math.cos(train[0].rotation.y), tz = opening.on ? opening.z : tp.z;
    if (opening.on || opening.k < 1) { opening.t += dt; opening.k = opening.on ? Math.min(0.999, smooth(0, 5, opening.t)) : 1; }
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
    const rot = train[0].rotation.y;
    depth.camera({ camera, dt, t, cp, vel, x: tx, z: tz, hx: opening.on ? opening.hx : Math.cos(rot), hz: opening.on ? opening.hz : -Math.sin(rot), mx: mouse.x, my: mouse.y, first, opening: opening.on ? Math.min(1, (S[0] + L - trainS) / opening.D) : null });
    first = false; depth.page(cards && cards.board ? -1 : ((Math.round(p) % N) + N) % N, mouse.x, mouse.y);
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
      if (spotHead) { headL.position.set(eye.x + tg.x * 3, 1.3, eye.z + tg.z * 3); curve.getPointAt(uAt(se + 34), headL.target.position); }
      // the gauges, the lever and the charm
      const kmh = Math.min(118, Math.abs(vel) * 1.5);
      needle += (kmh - needle) * Math.min(1, dt * 5);
      if (cabBits.needle) {
        cabBits.needle.rotation.z = -(135 + needle / 120 * 270) * Math.PI / 180;
        const m = sky.clock.minutes(), mi = m % 60, hr = (m / 60) % 12;                  // the line's own clock, like the ones on the platforms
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
    sky.dome.position.copy(camera.position);

    sleeperParts.forEach(([m, p]) => { m.visible = Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 150; });
    // the weather, the wind, and what the train meets between stations
    const eyeS = walking ? trainS + walk.offset() : cab ? trainS + EYE : -999, inside = walking || cab, dk = inside ? sights.dark(eyeS) : 0;
    nature.update({ dt, t, camera, near: tx, night: 1 - sky.out.day, hor: sky.out.hor, H: canvas.height, dark: dk, high: !inside });
    sky.wx.gloom = nature.S.gloom; sky.wx.white = Math.min(1, Math.max(nature.S.cover, nature.S.snow) / 0.6);
    clouds.material.color.setScalar(1 - nature.S.gloom * (0.34 - 0.22 * sky.wx.white));
    sights.express.update({ dt, trainS, vel, lights: sky.out.lights, blocked: false, onMeet: () => { if (inside) { joltV += 1.6; } } });
    sights.crossing.update({ dt, t, nose: trainS + 4.2, tail: trainS - 13.8, vel, express: sights.express.span(), eyeX: camera.position.x, inside, rain: nature.S.rain, bell: places.kan });
    { const ts = trainS - 5, wrapD = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };
      places.update({ dt, t, cp, speed, day: sky.out.day, season: nature.S.season, warm: nature.S.warm, rain: nature.S.rain, snow: nature.S.snow > 0.3, wind: nature.S.wind, view: walking ? 'coach' : cab ? 'cab' : 'out', open: walking && walk.doorsOpen ? walk.doorsOpen() : 0, dark: inside ? dk : 0, river: wrapD(ts - sights.bridgeS), express: sights.express.near(ts) }); }

    // light and colour: the hour where the visitor is, and the station's mood
    sky.clock.tick(dt);
    const sk = sky.update(opening.on ? 0 : cp, t);
    if (hourBtn) hourUi();
    { const d = sk.day < 0.5; if (d !== dusky) root.classList.toggle('dusk', dusky = d); }       // over a dark world the paper beside it is a little thicker (style.css)
    sun.color.copy(sk.sun); sun.intensity = sk.si;
    hemi.color.copy(sk.hs); hemi.groundColor.copy(sk.hg); hemi.intensity = sk.hi;
    scene.fog.color.copy(sk.hor);
    const outside = !walking && !cab;
    // and the mist, in the opening and on foggy days; outside there is a finer haze as well, thicker in the low ground (depth.js)
    { const fg = nature.S.fog, k = opening.k; scene.fog.near = (6 + ((outside ? 26 : 90) - 6) * k) * (1 - 0.9 * fg); scene.fog.far = (74 + ((outside ? 250 : 340) - 74) * k) * (1 - 0.55 * fg) + (outside ? 5000 : 0); }
    sd.copy(sk.dir); if (outside) depth.light(sd, sky.sunP.H, sk.el, sk.day);
    depth.update({ out: outside, camera, hor: sk.hor, top: sk.top, season: nature.S.season, snow: nature.S.cover, t, wind: nature.S.wind, day: sk.day, sea: weight(cp, 4, 0.9), trains: train[0].visible });
    if (cab || walking) sun.target.position.set(eye.x + tg.x * 22, 0, eye.z + tg.z * 22); else sun.target.position.set(tx - 6, 0, tz - 4);
    placeSun(sd);
    waterU.uTime.value = t; waterU.uHor.value.copy(sk.hor); waterU.uTop.value.copy(sk.top); waterU.uAmb.value.copy(seaNight).lerp(white1, sk.day);
    if (sk.disc > 0.02) { waterU.uLit.value.copy(sk.sunV); waterU.uLitC.value.copy(sk.sun); waterU.uLitA.value = sk.disc * (0.35 + 0.65 * smooth(30, 6, sk.el)); }
    else { waterU.uLit.value.copy(sk.moonV); waterU.uLitC.value.copy(moonC); waterU.uLitA.value = sk.moon * 0.6; }
    const lights = sk.lights;
    lampMats.forEach(m => { m.emissiveIntensity = 0.2 + lights * 1.6; });
    towerMats.forEach(m => { m.emissiveIntensity = 0.3 + lights * 1.4; });
    practical(dt, cp, lights, cab);
    if (walking) { walkEnv.hor.copy(sk.hor); walkEnv.sunC.copy(sun.color); walkEnv.sunI = sun.intensity; walkEnv.sunDir.copy(sd); walkEnv.lights = lights; walkEnv.rain = nature.S.rain; walkEnv.dark = dk; walkEnv.speed = Math.min(1, Math.abs(vel) / 26); }
    if (cab) {
      cabHemi.color.copy(hemi.color); cabHemi.intensity = 0.55 + sun.intensity * 0.25;
      cabSun.color.copy(sun.color); cabSun.intensity = sun.intensity * 0.5;
      cabLamp.intensity = lights * 0.9; mLampC.emissiveIntensity = 0.1 + lights * 1.4;
      mSpeed.emissiveIntensity = mClock.emissiveIntensity = 0.08 + lights * 0.55;
      if (dk > 0) { cabHemi.intensity *= 1 - dk * 0.6; cabSun.intensity *= 1 - dk; cabLamp.intensity = Math.max(cabLamp.intensity, dk * 0.8); mLampC.emissiveIntensity = Math.max(mLampC.emissiveIntensity, dk * 1.4); mSpeed.emissiveIntensity = mClock.emissiveIntensity = Math.max(mSpeed.emissiveIntensity, dk * 0.6); }
      const wetR = nature.S.rain * (1 - dk);
      if (cabBits.rain) {
        cabBits.rain.visible = wetR > 0.03; cabWetU.uR.value = wetR; cabWetU.uHi.value.copy(sk.hor).lerp(white1, 0.25); cabWetU.uLo.value.copy(sk.hor).multiplyScalar(0.34);
        const PW = cabWetU.uW.value.w, u0 = (cabWetU.uT.value / PW) % 1;
        if (!reduce && (wetR > 0.05 || u0 > 0.02)) cabWetU.uT.value += dt; else if (!reduce) cabWetU.uT.value = Math.round(cabWetU.uT.value / PW) * PW;      // it finishes its sweep, then rests
        const u = (cabWetU.uT.value / PW) % 1; cabBits.wiper.rotation.z = 0.07 + (u < 0.5 ? u * 2 : 2 - u * 2) * (Math.PI - 0.14);
      }
    }
    { const m = Math.floor(sky.clock.minutes()); if (m !== campusMin) { campusMin = m; campusHands.forEach(([h, n]) => { h.rotation.z = -(m / 720) * Math.PI * 2; n.rotation.z = -(m / 60) * Math.PI * 2; }); } }
    beacon.visible = Math.sin(t * 3) > 0.2;
    bhU.uTime.value = t; bhU.uA.value = weight(cp, 3, 1); bh.lookAt(camera.position); bh.visible = bhU.uA.value > 0.01;
    petU.uTime.value = t; petU.uA.value = weight(cp, 5, 0.8) * 0.9; petals.visible = petU.uA.value > 0.01;

    // living details
    clouds.drift(t);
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
    glow.steam(dt, t, loco.visible, cx, cz, hx, hz, speed);
    headH.forEach((h, i) => { const k = i ? 1 : -1; glow.move(h, loco.position.x + hx * 3.72 - hz * k * 0.74, loco.visible ? 1.5 : -50, loco.position.z + hz * 3.72 + hx * k * 0.74); });
    { const tl = train[train.length - 1], bx = Math.cos(tl.rotation.y), bz = -Math.sin(tl.rotation.y); [-1, 1].forEach((k, i) => glow.move(tailH[i], loco.visible ? tl.position.x - bx * 2.75 - bz * k * 0.6 : 0, loco.visible ? 1.32 : -50, tl.position.z - bz * 2.75 + bx * k * 0.6)); }
    glow.steamU.uLit.value.copy(sk.hor).lerp(white1, 0.55 + 0.2 * sk.day).multiplyScalar(0.8 + 0.2 * sk.day); glow.steamU.uShade.value.copy(sk.top).lerp(sk.hor, 0.6).lerp(white1, 0.12 + 0.2 * sk.day).multiplyScalar(0.88 + 0.07 * sk.day);
    glow.update({ lights, t, reduce, H: canvas.height, proj5: camera.projectionMatrix.elements[5], beam: Math.abs(cp - 4) < 1.7, train: loco.visible });

    if (dbg && window.__cam) { const c = window.__cam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); }
    if (life) {
      try { life.update(dt, t, { rain: nature.S.rain, sky: nature.S.sky === 'wet' && nature.S.icy ? 'snow' : nature.S.sky, trainS, vel, S, L, walking, cab, cabEye: EYE, stopTarget, stopAt, lights, camera, shut: doorsClosing, walkDoors: walking ? coachDoorsAt(svcK) : null, walkSign: walking ? walkSignZone() : null, svcK }); }
      catch (e) { console.warn('station life stopped', e); life = null; }
    }
    if (!(dbg && window.__noRender)) {                // (tests only: run the logic without drawing)
    if (quality.shadows(Math.abs(vel) > 0.5 || first)) renderer.shadowMap.needsUpdate = true;
    if (cab || walking) {
      // the cab or the coach first, in the front slice of the depth buffer; then the world, which costs nothing where it can't be seen; then the glass over both
      const S2 = cab ? cabScene : walk.scene, C2 = cab ? cabCam : walk.cam, gl = renderer.getContext();
      gl.depthRange(0, 0.05); C2.layers.set(0); renderer.render(S2, C2); renderer.autoClear = false;
      gl.depthRange(0.05, 1); renderer.render(scene, camera);
      gl.depthRange(0, 0.05); C2.layers.set(1); renderer.render(S2, C2);
      gl.depthRange(0, 1); renderer.autoClear = true;
    } else { renderer.render(scene, camera); if (!mobile && !portrait && quality.tier === 0 && !window.__nofocus) depth.focus(renderer, camera, smooth(0.12, 0.6, Math.abs(cp - 3))); }      // none at the Workshop: the picture boards there stay sharp to the edge
    if (t > 6 && !opening.on) ready();
    }

    // rail clacks, arrival chime (by scrolling or by the station buttons), LED board
    const j = Math.floor(trainS / 12);
    if (j !== joint) { if (soundOn()) { clack(0.4 + speed); if (Math.abs(trainS - 5 - sights.bridgeS) < 10) places.hollow(0.5 + speed); } joint = j; joltV -= 0.9 * speed; }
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
    liftMist();
    if (dbg) window.__line = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, s: trainS, L, cp, loopMode, cab, walking, stopAt, walk: walk && walking ? walk.debug() : null, life: life ? life.debug() : null, vel: +vel.toFixed(2), svcK, dwellT: +dwellT.toFixed(1), x: train[0].position.x, z: train[0].position.z, cam: camera.position.toArray().map(v => +v.toFixed(1)), scr: train[0].position.clone().project(camera).toArray().map(v => +v.toFixed(2)) };
    requestAnimationFrame(frame);
  }
  { const w = new T.Scene(); sky.skies.forEach(m => w.add(new T.Mesh(sky.dome.geometry, m))); renderer.compile(w, camera); }     // both skies ready, so dusk doesn't hitch
  requestAnimationFrame(frame);
}
}
