/* Aditya Line: the train seen from outside.
   Each car has real window openings now: you see the seats, the people riding (the same ones who sit in the coaches),
   and the country through the far side. After dark the inside is lit and glows out. A car is one mesh plus its glass;
   all the riders are one more draw. main.js moves the cars, life.js says who is on board. */
window.AdityaTrain = function (T, o) {
  const { scene, Batch, reduce } = o, LEN = 5.2, H2 = LEN / 2, ZW = 0.95;
  const CR = '#f6eedb', VM = '#c8432c', DK = '#2b2f33';
  const uLit = { value: new T.Color(0, 0, 0) };
  // vLit: how much a part glows with the lamps inside (the cabin 1, the paint 0, the headlamp more)
  const lit = m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uLit = uLit;
      sh.vertexShader = 'attribute float aLit; varying float vLit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLit = aLit;');
      sh.fragmentShader = 'uniform vec3 uLit; varying float vLit;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  if (vLit > 0.01) roughnessFactor = 1.0;').replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (vLit > 1.5 ? vec3(vLit) : uLit * vLit);\n#include <lights_physical_fragment>');
    };
    m.customProgramCacheKey = () => 'trainlit' + (m.userData.key || ''); return m;
  };
  const paint = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  const glass = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false });
  const withLit = (B, marks) => { const m = B.mesh(paint), n = B.count(), a = new Float32Array(n); marks.forEach(([from, v], k) => a.fill(v, from, k + 1 < marks.length ? marks[k + 1][0] : n)); m.geometry.setAttribute('aLit', new T.BufferAttribute(a, 1)); return m; };

  // where the windows and doors of each kind of car are, along its length
  const PLAN = {
    loco: { doors: [-1.6], win: [[-2.3, 0.3], [-0.86, 0.44], [-0.33, 0.44], [0.2, 0.44], [0.73, 0.44], [1.26, 0.44], [1.95, 0.6]], seats: [-0.86, -0.33, 0.2, 0.73, 1.26] },
    coach: { doors: [1.3, -1.3], win: [[-2.13, 0.46], [-0.54, 0.44], [0, 0.44], [0.54, 0.44], [2.13, 0.46]], seats: [-2.13, -0.54, 0, 0.54, 2.13] }
  };
  const W0 = 1.55, W1 = 2.13, slots = [];
  function car(kind, idx) {
    const g = new T.Group(), P = Batch(), G = Batch(), marks = [[0, 0]], pl = PLAN[kind === 'loco' ? 'loco' : 'coach'], box = (w, h, d, c, x, y, z, rx, ry, rz) => P.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz), mark = v => marks.push([P.count(), v]);
    // the painted body: walls in bands, posts between the windows
    for (const s of [-1, 1]) {
      box(LEN, W0 - 0.7, 0.05, CR, 0, (W0 + 0.7) / 2, s * (ZW - 0.025)); box(LEN, 2.4 - W1, 0.05, CR, 0, (2.4 + W1) / 2, s * (ZW - 0.025)); box(LEN + 0.02, 0.36, 0.05, VM, 0, 1.0, s * (ZW - 0.004));
      box(LEN + 0.01, 0.045, 0.05, VM, 0, W1 + 0.075, s * (ZW - 0.012));
      let x = -H2; pl.win.concat([[H2 + 0.5, 1]]).forEach(([c, w]) => { const a = Math.min(H2, c - w / 2); if (a > x + 0.001) box(a - x, W1 - W0, 0.05, CR, (a + x) / 2, (W0 + W1) / 2, s * (ZW - 0.025)); x = c + w / 2; });
      pl.win.forEach(([c, w]) => { G.add(new T.PlaneGeometry(w, W1 - W0), '#ffffff', c, (W0 + W1) / 2, s * (ZW - 0.03), 0, s > 0 ? 0 : Math.PI); box(w + 0.05, 0.03, 0.03, '#b9ae98', c, W0 - 0.01, s * ZW); });
    }
    for (const s of [-1, 1]) if (!(kind === 'loco' && s > 0)) box(0.05, 1.7, 1.86, CR, s * (H2 - 0.025), 1.55, 0);
    box(LEN, 0.05, 1.86, DK, 0, 0.72, 0); box(LEN, 0.32, 1.7, DK, 0, 2.55, 0); box(LEN - 0.4, 0.4, 1.6, DK, 0, 0.55, 0);
    for (let k = -1; k <= 1; k++) box(0.7, 0.14, 0.8, '#3a3f44', k * 1.6, 2.76, 0);                       // vents along the roof
    for (let k = -1; k <= 1; k += 2) for (let s = -1; s <= 1; s += 2) P.add(new T.CylinderGeometry(0.34, 0.34, 0.2, 14), DK, k * 1.7, 0.5, s * 0.78, Math.PI / 2);
    if (kind === 'loco') {
      P.add(new T.SphereGeometry(1, 22, 14, 0, Math.PI), CR, H2, 1.55, 0, 0, Math.PI / 2, 0, 0.96, 0.95, 1.5);
      P.add(new T.SphereGeometry(1, 22, 8, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.2), VM, H2, 1.55, 0, 0, Math.PI / 2, 0, 0.98, 0.97, 1.52);
      P.add(new T.CylinderGeometry(0.22, 0.3, 0.7, 10), DK, H2 - 0.4, 2.95, 0);
      mark(0.35); box(0.5, 0.45, 1.5, '#2f3d49', H2 + 0.6, 2.0, 0, 0, 0, -0.6);
    }
    // inside: a wooden floor, cream walls and ceiling, green seats back to back, luggage on the rack, lamps
    mark(1);
    box(LEN - 0.12, 0.03, 1.8, '#a9764c', 0, 0.86, 0); box(LEN - 0.12, 0.03, 1.8, '#f3e8cf', 0, 2.37, 0);
    for (const s of [-1, 1]) { box(0.03, 1.5, 1.8, '#dcc7a0', s * (H2 - 0.07), 1.6, 0); box(LEN - 0.1, 0.05, 0.26, '#8a7a5e', 0, 2.2, s * 0.78); }
    pl.doors.forEach(x => { for (const s of [-1, 1]) box(0.86, 1.47, 0.02, '#e2c998', x, 1.47, s * 0.952); });
    pl.seats.forEach((x, k) => { for (const s of [-1, 1]) { box(0.07, 0.72, 0.62, '#3f6f58', x - 0.235, 1.34, s * 0.56); box(0.075, 0.13, 0.5, '#f4eee0', x - 0.235, 1.64, s * 0.56); box(0.36, 0.12, 0.62, '#39644f', x - 0.04, 1.12, s * 0.56); slots.push({ car: idx, x: x + 0.02, z: s * 0.6, s, door: pl.doors.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a), who: null }); } if (k % 2) box(0.3, 0.16, 0.24, ['#7a4a32', '#46536b', '#8a3024'][k % 3], x, 2.27, 0.76 * (k % 4 > 1 ? 1 : -1)); });
    for (let k = -1; k <= 1; k++) { mark(1.9); box(0.7, 0.035, 0.16, '#fff0cf', k * 1.5, 2.345, 0); mark(1); }
    if (kind === 'loco') { mark(2.6); P.add(new T.SphereGeometry(0.18, 10, 8), '#fff4cf', H2 + 1.45, 1.75, 0); }
    if (kind === 'tail') { mark(2.2); for (let s = -1; s <= 1; s += 2) P.add(new T.SphereGeometry(0.13, 8, 6), '#ff3b2a', -H2 - 0.05, 1.2, s * 0.6); }
    g.userData.doors = pl.doors;
    const gm = G.mesh(glass, false); gm.renderOrder = 2; const body = withLit(P, marks); body.renderOrder = -1; g.add(body, gm); scene.add(g); return g;
  }
  const cars = [car('loco', 0), car('coach', 1), car('tail', 2)];

  /* the door leaves, each with a window of its own: two per doorway, both sides; the platform side slides open at stations */
  const leafSlots = [];
  cars.forEach((g, k) => g.userData.doors.forEach(x => { for (const s of [-1, 1]) for (const e of [-1, 1]) leafSlots.push({ k, x, s, e }); }));
  const LB = Batch(); for (const [w, h, x, y] of [[0.42, 0.72, 0, -0.365], [0.42, 0.14, 0, 0.655], [0.09, 0.6, -0.165, 0.29], [0.09, 0.6, 0.165, 0.29]]) LB.add(new T.BoxGeometry(w, h, 0.03), '#ece2cc', x, y, 0);
  const at0 = LB.count(); LB.add(new T.BoxGeometry(0.25, 0.6, 0.012), '#cbb488', 0, 0.29, 0);
  const lm = withLit(LB, [[0, 0], [at0, 0.8]]), leaves = new T.InstancedMesh(lm.geometry, paint, leafSlots.length);
  leaves.frustumCulled = false; leaves.castShadow = true; scene.add(leaves);

  /* the riders at the windows: one shape for everyone, coloured from each person's own look */
  const PR = Batch(), parts = [];
  const part = (id, geo, ...a) => { const f = PR.count(); PR.add(geo, '#ffffff', ...a); parts.push([f, id]); };
  part(0, new T.BoxGeometry(0.2, 0.42, 0.34), 0, 0.42, 0); part(0, new T.BoxGeometry(0.19, 0.1, 0.4), 0, 0.6, 0); part(0, new T.BoxGeometry(0.3, 0.09, 0.09), 0.14, 0.42, 0.17, 0, 0, -0.25); part(0, new T.BoxGeometry(0.3, 0.09, 0.09), 0.14, 0.42, -0.17, 0, 0, -0.25);
  part(1, new T.BoxGeometry(0.07, 0.08, 0.07), 0, 0.68, 0); part(1, new T.IcosahedronGeometry(0.105, 1), 0.004, 0.785, 0, 0, 0, 0, 1, 1.08, 1);
  part(2, new T.SphereGeometry(0.113, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), -0.008, 0.8, 0, 0, 0, 0.28);
  const riderG = PR.mesh(paint).geometry, pid = new Float32Array(PR.count()); parts.forEach(([f, id], k) => pid.fill(id, f, k + 1 < parts.length ? parts[k + 1][0] : pid.length));
  riderG.setAttribute('aPart', new T.BufferAttribute(pid, 1)); riderG.setAttribute('aLit', new T.BufferAttribute(new Float32Array(pid.length).fill(0.85), 1));
  const MAXR = 18, cols = [0, 1, 2].map(() => new T.InstancedBufferAttribute(new Float32Array(MAXR * 3), 3)); ['iTop', 'iSkin', 'iHair'].forEach((n, k) => riderG.setAttribute(n, cols[k]));
  const riderMat = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })); riderMat.userData.key = 'r';
  { const f = riderMat.onBeforeCompile; riderMat.onBeforeCompile = sh => { f(sh); sh.vertexShader = 'attribute float aPart; attribute vec3 iTop, iSkin, iHair;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb = aPart < 0.5 ? iTop : aPart < 1.5 ? iSkin : iHair;'); }; }
  const riderI = new T.InstancedMesh(riderG, riderMat, MAXR); riderI.frustumCulled = false; riderI.count = 0; scene.add(riderI);
  const seated = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  function paintRiders() { seated.forEach((r, i) => { [r.look.top, r.look.skin, r.look.hat ? r.look.hatC : r.look.hair].forEach((h, k) => { c.set(h); cols[k].setXYZ(i, c.r, c.g, c.b); }); }); cols.forEach(a => { a.needsUpdate = true; }); riderI.count = seated.length; }
  // who is on board, from life.js: people keep the window they took; new ones walk in from the nearest door, leavers walk to it
  function setRiders(list, moving) {
    const ids = new Set(list.map(r => r.id));
    seated.forEach(r => { if (!ids.has(r.id) && !r.out) { r.out = true; r.k = moving || reduce ? 0 : 1; } });
    list.forEach(r => {
      if (seated.some(x => x.id === r.id) || seated.length >= MAXR) return;
      const free = slots.filter(s => !s.who); if (!free.length) return;
      const near = free.filter(s => s.s > 0), pool = near.length && (r.id * 7) % 10 < 7 ? near : free, slot = pool[(r.id * 13) % pool.length];          // most take the side with the view
      slot.who = r.id; seated.push({ id: r.id, look: r.look, slot, k: moving || reduce ? 1 : 0, seed: r.id * 1.7, habit: r.look.habit });
    });
    paintRiders();
  }
  const warm = new T.Color('#ffc36e');
  function update(dt, t, s) {
    // s: outDoor (0…1), lights, hor, jolt, sway
    const show = cars[0].visible; leaves.visible = riderI.visible = show;
    uLit.value.setRGB(1.0, 0.70, 0.36).multiplyScalar(0.10 + s.lights * 1.7); glass.color.copy(s.hor).lerp(warm, s.lights * 0.92); glass.opacity = 0.2 + s.lights * 0.1;
    if (!show) return;
    leafSlots.forEach((l, n) => { const slide = l.s < 0 ? s.outDoor * 0.41 : 0; m.compose(v.set(l.x + l.e * (0.215 + slide), 1.47, l.s * 0.968), q.set(0, 0, 0, 1), one).premultiply(cars[l.k].matrix); leaves.setMatrixAt(n, m); });
    leaves.instanceMatrix.needsUpdate = true;
    let gone = false;
    seated.forEach((r, i) => {
      if (r.out) { r.k -= dt / 1.3; if (r.k <= 0) { r.dead = gone = true; r.slot.who = null; } } else if (r.k < 1) r.k = Math.min(1, r.k + dt / 1.5);
      const k = Math.max(0, r.k), a = Math.min(1, k * 1.6), b = Math.max(0, (k - 0.62) / 0.38), x = r.slot.door + (r.slot.x - r.slot.door) * a, z = r.slot.z * b, stand = 1 - b, w = t * 0.4 + r.seed;
      const doze = r.habit === 'doze' ? 0.22 + Math.sin(t * 0.55 + r.seed) * 0.08 : 0, look = Math.sin(w) * 0.35 + (r.habit === 'window' ? 1.0 : 0.25);
      const yaw = b < 1 ? (((r.slot.x > r.slot.door) !== !!r.out) ? 0 : Math.PI) : -look * r.slot.s;
      q.setFromEuler(e.set(0, yaw, -doze + s.jolt * 0.05, 'YXZ')); m.compose(v.set(x, 0.86 + stand * 0.28 + (b < 1 && !reduce ? Math.abs(Math.sin(t * 9 + r.seed)) * 0.02 : 0), z), q, sc.set(r.look.w, r.look.h, r.look.w)); m.premultiply(cars[r.slot.car].matrix);
      riderI.setMatrixAt(i, m);
    });
    riderI.instanceMatrix.needsUpdate = true;
    if (gone) { for (let i = seated.length - 1; i >= 0; i--) if (seated[i].dead) seated.splice(i, 1); paintRiders(); }
  }
  return { cars, leaves, update, setRiders, len: LEN, seated };
};
