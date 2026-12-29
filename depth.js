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
    { at: [38, 24, 5.0, -0.5, 3.0, -2, 38, 0, 0] },
    { at: [40, 21, 3.0, -1.5, 4.6, -4, 46, 0, 0] },
    { at: [128, 22, 3.4, 3, 6.2, -5, 50, 0, 0], end: [104, 24, 5.4, 1, 6.0, -5, 48, 0, 0] },
    { at: [52, 26, 5.0, 7, 4.6, -6, 40, 0, 0], end: [84, 27, 7.0, 12, 4.8, -6, 40, 0, 0] },
    { at: [40, 23, 5.2, -0.5, 3.4, -4, 44, 0, 0], end: [72, 26, 7.5, 2, 4.4, -8, 44, 0, 0] },
    { at: [40, 21, 3.6, -1, 4.6, -5, 46, 0, 0], end: [74, 25, 5.6, 2, 5.2, -6, 44, 0, 0] },
    { at: [36, 24, 4.6, -0.5, 3.0, -2, 40, 0, 0] }
  ];
  const TALL = [
    { at: [36, 27, 5.6, 0, 2.4, -1, 50, 0, 0] },
    { at: [38, 25, 3.8, -1, 4.0, -3, 54, 0, 0] },
    { at: [130, 26, 4.2, 2, 5.4, -4, 56, 0, 0], end: [108, 27, 6, 1, 5, -4, 56, 0, 0] },
    { at: [50, 28, 5.4, 6, 4.4, -5, 52, 0, 0], end: [78, 30, 8, 10, 4.4, -5, 52, 0, 0] },
    { at: [38, 26, 5.6, 0, 3.0, -2, 54, 0, 0], end: [66, 28, 8, 2, 4, -5, 54, 0, 0] },
    { at: [38, 25, 4.2, 0, 4.0, -3, 54, 0, 0], end: [68, 28, 6.4, 2, 4.6, -4, 54, 0, 0] },
    { at: [35, 27, 5.2, 0, 2.6, -1, 52, 0, 0] }
  ];
  // between stations: out over the crossing, low past the bridge, up over the tunnel's hill, along the sea, toward the mountain, and round the back
  const WAY = [
    [116, 21, 5.6, 4, 3.0, -3, 46, 0, 0], [70, 18, 2.9, 1, 4.0, -3, 50, 0, 0], [84, 28, 16, 3, 2.5, -1, 44, 0, 0], [122, 22, 6.2, 5, 3.4, -5, 46, 0, 0],
    [62, 22, 6.6, 1, 3.4, -5, 46, 0, 0], [122, 21, 4.6, 5, 5.0, -5, 48, 0, 0], [100, 24, 9, 2, 3.4, -2, 44, 0, 0]
  ];
  const OPEN = [13, 25, 2.6, -9, 3.0, 0, 34, 0, 0];        // the first seconds: low on the line, the headlamp coming out of the mist
  const REACH = 250;                                       // by here the haze is complete, so nothing beyond is drawn (the far ranges, the clouds and the big mountain are their own affair)
  const pose = new Float64Array(9), want = new Float64Array(9), tmp = new Float64Array(9);
  const put = (out, a) => { for (let i = 0; i < 9; i++) out[i] = a[i]; return out; }, blend = (out, b, k) => { for (let i = 0; i < 9; i++) out[i] += (b[i] - out[i]) * k; return out; };
  const pos = new T.Vector3(), look = new T.Vector3(), open = { x: 0, wx: 0, y: 0 };
  let tall = false, fresh = true, swing = 0;
  // where the open part of the screen is: beside the reading column, or above it on phones
  function measure(W, H, cols) {
    tall = W / H < 0.9;
    if (tall) { open.x = open.wx = 0; open.y = 0.44; } else if (W <= 900) { open.x = open.wx = 0.18; open.y = 0.16; } else {
      const c = r => clamp(0, 0.56, ((2 * r / W - 1) + 1) / 2 * 0.92); open.x = c(cols[0]); open.wx = c(cols[1]); open.y = 0.02;
    }
    fresh = true;
  }
  function station(out, i, read) { const s = (tall ? TALL : WIDE)[i]; put(out, s.at); if (s.end) blend(out, s.end, smooth(0, 1, read)); return out; }
  /* e: camera, dt, t, cp (where the train is, in stations), vel, x, z (the middle of the engine), hx, hz (which way it faces),
     mx, my (the pointer, -0.5 … 0.5), read (0 … 1: how far through a station's words the visitor is), first, opening (null, or 1 … 0 as the train comes in) */
  function camera(e) {
    const i = ((Math.floor(e.cp + 1e-4) % N) + N) % N, f = clamp(0, 1, e.cp - Math.floor(e.cp + 1e-4));
    if (e.opening !== null) { station(want, 0, 0); blend(want, OPEN, smooth(0, 1, e.opening)); }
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
    // the pointer turns the whole little world a few degrees; left alone, the camera breathes
    const drift = reduce ? 0 : 1, a = (pose[0] - e.mx * 15 + drift * (2.1 * Math.sin(e.t * 0.23) + 0.6 * Math.sin(e.t * 0.61))) * RAD, r = pose[1], y = pose[2] - e.my * 3.4 + drift * 0.22 * Math.sin(e.t * 0.31 + 1);
    const sx = -e.hz, sz = e.hx, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
    pos.set(e.x + e.hx * ca + sx * sa, Math.max(1.1, y), e.z + e.hz * ca + sz * sa);
    pos.y = Math.max(pos.y, o.ground(pos.x, pos.z) + 1.5);
    look.set(e.x + e.hx * pose[3] + sx * pose[5], pose[4], e.z + e.hz * pose[3] + sz * pose[5]);
    const c = e.camera; c.position.copy(pos); c.lookAt(look);
    // a lens that looks past the reading column: the picture is shifted, not turned, so uprights stay upright
    const w3 = clamp(0, 1, 1 - Math.abs(e.cp - 3) * 1.6), ox = open.x + (open.wx - open.x) * smooth(0, 1, w3) + pose[7], oy = open.y + pose[8];
    c.fov = pose[6]; c.near = 0.8; c.far = REACH + 2; c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -ox; c.projectionMatrix.elements[9] = -oy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  /* ---------- a branch near the lens at most stations ----------
     it hangs into the top corner of the picture and slides against everything behind it as the camera moves. Blossom, leaves, red maple
     or bare twigs with snow on them, by the season. All of them are one small mesh, set out from each station's own framing */
  const BR = [['blossom', 6.4, 0.5, 1.5], ['leaf', 6.6, 0.5, 1.7], null, null, ['leaf', 6.6, 0.55, 1.6], ['blossom', 6.4, 0.4, 1.9], ['maple', 6.6, 0.55, 1.6]];
  const BC = {
    spring: { blossom: ['#f7c4d4', '#f3a9c1', '#fbdde6', '#f1b5c8'], leaf: ['#a8cf62', '#8fbf55', '#bcd97a'], maple: ['#b9cf62', '#a3c257', '#c98a4a'], n: 1 },
    summer: { blossom: ['#6fa84e', '#5d9645', '#83b75a'], leaf: ['#5f9a47', '#4f893f', '#77ad55'], maple: ['#6da24c', '#5b9244', '#80b058'], n: 0.9 },
    autumn: { blossom: ['#d98a3e', '#c96a35', '#e2a94c'], leaf: ['#d9a13c', '#c98634', '#e6bd55'], maple: ['#cf3a26', '#e0552d', '#b52a24', '#e8853a'], n: 0.85 },
    winter: { blossom: ['#eef3fb', '#dde6f5'], leaf: ['#eef3fb', '#dde6f5'], maple: ['#eef3fb', '#dde6f5'], n: 0.34, snow: true }
  };
  const BU = { uBT: { value: 0 }, uBW: { value: 1 } }, brMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: T.DoubleSide });
  brMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, BU); sh.vertexShader = 'attribute vec2 aB; uniform float uBT, uBW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { float a = uBT * 1.3 + aB.y; transformed += vec3(sin(a) * 0.5, sin(a * 1.7 + 1.0) * 0.55, cos(a * 0.8)) * aB.x * uBW; }'); };
  { const f = brMat.onBeforeCompile; brMat.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= 1.9;'); }; }      // thin things let the light through
  brMat.customProgramCacheKey = () => 'branch';
  let brMesh = null, brKey = '', stations = null;
  function branches(season) {
    const key = season + (tall ? 't' : 'w'); if (!stations || key === brKey) return; brKey = key;
    const pos = [], col = [], bend = [], c = new T.Color(), pal = BC[season]; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const set = tall ? TALL : WIDE;
    BR.forEach((q, i) => {
      if (!q) return; const [kind, D, v0, up] = q, st = stations[i], [a, r, y, lx, ly, lz] = set[i].at, C = Math.cos(st.a), S = Math.sin(st.a);
      const cx = Math.cos(a * RAD) * r, cz = Math.sin(a * RAD) * r, F = [lx - cx, ly - y, lz - cz], fl = Math.hypot(...F), f = F.map(n => n / fl), R = [-f[2], 0, f[0]], rl = Math.hypot(...R); R[0] /= rl; R[2] /= rl;
      const U = [-f[1] * f[0], 1 - f[1] * f[1], -f[1] * f[2]], ul = Math.hypot(...U); U.forEach((n, k) => { U[k] = n / ul; });
      // a point u to the right, w up and d ahead of the lens, in the world
      const W = p => { const X = cx + f[0] * p[2] + R[0] * p[0] + U[0] * p[1], Y = y + f[1] * p[2] + U[1] * p[1], Z = cz + f[2] * p[2] + R[2] * p[0] + U[2] * p[1]; return [st.x + X * C + Z * S, Y, st.z - X * S + Z * C]; };
      const tri = (A, B, E, hex, k, sway, ph) => { c.set(hex).multiplyScalar(k); for (const V of [A, B, E]) { pos.push(...W(V)); col.push(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)); bend.push(sway, ph); } };
      const stick = (A, ra, B, rb, hex, s, ph) => { const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, P = (O, rr, k) => { const g = k / 3 * TAU + 0.5; return [O[0] + nx * Math.cos(g) * rr, O[1] + ny * Math.cos(g) * rr, O[2] + Math.sin(g) * rr]; }; for (let k = 0; k < 3; k++) { const p1 = P(A, ra, k), p2 = P(A, ra, k + 1), p3 = P(B, rb, k), p4 = P(B, rb, k + 1); tri(p1, p2, p3, hex, 1, s, ph); tri(p2, p4, p3, hex, 1, s, ph); } };
      const leaf = (O, size, ph) => {                      // two bent halves: a leaf, a petal, or a lump of snow on the twig
        const hex = pal[kind][Math.floor(rnd() * pal[kind].length)], g = pal.snow ? (rnd() - 0.5) * 0.5 : rnd() * TAU, t = pal.snow ? 0.2 : (rnd() - 0.5) * 1.6, w = size * (pal.snow ? 0.42 : kind === 'blossom' ? 0.62 : 0.4), X = [Math.cos(g), Math.sin(g) * Math.cos(t), Math.sin(g) * Math.sin(t)], Yv = [-Math.sin(g), Math.cos(g) * Math.cos(t), Math.cos(g) * Math.sin(t)], at = (m, n, z) => [O[0] + X[0] * m + Yv[0] * n, O[1] + X[1] * m + Yv[1] * n, O[2] + X[2] * m + Yv[2] * n + z];
        const A = at(-size * 0.5, 0, 0), B = at(size * 0.5, 0, 0), k = 0.86 + rnd() * 0.22; tri(A, at(0, w, 0.04), B, hex, k, 0.035, ph); tri(A, B, at(0, -w, 0.04), hex, k * 0.86, 0.035, ph);
      };
      // the bough comes in from outside the picture; twigs hang from it, and the leaves from them
      const bark = kind === 'maple' ? '#5d4036' : '#54423a', knots = []; let P0 = [v0 + 3.6, up + 1.1, D + 0.9];
      for (let k = 1; k <= 7; k++) { const u = k / 7, P1 = [v0 + 3.6 - 3.5 * u, up + 1.1 - 0.55 * u + Math.sin(u * 5 + i) * 0.1 - (u > 0.7 ? (u - 0.7) * 0.9 : 0), D + 0.9 - 0.9 * u]; stick(P0, 0.085 * (1.12 - u), P1, 0.085 * (1.12 - u - 1 / 7), bark, 0.012 * u, i); knots.push([P0, P1, u]); P0 = P1; }
      knots.forEach(([A, B, u], k) => { for (let m = 0; m < 3; m++) {
        const e = rnd(), O = A.map((n, q2) => n + (B[q2] - n) * e), len = 0.35 + rnd() * 0.6, dir = -0.5 - rnd() * 1.9, E = [O[0] + Math.cos(dir) * len * 0.9, O[1] + Math.sin(dir) * len, O[2] + (rnd() - 0.5) * 0.7], ph = i * 3 + k + m; stick(O, 0.022, E, 0.007, bark, 0.02, ph);
        const nL = Math.round(11 * pal.n); for (let z = 0; z < nL; z++) { const w = (z + rnd()) / nL, Q = O.map((n, q2) => n + (E[q2] - n) * w), sp = pal.snow ? 0.02 : 0.13; leaf([Q[0] + (rnd() - 0.5) * sp * 2, Q[1] + (rnd() - 0.5) * sp + (pal.snow ? 0.035 : 0), Q[2] + (rnd() - 0.5) * sp * 2], (kind === 'blossom' && !pal.snow ? 0.13 : 0.17) * (0.75 + rnd() * 0.6), ph); }
      } });
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(bend, 2)); g.computeVertexNormals();
    if (brMesh) { brMesh.geometry.dispose(); brMesh.geometry = g; } else { brMesh = new T.Mesh(g, brMat); brMesh.frustumCulled = false; brMesh.renderOrder = -2; scene.add(brMesh); }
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
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: RU, side: T.DoubleSide,
      vertexShader: 'attribute vec2 aR; varying float vY, vK; uniform float uLow; void main(){ vec3 q = position; if (q.y > 0.0) q.y *= uLow; vY = q.y; vK = aR.x; vec4 g = projectionMatrix * modelViewMatrix * vec4(q, 1.0); gl_Position = g.xyww; }',
      fragmentShader: `varying float vY, vK; uniform vec3 uHor, uTone;
        void main(){ float far = 0.50 + vK * 0.17; vec3 c = mix(uTone, uHor, far); gl_FragColor = vec4(mix(uHor, c, smoothstep(-2.0, 13.0 + vK * 7.0, vY)), 1.0); }`
    }));
    m.renderOrder = 5.5; m.frustumCulled = false; m.visible = false; scene.add(m); return m;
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
  const want3 = new T.Vector3(), night3 = new T.Vector3(), LAND = { spring: '#5f7f6d', summer: '#4d7165', autumn: '#7d7466', winter: '#7f8fae' }, tone = new T.Color();

  // e: out (is this the view from outside?), camera, hor, top, season, day, sea (0 … 1: how near the seaside station is), trains (are the cars drawn?)
  function update(e) {
    ridges.visible = e.out; branches(e.season); if (brMesh) { brMesh.visible = e.out; BU.uBT.value = reduce ? 0 : e.t; BU.uBW.value = e.wind; }
    if (e.out) {
      ridges.position.set(e.camera.position.x * 0.93 + 12, 0, e.camera.position.z * 0.9);
      RU.uHor.value.copy(e.hor); RU.uTone.value.copy(tone.set(LAND[e.season])).multiplyScalar(0.22 + 0.78 * e.day).lerp(e.top, 0.38); RU.uLow.value = 1 - 0.45 * e.sea;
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
  function focus(renderer, cam) {
    const cv = renderer.domElement, w = cv.width, h = cv.height;
    if (!foTex || foTex.image.width !== w || foTex.image.height !== h) {
      if (foTex) foTex.dispose(); foTex = new T.DataTexture(null, w, h, T.RGBFormat); foTex.minFilter = foTex.magFilter = T.LinearFilter; foTex.generateMipmaps = false; foTex.needsUpdate = true; FU.uP.value = foTex;
    }
    if (!foScene) {
      foScene = new T.Scene(); foCam = new T.Camera(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: FU, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `varying vec2 vN; uniform sampler2D uP; uniform vec4 uC; uniform vec2 uR;
          void main(){ vec2 q = (vN - uC.xy) * uC.zw; float k = smoothstep(0.86, 2.1, length(q)); if (k < 0.03) discard;
            vec2 u = vN * 0.5 + 0.5; vec3 c = texture2D(uP, u).rgb; float a = 0.6;
            for (int i = 1; i < 13; i++) { a += 2.39996; c += texture2D(uP, u + vec2(cos(a), sin(a)) * sqrt(float(i) / 12.5) * k * uR).rgb; }
            gl_FragColor = vec4(c / 13.0, 1.0); }` })); m.frustumCulled = false; foScene.add(m);
    }
    const e = cam.projectionMatrix.elements; FU.uC.value.set(-e[8] * 0.92, -e[9] - 0.12, cam.aspect * 0.62, 1.3); FU.uR.value.set(h * 0.0085 / w, 0.0085);
    renderer.copyFramebufferToTexture(zero, foTex); const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(foScene, foCam); renderer.autoClear = ac;
  }
  const zero = new T.Vector2();

  return { camera, measure, pose, focus, shade, sees, farOff, build, light, update, ridges, get tall() { return tall; } };
};

/* haze by height and distance, written into every material that has fog. How thick the mist lies in the low ground travels in the
   thousands of the fog's far distance (so 5240 means: haze complete at 240, mist 0.5), as one number that three.js already hands to every shader. */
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
  // a lamp that is too far off to reach a pixel is found out before anything else is worked out
  const P = T.ShaderLib.physical; P.fragmentShader = P.fragmentShader.replace(/(void getSpotDirectLightIrradiance\([\s\S]*?vec3 lVector = [^;]*;)/, '$1\n if ( dot( lVector, lVector ) > spotLight.distance * spotLight.distance ) { directLight.color = directLight.direction = vec3( 0.0 ); directLight.visible = false; return; }');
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
