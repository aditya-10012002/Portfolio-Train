/* Aditya Line: what the train passes between stations.
   A second track runs beside the first, and now and then the night-blue express comes the other way on it. After
   Departure there is a level crossing with people waiting, after Origins a red iron bridge over a river, and after the
   city a tunnel. plan() says where the ground gives way to them; main.js shapes the land from it before anything is built. */
window.AdityaSights = function (T, o) {
  const { scene, Batch, batchMat, groundMat, weathered, glow, plan, curve, L, uAt, reduce, waterU } = o, TAU = Math.PI * 2;
  const { zf, dzf, OFF, TUN, RZ } = plan;
  const smooth = plan.smooth;
  const p0 = new T.Vector3(), t0 = new T.Vector3(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), one = new T.Vector3(1, 1, 1), c1 = new T.Color();
  // a small frame of its own on the line: u runs along it, v across it (toward the second track)
  const frame = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return { x, z, a, at: (u, v) => [x + u * c + v * s, z - u * s + v * c] }; };
  const IRON = '#a63c2b', IRON2 = '#8a3024', STONE = '#968e83', STONE2 = '#847b70';
  // a bar between two points of a frame
  function bar(B, f, a, b, w, d, col) {
    const [x0, z0] = f.at(a[0], a[2]), [x1, z1] = f.at(b[0], b[2]), dx = x1 - x0, dy = b[1] - a[1], dz = z1 - z0, l = Math.hypot(dx, dy, dz);
    t0.set(dx / l, dy / l, dz / l); q4.setFromUnitVectors(p0.set(1, 0, 0), t0);
    B.addM(new T.BoxGeometry(l, w, d), col, m4.compose(p0.set((x0 + x1) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2), q4, one));
  }
  const block = (B, f, w, h, d, col, u, y, v, rz = 0) => { const [x, z] = f.at(u, v); B.add(new T.BoxGeometry(w, h, d), col, x, y, z, 0, f.a, rz); };

  const B = Batch();

  /* ---------- the iron bridge: a red through-truss wide enough for both tracks ---------- */
  {
    const bx = plan.riverX(2.3), f = frame(bx, zf(bx), -Math.atan(dzf(bx))), H = 5.0, Y = -0.15, half = 9, top = 5.4, V = [-2.55, 7.15];
    for (const v of V) {
      bar(B, f, [-half, Y, v], [half, Y, v], 0.42, 0.3, IRON); bar(B, f, [-top, H, v], [top, H, v], 0.36, 0.3, IRON);
      for (const s of [-1, 1]) {
        bar(B, f, [s * half, Y, v], [s * top, H, v], 0.34, 0.28, IRON);
        bar(B, f, [s * top, Y, v], [s * top, H, v], 0.2, 0.2, IRON2); bar(B, f, [s * 1.8, Y, v], [s * 1.8, H, v], 0.2, 0.2, IRON2);
        bar(B, f, [s * top, H, v], [s * 1.8, Y, v], 0.2, 0.18, IRON);
        block(B, f, 0.7, 0.62, 0.36, IRON2, s * top, H, v); block(B, f, 0.6, 0.5, 0.36, IRON2, s * 1.8, Y + 0.1, v);
      }
      bar(B, f, [-1.8, Y, v], [1.8, H, v], 0.16, 0.14, IRON); bar(B, f, [1.8, Y, v], [-1.8, H, v], 0.16, 0.14, IRON);
      bar(B, f, [-half, 1.0, v], [half, 1.0, v], 0.07, 0.07, IRON2);                     // a handrail
    }
    for (const u of [-top, -1.8, 1.8, top]) { bar(B, f, [u, H + 0.05, V[0]], [u, H + 0.05, V[1]], 0.22, 0.22, IRON2); bar(B, f, [u, Y - 0.3, V[0]], [u, Y - 0.3, V[1]], 0.4, 0.26, IRON2); }
    for (const [a, b] of [[-top, -1.8], [-1.8, 1.8], [1.8, top]]) { bar(B, f, [a, H + 0.05, V[0]], [b, H + 0.05, V[1]], 0.1, 0.1, IRON2); bar(B, f, [b, H + 0.05, V[0]], [a, H + 0.05, V[1]], 0.1, 0.1, IRON2); }
    for (const s of [-1, 1]) for (const v of V) bar(B, f, [s * (half + top) / 2, H / 2 + 1.0, v], [s * (top + 0.35), H - 0.5, v + (v < 0 ? 1.4 : -1.4)], 0.12, 0.12, IRON2);
    for (const v of [-0.62, 0.62, OFF - 0.62, OFF + 0.62]) bar(B, f, [-half - 0.4, -0.06, v], [half + 0.4, -0.06, v], 0.26, 0.2, '#4c3630');      // the beams under the rails
    for (const s of [-1, 1]) { block(B, f, 1.9, 4.2, 12.4, STONE, s * (half + 0.55), -2.06, 2.3); block(B, f, 1.3, 0.4, 12.9, STONE2, s * (half + 0.2), -0.42, 2.3); for (const v of [-3.6, 8.2]) block(B, f, 2.6, 4.4, 1.4, STONE2, s * (half + 1.3), -1.9, v); }
    // and on the way back round, a plain girder bridge over the same river
    const rx = plan.riverX(59), rz = RZ + 2.5 * Math.sin(rx * 0.03), r = frame(rx, rz, Math.PI - Math.atan(2.5 * 0.03 * Math.cos(rx * 0.03)));
    for (const v of [-1.5, OFF + 1.5]) { bar(B, r, [-9, -0.35, v], [9, -0.35, v], 1.0, 0.26, '#4f6a63'); bar(B, r, [-9, 0.95, v], [9, 0.95, v], 0.07, 0.07, '#4f6a63'); for (let u = -9; u <= 9; u += 3) bar(B, r, [u, 0.1, v], [u, 0.95, v], 0.07, 0.07, '#4f6a63'); }
    for (const v of [-0.62, 0.62, OFF - 0.62, OFF + 0.62]) bar(B, r, [-9.4, -0.06, v], [9.4, -0.06, v], 0.26, 0.2, '#4c3630');
    for (const s of [-1, 1]) block(B, r, 1.9, 4.2, 9.4, STONE, s * 9.55, -2.06, 2.3);
    block(B, r, 1.3, 4, 8.6, STONE2, 0, -2.6, 2.3);
  }

  /* ---------- the river: it comes down over rocks in the hills and runs out under both bridges ---------- */
  {
    const pos = [], idx = [], fl = [], zs = []; for (let z = -66; z <= 140; z += 3) zs.push(z);
    zs.forEach((z, k) => { const x = plan.riverX(z), y = -1.45 + 5.6 * smooth(-51, -62, z), w = 7.2 - 2.4 * smooth(-46, -58, z); for (const s of [-1, 1]) { pos.push(x + s * w, y, z); fl.push(smooth(-49, -53, z), s); } if (k) { const b = k * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new T.Float32BufferAttribute(fl, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: waterU, side: T.DoubleSide,
      vertexShader: 'attribute vec2 aF; varying vec2 vF; varying vec3 vW; void main(){ vF = aF; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vF; varying vec3 vW; uniform float uTime, uLitA; uniform vec3 uDeep, uShal, uHor, uTop, uLitC, uLit, uAmb;
        void main(){
          float far = length(vW - cameraPosition); vec3 V = (vW - cameraPosition) / far;
          float bend = sin(vW.z * 0.35 + vW.x * 0.6) * 0.5, run = vW.z * 0.9 - uTime * (1.7 + vF.x * 5.0), a = sin(vW.x * 2.1 + bend * 3.0 + run * 0.6), b = sin(vW.x * 3.7 - bend * 2.0 + run * 1.3);
          vec3 n = normalize(vec3(a * 0.10 + b * 0.05, 1.0, b * 0.09)); vec3 R = reflect(V, n); float fr = pow(1.0 - max(dot(-V, n), 0.0), 3.0);
          vec3 c = mix(uShal * 0.62, uDeep * 0.72, smoothstep(1.0, 0.25, abs(vF.y))) * uAmb;
          c = mix(c, mix(uHor, uTop, clamp(R.y * 2.2, 0.0, 1.0)), fr * 0.6);
          float edge = smoothstep(0.55, 0.8, abs(vF.y) + a * 0.06), streak = smoothstep(0.72, 1.0, a * b * 0.6 + 0.5 + sin(run * 2.3 + vW.x * 5.0) * 0.18);
          c += (vec3(0.25) + uAmb * 0.75) * (edge * 0.09 + streak * 0.05 + vF.x * (0.34 + 0.3 * a * b));
          float g = max(dot(R, uLit), 0.0); c += uLitC * (pow(g, 40.0) * 0.3 + smoothstep(0.985, 0.999, g) * 0.6) * uLitA;
          gl_FragColor = vec4(mix(c, uHor, smoothstep(110.0, 340.0, far)), 1.0);
        }`
    }));
    m.renderOrder = 2.5; scene.add(m);
    // stones along the banks and in the fall
    let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 46; k++) { const fallK = k < 12, z = fallK ? -50 - r() * 13 : -46 + r() * 122, side = r() < 0.5 ? -1 : 1, x = plan.riverX(z) + side * (fallK ? r() * 6 : 4.8 + r() * 2.2), rr = 0.35 + r() * (fallK ? 1.3 : 0.75); if (Math.abs(z - 2.3) < 9 || Math.abs(z - 61) < 9) continue; B.add(new T.DodecahedronGeometry(rr, 0), k % 3 ? '#8d867b' : '#77716a', x, (fallK ? -1.2 + 5.4 * smooth(-51, -62, z) : -1.5) + rr * 0.15, z, r() * 3, r() * 3, 0, 1.2, 0.75, 1); }
  }

  /* ---------- the tunnel, through a hill of its own ---------- */
  const xT = (TUN[0] + TUN[1]) / 2, tf = frame(xT, zf(xT), -Math.atan(dzf(xT))), TH = (TUN[1] - TUN[0]) / 2;
  let sA = 0, sB = 0;
  const hillPaint = [];
  {
    // the hill: a mound with its ends cut away for the portals
    const us = []; for (let u = -TH - 8; u <= -TH - 0.02; u += 1.9) us.push(u); us.push(-TH - 0.02, -TH); for (let u = -TH + 2; u < TH - 0.5; u += 2.1) us.push(u); us.push(TH, TH + 0.02); for (let u = TH + 2; u <= TH + 8.1; u += 1.9) us.push(u);
    const vs = []; for (let v = -17; v <= 17.1; v += v > -7.6 && v < 7.4 ? 1.25 : 1.9) vs.push(v);
    const pos = [], idx = [], hh = (u, w) => { const av = Math.abs(w), bump = 0.5 * Math.sin(u * 0.8 + w * 0.5) + 0.35 * Math.sin(w * 1.3 - u * 0.4); return Math.abs(u) <= TH ? smooth(16.5, 5.4, av) * (6.4 + 2.9 * smooth(TH, TH - 6.5, Math.abs(u))) + bump * smooth(TH, TH - 4, Math.abs(u)) * smooth(16, 11, av) : smooth(16.5, 6.5, av) * 6.2 * smooth(TH + 8, TH, Math.abs(u)) * smooth(5.0, 7.4, av) + bump * 0.6 * smooth(7, 9, av) * smooth(TH + 8, TH + 3, Math.abs(u)) * smooth(16, 11, av); };
    us.forEach(u => vs.forEach(w => { const [x, z] = tf.at(u, w + 2.3); pos.push(x, Math.max(-0.35, hh(u, w) - 0.25), z); }));
    const n = vs.length; for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; if (Math.abs(us[i + 1] - us[i]) < 0.1 && Math.abs((vs[j] + vs[j + 1]) / 2) < 5) continue; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx); g.computeVertexNormals();
    const hill = new T.Mesh(g, groundMat); hill.castShadow = hill.receiveShadow = true; hillPaint.push(hill); scene.add(hill);
    plan.moundTop = (x, z) => { const dx = x - tf.x, dz = z - tf.z, c = Math.cos(tf.a), s = Math.sin(tf.a), u = dx * c - dz * s, v = dx * s + dz * c; return hh(u, v - 2.3) - 0.25; };
    // the stone portals
    const R = 4.1, W = 6.2, TOP = 7.1, spring = 2.1;
    for (const s of [-1, 1]) {
      const sh = new T.Shape(); sh.moveTo(-W, -0.4); sh.lineTo(-R, -0.4); sh.lineTo(-R, spring);
      for (let k = 1; k <= 12; k++) { const a = Math.PI - k / 12 * Math.PI; sh.lineTo(Math.cos(a) * R, spring + Math.sin(a) * 3.5); }
      sh.lineTo(R, -0.4); sh.lineTo(W, -0.4); sh.lineTo(W, TOP - 0.9); sh.lineTo(W - 1.6, TOP); sh.lineTo(-W + 1.6, TOP); sh.lineTo(-W, TOP - 0.9); sh.lineTo(-W, -0.4);
      const [x, z] = tf.at(s * (TH + (s > 0 ? -0.15 : 0.15)), 2.3), ry = tf.a + Math.PI / 2;
      m4.makeRotationY(ry); m4.setPosition(x, 0, z); const g2 = new T.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); if (s < 0) g2.translate(0, 0, -0.8); B.addM(g2, STONE, m4);
      const P = (w, h, d, col, v, y, out, rz = 0) => { const [bx2, bz2] = tf.at(s * (TH + out), 2.3 + v); B.add(new T.BoxGeometry(d, h, w), col, bx2, y, bz2, rz, tf.a, 0); };
      P(2 * W - 2.6, 0.34, 1.1, STONE2, 0, TOP + 0.1, 0.45);
      for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI, vv = Math.cos(a) * (R + 0.36), yy = spring + Math.sin(a) * 3.86; const [bx2, bz2] = tf.at(s * (TH + 0.78), 2.3 - vv); B.add(new T.BoxGeometry(0.22, 0.66, 0.98), k === 5 ? '#b3a998' : k % 2 ? STONE2 : '#a1988b', bx2, yy, bz2, (Math.PI / 2 - a) * -1, tf.a, 0); }
      for (const v of [-R - 0.36, R + 0.36]) for (let k = 0; k < 3; k++) P(0.72, 0.62, 0.22, k % 2 ? STONE2 : '#a1988b', v, 0.35 + k * 0.7, 0.78);
      for (const v of [-W - 1.4, W + 1.4]) P(3.2, 3.4, 0.7, STONE2, v, 1.3, 0.3);
      // the tunnel's name, cut in stone
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const g3 = cv.getContext('2d'), draw = () => { g3.fillStyle = '#b8ae9d'; g3.fillRect(0, 0, 512, 112); g3.strokeStyle = '#6f675c'; g3.lineWidth = 6; g3.strokeRect(8, 8, 496, 96); g3.fillStyle = '#4b443b'; g3.textAlign = 'center'; g3.textBaseline = 'middle'; g3.font = '900 58px "Zen Kaku Gothic New", sans-serif'; g3.fillText('夕焼隧道', 256, 60); };
      draw(); const tx = new T.CanvasTexture(cv); if (document.fonts) document.fonts.ready.then(() => { draw(); tx.needsUpdate = true; });
      const [nx, nz] = tf.at(s * (TH + 0.98), 2.3), plq = new T.Mesh(new T.PlaneGeometry(2.7, 0.6), new T.MeshStandardMaterial({ map: tx, roughness: 0.9 })); plq.position.set(nx, 6.42, nz); plq.rotation.y = tf.a + s * Math.PI / 2; scene.add(plq);
    }
    // the lining follows the curve of the line: dark brick, a lamp every few metres, daylight at the ends
    const ks = 26, prof = [[-4.1, 0], [-4.1, 1.1], [-4.1, 2.1]]; for (let k = 1; k <= 9; k++) { const a = Math.PI - k / 10 * Math.PI; prof.push([Math.cos(a) * 4.1, 2.1 + Math.sin(a) * 3.5]); } prof.push([4.1, 2.1], [4.1, 1.1], [4.1, 0]);
    sA = o.sOfX(TUN[0]); sB = o.sOfX(TUN[1]);
    const lp = [], lc = [], lu = [], fp = [], fc = [], fi = [], lamps = [0.16, 0.39, 0.62, 0.85];
    for (let k = 0; k <= ks; k++) {
      const f = k / ks, s = sA - 0.3 + (sB - sA + 0.6) * f; curve.getPointAt(uAt(s), p0); curve.getTangentAt(uAt(s), t0); const l = Math.hypot(t0.x, t0.z), px = -t0.z / l, pz = t0.x / l;
      const day = Math.exp(-Math.min(f, 1 - f) * 11);
      prof.forEach(([v, y], j) => {
        lp.push(p0.x + px * (v + 2.3), y, p0.z + pz * (v + 2.3)); lu.push(f * (sB - sA) / 1.6, j * 0.82);
        let g = 0; if (v < 3) lamps.forEach(x => { const du = (f - x) * (sB - sA), dv = Math.hypot(v + 3.6, y - 3.2); g += Math.exp(-(du * du * 1.3 + dv * dv * 0.5)); });
        const n = 0.045 + 0.02 * Math.sin(k * 7.1 + j * 3.3) + day * 0.34; lc.push(n * 1.2 + g * 1.05, n * 1.02 + g * 0.62, n * 0.9 + g * 0.27);
      });
      for (const v of [-1.85, 6.45]) { fp.push(p0.x + px * v, 0.36, p0.z + pz * v); fc.push(0.02, 0.015, 0.02, 0.86 * (1 - day)); } if (k) { const b = k * 2; fi.push(b - 2, b, b - 1, b - 1, b, b + 1); }
      lamps.forEach(x => { if (Math.abs(f - x) < 0.5 / ks) { const cx = p0.x + px * -1.72, cz = p0.z + pz * -1.72, tx = t0.x / l, tz = t0.z / l; for (const [a, h] of [[-0.42, 3.05], [0.42, 3.05], [0.42, 3.3], [-0.42, 3.3]]) { lp.push(cx + tx * a, h, cz + tz * a); lc.push(2.6, 2.1, 1.4); lu.push(0.02, 0.02); } } });
    }
    // the rings and the lamp plates between them
    const rings = [], quads = []; { let i = 0; for (let k = 0; k <= ks; k++) { rings.push(i); i += prof.length; if (lamps.some(x => Math.abs(k / ks - x) < 0.5 / ks)) { quads.push(i); i += 4; } } }
    const LI = []; for (let k = 1; k <= ks; k++) for (let j = 1; j < prof.length; j++) { const a = rings[k - 1] + j - 1, b = rings[k] + j - 1; LI.push(a, b, a + 1, a + 1, b, b + 1); } quads.forEach(q => LI.push(q, q + 1, q + 2, q, q + 2, q + 3));
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(lc, 3)); lg.setIndex(LI);
    lg.setAttribute('uv', new T.Float32BufferAttribute(lu, 2));
    const bk = document.createElement('canvas'); bk.width = 128; bk.height = 64; { const g = bk.getContext('2d'); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#5c5652'; g.fillRect(0, 0, 128, 64); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const l = 150 + r() * 80; g.fillStyle = `rgb(${l},${l * 0.94},${l * 0.9})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }
    const bt = new T.CanvasTexture(bk); bt.wrapS = bt.wrapT = T.RepeatWrapping; bt.anisotropy = 4;
    // no haze in the dark itself, but from far off the tunnel's mouth fades with the hill round it
    const inside = m => { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n fogDepth *= smoothstep(40.0, 110.0, fogDepth);\n#endif'); }; m.customProgramCacheKey = () => 'tunnel'; return m; };
    scene.add(new T.Mesh(lg, inside(new T.MeshBasicMaterial({ vertexColors: true, map: bt, side: T.DoubleSide }))));
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 4)); fg.setIndex(fi);
    const shade = new T.Mesh(fg, inside(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide }))); shade.renderOrder = 1; scene.add(shade);
  }
  // how far into the dark a spot on the line is: 0 outside, 1 inside
  const dark = s => { s = ((s % L) + L) % L; return smooth(sA - 0.5, sA + 2.5, s) * smooth(sB + 0.5, sB - 2.5, s); };

  /* ---------- the level crossing ---------- */
  const zc = zf(plan.roadX(0)), xc = plan.roadX(zc), cf = frame(xc, zf(xc), -Math.atan(dzf(xc))), sC = o.sOfX(xc);
  const crossing = (() => {
    // the lane: from the hills, over the line, and round toward the front
    const pos = [], idx = [], nor = [], strip = [];
    for (let z = -44; z <= 74; z += 2) strip.push(z);
    strip.forEach((z, k) => { const x = plan.roadX(z), d = (plan.roadX(z + 0.5) - plan.roadX(z - 0.5)), l = Math.hypot(1, d), y = 0.1; for (const s of [-1, 1]) { pos.push(x + s * 1.75 / l, y, z - s * 1.75 * d / l); nor.push(0, 1, 0); } if (k) { const b = k * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    B.addM(g, '#8d8880', new T.Matrix4());
    // planks between and beside the rails, on both tracks
    for (const v of [0, OFF]) { block(B, cf, 3.9, 0.22, 1.02, '#7d6b57', 0, 0.2, v); block(B, cf, 3.9, 0.2, 0.62, '#8a7763', 0, 0.19, v - 1.05); block(B, cf, 3.9, 0.2, 0.62, '#8a7763', 0, 0.19, v + 1.05); }
    block(B, cf, 3.9, 0.18, 1.9, '#8d8880', 0, 0.15, OFF / 2);
    { const rx = plan.roadX(59.6), rz = RZ + 2.5 * Math.sin(rx * 0.03), r = frame(rx, rz, Math.PI - Math.atan(0.075 * Math.cos(rx * 0.03))); for (const v of [0, OFF]) block(B, r, 3.9, 0.22, 2.7, '#7d6b57', 0, 0.2, v); }
    // the posts: stripes, a crossbuck, two red lamps, and a speaker on top
    const posts = [[-2.45, -3.0, 1], [2.45, 7.75, -1]], lampAt = [];
    posts.forEach(([u, v, s]) => {
      for (let k = 0; k < 9; k++) block(B, cf, 0.15, 0.4, 0.15, k % 2 ? '#1f1d1b' : '#f0bf2c', u, 0.2 + k * 0.4, v);
      const [x, z] = cf.at(u, v - s * 0.12);
      for (const r of [-1, 1]) for (let k = -2; k <= 2; k++) { const d = k * 0.3; B.add(new T.BoxGeometry(0.3, 0.17, 0.05), k % 2 ? '#1f1d1b' : '#f0bf2c', x + d * 0.8 * Math.cos(cf.a), 3.15 + r * d * 0.6, z - d * 0.8 * Math.sin(cf.a), 0, cf.a, r * 0.64); }
      block(B, cf, 1.15, 0.12, 0.08, '#1f1d1b', u, 2.42, v - s * 0.1);
      for (const w of [-0.42, 0.42]) { const [lx, lz] = cf.at(u + w, v - s * 0.12); B.add(new T.CylinderGeometry(0.24, 0.24, 0.07, 14), '#1f1d1b', lx, 2.42, lz, Math.PI / 2, 0, 0); lampAt.push([...cf.at(u + w, v - s * 0.19), w > 0 ? 1 : 0, s]); }
      block(B, cf, 0.34, 0.24, 0.3, '#8d9296', u, 3.72, v); block(B, cf, 0.5, 0.95, 0.42, '#c9c4b8', u + (u < 0 ? -0.2 : 0.2), 0.6, v + (s > 0 ? -0.1 : 0.1));
    });
    const lampM = new T.InstancedMesh(new T.SphereGeometry(0.17, 12, 8), new T.MeshBasicMaterial({ color: '#ffffff' }), 4), off = new T.Color('#4a1512'), on = new T.Color('#ff3a28');
    lampAt.forEach(([x, z], k) => { m4.makeScale(1, 1, 0.6); m4.setPosition(x, 2.42, z); lampM.setMatrixAt(k, m4); lampM.setColorAt(k, off); }); lampM.frustumCulled = false; scene.add(lampM);
    const halos = lampAt.map(([x, z, , s]) => glow.halo(x, -60, z - s * 0.1, 1.9, '#ff3a28', 1));
    // the two bars, striped, that come down across the lane
    const bb = Batch(); for (let k = 0; k < 9; k++) bb.add(new T.BoxGeometry(0.5, 0.09, 0.09), k % 2 ? '#1f1d1b' : '#f0bf2c', 0.35 + k * 0.5, 0, 0); bb.add(new T.BoxGeometry(0.5, 0.26, 0.2), '#8d9296', -0.15, 0, 0);
    const bars = new T.InstancedMesh(bb.mesh(batchMat).geometry, batchMat, 2); bars.castShadow = true; bars.frustumCulled = false; scene.add(bars);
    function setBars(k) { posts.forEach(([u, v, s], i) => { const [x, z] = cf.at(u + s * 0.2, v); q4.setFromEuler(e3.set(0, cf.a + (s > 0 ? 0 : Math.PI), (1 - k) * 1.32, 'YXZ')); m4.compose(p0.set(x, 1.02, z), q4, one); bars.setMatrixAt(i, m4); }); bars.instanceMatrix.needsUpdate = true; }
    setBars(0);

    // who is waiting: someone with a bicycle on the far side, someone on foot on the near side, and a little white truck
    const PPL = window.AdityaPeople, folk = [], SC = 0.78;
    if (PPL) {
      const mk = (look, z, dir, bike) => {
        const P = PPL.make(T, look), g = new T.Group(); P.root.scale.set(look.w * SC, look.h * SC, look.w * SC); g.add(P.root);
        if (bike) {
          const k = Batch(), W = '#23211f', F = '#2f7f74';
          for (const zz of [-0.5, 0.5]) k.add(new T.TorusGeometry(0.31, 0.028, 5, 18), W, 0, 0.32, zz, 0, Math.PI / 2, 0);
          k.add(new T.BoxGeometry(0.035, 0.035, 0.62), F, 0, 0.5, -0.02, 0.35); k.add(new T.BoxGeometry(0.035, 0.035, 0.5), F, 0, 0.62, 0.12, -0.12); k.add(new T.BoxGeometry(0.035, 0.6, 0.035), F, 0, 0.58, 0.43, -0.2); k.add(new T.BoxGeometry(0.035, 0.5, 0.035), F, 0, 0.56, -0.2, 0.15); k.add(new T.BoxGeometry(0.035, 0.035, 0.46), F, 0, 0.34, -0.28);
          k.add(new T.BoxGeometry(0.42, 0.035, 0.035), W, 0, 0.88, 0.38); k.add(new T.BoxGeometry(0.1, 0.05, 0.22), '#5b4636', 0, 0.83, -0.24); k.add(new T.BoxGeometry(0.28, 0.2, 0.22), '#b98f5a', 0, 0.74, 0.62); k.add(new T.BoxGeometry(0.1, 0.02, 0.4), W, 0, 0.62, -0.55);
          const m = k.mesh(batchMat); m.position.set(0.36, 0, 0.12); g.add(m);
        }
        scene.add(g); folk.push({ P, g, z, dir, bike, u: bike ? 0.55 : -0.75, ph: 0, seen: 0, face: dir > 0 ? 0 : Math.PI, wait: 0 });
      };
      mk({ kind: 'uniform', skin: '#e0b48c', hair: '#1b1612', top: '#22262e', bottom: '#22262e', shoe: '#f2ead8', hat: null, hatC: '#c8432c', bag: 'back', bagC: '#2a2d33', glasses: false, long: false, h: 0.95, w: 0.94, voice: 1 }, -4.6, 1, true);
      mk({ kind: 'dress', skin: '#f1caa5', hair: '#8a8580', top: '#6b4a7a', bottom: '#5b5145', shoe: '#3a2a20', hat: null, hatC: '#c8432c', bag: 'shoulder', bagC: '#c9a56b', glasses: true, long: false, h: 0.93, w: 1.0, voice: 1 }, 9.4, -1, false);
    }
    const truck = (() => {
      const k = Batch(), W = '#f1eee6', D = '#26282b';
      k.add(new T.BoxGeometry(1.24, 0.9, 1.0), W, 0, 0.95, 0.95); k.add(new T.BoxGeometry(1.16, 0.44, 0.7), '#31434f', 0, 1.18, 1.12); k.add(new T.BoxGeometry(1.2, 0.08, 1.02), W, 0, 1.44, 0.95);
      k.add(new T.BoxGeometry(1.26, 0.16, 2.3), '#c9c4b8', 0, 0.55, -0.1); for (const s of [-1, 1]) k.add(new T.BoxGeometry(0.05, 0.34, 1.75), W, s * 0.62, 0.8, -0.48); k.add(new T.BoxGeometry(1.28, 0.34, 0.05), W, 0, 0.8, -1.34);
      for (const s of [-1, 1]) for (const z of [0.78, -0.82]) k.add(new T.CylinderGeometry(0.27, 0.27, 0.18, 12), D, s * 0.56, 0.29, z, 0, 0, Math.PI / 2);
      for (const s of [-1, 1]) k.add(new T.BoxGeometry(0.2, 0.13, 0.03), '#fff2c8', s * 0.44, 0.8, 1.46);
      for (let j = 0; j < 5; j++) k.add(new T.BoxGeometry(0.36, 0.3, 0.32), ['#c98a4a', '#b97a3c'][j % 2], -0.36 + (j % 3) * 0.36, 0.8, -0.2 - Math.floor(j / 3) * 0.45);
      for (let j = 0; j < 5; j++) k.add(new T.IcosahedronGeometry(0.13, 0), '#e8923a', -0.36 + (j % 3) * 0.36, 1.0, -0.2 - Math.floor(j / 3) * 0.45);
      const m = k.mesh(batchMat); scene.add(m); return { m, z: -8.6, v: 0, seen: 0, on: true };
    })();
    truck.m.scale.setScalar(1.12);
    const gate = { near: -3.9, far: 8.8 }, zl = zf(xc);            // the gates, and everyone's place, are measured from the line
    const roadAt = (v, u) => { const z = zl + v, x = plan.roadX(z), d = plan.roadX(z + 0.5) - plan.roadX(z - 0.5); return [x + u, Math.atan2(d, 1)]; };

    const st = { shut: 0, passes: 0, on: false, bellT: 0, flip: 0, was: false };
    // nose, tail: where our train is along the line; other: the same for the express
    function update(e) {
      const spans = [[e.tail, e.nose, e.vel]]; if (e.express) spans.push(e.express);
      let want = false, over = false;
      for (const [a, b, v] of spans) {
        const lo = Math.min(a, b) - (v < -1 ? 46 + Math.abs(v) * 0.5 : 3), hi = Math.max(a, b) + (v > 1 ? 46 + Math.abs(v) * 0.5 : 3), at = s => s > lo && s < hi;
        if (at(sC) || at(sC + L) || at(sC - L)) want = true; if (sC > Math.min(a, b) && sC < Math.max(a, b)) over = true;
      }
      if (st.was && !over) st.passes++; st.was = over;
      const fast = spans.some(s => Math.abs(s[2]) > 45);
      const k0 = st.shut; st.shut = reduce ? +want : Math.max(0, Math.min(1, st.shut + (want ? 1 : -1) * e.dt / (fast ? 0.55 : 1.3))); if (st.shut !== k0) setBars(smooth(0, 1, st.shut));
      st.on = want; st.d = Math.abs(e.eyeX - xc);
      if (st.d > 130) { if (lampM.visible) { lampM.visible = bars.visible = truck.m.visible = false; folk.forEach(f => { f.g.visible = false; }); halos.forEach((h, i) => glow.move(h, lampAt[i][0], -60, lampAt[i][1])); } return; }
      if (!lampM.visible) lampM.visible = bars.visible = truck.m.visible = true, folk.forEach(f => { f.g.visible = true; });
      // the lamps take turns, and the bell goes with them
      st.bellT += e.dt; const flip = want ? (reduce ? 0 : Math.floor(st.bellT / 0.46) % 2) : -1;
      if (flip !== st.flip) { st.flip = flip; lampAt.forEach((l, i) => { const lit = l[2] === flip; lampM.setColorAt(i, lit ? on : off); glow.move(halos[i], l[0], lit ? 2.42 : -60, l[1] - l[3] * 0.12); }); lampM.instanceColor.needsUpdate = true; if (want && e.bell) e.bell(st.d); }
      // people and the truck wait at the bars, and cross once a train has gone by
      const open = st.shut < 0.05 && !want, far = spans.every(([a, b, v]) => { const d = Math.min(Math.abs(a - sC), Math.abs(b - sC)); return Math.abs(v) < 1 ? d > 12 : d > 90 || (v > 0 ? Math.min(a, b) > sC : Math.max(a, b) < sC); }), clear = far;
      const close = spans.some(([a, b, v]) => { const t0 = Math.min(a, b) - 9 - Math.abs(v) * 0.35, t1 = Math.max(a, b) + 9 + Math.abs(v) * 0.35; return sC > t0 && sC < t1; });
      for (const f of folk) {
        const stopZ = f.dir > 0 ? gate.near - 0.6 : gate.far + 0.5, atGate = f.dir > 0 ? f.z < stopZ + 0.02 && f.z > stopZ - 0.4 : f.z > stopZ - 0.02 && f.z < stopZ + 0.4, on2 = f.z > gate.near && f.z < gate.far;
        let go = on2 ? 1 : atGate ? (open && clear && st.passes > f.seen ? 1 : 0) : 1;
        // a train is coming and they're still between the bars: off by the nearer side, quickly
        if (on2 && want) { const mid = (gate.near + gate.far) / 2; f.dir = f.z < mid ? -1 : 1; go = 2.6; if (close) f.z = f.dir < 0 ? gate.near - 0.6 : gate.far + 0.6; }
        if (f.dir > 0 ? f.z > 17 : f.z < -16) { f.dir = -f.dir; f.seen = st.passes; }
        if (!reduce) f.z += f.dir * go * 0.95 * e.dt; else go = 0;
        f.ph += e.dt * 8 * Math.min(1, go) * (go > 1 ? 1.5 : 1); const [x, h] = roadAt(f.z, f.u * f.dir), a = f.dir > 0 ? h : h + Math.PI; let da = a - f.face; da = Math.atan2(Math.sin(da), Math.cos(da)); f.face += da * Math.min(1, e.dt * 4);
        const on3 = f.z > gate.near + 1.2 && f.z < gate.far - 1.4;
        f.g.position.set(x, on3 ? 0.31 : 0.12, zl + f.z); f.g.rotation.y = f.face;
        PPL.pose(f.P, { walk: Math.min(1, go), phase: f.ph, arm: f.bike ? 'hold' : 'none', t: e.t }); if (f.bike) { f.P.arms[1].rotation.set(-0.95, 0, -0.25); f.P.arms[0].rotation.set(-0.95, 0, -0.35); }
        // they watch the train go by, and wave to whoever is at the window or in the cab
        if (f.P.head) { const near = over ? Math.sin(e.t * 0.9) * 0.5 : 0; f.P.head.rotation.y += ((go ? 0 : near) - f.P.head.rotation.y) * Math.min(1, e.dt * 3); }
        if (!f.bike && !go && e.inside && st.d < 26) { f.P.arms[0].rotation.set(-2.6, 0, -0.3 + Math.sin(e.t * 9) * 0.35); }
        if (f.P.hold) f.P.hold(e.rain > 0.3 && !f.bike && !(e.inside && st.d < 26 && !go) ? 'umb1' : null); if (e.rain > 0.3 && !f.bike && f.P.item) f.P.arms[0].rotation.set(-1.15, 0, 0.18);
      }
      if (truck.on) {
        const stopZ = gate.near - 3.7, atGate = truck.z < stopZ + 0.05 && truck.z > stopZ - 9, wantV = truck.z > stopZ + 0.05 ? (want ? 11 : 6) : open && clear && st.passes > truck.seen ? 6 : Math.min(6, Math.max(0, stopZ - truck.z) * 1.6);
        truck.v += Math.max(-9 * e.dt, Math.min(3 * e.dt, wantV - truck.v)); if (reduce) truck.v = 0; truck.z += truck.v * e.dt; if (atGate && truck.z > stopZ && truck.seen >= st.passes) truck.z = stopZ;
        if (close && truck.z > gate.near - 1.6 && truck.z < gate.far + 1.6) truck.z = truck.z < 2.3 ? stopZ : gate.far + 2.2;
        if (truck.z > 44) { truck.on = false; truck.m.visible = false; }
        const [x, h] = roadAt(truck.z, -0.1); truck.m.position.set(x, truck.z > gate.near + 1 && truck.z < gate.far - 1 ? 0.28 : 0.1, zl + truck.z); truck.m.rotation.y = h;
      } else { truck.m.visible = false; if (st.d > 75) { truck.on = true; truck.z = -30; truck.v = 5; truck.seen = st.passes; } }
    }
    return { update, x: xc, s: sC, state: st, folk, truck };
  })();

  B.count() && scene.add(B.mesh());

  /* ---------- the express on the other track ---------- */
  const express = (() => {
    const N = 5, GAP = 5.75, NAVY = '#2a3d70', CREAM = '#efe6d2', GOLD = '#d9a93c', DK = '#24262b';
    const body = (head) => {
      const P = Batch(), W = Batch(), len = 5.35, x0 = -len / 2;
      P.add(new T.BoxGeometry(len, 1.75, 1.92), NAVY, 0, 1.52, 0); P.add(new T.BoxGeometry(len, 0.3, 1.66), DK, 0, 2.52, 0); P.add(new T.BoxGeometry(len + 0.01, 0.16, 1.95), GOLD, 0, 1.22, 0); P.add(new T.BoxGeometry(len + 0.01, 0.62, 1.94), CREAM, 0, 1.86, 0); P.add(new T.BoxGeometry(len - 0.4, 0.42, 1.55), DK, 0, 0.5, 0);
      if (head) { P.add(new T.SphereGeometry(1, 18, 12, 0, Math.PI), NAVY, len / 2, 1.5, 0, 0, Math.PI / 2, 0, 0.96, 0.98, 2.1); P.add(new T.SphereGeometry(1, 18, 5, 0, Math.PI, Math.PI * 0.54, Math.PI * 0.12), GOLD, len / 2, 1.5, 0, 0, Math.PI / 2, 0, 0.975, 1.0, 2.13); W.add(new T.BoxGeometry(0.75, 0.42, 1.35), '#26313d', len / 2 + 0.72, 2.06, 0, 0, 0, -0.62); for (const s of [-1, 1]) W.add(new T.SphereGeometry(0.15, 8, 6), '#fff6d8', len / 2 + 1.75, 1.28, s * 0.42); }
      // windows, with the tops of the passengers' seats and a head here and there against the light
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
        const x = x0 + 0.5 + k * 0.87; W.add(new T.BoxGeometry(0.6, 0.42, 0.02), '#ffd591', x, 1.9, s * 0.982);
        W.add(new T.BoxGeometry(0.2, 0.2, 0.012), '#5b4a5c', x + 0.17, 1.79, s * 0.994); if ((k * 7 + (s > 0 ? 3 : 0) + (head ? 1 : 0)) % 3) { W.add(new T.BoxGeometry(0.13, 0.16, 0.012), k % 2 ? '#4a3528' : '#2b2230', x - 0.06, 1.88, s * 0.996); W.add(new T.BoxGeometry(0.24, 0.1, 0.012), ['#7a3b34', '#3f5a57', '#46536b'][k % 3], x - 0.06, 1.75, s * 0.995); }
      }
      return [P, W];
    };
    const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), lit = new T.MeshBasicMaterial({ vertexColors: true });
    const make = ([P, W], n) => [P.mesh(paint), W.mesh(lit, false)].map((m, k) => { const i = new T.InstancedMesh(m.geometry, k ? lit : paint, n); i.castShadow = !k; i.frustumCulled = false; i.visible = false; scene.add(i); return i; });
    const heads = make(body(true), 2), mids = make(body(false), N - 2), halo = glow.halo(0, -60, 0, 3.6, '#fff0c8', 1);
    const st = { on: false, s: 0, next: reduce ? 1e9 : 24 + Math.random() * 20, v: 58, since: 0 };
    const place = (s, flip) => { const u = uAt(s); curve.getPointAt(u, p0); curve.getTangentAt(u, t0); const l = Math.hypot(t0.x, t0.z), px = -t0.z / l, pz = t0.x / l; q4.setFromEuler(e3.set(0, -Math.atan2(t0.z, t0.x) + (flip ? Math.PI : 0), 0)); return m4.compose(p0.set(p0.x + px * OFF, 0.12, p0.z + pz * OFF), q4, one); };
    function show(v) { [...heads, ...mids].forEach(m => { m.visible = v; }); if (!v) glow.move(halo, 0, -60, 0); }
    // it runs against us: from well ahead to well behind
    function update(e) {
      st.since += e.dt;
      if (!st.on) {
        if (reduce) return;
        st.next -= e.dt * (Math.abs(e.vel) > 9 ? 2.2 : 1);
        if (st.next > 0 || e.blocked) return;
        st.on = true; st.met = false; st.s = e.trainS + 155; st.v = 56 + Math.random() * 8; show(true);
      }
      st.s -= st.v * e.dt;
      let d = st.s - e.trainS; if (Math.abs(d) > L / 2) { const k = d > 0 ? -L : L; st.s += k; d += k; }      // our train's place is counted afresh each lap; the express keeps its distance
      if (d < -150 || d > 260) { st.on = false; st.next = 55 + Math.random() * 50; show(false); return; }
      heads.forEach(m => { m.setMatrixAt(0, place(st.s, true)); m.setMatrixAt(1, place(st.s + GAP * (N - 1), false)); m.instanceMatrix.needsUpdate = true; });
      mids.forEach(m => { for (let k = 0; k < N - 2; k++) m.setMatrixAt(k, place(st.s + GAP * (k + 1), k % 2)); m.instanceMatrix.needsUpdate = true; });
      place(st.s - 4.6, true); glow.move(halo, p0.x, 1.45, p0.z);
      c1.setRGB(0.42, 0.5, 0.62).lerp(new T.Color(1.15, 1.08, 1), smooth(0.05, 0.7, e.lights)); lit.color.copy(c1);
      if (!st.met && d < 6) { st.met = true; if (e.onMeet) e.onMeet(); }
    }
    return { update, state: st, span: () => st.on ? [st.s - 4, st.s + GAP * (N - 1) + 4, -st.v] : null, near: ts => st.on ? st.s + GAP * 2 - ts : 1e9, call: () => { st.next = 0; } };
  })();

  return { dark, crossing, express, hillPaint, tunnel: [sA, sB], bridgeS: o.sOfX(plan.riverX(2.3)) };
};

/* where the ground gives way: used by main.js before the land is made */
window.AdityaSights.plan = function (zf, dzf, RZ, SP, N) {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const OFF = 4.6, TUN = [132.5, 150.5];
  const riverX = z => 84 + 3.2 * (Math.sin(z * 0.055 + 0.6) - Math.sin(0.7265));
  const riverW = (x, z) => z < -64 ? 0 : smooth(8.6, 4.4, Math.abs(x - riverX(z))) * smooth(-63, -52, z);
  const roadX = z => 29 - 6 * smooth(12, 48, z) + 0.012 * Math.max(0, -z - 14) ** 2;
  const roadW = (x, z) => smooth(8.4, 4.2, Math.abs(x - roadX(z))) * smooth(-50, -38, z) * smooth(82, 74, z);
  const inHill = (x, z, m = 0) => x > TUN[0] - 8 - m && x < TUN[1] + 8 + m && z - zf(x) > -14.5 - m && z - zf(x) < 19 + m;
  return {
    zf, dzf, RZ, OFF, TUN, smooth, riverX, riverW, roadX, roadW, inHill,
    // is this spot clear of the river, the lane, the hill and both tracks?
    free: (x, z, m = 0) => {
      if (z > -64 && Math.abs(x - riverX(z)) < 7.4 + m) return false;
      if (z > -46 && z < 76 && Math.abs(x - roadX(z)) < 2.2 + m) return false;
      if (inHill(x, z, m - 1)) return false;
      const d = z - zf(x); return !(x > -60 && x < 420 && d > -2.4 - m && d < 6.9 + m);
    },
    overRiver: (x, z) => Math.abs(x - riverX(z)) < 8.7,
    inTunnel: (x, z, m = 0) => x > TUN[0] - m && x < TUN[1] + m && Math.abs(z - zf(x)) < 12
  };
};
