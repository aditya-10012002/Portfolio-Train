/* Aditya Line: depth.
   What makes the view from outside the train feel like a place you could reach into:
   - air: haze that starts close, runs a little blue before it takes the sky's colour, and lies thicker in the low ground
   - ridges: mountains behind mountains, each a shade nearer the sky
   - shade: a soft dark patch where things meet the ground, so they stand on it
   - rig: the camera. It stands low and off the train's shoulder, close to the line, with its own framing at every
     station; it swings round the train on the way between them, and leans with the pointer
   - light: the sun kept to one side of the picture, so every box shows a bright face, a middling one and a dark one
   The driver's cab and the coaches keep their own cameras; none of this touches them. */
window.AdityaDepth = function (T, o) {
  const { scene, N, reduce, mobile } = o, TAU = Math.PI * 2, RAD = Math.PI / 180;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, k) => a + (b - a) * k, clamp = (a, b, x) => Math.max(a, Math.min(b, x));

  /* ---------- the camera ----------
     a pose: [a, r, y,  lx, ly, lz,  fov,  sx, sy]
     a: degrees off the train's nose (0 straight ahead of it, 90 beside it, 180 behind), r: how far off, y: how high;
     lx, ly, lz: what it looks at, from the middle of the engine (along the line, up, out to the camera's side);
     sx, sy: how far the picture is shifted from the middle of the open part of the screen (-1 … 1) */
  const WIDE = [
    { at: [56, 28.3, 10.6, -3, 3.4, -4.5, 45, 0, 0] },
    { at: [58, 28.3, 10.2, -3, 4.2, -5, 46, 0, 0] },
    { at: [112, 28.3, 10.8, -3, 5.8, -5.5, 50, 0, 0], end: [74, 27.4, 10.6, -3, 5.2, -5, 50, 0, 0] },
    { at: [58, 32.4, 11.5, 1.4, 4.4, -6, 44, 0, 0], end: [86, 34.2, 9.9, 10, 6.0, -6, 46, 0, 0] },
    { at: [56, 28.3, 10, -3, 3.8, -4.5, 46, 0, 0], end: [80, 29.2, 10.6, -3, 4.2, -6, 46, 0, 0] },
    { at: [56, 28.3, 10.2, -3, 4.4, -5, 46, 0, 0], end: [80, 29.2, 10.6, -3, 4.8, -6, 46, 0, 0] },
    { at: [54, 30.4, 11.2, -2.2, 3.6, -4.5, 45, 0, 0] }
  ];
  const TALL = [
    { at: [54, 33, 12.4, -1.5, 2.6, -3.6, 58, -0.12, 0.12] },
    { at: [55, 32.6, 12, -1.2, 3.2, -4, 58, 0, 0.02] },
    { at: [112, 31, 12, -1.6, 4.4, -4.5, 60, 0, 0], end: [74, 32, 12.2, -1.4, 4.0, -4, 58, 0, 0] },
    { at: [56, 34, 10.4, 4, 4.4, -5, 54, 0, 0], end: [80, 34.8, 10.4, 9, 4.8, -5, 54, 0, 0] },
    { at: [55, 32.6, 11.8, -1.2, 3.0, -4, 58, 0, 0], end: [76, 32.6, 12.2, -1.6, 3.4, -4.5, 57, 0, 0] },
    { at: [55, 32.6, 12, -1.2, 3.6, -4, 58, 0, 0], end: [76, 32.6, 12.2, -1.6, 4.0, -4.5, 57, 0, 0] },
    { at: [54, 34, 12.6, -0.6, 2.8, -3.6, 58, 0, 0] }
  ];
  // between stations: out over the crossing, low past the bridge, up over the tunnel's hill, along the sea, toward the mountain, and round the back
  const WAY = [
    [112, 29, 8.2, 0, 3.2, -4, 47, 0, 0], [72, 25, 4.6, -1, 4.0, -4, 50, 0, 0], [84, 34, 17, 1, 2.8, -2, 45, 0, 0], [118, 30, 8.8, 1, 3.6, -5, 47, 0, 0],
    [66, 30, 9.2, -2, 3.6, -5, 47, 0, 0], [118, 29, 7.4, 1, 5.0, -5, 49, 0, 0], [100, 30, 11, 0, 3.4, -2, 45, 0, 0]
  ];
  const OPEN = [50, 25, 2.4, -6, 3.6, -1.5, 44, 0, 0];     // the first seconds: low in the grass beside the line; as the train pulls in, the camera rises over the platform
  const REACH = 250;                                       // by here the haze is complete, so nothing beyond is drawn (the far ranges, the clouds and the big mountain are their own affair)
  const near = new Float32Array(N), CUT = window.AdityaDepth.cut;                       // x: how far the way through reaches (0: nothing to clear)
  const pose = new Float64Array(9), want = new Float64Array(9), tmp = new Float64Array(9);
  const put = (out, a) => { for (let i = 0; i < 9; i++) out[i] = a[i]; return out; }, blend = (out, b, k) => { for (let i = 0; i < 9; i++) out[i] += (b[i] - out[i]) * k; return out; };
  const pos = new T.Vector3(), look = new T.Vector3(), open = { x: 0, wx: 0, y: 0, back: 1 };
  let tall = false, fresh = true;
  // where the open part of the screen is: beside the reading column, or above it on phones. Where the column leaves only a narrow strip the camera stands further back
  function measure(W, H, cols) {
    tall = W / H < 0.9; open.back = tall || W <= 900 ? 1 : 1 + 0.26 * smooth(0.88, 0.52, (W - cols[0]) / H);
    if (tall) { open.x = open.wx = 0; open.y = 0.44; } else if (W <= 900) { open.x = open.wx = H < 520 ? 0.5 : 0.18; open.y = H < 520 ? 0.1 : 0.16; } else {
      const c = r => clamp(0, 0.68, ((2 * r / W - 1) + 1) / 2 * 0.92); open.x = c(cols[0]); open.wx = c(cols[1]); open.y = 0.02;
    }
    fresh = true;
  }
  /* looking round. a, v: how far and how fast it is turned (degrees); y: how much higher; lx, ly: what the pointer's lean stood at when the hand took hold,
     so letting go never makes the picture jump; up: how steeply the camera has to look down to see over things */
  const turn = { a: 0, v: 0, y: 0, lx: 0, ly: 0, mx: 0, my: 0, held: false, was: false, back: false, key: 0, up: 0 };
  const look360 = {
    grab() { turn.held = true; turn.back = false; turn.v = 0; },
    move(deg, up, dt) { turn.a += deg; turn.y = clamp(-9, 16, turn.y + up); turn.v = mix(turn.v, deg / Math.max(dt, 0.008), 0.35); },
    drop(still) { turn.held = false; if (still || reduce) turn.v = 0; else turn.v = clamp(-260, 260, turn.v); },
    key(k) { if (reduce) { if (k) turn.a += k * 15; } else turn.key = k; },
    home() { turn.a = turn.v = turn.y = turn.lx = turn.ly = turn.key = 0; turn.held = false; },
    get turned() { return Math.abs(((turn.a + 180) % 360 + 360) % 360 - 180); }
  };
  // roofs and walls the camera has to clear, by squares of ten
  const roofs = new Map(), land = new Map(), sq = (x, z) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  function roof(x, z, hw, hd, top) { for (let i = Math.floor((x - hw - 1) / 10); i <= Math.floor((x + hw + 1) / 10); i++) for (let k = Math.floor((z - hd - 1) / 10); k <= Math.floor((z + hd + 1) / 10); k++) { const q = i * 4096 + k; if (!roofs.has(q)) roofs.set(q, []); roofs.get(q).push([x, z, hw + 1, hd + 1, top]); } }
  const over = (x, z) => { const i = Math.round(x / 2), k = Math.round(z / 2), q = i * 8192 + k; let h = land.get(q); if (h === undefined) { h = o.ground(i * 2, k * 2); for (const b of roofs.get(sq(i * 2, k * 2)) || []) if (Math.abs(i * 2 - b[0]) < b[2] && Math.abs(k * 2 - b[1]) < b[3] && b[4] > h) h = b[4]; land.set(q, h); } return h; };
  // the slope from the platform up to the lens that leaves everything on the way below it
  const FAN = [[0, 0], [7, 0.02], [-7, 0.02], [15, 0.06], [-15, 0.06], [24, 0.13], [-24, 0.13]];
  function climb(at, b, R) {
    let need = 0;
    for (const [d, less] of FAN) { const c = Math.cos(b + d * RAD), s = Math.sin(b + d * RAD); for (let t = 9; t <= R + 1.5; t += 1.7) { const k = (over(at.x + c * t, at.z + s * t) + 1.6 - at.y) / t - less; if (k > need && k < 0.85) need = k; } }
    return need;
  }
  function station(out, i, read) { const s = (tall ? TALL : WIDE)[i]; put(out, s.at); if (s.end) blend(out, s.end, smooth(0, 1, read)); return out; }
  /* e: camera, dt, t, cp (where the train is, in stations), vel, x, z (the middle of the engine), hx, hz (which way it faces),
     mx, my (the pointer, -0.5 … 0.5), read (0 … 1: how far through a station's words the visitor is), first, opening (null, or 1 … 0 as the train comes in) */
  function camera(e) {
    const i = ((Math.floor(e.cp + 1e-4) % N) + N) % N, f = clamp(0, 1, e.cp - Math.floor(e.cp + 1e-4));
    if (e.opening !== null) { station(want, 0, 0); blend(want, OPEN, smooth(0, 0.42, e.opening)); }
    else {
      station(want, i, f < 0.02 ? e.read : 1);
      if (f > 0) {
        const j = (i + 1) % N, k = smooth(0.16, 0.84, f), via = smooth(0, 0.42, f) * smooth(1, 0.58, f), hurry = smooth(60, 105, Math.abs(e.vel));
        station(tmp, j, 0); blend(want, tmp, k); blend(want, WAY[i], via * (1 - hurry * 0.6));
        if (tall) want[1] += via * 4;
      }
    }
    if (window.__pose) put(want, window.__pose);
    const snap = e.first || fresh || reduce; fresh = false;
    if (snap) put(pose, want); else blend(pose, want, 1 - Math.exp(-e.dt * (e.opening !== null ? 9 : 3.6)));
    // where that puts the lens, before anyone looks round
    const drift = reduce ? 0 : 1, a = pose[0] * RAD, r = pose[1], sx = -e.hz, sz = e.hx, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
    pos.set(e.x + e.hx * ca + sx * sa, pose[2], e.z + e.hz * ca + sz * sa);
    look.set(e.x + e.hx * pose[3] + sx * pose[5], pose[4], e.z + e.hz * pose[3] + sz * pose[5]);
    if (open.back > 1) pos.sub(look).multiplyScalar(open.back).add(look);
    // looking round: the pointer leans the world a little, a drag or a sideways swipe turns it all the way; left alone, the camera breathes
    const on = Math.abs(e.vel) > 2.5 && e.opening === null, lx = reduce ? 0 : e.mx * 44, ly = reduce ? 0 : -e.my * 5;
    if (turn.held) { if (turn.was) { turn.lx += lx - turn.mx; turn.ly += ly - turn.my; } } // (held: the lean waits)
    turn.mx = lx; turn.my = ly; turn.was = turn.held;
    if (turn.key && !turn.held) turn.v += (turn.key * 70 - turn.v) * Math.min(1, e.dt * 8);
    if (!turn.held) {
      turn.a += turn.v * e.dt; turn.v *= Math.exp(-e.dt * 4);
      if (on) turn.back = true; else if (turn.key) turn.back = false;
      if (turn.back) {                                          // the train is off again: the view comes home, the shorter way
        const w = reduce ? 1 : 1 - Math.exp(-e.dt * 1.7); turn.a = ((turn.a + 180) % 360 + 360) % 360 - 180; turn.a -= turn.a * w; turn.y -= turn.y * w; turn.lx -= turn.lx * w; turn.ly -= turn.ly * w; if (Math.abs(turn.a) + Math.abs(turn.y) < 0.05 && !on) turn.back = false;
      }
    }
    const dx = pos.x - look.x, dz = pos.z - look.z, R = Math.hypot(dx, dz), b0 = Math.atan2(dz, dx);
    const b = b0 + (turn.a + turn.lx - lx + drift * (2.1 * Math.sin(e.t * 0.23) + 0.6 * Math.sin(e.t * 0.61))) * RAD;
    let y = clamp(1.6, 30, pos.y + ly - turn.ly + drift * 0.22 * Math.sin(e.t * 0.31 + 1));
    // over what stands in the way: hills, roofs. The camera climbs until it sees the platform across them
    const up = climb(look, b, R), g = turn.up; turn.up = snap ? up : g + (up - g) * (1 - Math.exp(-e.dt * (up > g ? 5 : 1.6)));
    { const least = look.y + turn.up * R; y = Math.max(y, least); y = turn.y > 0 ? Math.min(34, y + turn.y) : Math.max(1.6, Math.min(y, Math.max(least, y + turn.y))); }
    pos.set(look.x + Math.cos(b) * R, y, look.z + Math.sin(b) * R);
    pos.y = Math.max(pos.y, o.ground(pos.x, pos.z) + 1.6);
    const c = e.camera; c.position.copy(pos); c.lookAt(look);
    // whatever still stands between the lens and the platform (a tower, a picture board, the tree nearby) thins out in the middle, so there is always a way through
    CUT.value.x = Math.max(0, pos.distanceTo(look) - 8);
    const far = Math.abs(((((turn.a + turn.lx - lx) + 180) % 360 + 360) % 360) - 180), stay = e.opening !== null ? 1 : 1 - smooth(26, 50, far);
    for (let k = 0; k < N; k++) { let q = Math.abs(((e.cp - k) % N + N) % N); q = Math.min(q, N - q); near[k] = stay * smooth(0.34, 0.12, q); }
    // a lens that looks past the reading column: the picture is shifted, not turned, so uprights stay upright
    const w3 = clamp(0, 1, 1 - Math.abs(e.cp - 3) * 1.6), ox = open.x + (open.wx - open.x) * smooth(0, 1, w3) + pose[7], oy = open.y + pose[8];
    c.fov = pose[6]; c.near = 0.8; c.far = REACH + 2; c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -ox; c.projectionMatrix.elements[9] = -oy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  /* ---------- a tree near the lens at most stations ----------
     one of its boughs hangs into the top corner of the picture and slides against everything behind it as the camera moves. Blossom, leaves,
     red maple or bare twigs with snow on them, by the season. Each is set out from its station's own framing */
  const BR = [['blossom', 6.4, 0.5, 1.5], ['leaf', 6.6, 3.1, 1.95], null, null, ['leaf', 6.6, 0.55, 1.6], ['blossom', 6.4, 0.4, 1.9], ['maple', 6.6, 0.55, 1.6]];
  const BC = {
    spring: { blossom: ['#f7c4d4', '#f3a9c1', '#fbdde6', '#f1b5c8'], leaf: ['#a8cf62', '#8fbf55', '#bcd97a'], maple: ['#b9cf62', '#a3c257', '#c98a4a'], n: 1 },
    summer: { blossom: ['#6fa84e', '#5d9645', '#83b75a'], leaf: ['#5f9a47', '#4f893f', '#77ad55'], maple: ['#6da24c', '#5b9244', '#80b058'], n: 0.9 },
    autumn: { blossom: ['#d98a3e', '#c96a35', '#e2a94c'], leaf: ['#d9a13c', '#c98634', '#e6bd55'], maple: ['#cf3a26', '#e0552d', '#b52a24', '#e8853a'], n: 0.85 },
    winter: { blossom: ['#eef3fb', '#dde6f5'], leaf: ['#eef3fb', '#dde6f5'], maple: ['#eef3fb', '#dde6f5'], n: 0.34, snow: true },
    bare: { blossom: ['#8a6e60', '#9c7f70'], leaf: ['#8a6e60', '#9c7f70'], maple: ['#8a5f4c', '#9c7060'], n: 0.16 }                // a winter without snow: buds
  };
  const BU = { uBT: { value: 0 }, uBW: { value: 1 } };
  // each tree has its own share of being there (uShow): only the one at this station shows, and only while the view is near the framing it was set out for
  const brMat = () => {
    const show = { value: 0 }, m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: T.DoubleSide }); m.defines = Object.assign({}, m.defines, { MATTE: '' }); m.userData.show = show;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, BU, { uShow: show }); sh.vertexShader = 'attribute vec2 aB; uniform float uBT, uBW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { float a = uBT * 1.3 + aB.y; transformed += vec3(sin(a) * 0.5, sin(a * 1.7 + 1.0) * 0.55, cos(a * 0.8)) * aB.x * uBW; }');
      sh.fragmentShader = 'uniform float uShow;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= 1.9;')      // thin things let the light through
        .replace('void main() {', 'void main() {\n  if ( uShow < 1.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= uShow ) discard;');
    };
    m.customProgramCacheKey = () => 'branch'; return clear(m, 0.13, 0.23);
  };
  const brMesh = [], feet = []; let brKey = '', stations = null, white = false;
  function branches(se, snow) {
    white = snow > (white ? 0.15 : 0.3); const season = se === 'winter' && !white ? 'bare' : se;
    const key = season + (tall ? 't' : 'w'); if (!stations || key === brKey) return; brKey = key;
    const c = new T.Color(), pal = BC[season], set = tall ? TALL : WIDE; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    BR.forEach((q, i) => {
      if (!q) return; const pos = [], col = [], bend = [], [kind, D, v0, up] = q, st = stations[i], [a, r, y, lx, ly, lz] = set[i].at, C = Math.cos(st.a), S = Math.sin(st.a);
      const cx = Math.cos(a * RAD) * r, cz = Math.sin(a * RAD) * r, F = [lx - cx, ly - y, lz - cz], fl = Math.hypot(...F), f = F.map(n => n / fl), R = [-f[2], 0, f[0]], rl = Math.hypot(...R); R[0] /= rl; R[2] /= rl;
      const U = [-f[1] * f[0], 1 - f[1] * f[1], -f[1] * f[2]], ul = Math.hypot(...U); U.forEach((n, k) => { U[k] = n / ul; });
      // a point u to the right, w up and d ahead of the lens, in the world
      const W = p => { const X = cx + f[0] * p[2] + R[0] * p[0] + U[0] * p[1], Y = y + f[1] * p[2] + U[1] * p[1], Z = cz + f[2] * p[2] + R[2] * p[0] + U[2] * p[1]; return [st.x + X * C + Z * S, Y, st.z - X * S + Z * C]; };
      // the same point, pushed out from the line until it stands well clear of the trains on the far track
      const clear = (p, least) => {
        const w = W(p), [v, nx, nz] = o.side(w[0], w[2]); if (v >= least) return p;
        const dx = w[0] + nx * (least - v) - st.x, dz = w[2] + nz * (least - v) - st.z, q3 = [dx * C - dz * S - cx, w[1] - y, dx * S + dz * C - cz], on = e => q3[0] * e[0] + q3[1] * e[1] + q3[2] * e[2]; return [on(R), on(U), on(f)];
      };
      const tri = (A, B, E, hex, k, sway, ph) => { c.set(hex).multiplyScalar(k); for (const V of [A, B, E]) { pos.push(...W(V)); col.push(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)); bend.push(sway, ph); } };
      const cross = (p, q2) => [p[1] * q2[2] - p[2] * q2[1], p[2] * q2[0] - p[0] * q2[2], p[0] * q2[1] - p[1] * q2[0]], unit = p => { const l = Math.hypot(...p) || 1; return p.map(n => n / l); };
      const stick = (A, ra, B, rb, hex, s, ph, n = 3) => { const w = unit(B.map((m, k) => m - A[k])), e1 = unit(cross(w, Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), e2 = cross(w, e1), P = (O, rr, k) => { const g = k / n * TAU, m = Math.cos(g) * rr, z = Math.sin(g) * rr; return O.map((o2, h) => o2 + e1[h] * m + e2[h] * z); }; for (let k = 0; k < n; k++) { const p1 = P(A, ra, k), p2 = P(A, ra, k + 1), p3 = P(B, rb, k), p4 = P(B, rb, k + 1); tri(p1, p3, p2, hex, 1, s, ph); tri(p2, p3, p4, hex, 1, s, ph); } };
      const leaf = (O, size, ph) => {                      // two bent halves: a leaf, a petal, or a lump of snow on the twig
        const hex = pal[kind][Math.floor(rnd() * pal[kind].length)], g = pal.snow ? (rnd() - 0.5) * 0.7 : rnd() * TAU, t = pal.snow ? -0.5 : (rnd() - 0.5) * 1.6, w = size * (pal.snow ? 0.24 : kind === 'blossom' ? 0.62 : 0.4), X = [Math.cos(g), Math.sin(g) * Math.cos(t), Math.sin(g) * Math.sin(t)], Yv = [-Math.sin(g), Math.cos(g) * Math.cos(t), Math.cos(g) * Math.sin(t)], at = (m, n, z) => [O[0] + X[0] * m + Yv[0] * n, O[1] + X[1] * m + Yv[1] * n, O[2] + X[2] * m + Yv[2] * n + z];
        const A = at(-size * 0.5, 0, 0), B = at(size * 0.5, 0, 0), k = 0.86 + rnd() * 0.22; tri(A, at(0, w, 0.04), B, hex, k, 0.035, ph); tri(A, B, at(0, -w, 0.04), hex, k * 0.86, 0.035, ph);
      };
      // a bough from A to B: it droops at the end, twigs hang from it, and the leaves from them
      const bark = kind === 'maple' ? '#5d4036' : '#54423a';
      const bough = (A0, B0, r0, K, twigs, many, size, len0, id) => {
        let P0 = A0; for (let k = 1; k <= K; k++) {
          const u = k / K, P1 = A0.map((n, m) => n + (B0[m] - n) * u); P1[1] += Math.sin(u * 5 + id) * 0.1 + Math.sin(u * Math.PI) * 0.25; stick(P0, r0 * (1.12 - u + 1 / K), P1, r0 * (1.12 - u), bark, 0.012 * u, id, 4);
          if (pal.snow) { const lift = q3 => [q3[0], q3[1] + r0 * 0.55 * (1.3 - u), q3[2]]; stick(lift(P0), r0 * 0.98 * (1.12 - u + 1 / K), lift(P1), r0 * 0.98 * (1.12 - u), pal[kind][0], 0.012 * u, id, 4); }      // it lies along the top of the bough
          for (let m = 0; m < twigs; m++) {
            const e = rnd(), O = P0.map((n, q2) => n + (P1[q2] - n) * e), len = len0 * (0.6 + rnd()), dir = pal.snow ? -0.1 - rnd() * 1.2 : -0.5 - rnd() * 1.9, E = [O[0] + Math.cos(dir) * len * 0.9, O[1] + Math.sin(dir) * len * (pal.snow ? 0.7 : 1), O[2] + (rnd() - 0.5) * len * 1.2], ph = id * 3 + k + m; stick(O, 0.022, E, 0.007, bark, 0.02, ph);
            const nL = Math.round(many * pal.n); for (let z = 0; z < nL; z++) { const w = (z + rnd()) / nL, Q = O.map((n, q2) => n + (E[q2] - n) * w), sp = pal.snow ? 0.015 : size * 0.8; leaf([Q[0] + (rnd() - 0.5) * sp * 2, Q[1] + (rnd() - 0.5) * sp + (pal.snow ? 0.03 : 0), Q[2] + (rnd() - 0.5) * sp * 2], size * (0.75 + rnd() * 0.6), ph); }
          }
          P0 = P1;
        }
      };
      const near = kind === 'blossom' && !pal.snow ? 0.13 : 0.17, root = [v0 + 3.6, up + 1.0, D - 0.6], fork = clear([root[0] + 0.25, root[1] - 0.9, root[2] + 0.1], 6.8), top = clear([root[0] - 0.1, root[1] + 1.2, root[2] + 0.3], 6.2);
      bough(root, [v0 + 0.05, up + 0.25, D], 0.085, 7, pal.snow ? 3 : 4, 12, near, 0.55, i);
      // the rest of the tree stands just outside the picture, and shows once the camera has moved on
      const w0 = W(fork), foot = o.ground(w0[0], w0[2]) - 0.3, H = (w0[1] - foot) / Math.max(0.6, U[1]), low = clear([fork[0] + 0.75, fork[1] - H, fork[2] + 0.1], 7.1);
      const wide = u => 0.17 + 0.09 * (1 - u) + 0.13 * Math.pow(1 - u, 6); let P = low; for (let k = 1; k <= 9; k++) { const u = k / 9, Q = low.map((n, m) => n + (fork[m] - n) * u); Q[0] += Math.sin(u * Math.PI * 1.5) * 0.16 * (1 - u * u); stick(P, wide(u - 1 / 9), Q, wide(u), bark, 0, 0, 7); P = Q; }
      stick(fork, 0.16, root, 0.1, bark, 0.002, 0, 5); stick(fork, 0.15, top, 0.09, bark, 0.004, 0, 5);
      // its crown spreads every way, but never down into the picture
      const crown = 10; for (let k = 0; k < crown; k++) {
        const g = k / crown * TAU + rnd() * 0.4, l = 1.9 + rnd() * 1.1, E = [top[0] + Math.cos(g) * l, top[1] + 0.2 + (k % 3) * 0.6 + rnd() * 0.3, top[2] + Math.sin(g) * l];
        E[1] = Math.max(E[1], Math.max(1, E[2]) * 0.36 + 0.75); bough(k % 2 ? top : [(top[0] + fork[0]) / 2, (top[1] + fork[1]) / 2 + 0.3, (top[2] + fork[2]) / 2], E, 0.075, 4, 3, 7, near * 2.3, 0.8, i + k + 1);
      }
      feet[i] = W(low);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(bend, 2)); g.computeVertexNormals(); g.computeBoundingSphere();
      if (brMesh[i]) { brMesh[i].geometry.dispose(); brMesh[i].geometry = g; } else { const m = brMesh[i] = new T.Mesh(g, brMat()); m.renderOrder = -2; m.visible = false; scene.add(m); }
    });
  }

  /* ---------- shade: where things meet the ground ----------
     one draw for everything that stands still, one for the cars. Each patch darkens what is under it and fades with distance */
  const sp = [], su = [], sh = [];
  const shadeMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: { uK: { value: 1 } },
    vertexShader: `attribute vec2 aU; attribute vec4 aH; varying vec2 vU; varying vec4 vH;
      void main(){ vec4 w = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        w = instanceMatrix * w;
        #endif
        vec4 mv = viewMatrix * w; vU = aU; vH = aH; vH.w *= 1.0 - smoothstep(70.0, 190.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vH; uniform float uK;
      void main(){ vec2 q = max(abs(vU) - vH.xy, 0.0) / vH.z; float l = dot(q, q); if (l > 1.0) discard; float a = 1.0 - l; a *= a * vH.w * uK; gl_FragColor = vec4(1.0 - a * vec3(0.62, 0.55, 0.42), 1.0); }`
  });
  // x, z: where; w, d: how big the thing is; ry: which way it stands; soft: how far the shade runs out; k: how dark
  function shade(x, z, w, d, ry = 0, soft = 1, k = 0.8, lift = 0.05) {
    const c = Math.cos(ry), sn = Math.sin(ry), W = w / 2 + soft, D = d / 2 + soft, V = (a, b) => { const px = x + a * W * c + b * D * sn, pz = z - a * W * sn + b * D * c; return [px, o.ground(px, pz) + lift, pz]; };
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]], q = P.map(p => V(...p));
    for (const i of [0, 2, 1, 0, 3, 2]) { sp.push(...q[i]); su.push(P[i][0] * W, P[i][1] * D); sh.push(w / 2, d / 2, soft, k); }
  }
  const shadeGeo = (p, u, h) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(u, 2)); g.setAttribute('aH', new T.Float32BufferAttribute(h, 4)); return g; };
  let carShade = null, still = null;
  function build(cars, len, st) {
    stations = st;
    // in stretches of the line, so only those in view are drawn
    const by = new Map(); for (let i = 0; i < sp.length; i += 18) { const k = Math.floor(sp[i] / 70); if (!by.has(k)) by.set(k, []); by.get(k).push(i / 18); }
    still = [...by.values()].map(list => {
      const p = [], u = [], h = []; list.forEach(n => { p.push(...sp.slice(n * 18, n * 18 + 18)); u.push(...su.slice(n * 12, n * 12 + 12)); h.push(...sh.slice(n * 24, n * 24 + 24)); });
      const m = new T.Mesh(shadeGeo(p, u, h), shadeMat); m.matrixAutoUpdate = false; m.renderOrder = 0.1; scene.add(m); return m;
    });
    const L = len / 2 - 0.05, S = 1.0, W = L + S, D = 0.8 + S, P = [[-W, -D], [W, -D], [W, D], [-W, D]], p = [], u = [], h = [];
    for (const i of [0, 2, 1, 0, 3, 2]) { p.push(P[i][0], 0.135, P[i][1]); u.push(...P[i]); h.push(L, 0.8, S, 1.15); }
    carShade = new T.InstancedMesh(shadeGeo(p, u, h), shadeMat, cars.length); carShade.frustumCulled = false; carShade.renderOrder = 0.2; carShade.userData.cars = cars; scene.add(carShade);
  }

  /* ---------- ridges: three far ranges, each paler than the one before, their feet in the mist ---------- */
  const RU = { uHor: { value: new T.Color() }, uTone: { value: new T.Color() }, uLow: { value: 1 } };
  const ridges = (() => {
    const p = [], a = [], n = 96;
    [[334, 34, 15, 4.1, 7], [292, 23, 13, 2.4, 5], [256, 15, 11, 0.6, 3]].forEach(([R, base, amp, ph, f], j0) => { const k = 2 - j0;                      // the farthest first, each painted over the last
      const H = t => Math.max(3, base + amp * (0.55 * Math.sin(t * f + ph) + 0.35 * Math.sin(t * (f * 2 + 1) + ph * 2.3) + 0.22 * Math.abs(Math.sin(t * (f * 4 + 3) + ph))));
      const V = (i, up) => { const t = (i % n) / n * TAU, h = up ? H(t) : -9; return [Math.cos(t) * R, h, Math.sin(t) * R]; };
      for (let i = 0; i < n; i++) for (const [j, up] of [[i, 0], [i, 1], [i + 1, 0], [i + 1, 0], [i, 1], [i + 1, 1]]) { const v = V(j, up); p.push(...v); a.push(k, up ? 1 : 0); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(a, 2));
    const paint = back => new T.ShaderMaterial({
      uniforms: RU, side: T.DoubleSide, depthWrite: back, colorWrite: !back, defines: { NEAR: back ? '0.99999' : '0.9999' },       // painted far to near, so they never fight over who is in front
      vertexShader: 'attribute vec2 aR; varying float vY, vK; uniform float uLow; void main(){ vec3 q = position; if (q.y > 0.0) q.y *= uLow; vY = q.y; vK = aR.x; vec4 g = projectionMatrix * modelViewMatrix * vec4(q, 1.0); gl_Position = vec4(g.xy, g.w * NEAR, g.w); }',
      fragmentShader: `varying float vY, vK; uniform vec3 uHor, uTone;
        void main(){ float far = 0.50 + vK * 0.17; vec3 c = mix(uTone, uHor, far); gl_FragColor = vec4(mix(uHor, c, smoothstep(-2.0, 13.0 + vK * 7.0, vY)), 1.0); }`
    });
    const m = new T.Mesh(g, paint(false)), hold = new T.Mesh(g, paint(true));      // their outline is marked first, before the sky is painted, so no sky is worked out behind them
    m.renderOrder = 5.5; hold.renderOrder = 4.5; m.frustumCulled = hold.frustumCulled = false; m.visible = false; m.add(hold); scene.add(m); return m;
  })();

  /* ---------- the sun, kept to one side of the picture (outside view only) ----------
     by day it stands low enough to throw a shadow you can see, from the left early on and from the right for the rest of the day,
     so a coach, a house or a tower shows three tones: a bright side, a middling one and a dark one */
  function light(dir, H, el, day) {
    const h = clamp(-1.57, 1.57, H), az = h < -0.95 ? mix(-1.0, -0.5, (h + 1.57) / 0.62) : mix(-0.5, 0.86, smooth(-0.95, -0.5, h)) + 0.3 * smooth(0.5, 1.57, h), e = Math.min(Math.max(el * RAD, 0.16), 0.7), k = smooth(0.35, 0.65, day);
    want3.set(Math.sin(az) * Math.cos(e), Math.sin(e), (0.16 + 0.62 * Math.cos(az)) * Math.cos(e)).normalize();
    dir.lerp(want3, k).normalize();
    if (k < 1) { night3.set(0.66, 0.58, 0.36).normalize(); dir.lerp(night3, 1 - k).normalize(); }
  }
  const want3 = new T.Vector3(), night3 = new T.Vector3(), LAND = { spring: '#5f7f6d', summer: '#4d7165', autumn: '#7d7466', winter: '#857f66' }, tone = new T.Color(), snowed = new T.Color('#7f8fae');

  // e: out (is this the view from outside?), camera, hor, top, season, day, sea (0 … 1: how near the seaside station is), trains (are the cars drawn?)
  function update(e) {
    if (!e.out) CUT.value.x = 0; ridges.visible = e.out; branches(e.season, e.snow); { brMesh.forEach((m, i) => { m.visible = e.out && near[i] > 0.01; m.material.userData.show.value = near[i]; }); BU.uBT.value = reduce ? 0 : e.t; BU.uBW.value = e.wind; }
    if (e.out) {
      ridges.position.set(e.camera.position.x * 0.93 + 12, 0, e.camera.position.z * 0.9);
      RU.uHor.value.copy(e.hor); RU.uTone.value.copy(tone.set(LAND[e.season]).lerp(snowed, Math.min(1, e.snow * 1.5))).multiplyScalar(0.22 + 0.78 * e.day).lerp(e.top, 0.38); RU.uLow.value = 1 - 0.45 * e.sea;
    }
    if (carShade) { carShade.visible = e.trains; if (e.trains) { carShade.userData.cars.forEach((g, i) => carShade.setMatrixAt(i, g.matrix)); carShade.instanceMatrix.needsUpdate = true; } }
  }

  /* what stands so far off that the haze would swallow it (the clouds, the big mountain) is drawn at the back of the picture instead of being cut off there,
     with its own, thinner share of haze */
  function farOff(mat, share) {
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = (sh, r) => { if (before) before.call(mat, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      fogDepth *= ${share.toFixed(2)}; gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);`); };
    mat.customProgramCacheKey = () => 'far' + share + (Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') && key ? key.call(mat) : ''); return mat;
  }

  // is any of it inside the picture, however far off it stands?
  const fr = new T.Frustum(), pm = new T.Matrix4(), ball = new T.Sphere(); let frAt = null;
  function sees(m, cam) {
    if (frAt !== cam.projectionMatrix.elements[8] + cam.position.x + cam.rotation.y) { frAt = cam.projectionMatrix.elements[8] + cam.position.x + cam.rotation.y; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
    ball.copy(m.geometry.boundingSphere); ball.center.add(m.position);
    for (const k of [0, 1, 2, 3, 5]) if (fr.planes[k].distanceToPoint(ball.center) < -ball.radius) return false;
    return true;
  }

  /* ---------- focus: the lens is sharp round the train and softens toward the edges, as it does on a small thing seen from close by ----------
     only on larger screens running at full quality. The finished picture is copied and its rim drawn again, blurred */
  const FU = { uP: { value: null }, uC: { value: new T.Vector4(0, 0, 1, 1) }, uR: { value: new T.Vector2() } };
  let foTex = null, foScene = null, foCam = null;
  function focus(renderer, cam, k = 1) {      // k: how much of it
    if (k < 0.03) return;
    const cv = renderer.domElement, w = cv.width, h = cv.height;
    if (!foTex || foTex.image.width !== w || foTex.image.height !== h) {
      if (foTex) foTex.dispose(); foTex = new T.DataTexture(null, w, h, T.RGBFormat); foTex.minFilter = foTex.magFilter = T.LinearFilter; foTex.generateMipmaps = false; foTex.needsUpdate = true; FU.uP.value = foTex;
    }
    if (!foScene) {
      // a ring round the sharp part, so nothing in the middle is touched at all
      foScene = new T.Scene(); foCam = new T.Camera(); const g = new T.BufferGeometry(), v = [], K = 40; for (let a = 0; a < K; a++) for (const [n, f] of [[a, 0], [a + 1, 1], [a, 1], [a, 0], [a + 1, 0], [a + 1, 1]]) v.push(Math.cos(n / K * TAU), Math.sin(n / K * TAU), f);
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: FU, depthTest: false, depthWrite: false, side: T.DoubleSide,
        vertexShader: 'varying vec2 vU, vQ; uniform vec4 uC; void main(){ vQ = position.xy * mix(0.97, 5.0, position.z); vec2 n = uC.xy + vQ / uC.zw; vU = n * 0.5 + 0.5; gl_Position = vec4(n, 0.0, 1.0); }',
        fragmentShader: `varying vec2 vU, vQ; uniform sampler2D uP; uniform vec2 uR;
          void main(){ vec2 d = uR * smoothstep(0.86, 2.1, length(vQ));
            vec3 c = texture2D(uP, vU).rgb + texture2D(uP, vU + vec2(0.936, 0.290) * d).rgb
              + texture2D(uP, vU + vec2(0.243, 0.460) * d).rgb
              + texture2D(uP, vU + vec2(-0.290, 0.936) * d).rgb
              + texture2D(uP, vU + vec2(-0.460, 0.243) * d).rgb
              + texture2D(uP, vU + vec2(-0.936, -0.290) * d).rgb
              + texture2D(uP, vU + vec2(-0.243, -0.460) * d).rgb
              + texture2D(uP, vU + vec2(0.290, -0.936) * d).rgb
              + texture2D(uP, vU + vec2(0.460, -0.243) * d).rgb;
            gl_FragColor = vec4(c / 9.0, 1.0); }` })); m.frustumCulled = false; foScene.add(m);
    }
    const e = cam.projectionMatrix.elements; FU.uC.value.set(-e[8] * 0.92, -e[9] - 0.12, cam.aspect * 0.62, 1.3); FU.uR.value.set(h * 0.0085 / w, 0.0085).multiplyScalar(k);
    renderer.copyFramebufferToTexture(zero, foTex); const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(foScene, foCam); renderer.autoClear = ac;
  }
  const zero = new T.Vector2();

  /* ---------- the page: the reading column turns a degree or two with the world, so its boards slide against each other ---------- */
  const cols = [...document.querySelectorAll('.stop .col')], plain = matchMedia('(min-width: 901px) and (pointer: fine)');
  let turned = null, px = 9, py = 9;
  function page(here, mx, my) {
    const on = plain.matches && !reduce, c = on ? cols[here] : null;
    if (turned && turned !== c) { turned.style.transform = ''; px = 9; } turned = c;
    if (!c || (Math.abs(mx - px) < 0.0015 && Math.abs(my - py) < 0.0015)) return;
    px = mx; py = my; c.style.transform = `rotateY(${(mx * 5).toFixed(2)}deg) rotateX(${(-my * 3.2).toFixed(2)}deg)`;
  }

  // a material that thins out where it would stand between the lens and the platform (t0, t1: how wide the way through is, as slopes)
  function clear(mat, t0 = 0.30, t1 = 0.44) {
    const before = mat.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
    mat.onBeforeCompile = (sh, q) => {
      if (before) before.call(mat, sh, q); sh.uniforms.uCut = CUT;
      sh.vertexShader = 'varying vec3 vCutP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vCutP = - mvPosition.xyz;');
      sh.fragmentShader = 'uniform vec2 uCut; varying vec3 vCutP;\n' + sh.fragmentShader.replace('void main() {', `void main() {
        if ( uCut.x > 0.0 && vCutP.z < uCut.x ) { float w = length( vCutP.xy ) / max( vCutP.z, 0.01 ), k = max( smoothstep( ${t0.toFixed(2)}, ${t1.toFixed(2)}, w ), smoothstep( uCut.x - 3.0, uCut.x, vCutP.z ) ) * smoothstep( 1.5, 4.0, vCutP.z );
          if ( k < 1.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= k ) discard; }`);
    };
    mat.customProgramCacheKey = () => 'cut' + t0 + (own ? own.call(mat) : before ? before.toString().length : ''); return mat;
  }

  // surfaces without a highlight, and surfaces no platform lamp ever reaches, are drawn by shaders that leave those out
  function matte(root) { root.traverse(q => { for (const m of [].concat(q.material || [])) if (m.isMeshStandardMaterial && m.roughness >= 0.78 && !(m.defines && 'MATTE' in m.defines)) { m.defines = Object.assign({}, m.defines, { MATTE: '' }); m.needsUpdate = true; } }); }

  return { camera, turn: look360, roof, clear, measure, matte, pose, focus, page, shade, sees, farOff, build, light, update, ridges, feet, get tall() { return tall; }, get middle() { return open.x; } };
};

/* haze by height and distance, written into every material that has fog. How thick the mist lies in the low ground travels in the
   thousands of the fog's far distance (so 5240 means: haze complete at 240, mist 0.5), as one number that three.js already hands to every shader. */
window.AdityaDepth.cut = { value: { x: 0, y: 0 } };
window.AdityaDepth.air = function (T) {
  const S = T.ShaderChunk; if (S.adityaAir) return; S.adityaAir = '1';
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying float fogDepth;\n #ifndef FOG_EXP2\n  uniform float fogFar;\n #endif\n#endif';
  S.fog_vertex = `#ifdef USE_FOG
    fogDepth = - mvPosition.z;
    #ifndef FOG_EXP2
    { float mist = floor( fogFar / 1000.0 ) * 0.1;
      if ( mist > 0.0 ) { vec4 fw = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
        fw = instanceMatrix * fw;
        #endif
        fogDepth *= 1.0 + mist * exp( - max( ( modelMatrix * fw ).y, 0.0 ) * 0.17 ); } }
    #endif
  #endif`;
  // the one lamp, worked out the short way (its light fades evenly to nothing at its reach): the same picture, and known at once where it can't reach
  const P = T.ShaderLib.physical; P.fragmentShader = P.fragmentShader.replace(/(void getSpotDirectLightIrradiance\([^{]*\{)[\s\S]*?(\n\t\}\n#endif)/, `$1
    vec3 lV = spotLight.position - geometry.position; float d2 = dot( lV, lV ), R = spotLight.distance;
    directLight.color = directLight.direction = vec3( 0.0 ); directLight.visible = false;
    if ( d2 < R * R ) { float iv = inversesqrt( d2 ); directLight.direction = lV * iv; float ac = dot( directLight.direction, spotLight.direction );
      directLight.visible = ac > spotLight.coneCos; directLight.color = spotLight.color * ( smoothstep( spotLight.coneCos, spotLight.penumbraCos, ac ) * ( 1.0 - d2 * iv / R ) ); }$2`)
    // grass, plaster and paint have no highlight, so their shaders don't carry one at all (see matte)
    .replace(/(if \(material\.specularRoughness < 0\.78\)[^;]*;)/, '\n#ifndef MATTE\n$1\n#endif\n');
  S.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepth * fogDepth );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
    #else
      float fogFactor = smoothstep( fogNear, mod( fogFar, 1000.0 ), fogDepth );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogFar > 1000.0 ? fogColor * mix( vec3( 0.80, 0.93, 1.10 ), vec3( 1.0 ), fogFactor ) : fogColor, fogFactor );
    #endif
  #endif`;
};
