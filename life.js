/* Aditya Line: life at the stations.
   Each station gets its own furniture (benches, vending machines, a chai stall, a soba counter, a post box…),
   Japanese-style signals, a clock on Aditya's own time, pigeons, a cat, and a few low-poly people who wander,
   sit, buy drinks, chat, and ride the train. Only the station near the viewer is animated.
   main.js runs the world and the train; this file only adds to the scene and reads the train's state.
   window.AdityaPeople builds the people, and walk.js uses it too, to seat the riders in the coaches. */
(function () {
  const TAU = Math.PI * 2;

  /* ---------- a merged, vertex-coloured mesh from many small parts ---------- */
  function Batch(T) {
    const pos = [], nor = [], col = [], sk = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), n = new T.Vector3(), s = new T.Vector3(), p = new T.Vector3(), m3 = new T.Matrix3(), c = new T.Color();
    return {
      add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
        q.setFromEuler(e.set(rx, ry, rz)); m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
        this.addM(geo, color, m4);
      },
      bone: -1,                                  // set before add() to bind the next parts to a bone (people, the cat)
      addM(geo, color, m) {
        const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position;
        if (!g.attributes.normal) g.computeVertexNormals();
        const Nn = g.attributes.normal;
        m3.getNormalMatrix(m); c.set(color);
        for (let k = 0; k < P.count; k++) {
          v.fromBufferAttribute(P, k).applyMatrix4(m); pos.push(v.x, v.y, v.z);
          n.fromBufferAttribute(Nn, k).applyMatrix3(m3).normalize(); nor.push(n.x, n.y, n.z);
          col.push(c.r, c.g, c.b);
          if (this.bone >= 0) sk.push(this.bone);
        }
        if (g !== geo) g.dispose();
        geo.dispose();
      },
      geometry() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        if (sk.length) {
          const si = new Uint16Array(sk.length * 4), sw = new Float32Array(sk.length * 4);
          sk.forEach((b, k) => { si[k * 4] = b; sw[k * 4] = 1; });
          g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
        }
        g.computeBoundingSphere();
        return g;
      },
      get empty() { return pos.length === 0; }
    };
  }

  /* ---------- people: low-poly, in metres (1.65 m tall), facing +z ---------- */
  const SKIN = ['#8d5a3b', '#a56b45', '#c48a5f', '#e0b48c', '#f1caa5', '#6f4529', '#d39b70', '#b97a50'];
  const HAIR = ['#1b1612', '#241c16', '#2f241c', '#3b2c20', '#5a4232', '#8a8580', '#c9c4bd', '#1d1a19'];
  const TOPS = ['#c8432c', '#2b4f8e', '#f2ead8', '#3f6a57', '#e9b23a', '#6b4a7a', '#d98b6a', '#1f2b3a', '#8aa2b6', '#efe3cb', '#7a2a22', '#4d7c8a', '#f0b8a8', '#59656f'];
  const BOTTOMS = ['#2a2d33', '#3b4252', '#5b5145', '#1f2430', '#6d6250', '#2f3a44', '#7d7466', '#b9ae98'];
  const mats = new WeakMap();
  function bodyMat(T) {
    let m = mats.get(T);
    if (!m) { m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, skinning: true }); mats.set(T, m); }
    return m;
  }
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  function randomLook(r, style) {
    const kinds = style || ['casual', 'casual', 'suit', 'jacket', 'dress', 'uniform', 'kurta'];
    const kind = pick(r, kinds);
    const se = window.AdityaPeople ? window.AdityaPeople.season : '', cold = se === 'winter';
    const top = kind === 'suit' ? pick(r, ['#1f2430', '#2f3a44', '#3b4252', '#4a4a4a']) : kind === 'uniform' ? pick(r, ['#1f2b45', '#22262e']) : pick(r, TOPS);
    return {
      kind, skin: pick(r, SKIN), hair: pick(r, HAIR), top, bottom: kind === 'suit' ? top : kind === 'kurta' ? pick(r, ['#f2ead8', '#efe3cb', '#ffffff']) : pick(r, BOTTOMS),
      shoe: pick(r, ['#1c1a17', '#3a2a20', '#f2ead8', '#6b4a3a']),
      hat: r() < (cold ? 0.42 : 0.22) ? pick(r, cold ? ['beanie', 'beanie', 'cap'] : se === 'summer' ? ['cap', 'straw', 'straw'] : ['cap', 'cap', 'straw', 'beanie']) : null, hatC: pick(r, TOPS),
      scarf: cold && r() < 0.6 ? pick(r, ['#c8432c', '#e9b23a', '#f2ead8', '#3f6a57', '#8a3024', '#2b4f8e']) : null, umb: Math.floor(r() * 5),
      bag: r() < 0.4 ? pick(r, ['shoulder', 'back', 'back']) : null, bagC: pick(r, ['#5b4636', '#2a2d33', '#7a2a22', '#3f6a57', '#c9a56b']),
      glasses: r() < 0.25, long: r() < 0.35, h: 0.93 + r() * 0.12, w: 0.92 + r() * 0.14, voice: 0.7 + r() * 0.7
    };
  }
  // one skinned mesh per person, so a person is one draw call: a bone for the body, each thigh, shin and arm
  const itemCache = new WeakMap();
  function items(T) {
    let it = itemCache.get(T);
    if (!it) {
      it = {
        can: [new T.CylinderGeometry(0.035, 0.035, 0.12, 8), new T.MeshStandardMaterial({ color: '#c8432c', roughness: 0.4, metalness: 0.4 })],
        cup: [new T.CylinderGeometry(0.04, 0.03, 0.09, 8), new T.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.5 })],
        book: [new T.BoxGeometry(0.14, 0.19, 0.03), new T.MeshStandardMaterial({ color: '#2b4f8e', roughness: 0.8 })],
        phone: [new T.BoxGeometry(0.07, 0.13, 0.012), new T.MeshStandardMaterial({ color: '#1c1b1a', roughness: 0.3 })],
        sticks: (() => { const b = Batch(T); for (const k of [-1, 1]) b.add(new T.BoxGeometry(0.007, 0.007, 0.22), '#c98a4a', k * 0.012, -0.01, 0.1, 0.25, k * 0.05); return [b.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })]; })()
      };
      // umbrellas, in a few colours: one is clear plastic, as they are at every Japanese station
      ['#c8432c', '#2b4f8e', '#e9b23a', '#3f6a57', '#f2ead8'].forEach((c, k) => {
        const b = Batch(T), R = 0.56, n = 8, y = 0.98, pos = [];
        for (let i = 0; i < n; i++) { const a = i / n * TAU, d = (i + 1) / n * TAU, m = (a + d) / 2; for (const [p, q, r] of [[[0, y, 0], [Math.cos(d) * R, y - 0.22, Math.sin(d) * R], [Math.cos(a) * R, y - 0.22, Math.sin(a) * R]], [[Math.cos(a) * R, y - 0.22, Math.sin(a) * R], [Math.cos(d) * R, y - 0.22, Math.sin(d) * R], [Math.cos(m) * R * 0.94, y - 0.27, Math.sin(m) * R * 0.94]]]) pos.push(...p, ...q, ...r); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); b.addM(g, c, new T.Matrix4());
        b.add(new T.CylinderGeometry(0.009, 0.009, 1.06, 5), '#3a3632', 0, 0.5, 0); b.add(new T.BoxGeometry(0.02, 0.05, 0.05), '#5a3a24', 0, -0.03, 0.015);
        it['umb' + k] = [b.geometry(), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, roughness: 0.6, transparent: k === 4, opacity: k === 4 ? 0.55 : 1 })];
      });
      itemCache.set(T, it);
    }
    return it;
  }
  // the small Aditya, after his portrait on the first page: a mop of dark curls, round glasses, a pale yellow plaid shirt
  const ME = { kind: 'me', skin: '#9d6c49', hair: '#15100d', top: '#ecdba4', bottom: '#39424f', shoe: '#f2ead8', hat: null, bag: null, glasses: true, long: false, h: 1.02, w: 1, voice: 1 };
  let TT = null;
  function mePaint(B, box, L) {
    const T = TT, plaid = '#a98a4b', soft = '#cdb675';
    for (const z of [0.108, -0.108]) {                                          // the plaid, front and back
      for (const x of [-0.13, -0.045, 0.045, 0.13]) box(0.012, 0.5, 0.004, plaid, x, 1.13, z);
      for (const y of [0.95, 1.06, 1.17, 1.28]) box(0.36, 0.012, 0.004, y > 1.1 && y < 1.2 ? plaid : soft, 0, y, z);
    }
    box(0.014, 0.46, 0.006, '#fbf3d6', 0, 1.13, 0.111);                          // the button line, and an open collar
    box(0.09, 0.05, 0.03, L.top, -0.06, 1.395, 0.095, 0.4, 0, 0.5); box(0.09, 0.05, 0.03, L.top, 0.06, 1.395, 0.095, 0.4, 0, -0.5);
    B.bone = 7;
    box(0.09, 0.09, 0.09, L.skin, 0, 1.42, 0);
    B.add(new T.IcosahedronGeometry(0.125, 1), L.skin, 0, 1.53, 0.005, 0, 0, 0, 0.94, 1.12, 0.98);
    box(0.03, 0.05, 0.03, L.skin, -0.12, 1.53, 0.0); box(0.03, 0.05, 0.03, L.skin, 0.12, 1.53, 0.0);
    box(0.02, 0.035, 0.03, '#96632f', 0, 1.515, 0.125);                          // nose, a light moustache and beard
    box(0.06, 0.012, 0.012, '#2c1c13', 0, 1.482, 0.118); box(0.1, 0.03, 0.05, '#4a3021', 0, 1.425, 0.085);
    // curls: small knots over the crown, tumbling onto the forehead, short at the sides
    const curl = [[0, 1.66, 0, 0.075], [-0.07, 1.65, 0.01, 0.065], [0.07, 1.65, 0.01, 0.065], [0, 1.65, -0.07, 0.07], [0, 1.655, 0.07, 0.062], [-0.055, 1.645, 0.075, 0.055], [0.055, 1.645, 0.075, 0.055], [-0.105, 1.61, 0.03, 0.055], [0.105, 1.61, 0.03, 0.055],
      [-0.1, 1.61, -0.05, 0.06], [0.1, 1.61, -0.05, 0.06], [-0.04, 1.6, 0.11, 0.042], [0.03, 1.605, 0.112, 0.044], [0.085, 1.605, 0.09, 0.042], [-0.09, 1.6, 0.085, 0.042], [0, 1.58, -0.105, 0.065], [-0.065, 1.57, -0.095, 0.055], [0.065, 1.57, -0.095, 0.055], [-0.03, 1.69, 0.03, 0.05], [0.04, 1.69, -0.02, 0.052]];
    curl.forEach(([x, y, z, r], k) => B.add(new T.IcosahedronGeometry(r, 0), k % 3 === 1 ? '#2a201a' : L.hair, x, y, z, k * 1.3, k * 0.7, k * 2.1));
    box(0.012, 0.09, 0.1, '#221914', -0.118, 1.575, -0.02); box(0.012, 0.09, 0.1, '#221914', 0.118, 1.575, -0.02);
    for (const sx of [-1, 1]) {                                                   // round dark frames, eyes behind them
      B.add(new T.TorusGeometry(0.034, 0.0075, 5, 12), '#17130f', sx * 0.047, 1.54, 0.13); box(0.022, 0.016, 0.01, '#1c1a17', sx * 0.047, 1.54, 0.122);
      box(0.008, 0.01, 0.13, '#17130f', sx * 0.086, 1.55, 0.065); box(0.05, 0.012, 0.012, '#1c1410', sx * 0.047, 1.588, 0.122, 0, 0, sx * -0.12);
    }
    box(0.024, 0.008, 0.01, '#17130f', 0, 1.545, 0.133);
    B.bone = 0;
  }
  // his Olympus: silver over black, a short lens, on a cord with a red tag
  function meCamera(T) {
    const b = Batch(T), box = (w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) => b.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
    box(0.17, 0.055, 0.05, '#1f1d1b', 0, -0.012, 0); box(0.17, 0.034, 0.052, '#c9c6bf', 0, 0.032, 0); box(0.06, 0.03, 0.05, '#c9c6bf', 0, 0.062, 0);
    b.add(new T.CylinderGeometry(0.036, 0.04, 0.06, 12), '#141312', 0, 0.004, 0.055, Math.PI / 2); b.add(new T.CylinderGeometry(0.026, 0.026, 0.062, 12), '#39465a', 0, 0.004, 0.056, Math.PI / 2);
    b.add(new T.CylinderGeometry(0.012, 0.012, 0.016, 8), '#e8e4da', 0.055, 0.055, 0); box(0.006, 0.14, 0.006, '#1a1816', -0.084, -0.03, -0.01); box(0.03, 0.045, 0.008, '#b03a2a', -0.084, -0.12, -0.01);
    box(0.1, 0.052, 0.004, '#5d7fae', 0, -0.004, -0.027);
    const m = new T.Mesh(b.geometry(), camMat || (camMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 })));
    m.castShadow = true; m.position.set(0, 1.08, 0.17); return m;
  }
  let camMat = null;
  function makePerson(T, look) {
    TT = T;
    const L = look, root = new T.Group();
    const B = Batch(T), box = (w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) => B.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
    const longTop = L.kind === 'kurta' || L.kind === 'dress';
    // bones: 0 body, 1 right hip, 2 right knee, 3 left hip, 4 left knee, 5 right shoulder, 6 left shoulder (the right side is at -x)
    const me = L.kind === 'me';                                                // Aditya himself: curls, round glasses, a plaid shirt and a camera
    const bones = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new T.Bone());            // 7 is the head: it turns, nods and dozes off
    bones[1].position.set(-0.09, 0.85, 0); bones[2].position.y = -0.42; bones[3].position.set(0.09, 0.85, 0); bones[4].position.y = -0.42;
    bones[5].position.set(-0.245, 1.36, 0); bones[6].position.set(0.245, 1.36, 0);
    bones[0].add(bones[1], bones[3], bones[5], bones[6]); bones[1].add(bones[2]); bones[3].add(bones[4]);
    bones[7].position.set(0, 1.42, 0); bones[0].add(bones[7]);
    B.bone = 0;
    box(0.36, 0.5, 0.21, L.top, 0, 1.13, 0);
    box(0.4, 0.12, 0.22, L.top, 0, 1.33, 0);                                   // shoulders
    if (L.kind === 'suit') { box(0.1, 0.3, 0.01, '#f4f1ea', 0, 1.24, 0.106); box(0.035, 0.24, 0.012, ['#c8432c', '#2b4f8e', '#3f6a57'][Math.floor(L.voice * 7) % 3], 0, 1.22, 0.112); }
    if (L.kind === 'uniform') box(0.36, 0.05, 0.215, '#f4f1ea', 0, 1.32, 0.0);
    if (L.kind === 'jacket') { box(0.37, 0.5, 0.215, L.bottom, 0, 1.13, -0.002); box(0.12, 0.5, 0.01, L.top, 0, 1.13, 0.108); }
    const crew = L.kind === 'crew';                                            // the conductor: a double-breasted jacket, white gloves and a peaked cap
    if (crew) {
      box(0.1, 0.13, 0.01, '#f7f4ec', 0, 1.325, 0.111); box(0.032, 0.12, 0.012, '#8f2f27', 0, 1.32, 0.114);
      for (const sx of [-1, 1]) { box(0.05, 0.17, 0.012, '#1b2745', sx * 0.045, 1.28, 0.112, 0, 0, sx * -0.42); for (let y = 0; y < 3; y++) box(0.022, 0.022, 0.012, '#e2b84c', sx * 0.06, 1.15 - y * 0.09, 0.109); box(0.12, 0.014, 0.16, '#e2b84c', sx * 0.15, 1.396, 0); }
      box(0.37, 0.1, 0.216, L.top, 0, 0.9, 0); box(0.06, 0.035, 0.008, '#e2b84c', 0.1, 1.24, 0.109);
    }
    if (longTop) B.add(new T.CylinderGeometry(0.19, L.kind === 'dress' ? 0.27 : 0.22, L.kind === 'dress' ? 0.42 : 0.3, 8), L.top, 0, L.kind === 'dress' ? 0.7 : 0.76, 0);
    box(0.33, 0.14, 0.2, L.bottom, 0, 0.86, 0);
    if (L.scarf) { box(0.2, 0.09, 0.19, L.scarf, 0, 1.4, 0.0); box(0.08, 0.26, 0.035, L.scarf, 0.06, 1.26, 0.118, 0, 0, 0.1); }
    if (me) mePaint(B, box, L); else {
    B.bone = 7;
    box(0.09, 0.08, 0.09, L.skin, 0, 1.42, 0);
    B.add(new T.IcosahedronGeometry(0.125, 1), L.skin, 0, 1.53, 0.005, 0, 0, 0, 1, 1.08, 1);
    B.add(new T.SphereGeometry(0.133, 10, 6, 0, TAU, 0, Math.PI * 0.5), L.hair, 0, 1.55, -0.008, -0.25, 0, 0, 1, 1, 1);
    if (L.long) box(0.25, 0.22, 0.08, L.hair, 0, 1.44, -0.09);
    box(0.06, 0.02, 0.01, '#1c1a17', -0.045, 1.55, 0.122); box(0.06, 0.02, 0.01, '#1c1a17', 0.045, 1.55, 0.122);   // eyes, or glasses
    if (L.glasses) box(0.2, 0.012, 0.01, '#1c1a17', 0, 1.56, 0.126);
    }
    if (L.hat === 'cap') { B.add(new T.SphereGeometry(0.138, 10, 6, 0, TAU, 0, Math.PI * 0.5), L.hatC, 0, 1.57, 0); box(0.18, 0.02, 0.12, L.hatC, 0, 1.585, 0.14); }
    if (L.hat === 'peak') { B.add(new T.CylinderGeometry(0.17, 0.142, 0.075, 14), L.hatC, 0, 1.672, -0.004, 0.07); B.add(new T.CylinderGeometry(0.144, 0.14, 0.05, 14), '#8f2f27', 0, 1.614, 0, 0.05); B.add(new T.CylinderGeometry(0.146, 0.146, 0.01, 14), '#e2b84c', 0, 1.634, 0, 0.05); B.add(new T.CylinderGeometry(0.15, 0.17, 0.014, 12, 1, false, -1.1, 2.2), '#14161c', 0, 1.588, 0.028, 0.24); box(0.045, 0.04, 0.012, '#e2b84c', 0, 1.655, 0.158, -0.2); }
    if (L.hat === 'straw') { B.add(new T.CylinderGeometry(0.26, 0.26, 0.02, 12), '#e6cf8f', 0, 1.62, 0); B.add(new T.CylinderGeometry(0.12, 0.14, 0.1, 10), '#e6cf8f', 0, 1.67, 0); box(0.29, 0.025, 0.29, '#c8432c', 0, 1.64, 0, 0, Math.PI / 4); }
    if (L.hat === 'beanie') B.add(new T.SphereGeometry(0.14, 10, 6, 0, TAU, 0, Math.PI * 0.55), L.hatC, 0, 1.56, -0.005);
    if (L.bun) B.add(new T.IcosahedronGeometry(0.06, 0), L.hair, 0, 1.66, -0.09);
    if (L.phones) { B.add(new T.TorusGeometry(0.135, 0.012, 5, 14, Math.PI), '#c8432c', 0, 1.555, 0); for (const sx of [-1, 1]) box(0.03, 0.075, 0.07, '#c8432c', sx * 0.135, 1.54, 0); }
    B.bone = 0;
    if (L.bag === 'back') box(0.28, 0.34, 0.14, L.bagC, 0, 1.15, -0.17);
    if (L.bag === 'shoulder') { box(0.06, 0.26, 0.2, L.bagC, 0.23, 0.92, 0.0); box(0.03, 0.5, 0.22, L.bagC, 0.05, 1.2, 0.0, 0, 0, 0.55); }
    for (const [k, sx] of [[0, -1], [1, 1]]) {
      const hip = 1 + k * 2;
      B.bone = hip; box(0.14, 0.42, 0.15, L.kind === 'dress' ? L.skin : L.bottom, sx * 0.09, 0.85 - 0.21, 0);
      B.bone = hip + 1; box(0.12, 0.38, 0.13, L.kind === 'dress' ? L.skin : L.bottom, sx * 0.09, 0.43 - 0.19, 0); box(0.13, 0.07, 0.24, L.shoe, sx * 0.09, 0.43 - 0.395, 0.04);
      B.bone = 5 + k;
      if (me) {                                                                 // sleeves rolled to the elbow, a steel watch on the left wrist
        box(0.115, 0.3, 0.125, L.top, sx * 0.245, 1.36 - 0.14, 0); box(0.122, 0.035, 0.132, '#d9c88f', sx * 0.245, 1.36 - 0.28, 0);
        for (const y of [0.08, 0.2]) box(0.118, 0.012, 0.128, '#a98a4b', sx * 0.245, 1.36 - y, 0);
        box(0.08, 0.24, 0.085, L.skin, sx * 0.245, 1.36 - 0.4, 0); box(0.085, 0.09, 0.09, L.skin, sx * 0.245, 1.36 - 0.54, 0);
        if (k === 1) box(0.092, 0.035, 0.098, '#c9ccce', sx * 0.245, 1.36 - 0.47, 0);
      } else { box(0.1, 0.5, 0.11, L.kind === 'jacket' ? L.bottom : L.top, sx * 0.245, 1.36 - 0.24, 0); box(0.085, 0.1, 0.09, crew ? '#f7f4ec' : L.skin, sx * 0.245, 1.36 - 0.53, 0); if (crew) box(0.106, 0.02, 0.116, '#e2b84c', sx * 0.245, 1.36 - 0.44, 0); }
    }
    const mesh = new T.SkinnedMesh(B.geometry(), bodyMat(T));
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones));
    mesh.castShadow = true;
    root.add(mesh);
    const held = new T.Group(); held.position.set(0, -0.6, 0.04); bones[5].add(held);
    root.scale.set(L.w, L.h, L.w);
    const cam = me ? meCamera(T) : null; if (cam) bones[0].add(cam);
    const P = { head: bones[7], cam, root, mesh, body: bones[0], legs: [{ hip: bones[1], knee: bones[2] }, { hip: bones[3], knee: bones[4] }], arms: [bones[5], bones[6]], look: L, holding: null, held };
    // an ekiben on the knees: a lacquer box, rice, salmon and a red plum
    P.lunch = on => {
      if (on && !P.box) {
        const b = Batch(T); b.add(new T.BoxGeometry(0.24, 0.05, 0.17), '#7a1f1a', 0, 0, 0); b.add(new T.BoxGeometry(0.105, 0.012, 0.145), '#f7f3ea', -0.056, 0.026, 0); b.add(new T.BoxGeometry(0.09, 0.016, 0.06), '#e98a5a', 0.056, 0.027, 0.036); b.add(new T.BoxGeometry(0.04, 0.02, 0.05), '#f2cf52', 0.036, 0.028, -0.04); b.add(new T.BoxGeometry(0.045, 0.02, 0.05), '#6f9a4c', 0.086, 0.028, -0.04); b.add(new T.IcosahedronGeometry(0.015, 0), '#b3202a', -0.056, 0.038, 0);
        P.box = new T.Mesh(b.geometry(), items(T).sticks[1]); P.box.position.set(0, 0.965, 0.3); bones[0].add(P.box);
      }
      if (P.box) P.box.visible = !!on;
    };
    P.hold = what => {
      if (P.holding === (what || null)) return;
      if (P.item) { held.remove(P.item); P.item = null; }
      P.holding = what || null;
      const it = what && items(T)[what];
      if (it) { P.item = new T.Mesh(it[0], it[1]); held.add(P.item); }
    };
    return P;
  }
  // a cat: one skinned mesh, with bones for its body, head, tail and legs
  function makeCat(T, c1, c2) {
    const cb = Batch(T), bones = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new T.Bone());
    bones[1].position.set(0, 0.15, 0); bones[2].position.set(0, 0.26, 0.19); bones[3].position.set(0, 0.2, -0.18);
    const legXZ = [[-0.05, 0.13], [0.05, 0.13], [-0.05, -0.13], [0.05, -0.13]];
    legXZ.forEach(([lx, lz], k) => bones[4 + k].position.set(lx, 0.1, lz));
    bones.slice(1).forEach(b => bones[0].add(b));
    cb.bone = 1; cb.add(new T.BoxGeometry(0.16, 0.14, 0.36), c1, 0, 0.15, 0); cb.add(new T.BoxGeometry(0.12, 0.1, 0.05), c2, 0, 0.14, 0.18);
    cb.bone = 2; cb.add(new T.BoxGeometry(0.15, 0.12, 0.12), c1, 0, 0.26, 0.19);
    for (const sx of [-1, 1]) cb.add(new T.ConeGeometry(0.035, 0.07, 4), c1, sx * 0.045, 0.34, 0.18);
    cb.add(new T.BoxGeometry(0.07, 0.05, 0.03), c2, 0, 0.235, 0.255);
    cb.add(new T.BoxGeometry(0.02, 0.02, 0.01), '#1c1a17', -0.035, 0.275, 0.251); cb.add(new T.BoxGeometry(0.02, 0.02, 0.01), '#1c1a17', 0.035, 0.275, 0.251);
    cb.bone = 3; cb.add(new T.CylinderGeometry(0.018, 0.022, 0.3, 6), c1, 0, 0.34, -0.18);
    legXZ.forEach(([lx, lz], k) => { cb.bone = 4 + k; cb.add(new T.BoxGeometry(0.04, 0.1, 0.04), c1, lx, 0.05, lz); });
    const mesh = new T.SkinnedMesh(cb.geometry(), bodyMat(T));
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones)); mesh.castShadow = true;
    const g = new T.Group(); g.add(mesh);
    return { g, mesh, head: bones[2], tail: bones[3], body: bones[1], legs: bones.slice(4), colors: [c1, c2] };
  }
  // pose: walking, standing, sitting on a seat of a given height, kneeling seiza, with arms doing something
  function pose(P, o) {
    const [L, R] = P.legs, [aR, aL] = P.arms;
    const s = o.sit, ph = o.phase || 0, w = o.walk || 0;
    if (s) {
      const seatY = o.seatY;
      if (o.seiza) {
        P.body.position.set(0, seatY + 0.2 - 0.85, 0.15);
        L.hip.rotation.set(-1.45, 0, 0.05); R.hip.rotation.set(-1.45, 0, -0.05); L.knee.rotation.x = R.knee.rotation.x = 2.95;
      } else {
        P.body.position.set(0, seatY + 0.07 - 0.85, -0.12);
        const cross = o.cross ? 0.25 : 0;
        L.hip.rotation.set(-1.5 + cross, 0, 0.04); R.hip.rotation.set(-1.5, 0, -0.04 - cross * 0.3);
        L.knee.rotation.x = 1.5 + cross * 0.3; R.knee.rotation.x = 1.5;
      }
      P.body.rotation.x = o.lean || 0;
    } else {
      P.body.position.set(0, Math.abs(Math.sin(ph)) * 0.025 * w - (o.crouch || 0) * 0.4, 0);
      P.body.rotation.x = (o.crouch || 0) * 0.35;
      const sw = Math.sin(ph) * 0.5 * w;
      L.hip.rotation.set(sw - (o.crouch || 0) * 1.4, 0, 0.02); R.hip.rotation.set(-sw - (o.crouch || 0) * 1.4, 0, -0.02);
      L.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.7 * w + (o.crouch || 0) * 2.4;
      R.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.7 * w + (o.crouch || 0) * 2.4;
    }
    const as = Math.sin(ph) * 0.42 * w;
    const arm = o.arm || 'none', t = o.t || 0;
    // rz, lz: how far each arm swings in toward the body (negative: out)
    let rx = -as, rz = -0.06, lx = as, lz = -0.06;
    if (arm === 'reach') { rx = -1.35; rz = 0.05; }
    else if (arm === 'drink') { rx = -2.35 + Math.sin(t * 0.7) * 0.05; rz = 0.55; }
    else if (arm === 'hold') { rx = -0.9; rz = 0.1; }
    else if (arm === 'phone') { rx = -1.25; rz = 0.35; lx = -0.9; lz = 0.25; }
    else if (arm === 'talk') { rx = -0.55 - Math.max(0, Math.sin(t * 3.1)) * 0.5; rz = 0.12 + Math.sin(t * 2.2) * 0.1; lx = -0.2 - Math.max(0, Math.sin(t * 2.3 + 1)) * 0.3; }
    else if (arm === 'wave') { rx = -2.6; rz = -0.3 + Math.sin(t * 9) * 0.35; }
    else if (arm === 'post') { rx = -1.6; rz = 0; }
    else if (arm === 'camera') { const u = o.raise || 0; rx = lx = -1.04 - u * 0.46 + Math.sin(t * 1.1) * 0.01; rz = lz = 0.53 - u * 0.03; }
    else if (arm === 'lap') { rx = -0.55; rz = 0.25; lx = -0.55; lz = 0.25; }
    else if (arm === 'umbrella') { rx = -1.15; rz = 0.14; }
    else if (arm === 'eat') { const u = o.bite || 0; rx = -0.95 - u * 1.15; rz = 0.3 + u * 0.24; lx = -0.8; lz = 0.3; }
    if (s && arm === 'none') { rx = -0.5; rz = 0.2; lx = -0.5; lz = 0.2; }
    // the first arm is the right one (at -x): a positive z turns it in; the left one turns in with a negative z
    aR.rotation.set(rx, 0, rz); aL.rotation.set(lx, 0, -lz);
  }
  // a bow from the hips, on top of a standing pose: the legs stay where they are
  function bow(P, k) {
    const a = 0.62 * k, [L, R] = P.legs;
    P.body.rotation.x = a; P.body.position.z = -0.85 * Math.sin(a) * 0.92; P.body.position.y = 0.85 * (1 - Math.cos(a));
    L.hip.rotation.x = R.hip.rotation.x = -a; P.head.rotation.x = 0.18 * k;
  }
  // halfway between two poses: for sitting down and getting up smoothly
  function snapPose(P) {
    const [L, R] = P.legs, [aR, aL] = P.arms, b = P.body;
    return [b.position.x, b.position.y, b.position.z, b.rotation.x, b.rotation.z, L.hip.rotation.x, L.hip.rotation.z, L.knee.rotation.x, R.hip.rotation.x, R.hip.rotation.z, R.knee.rotation.x, aR.rotation.x, aR.rotation.z, aL.rotation.x, aL.rotation.z];
  }
  function blendPose(P, oA, oB, k) {
    k = k * k * (3 - 2 * k);
    pose(P, oA); const a = snapPose(P); pose(P, oB); const b = snapPose(P);
    const v = a.map((x, i) => x + (b[i] - x) * k), [L, R] = P.legs, [aR, aL] = P.arms;
    P.body.position.set(v[0], v[1], v[2]); P.body.rotation.x = v[3]; P.body.rotation.z = v[4];
    L.hip.rotation.x = v[5]; L.hip.rotation.z = v[6]; L.knee.rotation.x = v[7]; R.hip.rotation.x = v[8]; R.hip.rotation.z = v[9]; R.knee.rotation.x = v[10];
    aR.rotation.x = v[11]; aR.rotation.z = v[12]; aL.rotation.x = v[13]; aL.rotation.z = v[14];
  }
  // fading in or out (coming up the steps, going down them): a see-through copy of the shared material while it lasts
  function setOpacity(P, a) {
    const m = P.mesh;
    if (a >= 0.999) {
      if (m.material.userData.fadeCopy) { m.material.dispose(); m.material = P.baseMat; }
      if (P.item) P.item.visible = true; m.castShadow = true; return;
    }
    if (!m.material.userData.fadeCopy) { P.baseMat = m.material; m.material = m.material.clone(); m.material.transparent = true; m.material.userData.fadeCopy = true; }
    m.material.opacity = Math.max(0, a); m.castShadow = a > 0.5;
    if (P.item) P.item.visible = a > 0.6;
  }
  // the regulars: the same few people, every visit. habit is what they do in their seat
  const REGULARS = [
    { reg: 0, habit: 'eat', kind: 'dress', skin: '#e0b48c', hair: '#c9c4bd', bun: true, top: '#6b4a7a', bottom: '#5b5145', shoe: '#3a2a20', hat: null, hatC: '#c8432c', bag: 'shoulder', bagC: '#c9a56b', glasses: true, long: false, h: 0.91, w: 0.98, umb: 0, voice: 1 },
    { reg: 1, habit: 'doze', kind: 'suit', skin: '#d39b70', hair: '#1b1612', top: '#2f3a44', bottom: '#2f3a44', shoe: '#1c1a17', hat: null, hatC: '#c8432c', bag: null, bagC: '#2a2d33', glasses: true, long: false, h: 1.03, w: 1.02, umb: 4, voice: 0.8 },
    { reg: 2, habit: 'window', kind: 'uniform', skin: '#a56b45', hair: '#1d1a19', phones: true, top: '#22262e', bottom: '#22262e', shoe: '#f2ead8', hat: null, hatC: '#c8432c', bag: 'back', bagC: '#3f6a57', glasses: false, long: true, h: 0.97, w: 0.94, umb: 1, voice: 1.2 },
    { reg: 3, habit: 'read', kind: 'jacket', skin: '#f1caa5', hair: '#3b2c20', top: '#c9a56b', bottom: '#4d7c8a', shoe: '#6b4a3a', hat: 'beanie', hatC: '#e9b23a', bag: 'back', bagC: '#5b4636', glasses: false, long: true, h: 1.0, w: 0.95, umb: 3, voice: 1.1 },
    { reg: 4, habit: 'window', kid: true, kind: 'casual', skin: '#c48a5f', hair: '#1b1612', top: '#f2ead8', bottom: '#2b4f8e', shoe: '#f2ead8', hat: 'cap', hatC: '#f0c22c', bag: 'back', bagC: '#c8432c', glasses: false, long: false, h: 0.72, w: 0.8, umb: 2, voice: 1.5 }
  ];
  window.AdityaPeople = { ME, REGULARS, make: makePerson, makeCat, pose, bow, blendPose, setOpacity, randomLook, Batch, season: '' };

  /* ---------- the lines people say: per station, in English, Japanese and Hindi ---------- */
  // each chat is a list of [speaker 0|1, language, words, English if the words aren't English]
  const CHATS = [
    [ // Departure: a hill-town station
      [[0, 'ja', 'いい天気ですね。', 'Lovely weather, isn\'t it?'], [1, 'ja', '本当に。山がきれいに見えます。', 'Really. You can see the hills so clearly.'], [0, 'en', 'Perfect day for a train ride.']],
      [[0, 'en', 'Is this the train to the city?'], [1, 'en', 'Two stops. Sit on the left for the view.'], [0, 'ja', 'ありがとうございます！', 'Thank you so much!']],
      [[0, 'ja', 'あの猫、また寝てる。', 'That cat is asleep again.'], [1, 'ja', '駅長さんより偉いかもね。', 'Maybe it outranks the stationmaster.']],
      [[0, 'en', 'Did you hear? The train runs on scroll power.'], [1, 'en', 'So if nobody scrolls, we just… wait?'], [0, 'en', 'Pretty much.']],
      [[0, 'ja', 'お茶、買ってこようかな。', 'Maybe I\'ll grab some tea.'], [1, 'ja', '温かいのにしなよ。', 'Get a warm one.']]
    ],
    [ // Origins: a campus town, a chai stall
      [[0, 'hi', 'भैया, एक कटिंग चाय देना।', 'Brother, one half-cup of chai please.'], [1, 'hi', 'अभी लो, गरमा-गरम!', 'Here you go, piping hot!']],
      [[0, 'en', 'How did the exam go?'], [1, 'hi', 'पूछो मत यार। फिज़िक्स ने रुला दिया।', 'Don\'t ask, man. Physics made me cry.'], [0, 'en', 'Same. Chai?']],
      [[0, 'hi', 'ट्रेन फिर लेट है क्या?', 'Is the train late again?'], [1, 'hi', 'बस दो मिनट, बोर्ड पर लिखा है।', 'Just two minutes, it says on the board.']],
      [[0, 'en', 'Remember the hostel Maggi at 2 a.m.?'], [1, 'en', 'Best meal of my life, honestly.']],
      [[0, 'hi', 'घड़ी देखो, क्लास छूट जाएगी!', 'Look at the clock, we\'ll miss class!'], [1, 'en', 'Relax, the professor is on this train too.']]
    ],
    [ // Day job: the city
      [[0, 'en', 'Standup moved to ten again.'], [1, 'en', 'Then I\'m getting a coffee first.']],
      [[0, 'en', 'Did your deploy go out?'], [1, 'en', 'It did. Then it came back.'], [0, 'en', 'Classic Friday.']],
      [[0, 'ja', 'お疲れさまです。', 'Thanks for your hard work today.'], [1, 'ja', 'お疲れさまです！また明日。', 'You too! See you tomorrow.']],
      [[0, 'hi', 'आज मीटिंग्स बहुत थीं।', 'Too many meetings today.'], [1, 'hi', 'कल कम होंगी, उम्मीद है।', 'Hopefully fewer tomorrow.']],
      [[0, 'en', 'Our agent reviewed four hundred loans overnight.'], [1, 'en', 'And somebody still checks every single one?'], [0, 'en', 'Of course. A human makes the call.']]
    ],
    [ // Workshop: evening, the black hole in the sky
      [[0, 'en', 'Is that a black hole up there?'], [1, 'en', 'Don\'t stare. It bends the timetable.']],
      [[0, 'ja', 'そば、うまいね。', 'This soba is good.'], [1, 'ja', '仕事の後はこれに限る。', 'Nothing beats it after work.']],
      [[0, 'en', 'I found the bug.'], [1, 'en', 'Where was it?'], [0, 'en', 'Between the keyboard and the chair.']],
      [[0, 'en', 'What are you building this weekend?'], [1, 'en', 'A photo editor. Again.'], [0, 'en', 'Third time\'s the charm.']],
      [[0, 'hi', 'यह प्रोजेक्ट कब ख़त्म होगा?', 'When will this project be done?'], [1, 'hi', 'बस एक फ़ीचर और।', 'Just one more feature.']]
    ],
    [ // Writing: the sea and the lighthouse
      [[0, 'en', 'I\'m posting a letter to myself, ten years from now.'], [1, 'en', 'What does it say?'], [0, 'en', 'Mostly: drink more water.']],
      [[0, 'ja', '海の匂いがする。', 'I can smell the sea.'], [1, 'ja', '詩が書けそうだね。', 'Feels like I could write a poem.']],
      [[0, 'en', 'Who left the books on this shelf?'], [1, 'en', 'Take one, leave one. Station rules.']],
      [[0, 'hi', 'लाइटहाउस कितना सुंदर लग रहा है।', 'The lighthouse looks so beautiful.'], [1, 'hi', 'शाम को और भी अच्छा लगता है।', 'It\'s even better in the evening.']],
      [[0, 'en', 'Is the seagull reading over your shoulder?'], [1, 'en', 'It\'s my editor.']]
    ],
    [ // Detours: Fuji and the sakura
      [[0, 'ja', '富士山、見えた！', 'I can see Mount Fuji!'], [1, 'en', 'Quick, take the photo before the clouds come.']],
      [[0, 'en', 'Did you get the station stamp?'], [1, 'ja', 'はい、三つ目です。', 'Yes, that\'s my third one.']],
      [[0, 'ja', '駅弁、何にする？', 'Which ekiben are you getting?'], [1, 'ja', '鮭のやつ。', 'The salmon one.']],
      [[0, 'hi', 'साकुरा के फूल कितने प्यारे हैं।', 'The sakura blossoms are so lovely.'], [1, 'en', 'They only last a week. Look while you can.']],
      [[0, 'en', 'Excuse me, which platform for Terminus?'], [1, 'ja', 'このホームですよ。', 'It\'s this platform.'], [0, 'ja', 'どうも！', 'Thanks!']]
    ],
    [ // Terminus: the end of the line
      [[0, 'ja', '終点です。お忘れ物のないように。', 'Last stop. Please don\'t leave anything behind.'], [1, 'en', 'Did you get my email address back there?']],
      [[0, 'en', 'End of the line already?'], [1, 'en', 'It loops. You can ride it again.']],
      [[0, 'hi', 'सफ़र बढ़िया था।', 'That was a great ride.'], [1, 'hi', 'फिर मिलेंगे।', 'See you again.']],
      [[0, 'en', 'Say hi to the driver on your way out.'], [1, 'ja', 'ありがとうございました！', 'Thank you very much!']],
      [[0, 'ja', 'また来ようね。', 'Let\'s come again.'], [1, 'ja', '今度は寄り道もしよう。', 'Next time, let\'s take a detour too.']]
    ]
  ];
  // the first chat at Departure is about the weather, so it goes by the weather there is
  const SMALLTALK = {
    wet: [[0, 'ja', 'よく降りますね。', 'It\'s really coming down.'], [1, 'ja', '雨の日の電車もいいものですよ。', 'A train in the rain is nice too.'], [0, 'en', 'True. Listen to it on the roof.']],
    snow: [[0, 'ja', '雪ですね。', 'It\'s snowing.'], [1, 'ja', 'きれいですね。足もとに気をつけて。', 'Beautiful. Mind your step.'], [0, 'en', 'At least the train is warm.']],
    cloud: [[0, 'ja', '今日は曇りですね。', 'Cloudy today.'], [1, 'ja', '写真にはちょうどいい光ですよ。', 'The light is just right for photos.'], [0, 'en', 'Then I brought the right camera.']]
  };
  const SOLO = {
    cat: [['ja', 'ねこちゃん、おいで。', 'Here, kitty.'], ['en', 'Hello, station cat.'], ['hi', 'अरे, बिल्ली रानी!', 'Hey there, little cat!'], ['ja', 'かわいい…', 'So cute…']],
    train: [['ja', '電車が来た！', 'The train is here!'], ['en', 'Here it comes.'], ['hi', 'ट्रेन आ गई!', 'The train is here!'], ['en', 'Right on time.']],
    bell: [['ja', '急いで、出ちゃうよ！', 'Hurry, it\'s leaving!'], ['en', 'That\'s the departure melody. Run!'], ['hi', 'चलो, ट्रेन चलने वाली है!', 'Come on, the train is about to leave!'], ['ja', 'この曲、好きなんだ。', 'I love this tune.']],
    drink: [['en', 'Ahh. Much better.'], ['ja', 'あったかい。', 'Nice and warm.'], ['hi', 'वाह, क्या चाय है!', 'Wow, what a chai!']]
  };
  
  /* ---------- the stations ---------- */
  window.AdityaLife = function (T, o) {
    const { scene, stations, N, reduce, mobile, beside } = o;
    const rand = (() => { let s = 4242; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const std = (c, x = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, flatShading: true }, x));
    const propMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
    const propMatFlat = propMat;
    // static meshes that are direct children of a station and share a material become one mesh (fewer draw calls)
    function mergeByMaterial(g) {
      const by = new Map();
      g.children.slice().forEach(m => { if (m.isMesh && !m.isSkinnedMesh && !m.userData.keep) { if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m); } });
      const v = new T.Vector3(), n = new T.Vector3(), m3 = new T.Matrix3();
      by.forEach((list, mat) => {
        if (list.length < 2) return;
        const pos = [], nor = [], uv = [];
        list.forEach(m => {
          m.updateMatrix(); m3.getNormalMatrix(m.matrix);
          const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = geo.attributes.position, Nn = geo.attributes.normal, U = geo.attributes.uv;
          for (let k = 0; k < P.count; k++) {
            v.fromBufferAttribute(P, k).applyMatrix4(m.matrix); pos.push(v.x, v.y, v.z);
            n.fromBufferAttribute(Nn, k).applyMatrix3(m3).normalize(); nor.push(n.x, n.y, n.z);
            if (U) uv.push(U.getX(k), U.getY(k)); else uv.push(0, 0);
          }
          g.remove(m); m.geometry.dispose(); if (geo !== m.geometry) geo.dispose();
        });
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        geo.computeBoundingSphere();
        g.add(new T.Mesh(geo, mat));
      });
    }
    const glowMats = [];                    // vending machines, lamps: brighter as the light goes
    const lanternMat = new T.MeshStandardMaterial({ color: '#fbe9c4', emissive: '#ffb45a', emissiveIntensity: 0.6, roughness: 0.85 }); glowMats.push([lanternMat, 0.4, 1.6]);
    const H = 0.9;                          // the platform's top
    const SC = 0.78, TRAINZ = -0.55;        // TRAINZ: just inside a stopped car, hidden by its body. People and furniture are built in metres; the world is a little smaller
    const ZB = -8.7, EDGE = -1.95;          // the back fence and the yellow line (station-local z); the platform's edge is at -1.6

    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); draw(g, w, h);
      const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
    }
    const JP = '"Zen Kaku Gothic New", sans-serif', DEV = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", sans-serif';
    function signTex(lines, bg, fg, w = 512, h = 160) {
      const draw = (g) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        lines.forEach(([txt, size, y, font]) => { g.font = `700 ${size}px ${font || JP}`; g.fillText(txt, w / 2, y); });
      };
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
      const t = new T.CanvasTexture(c); t.anisotropy = 4;
      if (document.fonts) document.fonts.ready.then(() => { draw(c.getContext('2d')); t.needsUpdate = true; });
      return t;
    }
    const vendTex = (body, accent) => canvasTex(128, 256, (g) => {
      g.fillStyle = body; g.fillRect(0, 0, 128, 256);
      g.fillStyle = accent; g.fillRect(0, 0, 128, 22);
      g.fillStyle = '#1d2a33'; g.fillRect(10, 30, 108, 130);
      const can = ['#c8432c', '#2b4f8e', '#e9b23a', '#3f6a57', '#f2ead8', '#7a2a22', '#4d7c8a', '#d98b6a', '#1c1a17', '#f0b8a8'];
      for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
        g.fillStyle = can[(r * 6 + k * 3 + r) % can.length]; g.fillRect(16 + k * 17, 38 + r * 31, 11, 20);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(17 + k * 17, 40 + r * 31, 2, 16);
        g.fillStyle = r % 2 ? '#ff4a3a' : '#5ab4ff'; g.fillRect(16 + k * 17, 60 + r * 31, 11, 3);
      }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(10, 30, 30, 130);
      g.fillStyle = '#2a2d33'; g.fillRect(84, 170, 30, 34); g.fillStyle = '#ff9b30'; g.fillRect(88, 176, 22, 8);
      g.fillStyle = '#2a2d33'; g.fillRect(14, 214, 100, 28); g.fillStyle = '#11161a'; g.fillRect(18, 218, 92, 20);
    });
    const vendMats = [['#f2f0ea', '#c8432c'], ['#c8432c', '#f2ead8'], ['#2b4f8e', '#e9b23a'], ['#3f6a57', '#f2ead8']].map(([b, a]) => {
      const t = vendTex(b, a), m = new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.5 }); glowMats.push([m, 0.25, 0.9]); return m;
    });
    let clockHands = [0, 0, 0];                // hours, minutes, seconds, as turns
    // whose time it is: the visitor's city under the hands, on two lines or smaller letters when it is long
    const clockName = g => {
      const words = (o.clock.where() || '').toUpperCase().split(/[\s-]+/), room = [104, 84], font = n => { g.font = `700 ${n}px "IBM Plex Sans", sans-serif`; };
      if (!words[0]) return;
      let lines = [words.join(' ')], n = 21; font(n);
      if (words.length > 1 && g.measureText(lines[0]).width > room[0]) { let k = 1, best = 1e9; for (let i = 1; i < words.length; i++) { const w = Math.max(g.measureText(words.slice(0, i).join(' ')).width, g.measureText(words.slice(i).join(' ')).width * 1.2); if (w < best) { best = w; k = i; } } lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')]; }
      while (n > 11 && lines.some((l, i) => g.measureText(l).width > room[i])) font(--n);
      lines.forEach((l, i) => g.fillText(l, 128, (lines.length > 1 ? 168 : 176) + i * (n + 1), room[i] + 4));
    };
    const drawClock = (g) => {
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = '#fbf8f0'; g.beginPath(); g.arc(128, 128, 124, 0, TAU); g.fill();
      g.strokeStyle = '#1c1a17'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 119, 0, TAU); g.stroke();
      for (let k = 0; k < 60; k++) {
        const a = k / 60 * TAU, big = k % 5 === 0, r0 = big ? 92 : 102;
        g.lineWidth = big ? 8 : 3; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); g.stroke();
      }
      g.fillStyle = '#1c1a17'; g.textAlign = 'center'; clockName(g);
      const hand = (turn, len, w, c) => { const a = turn * TAU - Math.PI / 2; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128 - Math.cos(a) * 14, 128 - Math.sin(a) * 14); g.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len); g.stroke(); };
      hand(clockHands[0], 58, 11, '#1c1a17'); hand(clockHands[1], 88, 7, '#1c1a17'); hand(clockHands[2], 96, 3, '#c8432c');
      g.fillStyle = '#1c1a17'; g.beginPath(); g.arc(128, 128, 8, 0, TAU); g.fill();
    };
    const clockCanvas = document.createElement('canvas'); clockCanvas.width = clockCanvas.height = 256;
    drawClock(clockCanvas.getContext('2d'));
    const clockTex = new T.CanvasTexture(clockCanvas); clockTex.anisotropy = 4;
    const clockMat = new T.MeshStandardMaterial({ map: clockTex, emissive: '#ffffff', emissiveMap: clockTex, emissiveIntensity: 0.15, roughness: 0.6 });
    glowMats.push([clockMat, 0.12, 0.5]);
    const signMats = {};
    const getSign = (k, lines, bg, fg, w, h) => signMats[k] || (signMats[k] = new T.MeshStandardMaterial({ map: signTex(lines, bg, fg, w, h), roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.12 }));
    // the emissive on signs follows a separate map: give each its own map as emissiveMap
    const finishSign = m => { m.emissiveMap = m.map; glowMats.push([m, 0.1, 0.55]); return m; };

    // the news board on Departure, redrawn only when the words change
    const newsC = document.createElement('canvas'); newsC.width = 1024; newsC.height = 219;
    const newsTex = new T.CanvasTexture(newsC); newsTex.anisotropy = 4;
    const newsMat = new T.MeshStandardMaterial({ map: newsTex, emissiveMap: newsTex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.7 }); glowMats.push([newsMat, 0.55, 0.95]);
    let news = [];
    function drawNews() {
      const g = newsC.getContext('2d'), F = '"DotGothic16", monospace';
      g.fillStyle = '#100d0b'; g.fillRect(0, 0, 1024, 219); g.textBaseline = 'middle';
      const put = (txt, x, y, size, col, max, right) => { g.font = `400 ${size}px ${F}`; g.fillStyle = col; let s = txt; while (s.length > 3 && g.measureText(s).width > max) s = s.slice(0, -2).trimEnd() + '…'; g.textAlign = right ? 'right' : 'left'; g.fillText(s, x, y); };
      put('発車標  Latest departures', 26, 34, 34, '#7fe37a', 900);
      news.slice(0, 2).forEach((r, k) => { put(r.text, 26, 96 + k * 72, 54, '#ff9b30', 972); });
      newsTex.needsUpdate = true;
    }
    drawNews(); if (document.fonts) document.fonts.ready.then(drawNews);

    /* ---------- a station's furniture ---------- */
    const ST = [];
    let lamp = null;                         // puts a pool of light on the platform of the station being built
    function addClock(B, g, x, y, z, size, hang) {     // a double-faced clock, facing the track and the back
      B.add(new T.CylinderGeometry(size * 1.06, size * 1.06, 0.12, 24), '#2f3a37', x, y, z, Math.PI / 2);
      if (hang) B.add(new T.BoxGeometry(0.04, hang, 0.04), '#2f3a37', x, y + size + hang / 2, z);
      for (const side of [1, -1]) { const f = new T.Mesh(new T.CircleGeometry(size, 24), clockMat); f.position.set(x, y, z + side * 0.062); if (side < 0) f.rotation.y = Math.PI; g.add(f); }
    }
    function vending(B, g, x, z, mi, ry = 0) {
      // the body in the batch, the lit front as its own mesh
      const w = 1.0 * SC, h = 1.83 * SC, d = 0.72 * SC;
      B.add(new T.BoxGeometry(w, h, d), '#d9d4c8', x, H + h / 2, z, 0, ry);
      const f = new T.Mesh(new T.PlaneGeometry(w * 0.94, h * 0.94), vendMats[mi % vendMats.length]);
      f.position.set(x + Math.sin(ry) * (d / 2 + 0.005), H + h / 2, z + Math.cos(ry) * (d / 2 + 0.005)); f.rotation.y = ry; g.add(f);
      if (o.glow && lamp) lamp(x, z + 0.9, 1.5, '#cfe4ff', 0.34);
      return { x: x + Math.sin(ry) * (d / 2 + 0.38), z: z + Math.cos(ry) * (d / 2 + 0.38), face: ry + Math.PI, item: 'can', arm: 'reach', sound: 'clunk' };
    }
    function bench(B, x, z, len, kind, ry = 0) {
      // kind: wood (a long slatted bench), steel (with arm rests), seats (moulded single seats)
      const seatY = 0.45 * SC, c = Math.cos(ry), s = Math.sin(ry);
      const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      const put = (geo, col, lx, y, lz, rx = 0) => { const [px, pz] = at(lx, lz); B.add(geo, col, px, y, pz, rx, ry); };
      if (kind === 'seats') {
        const n = Math.max(2, Math.round(len / (0.55 * SC))), cols = ['#c8432c', '#e9b23a', '#2b4f8e', '#3f6a57'];
        put(new T.BoxGeometry(len, 0.06, 0.08), '#59656f', 0, H + seatY - 0.12, -0.05);
        for (const lx of [-len / 2 + 0.1, len / 2 - 0.1]) put(new T.BoxGeometry(0.06, seatY, 0.06), '#59656f', lx, H + seatY / 2 - 0.06, -0.05);
        for (let k = 0; k < n; k++) { const lx = -len / 2 + (k + 0.5) * len / n; put(new T.BoxGeometry(len / n - 0.04, 0.05, 0.4 * SC), cols[k % 4], lx, H + seatY, 0); put(new T.BoxGeometry(len / n - 0.04, 0.32 * SC, 0.05), cols[k % 4], lx, H + seatY + 0.13, -0.15 * SC, -0.12); }
      } else {
        const col = kind === 'steel' ? '#8a9aa4' : '#9a6a44', leg = kind === 'steel' ? '#4a5560' : '#4a3426';
        for (let k = 0; k < 3; k++) put(new T.BoxGeometry(len, 0.035, 0.12 * SC), col, 0, H + seatY, -0.14 * SC + k * 0.14 * SC);
        for (let k = 0; k < 2; k++) put(new T.BoxGeometry(len, 0.1 * SC, 0.03), col, 0, H + seatY + 0.18 + k * 0.12, -0.22 * SC, -0.15);
        for (const lx of [-len / 2 + 0.12, len / 2 - 0.12]) { put(new T.BoxGeometry(0.05, seatY, 0.34 * SC), leg, lx, H + seatY / 2, 0); if (kind === 'steel') put(new T.BoxGeometry(0.05, 0.05, 0.3 * SC), leg, lx, H + seatY + 0.12, 0); }
      }
      const seats = [], n = Math.max(2, Math.floor(len / (0.55 * SC)));
      for (let k = 0; k < n; k++) { const lx = -len / 2 + (k + 0.5) * len / n; const [px, pz] = at(lx, 0.02); seats.push({ x: px, z: pz, face: ry, y: H + seatY + 0.03, taken: null }); }
      return seats;
    }
    function bins(B, x, z) {
      ['#2b4f8e', '#3f6a57', '#e9b23a'].forEach((c, k) => {
        B.add(new T.BoxGeometry(0.34 * SC, 0.85 * SC, 0.34 * SC), '#d9d4c8', x + (k - 1) * 0.26, H + 0.27, z);
        B.add(new T.BoxGeometry(0.3 * SC, 0.05, 0.3 * SC), c, x + (k - 1) * 0.26, H + 0.56, z);
      });
    }
    function plant(B, x, z, big) {
      B.add(new T.CylinderGeometry(0.17, 0.13, 0.3, 8), '#b5604a', x, H + 0.15, z);
      B.add(new T.IcosahedronGeometry(big ? 0.38 : 0.26, 0), big ? '#f4b6c6' : '#5e8a4a', x, H + (big ? 0.75 : 0.45), z, 0, 0, 0, 1, big ? 1.1 : 1.2, 1);
      if (big) B.add(new T.CylinderGeometry(0.03, 0.04, 0.4, 5), '#6b4a3a', x, H + 0.45, z);
    }
    function stall(B0, g, x, z, kind) {
      const k7 = 0.7, B = { add: (geo, col, px, py, pz, rx = 0, ry = 0, rz = 0) => B0.add(geo, col, x + (px - x) * k7, H + (py - H) * k7, z + (pz - z) * k7, rx, ry, rz, k7, k7, k7) };
      // a small stand facing the track: chai, soba, kiosk, ekiben, stamp desk, post box, library
      const top = { chai: '#2b6fa8', soba: '#7a2a22', kiosk: '#e9b23a', ekiben: '#3f6a57', stamp: '#c8432c', library: '#8a5a3a' }[kind] || '#8a5a3a';
      const w = kind === 'stamp' ? 0.9 : 1.6;
      if (kind === 'post') {                       // a red Japanese post box
        B.add(new T.CylinderGeometry(0.2, 0.2, 0.8, 12), '#c8432c', x, H + 0.55, z);
        B.add(new T.CylinderGeometry(0.22, 0.2, 0.08, 12), '#a8341f', x, H + 0.99, z);
        B.add(new T.BoxGeometry(0.2, 0.025, 0.05), '#1c1a17', x, H + 0.8, z + 0.19);
        B.add(new T.CylinderGeometry(0.1, 0.12, 0.15, 8), '#4a4a4a', x, H + 0.08, z);
        return { x, z: z + 0.45, face: Math.PI, item: null, arm: 'post', sound: 'post' };
      }
      if (kind === 'library') {                    // a shelf of books to borrow
        B.add(new T.BoxGeometry(1.1, 1.05, 0.32), '#8a5a38', x, H + 0.53, z);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) B.add(new T.BoxGeometry(0.08, 0.22 + (k % 3) * 0.03, 0.22), TOPS[(r * 5 + k * 3) % TOPS.length], x - 0.45 + k * 0.11, H + 0.18 + r * 0.33 + (k % 3) * 0.015, z + 0.04);
        return { x, z: z + 0.5, face: Math.PI, item: 'book', arm: 'hold', sound: null };
      }
      B.add(new T.BoxGeometry(w, 0.95, 0.6), kind === 'chai' ? '#e9e2cf' : '#d9cdb4', x, H + 0.48, z);
      B.add(new T.BoxGeometry(w + 0.1, 0.05, 0.7), top, x, H + 0.98, z);
      if (kind !== 'stamp') {
        for (const sx of [-1, 1]) B.add(new T.BoxGeometry(0.05, 0.9, 0.05), '#4a3426', x + sx * (w / 2), H + 1.43, z - 0.25);
        B.add(new T.BoxGeometry(w + 0.3, 0.06, 0.95), top, x, H + 1.9, z + 0.05, 0.15);
        // noren / awning stripes
        for (let k = 0; k < 5; k++) B.add(new T.BoxGeometry((w + 0.3) / 5 - 0.03, 0.22, 0.02), k % 2 ? '#f2ead8' : top, x - (w + 0.3) / 2 + (k + 0.5) * (w + 0.3) / 5, H + 1.74, z + 0.5);
      }
      if (kind === 'chai') {                        // the kettle, the glasses, a stove
        B.add(new T.CylinderGeometry(0.13, 0.15, 0.22, 10), '#c9ccce', x - 0.45, H + 1.12, z);
        B.add(new T.CylinderGeometry(0.03, 0.02, 0.16, 6), '#c9ccce', x - 0.3, H + 1.16, z, 0, 0, -1.0);
        for (let k = 0; k < 6; k++) B.add(new T.CylinderGeometry(0.03, 0.025, 0.07, 6), '#e8c58a', x + 0.05 + k * 0.08, H + 1.04, z + 0.12);
        B.add(new T.CylinderGeometry(0.18, 0.18, 0.04, 10), '#2a2d33', x - 0.45, H + 1.0, z);
      } else if (kind === 'soba') {
        for (let k = 0; k < 3; k++) B.add(new T.CylinderGeometry(0.09, 0.06, 0.07, 10), '#7a2a22', x - 0.4 + k * 0.4, H + 1.04, z + 0.15);
        B.add(new T.BoxGeometry(w, 0.04, 0.25), '#c9a56b', x, H + 0.97, z + 0.4);
      } else if (kind === 'kiosk') {
        for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) B.add(new T.BoxGeometry(0.17, 0.22, 0.02), TOPS[(r * 7 + k * 2) % TOPS.length], x - 0.6 + k * 0.2, H + 0.4 + r * 0.26, z + 0.31, -0.2);
        B.add(new T.BoxGeometry(0.5, 0.25, 0.3), '#2b4f8e', x + 0.5, H + 1.13, z);
      } else if (kind === 'ekiben') {
        for (let k = 0; k < 6; k++) B.add(new T.BoxGeometry(0.2, 0.06, 0.15), k % 2 ? '#c8432c' : '#1c1a17', x - 0.55 + k * 0.22, H + 1.03, z + 0.1);
      } else if (kind === 'stamp') {
        B.add(new T.BoxGeometry(0.22, 0.12, 0.22), '#c8432c', x - 0.15, H + 1.05, z);
        B.add(new T.BoxGeometry(0.28, 0.01, 0.2), '#f6f1e6', x + 0.2, H + 1.0, z + 0.05);
      }
      const label = { chai: [['चाय', 64, 62, DEV], ['CHAI · ₹10', 38, 126]], soba: [['立ちそば', 70, 62], ['SOBA NOODLES', 36, 126]], kiosk: [['売店', 72, 62], ['SHOP', 40, 126]], ekiben: [['駅弁', 72, 62], ['EKIBEN', 40, 126]], stamp: [['記念スタンプ', 56, 62], ['STATION STAMP', 32, 126]] }[kind];
      if (label) {
        const m = finishSign(getSign('st-' + kind, label, top, '#fbf8f0'));
        const sg = new T.Mesh(new T.PlaneGeometry(1.2, 0.38), m);
        sg.scale.setScalar(k7); sg.position.set(x, kind === 'stamp' ? H + 1.45 * k7 : H + 2.15 * k7, z + (kind === 'stamp' ? 0.1 : 0.55) * k7); g.add(sg);
        if (kind === 'stamp') { B.add(new T.BoxGeometry(0.04, 0.6, 0.04), '#4a3426', x - 0.5, H + 1.3, z + 0.08); B.add(new T.BoxGeometry(0.04, 0.6, 0.04), '#4a3426', x + 0.5, H + 1.3, z + 0.08); }
      }
      const item = { chai: 'cup', soba: 'cup', kiosk: 'book', ekiben: 'case', stamp: null }[kind];
      if (o.glow && lamp) lamp(x, z + 0.7, 1.9, '#ffb45a', 0.42);
      return { x, z: z + 0.65, face: Math.PI, item: item === 'case' ? null : item, arm: 'reach', sound: kind === 'chai' || kind === 'soba' ? null : 'clunk' };
    }

    const STYLE = [
      { people: ['casual', 'casual', 'jacket', 'dress', 'uniform'], cat: ['#e9a65a', '#f6f1e6'] },
      { people: ['kurta', 'casual', 'casual', 'uniform', 'dress', 'jacket'], cat: ['#d7843b', '#f0c48a'] },
      { people: ['suit', 'suit', 'jacket', 'casual', 'dress'], cat: ['#3b3530', '#3b3530'] },
      { people: ['casual', 'jacket', 'casual', 'suit'], cat: ['#8a8580', '#c9c4bd'] },
      { people: ['casual', 'dress', 'casual', 'jacket'], cat: ['#f6f1e6', '#f6f1e6'] },
      { people: ['casual', 'casual', 'dress', 'jacket', 'kurta'], cat: ['#5a4232', '#e9a65a'] },
      { people: ['casual', 'suit', 'kurta', 'dress', 'jacket'], cat: ['#1c1a17', '#f6f1e6'] }
    ];

    function buildStation(info, i) {
      const { x, z, a, len } = info, f = len / 15;
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = a; scene.add(g);
      const B = Batch(T), uses = [], seats = [], props = [];
      lamp = (lx, lz, r, col, k) => { const c = Math.cos(a), s = Math.sin(a); o.glow.pool(x + lx * c + lz * s, H + 0.03, z - lx * s + lz * c, r, col, k); };
      // a wider platform at the back, a fence with a way out, boarding marks at the doors
      B.add(new T.BoxGeometry(len, 0.9, 4.1), '#d2c9b6', 0, 0.45, -6.65);
      for (let k = -len / 2 + 1; k < len / 2; k += 2) B.add(new T.BoxGeometry(0.02, 0.006, 4.1), '#c4baa6', k, H + 0.003, -6.65);
      const gateX = -len * 0.38;
      for (let k = -len / 2 + 0.2; k <= len / 2 - 0.2; k += 0.9) if (Math.abs(k - gateX) > 0.8) B.add(new T.BoxGeometry(0.06, 0.75, 0.06), '#f2ead8', k, H + 0.37, ZB);
      for (const [x0, x1] of [[-len / 2, gateX - 0.7], [gateX + 0.7, len / 2]]) for (const y of [0.35, 0.72]) B.add(new T.BoxGeometry(x1 - x0, 0.05, 0.04), '#f2ead8', (x0 + x1) / 2, H + y, ZB);
      // steps down at the gate, and the exit sign above it
      for (let k = 0; k < 4; k++) B.add(new T.BoxGeometry(1.3, 0.22, 0.35), '#c4baa6', gateX, 0.11 + k * 0.22 - 0.0, ZB - 1.4 + k * 0.35);
      const exit = new T.Mesh(new T.PlaneGeometry(1.1, 0.34), finishSign(getSign('exit', [['出口', 70, 56], ['EXIT · निकास', 38, 124, `${JP}, ${DEV}`]], '#f0c22c', '#1c1a17')));
      exit.position.set(gateX, H + 2.3, ZB + 0.05); g.add(exit);
      B.add(new T.BoxGeometry(0.05, 1.8, 0.05), '#3c4c46', gateX - 0.6, H + 1.4, ZB); B.add(new T.BoxGeometry(0.05, 1.8, 0.05), '#3c4c46', gateX + 0.6, H + 1.4, ZB);
      const doors = [-1.6, -4.3, -6.9, -9.9].filter(dx => dx > -len / 2 + 0.5);
      doors.forEach(dx => { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.add(new T.BoxGeometry(0.26, 0.01, 0.05), i === 2 ? '#3f9a62' : '#e9c43a', dx + s * 0.32, H + 0.015, -2.15 - k * 0.14); });
      // the stuff, by station
      const P = (k) => k * f;
      if (i === 0) {          // a hill-town station: a long wooden bench, two vending machines, bins, plants
        seats.push(...bench(B, P(-1.6), -8.0, 2.2, 'wood'));
        uses.push(vending(B, g, P(1.2), -8.25, 0), vending(B, g, P(2.0), -8.25, 1));
        bins(B, P(3.2), -8.3); plant(B, P(4.6), -8.25); plant(B, P(-3.6), -8.25); plant(B, P(5.4), -8.25);
        addClock(B, g, P(-0.4), 3.3, -3.2, 0.36, 0.42);
        // under the canopy hangs a board with what's new: the newest post and the latest project (board.js sends the words)
        const nb = new T.Mesh(new T.PlaneGeometry(2.9, 0.62), newsMat); nb.position.set(P(-2.4), 3.38, -3.25); g.add(nb);
        B.add(new T.BoxGeometry(3, 0.72, 0.1), '#1c1a17', P(-2.4), 3.38, -3.31);
      } else if (i === 1) {   // a campus town in India: a chai stall, steel benches, a big clock on a post, a water tap
        uses.push(stall(B, g, P(1.6), -8.1, 'chai'));
        seats.push(...bench(B, P(-1.8), -8.0, 2.0, 'steel'), ...bench(B, P(4.4), -8.0, 1.6, 'steel'));
        B.add(new T.BoxGeometry(0.12, 2.6, 0.12), '#3c4c46', P(-4.2), H + 1.3, -6.8);
        addClock(B, g, P(-4.2), H + 2.75, -6.8, 0.5, 0);
        B.add(new T.BoxGeometry(0.45, 0.6, 0.35), '#9fb3bd', P(-3.2), H + 0.3, -8.255); B.add(new T.BoxGeometry(0.08, 0.05, 0.1), '#c9ccce', P(-3.2), H + 0.5, -8.1);
        const tap = new T.Mesh(new T.PlaneGeometry(0.62, 0.22), finishSign(getSign('water', [['पीने का पानी', 50, 52, DEV], ['DRINKING WATER', 30, 112]], '#2b6fa8', '#fbf8f0', 512, 150))); tap.position.set(P(-3.2), H + 0.85, -8.12); g.add(tap);
        uses.push({ x: P(-3.2), z: -7.7, face: Math.PI, item: 'cup', arm: 'reach', sound: null });
      } else if (i === 2) {   // the city: single seats, a kiosk, three vending machines, a departure board
        seats.push(...bench(B, P(-1.8), -5.4, 2.0, 'seats'), ...bench(B, P(5.0), -5.4, 1.4, 'seats'));
        uses.push(stall(B, g, P(-4.6) + 0.1, -8.1, 'kiosk'));
        uses.push(vending(B, g, P(1.0), -8.25, 2), vending(B, g, P(1.75), -8.25, 0), vending(B, g, P(2.5), -8.25, 3));
        bins(B, P(3.6), -8.3);
        const board = new T.Mesh(new T.PlaneGeometry(2.2, 0.5), finishSign(getSign('board', [['普通  アディティヤ線  終点ゆき', 36, 40], ['LOCAL  for TERMINUS   ·   on time', 30, 100]], '#16110d', '#ff9b30', 768, 140)));
        board.position.set(P(-0.6), 3.45, -3.25); g.add(board);
        B.add(new T.BoxGeometry(2.3, 0.6, 0.1), '#1c1a17', P(-0.6), 3.45, -3.31);
        addClock(B, g, P(1.2), 3.35, -3.2, 0.3, 0.4);
      } else if (i === 3) {   // the evening workshop: a standing soba counter, lanterns, a bench
        uses.push(stall(B, g, P(1.6), -8.1, 'soba'));
        seats.push(...bench(B, P(-1.8), -8.0, 2.0, 'wood'));
        uses.push(vending(B, g, P(4.0), -8.25, 3));
        plant(B, P(-3.8), -8.25);
        for (let k = 0; k < 6; k++) {
          const lx = P(-3) + k * 1.2 * f, lm = lanternMat;
          const lan = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.28, 10), lm); lan.position.set(lx, 3.25, -3.4); g.add(lan);
        }
        addClock(B, g, P(-0.4), 3.4, -3.0, 0.32, 0.3);
      } else if (i === 4) {   // by the sea: a post box, a little library, benches
        uses.push(stall(B, g, P(1.2), -8.1, 'post'), stall(B, g, P(2.6), -8.35, 'library'));
        seats.push(...bench(B, P(-1.8), -8.0, 2.0, 'wood'), ...bench(B, P(4.6), -8.0, 1.6, 'wood'));
        uses.push(vending(B, g, P(-3.6), -8.25, 2));
        addClock(B, g, P(-0.4), 3.3, -3.2, 0.34, 0.42);
      } else if (i === 5) {   // Fuji and sakura: an ekiben stand, a station stamp desk, a sakura in a pot
        uses.push(stall(B, g, P(1.4), -8.1, 'ekiben'), stall(B, g, P(-4.0), -8.1, 'stamp'));
        seats.push(...bench(B, P(-1.6), -8.0, 2.0, 'wood'));
        plant(B, P(3.4), -8.25, true); plant(B, P(4.6), -8.25, true);
        uses.push(vending(B, g, P(5.6), -8.25, 1));
        addClock(B, g, P(-0.4), 3.3, -3.2, 0.34, 0.42);
      } else {                // the terminus: a bigger station with a bit of everything
        uses.push(vending(B, g, P(0.4), -8.25, 0), vending(B, g, P(1.15), -8.25, 1), vending(B, g, P(1.9), -8.25, 2));
        uses.push(stall(B, g, P(-1.6), -8.1, 'kiosk'), stall(B, g, P(5.0), -8.1, 'chai'));
        seats.push(...bench(B, P(3.2), -8.0, 2.0, 'seats'), ...bench(B, P(-6.8) + 0.3, -8.0, 1.8, 'wood'));
        bins(B, P(2.6), -8.3); plant(B, P(6.4), -8.25, true);
        addClock(B, g, P(0.2), 3.35, -3.2, 0.42, 0.4);
      }

      /* signals: a home signal before the platform, a starter past the train's nose, and a white starter indicator on the platform */
      const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
      // it stands beside the rails, on the driver's left, clear of the train, wherever the line has bent to by then
      const sig = (ds, lamps) => {
        const w = beside(i, ds, -2.5), dx = w.x - info.x, dz = w.z - info.z, ca = Math.cos(info.a), sa = Math.sin(info.a), lx = dx * ca - dz * sa, lz = dx * sa + dz * ca, y0 = w.y;
        // the mast, head and hoods go in the station's batch; only the lit lamp is its own mesh, moved to whichever lamp is lit
        B.add(new T.CylinderGeometry(0.07, 0.09, 4.8, 8), '#9aa3a8', lx, 2.4 + y0, lz); B.add(new T.BoxGeometry(0.5, 0.36, 0.5), '#8d8a84', lx, y0 + 0.02, lz);
        const head = new T.Group(); head.position.set(lx, 4.2 + y0, lz); head.rotation.y = -Math.PI / 2 + 0.5 + w.yaw - info.a; head.updateMatrix(); g.add(head);   // facing the train, turned a little toward the viewer
        const part = (geo, col, x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, 0, 0)), _s.set(sx, sy, sz)); B.addM(geo, col, _m.premultiply(head.matrix)); };
        const hgt = lamps.length * 0.36 + 0.14, ys = lamps.map((c, k) => hgt / 2 - 0.25 - k * 0.36);
        part(new T.BoxGeometry(0.5, hgt, 0.08), '#1c1a17', 0, 0, 0);
        part(new T.CylinderGeometry(0.42, 0.42, 0.03, 20), '#1c1a17', 0, 0, -0.05, Math.PI / 2, 0.9, 1, hgt / 0.84);
        ys.forEach(y => { part(new T.CylinderGeometry(0.12, 0.12, 0.06, 14), '#2a2826', 0, y, 0.06, Math.PI / 2); part(new T.CylinderGeometry(0.15, 0.15, 0.16, 12, 1, false, -Math.PI / 2, Math.PI), '#1c1a17', 0, y, 0.13, Math.PI / 2); });
        const litM = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 2.2, roughness: 0.3 });
        const lit = new T.Mesh(new T.CylinderGeometry(0.125, 0.125, 0.07, 14), litM); lit.rotation.x = Math.PI / 2; lit.userData.keep = true; head.add(lit);
        return { lit, ys, aspect: '', col: lamps };
      };
      const homeX = [-26, -26, -21, -21, -26, -26, -26][i] || -26;             // nearer in where the bridge and the tunnel end
      const home = sig(homeX, ['#ffb020', '#2cff8a', '#ffb020', '#ff2a1a']);    // top to bottom: yellow, green, yellow, red
      const start = sig(len / 2 + 1.8, ['#2cff8a', '#ffb020', '#ff2a1a']);    // green, yellow, red
      // the starter indicator: a white light on the platform end that comes on when the starter clears
      const indM = new T.MeshBasicMaterial({ color: '#ffffff' });
      B.add(new T.BoxGeometry(0.06, 1.6, 0.06), '#3c4c46', len / 2 - 0.4, H + 0.8, -2.5);
      B.add(new T.BoxGeometry(0.34, 0.34, 0.12), '#1c1a17', len / 2 - 0.4, H + 1.7, -2.5);
      B.add(new T.CylinderGeometry(0.12, 0.12, 0.01, 16), '#2a2826', len / 2 - 0.4, H + 1.7, -2.435, Math.PI / 2);
      const ind = new T.Mesh(new T.CircleGeometry(0.11, 16), indM); ind.position.set(len / 2 - 0.4, H + 1.7, -2.425); ind.visible = false; ind.userData.keep = true; g.add(ind);

      /* pigeons and a cat */
      // a pigeon is two merged meshes, wings down and wings up; flying swaps them, so only one is ever drawn
      const pigeons = [];
      const pigeonMesh = (white, up) => {
        const pb = Batch(T), body = white ? '#f1eee8' : '#8d929a', wing = white ? '#dcd8d0' : '#b9bdc2';
        pb.add(new T.SphereGeometry(0.09, 8, 6), body, 0, 0.12, 0, 0, 0, 0, 1, 0.85, 1.45);
        pb.add(new T.SphereGeometry(0.05, 8, 6), white ? '#e6e2da' : '#5e646c', 0, 0.2, 0.11);
        pb.add(new T.ConeGeometry(0.015, 0.04, 4), '#e9b23a', 0, 0.195, 0.16, Math.PI / 2);
        pb.add(new T.ConeGeometry(0.05, 0.1, 4), white ? '#cfcac0' : '#6f747b', 0, 0.13, -0.15, -Math.PI / 2 + 0.3);
        for (const sx of [-1, 1]) {
          pb.add(new T.BoxGeometry(0.14, 0.01, 0.11), wing, sx * (up ? 0.1 : 0.085), up ? 0.2 : 0.15, -0.01, 0, 0, sx * (up ? 0.9 : 0.25));
          pb.add(new T.BoxGeometry(0.012, 0.07, 0.012), '#c96a5a', sx * 0.03, 0.035, 0.01);
        }
        return new T.Mesh(pb.geometry(), propMatFlat);
      };
      for (let k = 0; k < (mobile ? 2 : 3); k++) {
        const white = k === 2 && i === 4, pg = new T.Group(), down = pigeonMesh(white, false), up = pigeonMesh(white, true);
        up.visible = false; pg.add(down, up);
        const px = (rand() - 0.5) * len * 0.8, pz = -2.6 - rand() * 5;
        pg.position.set(px, H, pz); pg.rotation.y = rand() * TAU; g.add(pg);
        pigeons.push({ g: pg, down, up, home: new T.Vector3(px, H, pz), state: 'peck', t: rand() * 5, fly: 0, dir: rand() * TAU });
      }
      const cat = (() => {
        const [c1, c2] = STYLE[i].cat, k = makeCat(T, c1, c2), cg = k.g; cg.scale.setScalar(SC * 1.4);
        const cx = (seats[0] ? seats[0].x + 1.1 : 0), cz = -7.3;
        cg.position.set(cx, H, cz); g.add(cg);
        return Object.assign(k, { state: 'sit', t: 2 + rand() * 4, target: new T.Vector3(cx, H, cz), lie: 0, away: false });
      })();

      // the furniture in one mesh; textured things (vending fronts, signs, clock faces, lanterns) merged by material
      const mesh = new T.Mesh(B.geometry(), propMat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.keep = true; g.add(mesh);
      mergeByMaterial(g);

      const st = {
        i, info, g, len, seats, uses, doors, home, homeX, start, ind, pigeons, cat, gateX, people: [], d: 1e9, startGreen: 0, dwell: 0, opened: false, boarded: false, bell: false,
        homeAspect: '', startAspect: '', pigeonAway: 0, lastArrive: -9, chat: null, chatCool: 3 + rand() * 4, soloCool: 6, nextSpawn: 0
      };
      ST.push(st);
      // people already on the platform when the page opens
      const n = mobile ? 3 : 4 + Math.floor(rand() * 2);
      for (let k = 0; k < n; k++) spawn(st, true);
      return st;
    }

    /* ---------- people at a station ---------- */
    let pid = 0;
    function spawn(st, already, fromDoor, lookIn) {
      const look = lookIn || randomLook(rand, STYLE[st.i].people);
      const P = makePerson(T, look);
      P.root.scale.multiplyScalar(SC);
      const man = { P, id: ++pid, st, state: 'idle', t: 1 + rand() * 3, x: 0, z: -3.5, face: Math.PI, faceT: Math.PI, phase: rand() * 6, walkSpd: (0.9 + rand() * 0.35) * SC * 1.25, target: null, then: null, arm: 'none', seat: null, partner: null, talkT: 0, bubble: null, appear: 1, k: 1, kT: 1, look };
      if (fromDoor !== undefined) {
        // off the train: from inside the car (hidden by its body) through the open door, across the yellow line, onto the platform
        // (from the driver's seat the cars are behind you: they come forward from beside the cab instead)
        man.x = fromDoor; man.z = st.cabSpot ? EDGE - 0.35 : TRAINZ; man.train = !st.cabSpot; man.face = man.faceT = Math.PI;
        walkTo(man, fromDoor + (rand() - 0.5) * 0.3, EDGE - 0.5, () => { man.train = false; walkTo(man, man.x + (rand() - 0.5) * 1.6, -5.6 - rand() * 1.5, () => { man.state = 'idle'; man.t = 0.5 + rand(); }); });
        man.state = 'alight';
      }
      else if (already) { man.x = (rand() - 0.5) * st.len * 0.7; man.z = -5.4 - rand() * 2.3; man.face = man.faceT = rand() * TAU; if (rand() < 0.5) pickSeat(man); }
      else {
        // up the steps from the street, through the gate
        man.x = st.gateX + (rand() - 0.5) * 0.5; man.z = ZB - 2.6; man.offPlat = true; man.appear = 0; man.face = man.faceT = 0;
        walkTo(man, st.gateX, ZB + 0.45, () => { man.offPlat = false; walkTo(man, st.gateX + (rand() - 0.5) * 2, -7.2 - rand() * 0.6, () => decide(man)); });
      }
      P.root.position.set(man.x, H, man.z);
      st.g.add(P.root);
      st.people.push(man);
      return man;
    }
    function despawn(man) {
      const st = man.st;
      if (man.seat) man.seat.taken = null;
      if (man.bubble) killBubble(man);
      st.g.remove(man.P.root);
      man.P.mesh.geometry.dispose();
      st.people.splice(st.people.indexOf(man), 1);
      if (man.look.reg !== undefined && !man.boarded) regOff.push({ look: man.look, at: st.i, t: 14 + rand() * 20 });     // gone home for a while, and back on another platform later
    }
    function regStep(dt, here) {
      for (let k = regOff.length - 1; k >= 0; k--) {
        const r = regOff[k]; if ((r.t -= dt) > 0) continue;
        const st = ST[((here ? here.i : 0) + 1 + Math.floor(rand() * 3)) % N]; regOff.splice(k, 1);
        const m = spawn(st, st.camD > 80, undefined, r.look); m.eager = true;
      }
    }
    // off home: through the gate, down the steps, and away along the street, fading as they go
    function leave(man) {
      walkTo(man, man.st.gateX, ZB + 0.45, () => { man.offPlat = true; walkTo(man, man.st.gateX + (rand() - 0.5) * 0.4, ZB - 1.7, () => { man.fadeOut = true; walkTo(man, man.x + (rand() - 0.5) * 3, ZB - 3.6); }); });
    }
    // someone sitting gets up first (half a second), then goes
    function standThen(man, fn) {
      if (!man.seat) { fn(); return; }
      const y = man.seat.y; man.seat.taken = null; man.seat = null;
      man.state = 'rise'; man.P.hold(null); man.arm = 'none';
      man.trans = { k: 0, sit: false, fx: man.x, fz: man.z, tx: man.x, tz: man.z + 0.4, seatY: y, then: fn };
    }
    function walkTo(man, x, z, then) {
      man.target = { x, z }; man.then = then || null; man.state = 'walk'; man.walkT = 0;
      if (man.seat) { man.seat.taken = null; man.seat = null; }
    }
    function pickSeat(man) {
      const free = man.st.seats.filter(s => !s.taken);
      if (!free.length) return false;
      const s = free[Math.floor(rand() * free.length)];
      s.taken = man; man.seat = s;
      man.x = s.x; man.z = s.z + 0.05; man.face = man.faceT = s.face; man.state = 'sit'; man.t = 6 + rand() * 12;
      man.arm = rand() < 0.3 ? 'phone' : rand() < 0.5 ? 'lap' : 'none';
      if (man.arm === 'phone') man.P.hold('phone'); else man.P.hold(null);
      return true;
    }
    function goSit(man) {
      const free = man.st.seats.filter(s => !s.taken);
      if (!free.length) return false;
      const s = free[Math.floor(rand() * free.length)];
      s.taken = man;
      walkTo(man, s.x, s.z + 0.45, () => {
        man.seat = s; man.faceT = s.face; man.state = 'sit'; man.t = 7 + rand() * 14;
        man.trans = { k: 0, sit: true, fx: man.x, fz: man.z, tx: s.x, tz: s.z + 0.05 };
        man.arm = rand() < 0.35 ? 'phone' : 'lap'; man.P.hold(man.arm === 'phone' ? 'phone' : null);
      });
      man.target.seat = s; s.taken = man;
      return true;
    }
    function decide(man) {
      if (man.me) { meNext(man); return; }
      const st = man.st, r = rand();
      man.arm = 'none'; if (man.P.holding && man.P.holding !== 'can' && man.P.holding !== 'cup') man.P.hold(null);
      if (st.people.length > (mobile ? 3 : 5) && r < 0.4 && !man.eager) { leave(man); return; }
      if (r < 0.28 && goSit(man)) return;
      if (r < 0.48 && st.uses.length) {
        const u = st.uses[Math.floor(rand() * st.uses.length)];
        walkTo(man, u.x + (rand() - 0.5) * 0.15, u.z, () => { man.state = 'use'; man.use = u; man.faceT = u.face; man.t = 2.2; man.arm = u.arm; });
        return;
      }
      if (r < 0.58 && st.cat.state !== 'walk' && !st.cat.away && !raining) {
        walkTo(man, st.cat.g.position.x + 0.45, st.cat.g.position.z + 0.35, () => { man.state = 'cat'; man.t = 4 + rand() * 3; man.faceT = Math.atan2(st.cat.g.position.x - man.x, st.cat.g.position.z - man.z); if (rand() < 0.7) say(man, pickSolo('cat')); });
        return;
      }
      // wander somewhere on the platform and stand a while
      const x = (rand() - 0.5) * (st.len - 2), z = -5.5 - rand() * 2.2;
      walkTo(man, x, z, () => { man.state = 'idle'; man.t = 3 + rand() * 6; man.faceT = rand() < 0.5 ? 0.25 * (rand() - 0.5) : rand() * TAU; if (rand() < 0.3) { man.arm = 'phone'; man.P.hold('phone'); } });
    }
    /* ---------- the small Aditya with a camera ----------
       He keeps a made-up timetable of his own, on Hyderabad time wherever the visitor is: a station for each part of the day. There he walks
       about, finds something to photograph, and takes the picture; main.js then shows one of the site's own photos. */
    const MEDAY = [[0, 3], [90, 6], [345, 5], [510, 1], [570, 2], [1080, 4], [1200, 3]], MEOFF = [[0, 3], [90, 6], [345, 5], [600, 1], [840, 0], [1020, 4], [1200, 3]];   // minutes since midnight, and the station
    const LINES = { hello: [['en', 'Hi, it\'s me. Tap me for a photo.']], frame: [['en', 'Hold still…'], ['ja', 'いい光だ。', 'Nice light.'], ['hi', 'बस एक फ़ोटो।', 'Just one photo.'], ['ja', 'はい、チーズ。', 'Say cheese.']] };
    let me = null, meWait = 0, meHello = false, meAsk = false, meShot = -99, meSeen = 0;
    function meStation() {
      const c = o.clock, m = c.home(), d = new Date(c.ms() + 330 * 60000).getUTCDay(), tab = d === 0 || d === 6 ? MEOFF : MEDAY;
      let st = tab[0][1]; for (const [a, k] of tab) if (m >= a) st = k; return st;
    }
    function meArrive(st, already) {
      me = spawn(st, already, undefined, window.AdityaPeople.ME); me.me = true;
      if (already) { if (me.seat) { me.seat.taken = null; me.seat = null; } me.state = 'idle'; me.t = 1; me.x = st.len * 0.12; me.z = -6.2; me.face = me.faceT = 0.2; me.P.hold(null); }
      me.raise = 0; me.cx = 0; me.nod = 0; me.arm = 'none';
    }
    // where to stand and what to aim at: the train or whoever is looking (toward the track), the view behind, or along the platform
    function meNext(man) {
      const st = man.st, asked = meAsk; meAsk = false;
      const aim = asked || rand() < 0.5 ? (rand() - 0.5) * 0.5 : rand() < 0.5 ? Math.PI + (rand() - 0.5) * 0.6 : (rand() < 0.5 ? 1 : -1) * (Math.PI / 2 + (rand() - 0.5) * 0.4);
      const go = () => { man.state = 'frame'; man.t = 2.1; man.faceT = aim; man.arm = 'camera'; if (asked || rand() < 0.35) say(man, LINES.frame[Math.floor(rand() * LINES.frame.length)]); };
      if (asked && (raining ? man.z > -4.5 : man.z < -5)) { go(); return; }
      walkTo(man, (rand() - 0.45) * st.len * 0.55, raining ? -3.35 - rand() * 0.75 : -6.0 - rand() * 1.7, go);                 // under the canopy when it rains
    }
    function mePose(man, dt, t, walkAmt) {
      const P = man.P, k = Math.min(1, dt * 5);
      if (man.state === 'frame' && man.t < 0) {                 // the picture is taken; then a look at the screen
        man.state = 'check'; man.t = 2.6;
        const seen = man.st === cur;
        if (seen && (man.asked || tNow - meShot > 42) && o.onShot) { meShot = tNow; o.onShot(man.st.i, man.P.root, !!man.asked); }
        else if (seen) shutter(0.35);
        man.asked = false;
      } else if (man.state === 'check' && man.t < 0) { man.state = 'idle'; man.t = 3 + rand() * 6; man.arm = 'none'; }
      const up = man.state === 'frame' && man.t < 1.7 ? 1 : 0, held = man.arm === 'camera' && !walkAmt ? 1 : 0;
      man.raise += (up - man.raise) * k; man.cx += (held - man.cx) * k; man.nod += ((man.state === 'check' ? 0.42 : up ? 0.08 : 0) - man.nod) * k;
      pose(P, { walk: walkAmt, phase: man.phase, arm: 'none', t });
      if (man.cx > 0.01) {                                     // hands come up to the camera, and the camera to the eye
        const [aR, aL] = P.arms, rx = -1.04 - man.raise * 0.46, rz = 0.53 - man.raise * 0.03, c = man.cx;
        aR.rotation.x += (rx - aR.rotation.x) * c; aR.rotation.z += (rz - aR.rotation.z) * c; aL.rotation.x += (rx - aL.rotation.x) * c; aL.rotation.z += (-rz - aL.rotation.z) * c;
      }
      P.cam.position.set(0, 1.08 + man.cx * (0.08 + man.raise * 0.2), 0.17 + man.cx * (0.17 + man.raise * 0.09)); P.cam.rotation.x = -man.cx * (1 - man.raise) * 0.5 + (1 - man.cx) * 0.12;
      P.head.rotation.x = man.nod; P.head.rotation.y = man.state === 'idle' ? Math.sin(t * 0.45 + 1) * 0.5 : 0;
    }
    let tNow = 0, raining = false;

    /* ---------- small reactions: the pointer (or a tap) is a passer-by they notice ---------- */
    const ptr = { x: 0, y: 0, t: -9, tap: false, on: false }, pRay = new T.Raycaster(), pO = new T.Vector3(), pD = new T.Vector3(), pV = new T.Vector3(), pM = new T.Matrix4(), pXY = new T.Vector2();
    // how far to turn the head to look at whoever is watching
    function seeYaw(st, man) { const a = Math.atan2(pO.x - man.x, pO.z - man.z) - man.face; return Math.max(-1.15, Math.min(1.15, Math.atan2(Math.sin(a), Math.cos(a)))); }
    function react(st, dt, t, s) {
      if (!st || s.walking || (!ptr.tap && t - ptr.t > 1.2) || st.camD > 75) return;
      const tap = ptr.tap; ptr.tap = false; ptr.t = Math.max(ptr.t, tap ? t : -9);
      s.camera.updateMatrixWorld(); pRay.setFromCamera(pXY.set(ptr.x, ptr.y), s.camera);
      pM.copy(st.g.matrixWorld).invert(); pO.copy(pRay.ray.origin).applyMatrix4(pM); pD.copy(pRay.ray.direction).transformDirection(pM);
      const off = (x, y, z) => { pV.set(x - pO.x, y - pO.y, z - pO.z); const k = pV.dot(pD); return Math.sqrt(Math.max(0, pV.lengthSq() - k * k)); };       // how close the pointer comes to a spot
      let who = null, wd = tap ? 0.9 : 0.8;
      st.people.forEach(m => { if (m.me || m.train || m.offPlat || m.trans || m.state === 'gone') return; const q = off(m.x, H + 0.95, m.z); if (q < wd) { wd = q; who = m; } });
      if (who) { who.see = Math.max(who.see || 0, 1.5); if (tap && !who.partner && (who.state === 'idle' || who.state === 'sit') && who.arm === 'none') { who.see = 2.2; who.wave = 1.7; } }
      // the cat has a stretch
      const c = st.cat; if (!c.away && c.g.visible && c.state !== 'stretch' && c.state !== 'walk' && !(c.calm > t) && off(c.g.position.x, H + 0.2, c.g.position.z) < (tap ? 0.7 : 0.42)) { c.state = 'stretch'; c.t = 2.6; c.calm = t + 9; }
      // the pigeons hop out of the way, or fly up and settle further off
      if (st.pigeonAway || pD.y > -0.02) return;
      const k = (H + 0.1 - pO.y) / pD.y, px = pO.x + pD.x * k, pz = pO.z + pD.z * k; let heard = false;
      st.pigeons.forEach(p => {
        if (p.state !== 'peck' || p.hop > 0) return;
        const dx = p.g.position.x - px, dz = p.g.position.z - pz, q = Math.hypot(dx, dz) || 0.01; if (q > (tap ? 1.7 : 1)) return;
        const far = tap || q < 0.3, go = far ? 2.4 + rand() * 1.8 : 0.45 + rand() * 0.3, a = Math.atan2(dx, dz) + (rand() - 0.5) * 0.9, L = st.len / 2 - 0.5;
        let nx = p.g.position.x + Math.sin(a) * go, nz = p.g.position.z + Math.cos(a) * go * 0.8; if (Math.abs(nx) > L) nx = p.g.position.x - Math.sin(a) * go; if (nz > -2.3 || nz < -8.1) nz = p.g.position.z - Math.cos(a) * go * 0.8;
        p.from = [p.g.position.x, p.g.position.z]; p.home.set(Math.max(-L, Math.min(L, nx)), H, Math.max(-8.1, Math.min(-2.3, nz))); p.hopD = p.hop = far ? 0.9 + rand() * 0.3 : 0.26; p.up2 = far ? 1.3 + rand() * 0.5 : 0.14; p.g.rotation.y = Math.atan2(p.home.x - p.from[0], p.home.z - p.from[1]);
        if (tap && !heard) { heard = true; flutter(); }
      });
    }
    function meStep(dt, t, s) {
      tNow = t; meWait -= dt;
      const want = meStation();
      if (me && (me.state === 'gone' || !me.st.people.includes(me))) { me = null; meWait = 1.5; }
      if (me && me.st.i !== want && !me.away) {
        me.away = true; me.arm = 'none';
        if (me.st.camD < 90 && !reduce) leave(me); else { despawn(me); me = null; meWait = 0; }
      }
      if (!me && meWait <= 0) { const st = ST[want]; meArrive(st, reduce || st !== cur || tNow < 3); }
      if (!me || me.away) return;
      // the first time he's in view, he says so
      if (me.st === cur && !s.walking && !meHello && (meSeen += dt) > 3.5 && me.state === 'idle') { meHello = true; me.faceT = 0; me.t = 4; say(me, LINES.hello[0]); }
    }
    // someone tapped near him: he takes the next picture for them
    function meTap(x, y, s) {
      const q = mePoint(s.camera); if (!q || Math.hypot(q.x - x, q.y - y) > q.r) return false;
      meAsk = true; me.asked = true; meHello = true;
      if (me.state === 'idle' || me.state === 'check') { me.t = 0; me.state = 'idle'; decide(me); } else if (me.state === 'walk') { me.target = null; me.state = 'idle'; me.t = 0; decide(me); }
      return true;
    }
    function mePoint(camera) {
      if (!me || me.away || me.st !== cur || !me.P.root.visible) return null;
      hp.set(0, 1.1, 0); me.P.root.localToWorld(hp); const d = hp.distanceTo(camera.position); hp.project(camera);
      if (hp.z > 1 || Math.abs(hp.x) > 1 || Math.abs(hp.y) > 1) return null;
      const h = canvasEl.clientHeight; return { x: (hp.x + 1) / 2 * innerWidth, y: (1 - hp.y) / 2 * h, r: Math.max(26, h * 1.1 / d) };
    }
    function shutter(k = 1) {
      const audio = o.getAudio && o.getAudio(); if (!audio || !o.soundOn()) return;
      const { ctx, white } = audio;
      [[0, 2600, 0.12], [0.075, 1700, 0.09]].forEach(([d, f, v]) => { const n = ctx.createBufferSource(); n.buffer = white; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.8; const g = ctx.createGain(); g.gain.value = v * k * 2; n.connect(bp).connect(g).connect(ctx.destination); n.start(ctx.currentTime + d); });
    }
    const pickSolo = k => { const a = SOLO[k]; return a[Math.floor(rand() * a.length)]; };

    /* ---------- riders: the people on the train ---------- */
    const riders = [];
    const SEATS = Math.max(0, o.seatCount ? o.seatCount() : 0);
    function freeSeat() {
      if (!SEATS) return -1;
      const used = new Set(riders.map(r => r.seat));
      for (let k = 0; k < 40; k++) { const s = Math.floor(rand() * SEATS); if (!used.has(s) && !(o.seatKept && o.seatKept(s))) return s; }
      return -1;
    }
    function addRider(look, from, door) {
      let dest = from; while (dest === from) dest = Math.floor(rand() * N);
      if (look.reg !== undefined) dest = (Math.max(0, from) + 3 + Math.floor(rand() * 3)) % N;       // regulars ride a good way
      let seat = -1;
      if (door !== undefined && o.seatsFor) { const used = new Set(riders.map(r => r.seat)); seat = o.seatsFor(door).find(k => !used.has(k)); if (seat === undefined) seat = -1; }
      if (seat < 0) seat = freeSeat();
      const r = { id: ++pid, look, dest, seat, door };
      riders.push(r);
      return r;
    }
    // the regulars: four of the five are on board when you arrive; the fifth is waiting somewhere down the line
    const REG = window.AdityaPeople.REGULARS, regOff = [];
    for (let k = 0; k < 4; k++) addRider(REG[k], k % 2 ? 0 : -1);
    for (let k = 0; k < 4; k++) addRider(randomLook(rand), -1);
    const ridersChanged = () => { if (o.onRiders) o.onRiders(riders.slice()); };
    ridersChanged();

    /* ---------- speech bubbles ---------- */
    const layer = document.createElement('div'); layer.className = 'chatter'; layer.setAttribute('aria-hidden', 'true');
    const canvasEl = document.getElementById('view'); canvasEl.after(layer);
    function bubble(man, lang, text, en) {
      killBubble(man);
      const b = document.createElement('div'); b.className = 'bub';
      const p = document.createElement('p'); p.textContent = text; p.lang = lang; b.appendChild(p);
      if (en && lang !== 'en') { const s = document.createElement('small'); s.textContent = en; b.appendChild(s); }
      layer.appendChild(b);
      b._w = b.offsetWidth || 120; b._h = b.offsetHeight || 40;          // measured once, so following heads never forces a layout
      requestAnimationFrame(() => b.classList.add('on'));
      man.bubble = b; man.bubbleT = Math.max(2.4, 1.2 + text.length * 0.07 + (en ? 0.6 : 0));
    }
    function killBubble(man) {
      const b = man.bubble; if (!b) return;
      man.bubble = null; b.classList.remove('on'); setTimeout(() => b.remove(), 300);
    }
    function say(man, line) {
      const [lang, text, en] = line;
      bubble(man, lang, text, en);
    }

    /* ---------- sounds: the departure melody, a can dropping, a letter posted ---------- */
    function melody() {
      const audio = o.getAudio && o.getAudio();
      if (!audio || !o.soundOn()) return;
      const { ctx } = audio, t0 = ctx.currentTime + 0.05;
      // a short, original departure tune, played on a soft bell
      const notes = [[784, 0], [659, 0.22], [784, 0.44], [1047, 0.66], [988, 1.0], [880, 1.22], [784, 1.44], [880, 1.66], [988, 1.88], [784, 2.2], [659, 2.42], [784, 2.64]];
      const out = ctx.createGain(); out.gain.value = 0.07; out.connect(ctx.destination);
      notes.forEach(([f, t]) => {
        const a = t0 + t;
        [[1, 1], [2.76, 0.25], [5.4, 0.08]].forEach(([mul, amp]) => {
          const os = ctx.createOscillator(); os.type = 'sine'; os.frequency.value = f * mul;
          const g = ctx.createGain(); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(amp, a + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.9 / mul + 0.25);
          os.connect(g).connect(out); os.start(a); os.stop(a + 1.3);
        });
      });
    }
    function clunk() {
      const audio = o.getAudio && o.getAudio();
      if (!audio || !o.soundOn()) return;
      const { ctx } = audio, t0 = ctx.currentTime;
      const os = ctx.createOscillator(); os.frequency.setValueAtTime(160, t0); os.frequency.exponentialRampToValueAtTime(60, t0 + 0.12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.09, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      os.connect(g).connect(ctx.destination); os.start(t0); os.stop(t0 + 0.2);
    }
    function flutter() {
      const audio = o.getAudio && o.getAudio();
      if (!audio || !o.soundOn()) return;
      const { ctx, white } = audio;
      for (let k = 0; k < 7; k++) {
        const n = ctx.createBufferSource(); n.buffer = white;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500 + rand() * 300; bp.Q.value = 0.9;
        const g = ctx.createGain(); g.gain.value = 0.05;
        n.connect(bp).connect(g).connect(ctx.destination); n.start(ctx.currentTime + k * 0.07 + rand() * 0.03);
      }
    }

    let cur = null, near = false;
    stations.forEach((info, i) => buildStation(info, i));
    { const m = spawn(ST[1], true, undefined, REG[4]); m.eager = true; }

    /* ---------- each frame ---------- */
    let clockSec = -1, clockMin = -1;
    const wp = new T.Vector3(), camV = new T.Vector3();
    const wrap = (d, L) => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };
    function setAspect(sg, on) {          // on: the indexes of the lamps that are lit
      const key = on.join();
      if (sg.aspect === key) return;
      sg.aspect = key;
      const k = on[0];
      sg.lit.position.set(0, sg.ys[k], 0.07); sg.lit.material.color.set(sg.col[k]); sg.lit.material.emissive.set(sg.col[k]);
    }
    function stepPerson(man, dt, t, st, s) {
      const P = man.P;
      man.t -= dt;
      let walkAmt = 0;
      if (!s.walking && man.kT !== 1 && !man.train) man.kT = 1;
      if (man.state === 'toDoor' && man.target && man.target.wd) {
        // to the coach door you can see; when they reach it, they carry on inside the coach
        const wd = s.walking ? s.walkDoors || [] : [];
        let w = wd.find(o2 => o2.id === man.wdoor);
        if (!w && wd.length) { w = wd.reduce((a, b) => Math.abs(b.x - man.x) < Math.abs(a.x - man.x) ? b : a); man.wdoor = w.id; }
        if (!w) { man.boarding = false; man.target = null; man.train = false; man.kT = 1; man.state = 'idle'; man.t = 1; }
        else {
          man.target.x = w.x; man.target.z = w.z;
          if (Math.hypot(w.x - man.x, w.z - man.z) < 0.08) {
            addRider(man.look, st.i, w.id); man.boarded = true; ridersChanged();
            man.state = 'gone'; man.P.root.visible = false; man.target = null;
          }
        }
      }
      if (man.state === 'walk' || man.state === 'board' || man.state === 'alight' || man.state === 'toDoor') {
        const tg = man.target;
        if (tg) {
          const dx = tg.x - man.x, dz = tg.z - man.z, dd = Math.hypot(dx, dz);
          man.walkT = (man.walkT || 0) + dt;
          if (dd < 0.06 || (man.walkT > 25 && dd < 0.6)) {
            if (dd < 0.06) { man.x = tg.x; man.z = tg.z; }      // close enough after a long try: stop where they stand, no hop
            man.target = null;
            const f = man.then; man.then = null;
            if (man.state === 'walk') man.state = 'idle';
            if (f) f(); else if (man.state === 'idle') man.t = 2 + rand() * 3;
          } else {
            const v = Math.min(dd, man.walkSpd * dt);
            man.x += dx / dd * v; man.z += dz / dd * v; man.faceT = Math.atan2(dx, dz); walkAmt = 1;
          }
        }
      }
      // gentle separation, so people don't stand inside each other
      if (man.state !== 'sit' && man.state !== 'rise' && man.state !== 'gone' && !man.train && !man.offPlat) for (const o2 of st.people) {
        if (o2 === man || o2.state === 'sit' || o2.state === 'rise' || o2.train) continue;
        const dx = man.x - o2.x, dz = man.z - o2.z, d2 = dx * dx + dz * dz;
        if (d2 < 0.13 && d2 > 1e-6) { const d = Math.sqrt(d2), push = (0.36 - d) * 0.5 * Math.min(1, dt * 6); man.x += dx / d * push; man.z += dz / d * push; }
      }
      // nobody leaves the platform: they stay behind the yellow line and inside the fence,
      // apart from stepping through an open train door, and the steps down from the gate
      man.z = Math.min(man.train ? TRAINZ : EDGE, Math.max(man.offPlat ? ZB - 3.8 : ZB + 0.25, man.z));
      man.x = Math.max(-st.len / 2 + 0.3, Math.min(st.len / 2 - 0.3, man.x));
      // and they walk round the station's name board where one stands on the platform, never through it
      { // from the cab it stands by the edge, while you walk the coaches beside the cab; seen from outside it's on the back fence, out of everybody's way
        const zone = s.walking ? (st.i === s.svcK ? s.walkSign : null) : (s.cab && st.info.signX !== undefined ? { cx: st.info.signX, half: 2.3, zb: -2.3 } : null);
        if (zone && !man.train) {
          // they step round it: the nearer they come along the platform, the further back from the edge they keep
          const dx = Math.abs(man.x - zone.cx) - zone.half - 0.15, lim = zone.zb - 0.32;
          if (dx < 1.5 && man.z > lim) { const zMax = dx <= 0 ? lim : lim + (EDGE - lim) * (dx / 1.5); if (man.z > zMax) man.z = zMax; }
        }
      }
      if (man.fadeOut) { man.appear -= dt * 0.8; if (man.appear <= 0) man.state = 'gone'; }
      else if (man.appear < 1) man.appear = Math.min(1, man.appear + dt * 1.1);
      man.k += (man.kT - man.k) * Math.min(1, dt * (s.walking ? 0.9 : 0.25));
      // what they're doing
      if (man.state === 'idle' && man.t < 0 && !man.partner) decide(man);
      if (man.state === 'sit' && man.t < 0 && !man.partner && !man.trans) {
        man.P.hold(null); man.arm = 'none'; man.state = 'rise';
        man.trans = { k: 0, sit: false, fx: man.x, fz: man.z, tx: man.x, tz: man.z + 0.4, seatY: man.seat ? man.seat.y : H + 0.45 };
        if (man.seat) { man.seat.taken = null; man.seat = null; }
      }
      if (man.state === 'use' && man.t < 0) {
        const u = man.use; man.use = null;
        if (u.item) { P.hold(u.item); man.arm = u.item === 'book' ? 'hold' : 'drink'; } else man.arm = 'none';
        if (u.sound === 'clunk' && st === cur) clunk();
        man.state = 'idle'; man.t = 5 + rand() * 6; man.faceT += Math.PI * (0.6 + rand() * 0.8);
        if (u.item === 'can' || u.item === 'cup') { if (rand() < 0.4) setTimeout(() => { if (man.state !== 'gone') say(man, SOLO.drink[st.i === 1 || (u.item === 'cup' && rand() < 0.5) ? 2 : Math.floor(rand() * 2)]); }, 1500); }
      }
      if (man.state === 'cat' && man.t < 0) { man.state = 'idle'; man.t = 1; }
      if (man.state === 'chat') { man.faceT = man.partner ? Math.atan2(man.partner.x - man.x, man.partner.z - man.z) : man.faceT; }
      // turning
      let df = man.faceT - man.face; df = Math.atan2(Math.sin(df), Math.cos(df));
      man.face += df * Math.min(1, dt * 6);
      man.phase += dt * (walkAmt ? 8.5 : 0);
      // pose (sitting down and getting up blend over half a second)
      if (man.trans) {
        const tr = man.trans; tr.k = Math.min(1, tr.k + dt / 0.5);
        const e = tr.k * tr.k * (3 - 2 * tr.k);
        man.x = tr.fx + (tr.tx - tr.fx) * e; man.z = tr.fz + (tr.tz - tr.fz) * e;
        const seatY = ((man.seat ? man.seat.y : tr.seatY) - H) / (SC * man.look.h);
        const sitO = { sit: true, seatY, arm: man.arm, t, cross: man.id % 3 === 0 }, standO = { walk: 0, arm: 'none', t };
        if (tr.sit) blendPose(P, standO, sitO, tr.k); else blendPose(P, sitO, standO, tr.k);
        if (tr.k >= 1) { man.trans = null; if (tr.then) tr.then(); else if (man.state === 'rise') decide(man); }
      } else if (man.state === 'sit' && man.seat) {
        pose(P, { sit: true, seatY: (man.seat.y - H) / (SC * man.look.h), arm: man.arm, t, cross: man.id % 3 === 0 });
      } else {
        const talking = man.bubble && man.state === 'chat';
        pose(P, { walk: walkAmt, phase: man.phase, arm: talking ? 'talk' : walkAmt && man.arm !== 'phone' ? (man.P.holding === 'can' || man.P.holding === 'cup' ? 'hold' : 'none') : man.arm, t, crouch: man.state === 'cat' ? 0.55 : 0 });
        if (man.state === 'cat') P.arms[0].rotation.x = -0.9 + Math.sin(t * 3) * 0.12;
        if (!man.me) { const h = P.head.rotation, k = Math.min(1, dt * 4), down = man.arm === 'phone' && !walkAmt ? 0.42 : man.arm === 'hold' && P.holding === 'book' ? 0.35 : man.state === 'cat' ? 0.4 : 0; const see = man.see > 0; if (see) man.see -= dt;
          h.x += ((see ? -0.24 : down) - h.x) * k; h.y += ((see ? seeYaw(st, man) : down || walkAmt || man.state === 'chat' ? 0 : Math.sin(t * 0.5 + man.id * 1.9) * 0.55) - h.y) * k * (see ? 1.6 : 1);
          if (man.wave > 0) { man.wave -= dt; const u = Math.min(1, man.wave * 3, (1.7 - man.wave) * 4); P.arms[1].rotation.x += -2.5 * u; P.arms[1].rotation.z += (0.3 + Math.sin(t * 9) * 0.3) * u; } }
        if (man.me) mePose(man, dt, t, walkAmt);
      }
      // rain: whoever stands out from under the canopy has an umbrella up
      if (!man.me) {
        const wet = s.rain > 0.3 && !man.train && man.z < -4.55 && man.state !== 'use' && man.state !== 'cat' && man.state !== 'gone', u = 'umb' + (man.look.umb || 0);
        if (wet) { if (P.holding !== u) { man.kept = P.holding && P.holding.slice(0, 3) !== 'umb' ? P.holding : null; P.hold(u); } if (!man.trans) { P.arms[0].rotation.set(-1.15, 0, 0.14); P.head.rotation.x *= 0.5; } }
        else if (P.holding && P.holding.slice(0, 3) === 'umb') { P.hold(man.kept || null); man.kept = null; }
      }
      P.root.position.set(man.x, H + Math.max(-1.4, Math.min(0, man.z - ZB)) * 0.63, man.z);
      P.root.rotation.y = man.face;
      const sc = SC * man.k;
      P.root.scale.set(man.look.w * sc, man.look.h * sc, man.look.w * sc);
      if (man.appear < 1 || man.shown < 1) { setOpacity(P, man.appear); man.shown = man.appear; }
    }

    function stepStation(st, dt, t, s) {
      const d = st.d, vel = s.vel, len = st.len;
      const stopped = Math.abs(d) < 2.5 && Math.abs(vel) < 0.35;
      st.stoppedNow = stopped;
      const nose = d + 4.1, tail = d - 13.8;
      const passing = false;                           // the train stops at every station now, while you walk the coaches too
      // in the driver's seat the cars are behind you, so people get on and off just behind the cab, out of sight
      const mode = s.walking ? 'walk' : s.cab ? 'cab' : 'car';
      const cabX = Math.max(-len / 2 + 0.35, d + (s.cabEye || -8.5) - 0.4);
      if (st.mode && st.mode !== mode) {
        // the view changed (behind the doors' or the tunnel's cover): settle anyone between the platform's edge and the train
        st.people.forEach(m => {
          if (m.state === 'toDoor' && m.z > EDGE + 0.02) { addRider(m.look, st.i); m.boarded = true; ridersChanged(); m.state = 'gone'; m.P.root.visible = false; }
          else if (m.train && m.state !== 'toDoor') { m.train = false; m.z = Math.min(m.z, EDGE - 0.35); if (m.target && m.target.z > EDGE) m.target.z = EDGE - 0.35; }
          else if (m.state === 'queue' || m.state === 'toDoor') { m.boarding = false; m.then = null; m.target = null; m.train = false; m.wdoor = undefined; m.kT = 1; m.state = 'idle'; m.t = 0.5 + rand(); }
        });
        if (st.offQ) st.offQ.length = 0;
      }
      st.mode = mode;
      const cabMode = mode === 'cab', carDoors = cabMode ? [Math.max(-len / 2 + 0.35, (s.cabEye || -8.5) - 0.4)] : st.doors;   // door spots where the train will stand
      /* signals */
      const homeX = st.homeX, startX = len / 2 + 1.8;
      // home: caution (yellow) as a train comes in to stop; clear if it runs through; red once the train is past it, and when no train is near
      if (vel > 0.5 && nose < homeX && nose > homeX - 80) setAspect(st.home, passing ? [1] : [2]);
      else if (nose >= homeX && tail < homeX + 2) setAspect(st.home, [3]);
      else setAspect(st.home, [3]);
      // starter: red while the train comes in and waits; green a few seconds into the stop (with the melody), or as it pulls away
      if (stopped) st.dwell += dt; else if (Math.abs(d) > 2.5) st.dwell = 0;
      let startOn = false;
      if (passing && nose > startX - 90 && tail < startX) startOn = true;
      else if (stopped && st.dwell > 5.5) startOn = true;
      else if (vel > 0.5 && d > -0.5 && tail < startX) startOn = st.startGreen > 0 || d > 0.2;
      else if (st.startGreen > 0 && tail < startX && d > -0.5 && d < 30) startOn = true;
      if (startOn && !st.startGreen) {
        st.startGreen = 1;
        if (stopped && st === cur && (near || s.walking)) {
          melody();
          const waiting = st.people.find(m => !m.me && m.state === 'idle' && !m.bubble);
          if (waiting && rand() < 0.6) setTimeout(() => say(waiting, pickSolo('bell')), 2900);
        }
      }
      if (!startOn) st.startGreen = 0;
      if (tail >= startX || d < -1 || d > 30) st.startGreen = 0;
      setAspect(st.start, st.startGreen ? [0] : [2]);
      st.ind.visible = !!st.startGreen;

      /* arrivals: pigeons fly off, someone calls out, riders get off and on */
      const arriving = vel > 1 && d < 0 && d > -45;
      if (arriving && st.pigeonAway === 0) { st.pigeonAway = 1; if (st === cur) flutter(); }
      if (st.pigeonAway && (stopped || Math.abs(d) > 60)) { st.pigeonAway += dt; if (st.pigeonAway > 7) st.pigeonAway = 0; }
      if (arriving && t - st.lastArrive > 20 && st === cur) {
        st.lastArrive = t;
        const w = st.people.find(m => !m.me && (m.state === 'idle' || m.state === 'sit') && !m.bubble && !m.partner);
        if (w && rand() < 0.7) say(w, pickSolo('train'));
        // a few people head to the doors (while you walk the coaches: the coach doors you can see)
        const wd = s.walking && s.walkDoors && s.walkDoors.length ? s.walkDoors : null;
        const nd = wd ? wd.length : carDoors.length;
        const want = Math.min(nd * 2, 1 + Math.floor(rand() * 3));
        let n = 0;
        for (const m of st.people.slice().sort((a, b) => !!b.eager - !!a.eager)) {
          if (n >= want) break;
          if (m.me || m.partner || m.state === 'gone' || m.state === 'alight' || m.state === 'use' || m.state === 'sit' || m.state === 'rise' || m.trans || m.fadeOut || m.offPlat || m.train || m.state === 'walk' && !m.then) continue;
          if (m.eager || rand() < 0.55) {
            const side = (n >= nd ? 0.35 : -0.35) * 0.6;
            let dx;
            if (wd) { const w = wd[n % nd]; m.wdoor = w.id; dx = w.x + side; }
            else if (cabMode) { m.wdoor = undefined; dx = carDoors[0] + 0.5 + n * 0.55; }        // a short line by the cab, ahead of the door spot
            else { m.wdoor = undefined; dx = carDoors[n % nd] + side; }
            m.arm = 'none'; if (m.P.holding === 'phone') m.P.hold(null);
            walkTo(m, dx, -2.35, () => { m.state = 'queue'; m.faceT = Math.PI; m.door = wd ? dx : dx; m.doorAbs = !!wd; });
            m.boarding = true; n++;
          }
        }
      }
      if (stopped && st.dwell > 0.9 && !st.opened) {
        st.opened = true;
        // riders for here step off: through the car doors (or, while you walk the coaches, from the coach doors you watch them leave by)
        const off = riders.filter(r => r.dest === st.i).concat(riders.length > 14 ? riders.slice(0, riders.length - 14) : []);
        const offSet = new Set(off);
        if (!s.walking) st.offQ = off.map((r, k) => ({ look: r.look, door: carDoors[k % carDoors.length], at: t + 0.4 + k * 0.65 }));
        for (let k = riders.length - 1; k >= 0; k--) if (offSet.has(riders[k])) riders.splice(k, 1);
        if (off.length) ridersChanged();
        st.boardAt = t + (s.walking ? 1.5 : 0.6 + off.length * 0.65);
      }
      // riders stepping off, one after another, while the doors stand open
      if (st.offQ && st.offQ.length) {
        if (!st.opened || !stopped) st.offQ.length = 0;
        else if (t >= st.offQ[0].at) { const q = st.offQ.shift(); st.cabSpot = cabMode; spawn(st, false, cabMode ? cabX : q.door + st.d + (rand() - 0.5) * 0.2, q.look); st.cabSpot = false; }
      }
      const giveUp = m => { m.boarding = false; m.then = null; m.target = null; m.train = false; m.wdoor = undefined; m.kT = 1; if (m.state !== 'gone') { m.state = 'idle'; m.t = 1 + rand() * 2; } };
      if (st.opened && s.shut) {
        // the doors are closing: whoever hasn't got on waits for the next train
        st.people.forEach(m => { if (m.state === 'queue' || m.state === 'toDoor' || (m.boarding && m.state !== 'gone')) giveUp(m); });
      }
      if (st.opened && !s.shut && t > (st.boardAt || 0)) {
        // those waiting step on, one at a time
        const q = st.people.find(m => m.state === 'queue');
        if (q && stopped) {
          q.state = 'toDoor'; q.train = true; q.walkT = 0;
          if (s.walking) {                                  // to the coach door you can see (the nearest, if theirs no longer faces the platform)
            const wd = s.walkDoors || [];
            if (!wd.some(w => w.id === q.wdoor)) q.wdoor = wd.length ? wd.reduce((a, b) => Math.abs(b.x - q.x) < Math.abs(a.x - q.x) ? b : a).id : undefined;
          }
          if (s.walking && q.wdoor === undefined) giveUp(q);
          else if (s.walking) {
            q.kT = 1 / SC;                               // seen from inside the coach, at the coach's own scale
            q.target = { x: q.door, z: EDGE, wd: true }; q.then = null;
          } else if (cabMode) {
            // along the platform to just behind the cab, and on board out of sight
            q.train = false;
            q.target = { x: cabX, z: EDGE - 0.35 }; q.then = () => { addRider(q.look, st.i); q.boarded = true; ridersChanged(); q.state = 'gone'; q.P.root.visible = false; };
          } else {
            const x = q.door + st.d;
            q.target = { x, z: EDGE }; q.then = () => {
              q.state = 'toDoor'; q.target = { x, z: TRAINZ };
              q.then = () => { addRider(q.look, st.i); q.boarded = true; ridersChanged(); q.state = 'gone'; q.P.root.visible = false; };
            };
          }
          st.boardAt = t + 0.6;
        }
      }
      if (!stopped && st.opened && Math.abs(d) > 2.5) {
        st.opened = false;
        // the train left: anyone already through the door made it; anyone still queuing goes back to what they were doing
        st.people.forEach(m => {
          if (m.state === 'toDoor' && m.z > EDGE + 0.15) { addRider(m.look, st.i); m.boarded = true; ridersChanged(); m.state = 'gone'; m.P.root.visible = false; }
          else if (m.state === 'queue' || m.state === 'toDoor' || m.boarding) giveUp(m);
          if (m.train && m.state === 'alight' && m.z > -1.65) m.z = -1.65;     // nobody is left standing off the platform's edge
        });
      }
      if (!arriving && !stopped && Math.abs(d) > 50) st.people.forEach(m => { if (m.state === 'queue') { m.state = 'idle'; m.t = rand() * 3; m.boarding = false; } });

      /* people */
      st.people.slice().forEach(m => { if (m.state === 'gone') despawn(m); });
      // new people come in from the steps now and then
      st.nextSpawn -= dt;
      const cap = mobile ? 4 : 6;
      if (st.nextSpawn < 0) { st.nextSpawn = 6 + rand() * 8; if (st.people.filter(m => !m.me).length < cap) spawn(st, false); }
      st.people.forEach(m => stepPerson(m, dt, t, st, s));

      /* conversations */
      if (st.chat) {
        const c = st.chat;
        c.t -= dt; c.wait = (c.wait || 0) + dt;
        if (c.t > 1e8 && c.wait > 18) c.t = 0, c.k = c.lines.length;     // they never met up: let it go
        if (c.t <= 0) {
          if (c.k >= c.lines.length || c.a.state === 'gone' || c.b.state === 'gone') {
            [c.a, c.b].forEach(m => { m.partner = null; if (m.state === 'chat') { m.state = 'idle'; m.t = 1 + rand() * 2; } });
            st.chat = null; st.chatCool = 4 + rand() * 6;
          } else {
            const [who, lang, text, en] = c.lines[c.k++];
            const m = who ? c.b : c.a;
            bubble(m, lang, text, en);
            c.t = Math.max(2.3, 1.1 + text.length * 0.075 + (en ? 0.5 : 0));
          }
        }
      } else if ((st.chatCool -= dt) < 0) {
        st.chatCool = 2;
        const free = st.people.filter(m => !m.me && (m.state === 'idle' || m.state === 'sit') && !m.partner && !m.boarding && !m.trans && !m.offPlat && !m.train && !m.fadeOut);
        if (free.length >= 2) {
          const a = free[Math.floor(rand() * free.length)];
          let b = null, bd = 1e9;
          free.forEach(m => { if (m === a) return; const dd = Math.hypot(m.x - a.x, m.z - a.z) + (m.seat && a.seat ? -1 : 0); if (dd < bd) { bd = dd; b = m; } });
          if (b) {
            const pool = CHATS[st.i]; let lines = pool[Math.floor(rand() * pool.length)]; if (lines === CHATS[0][0]) lines = s.lights > 0.8 && s.sky !== 'snow' ? pool[1] : SMALLTALK[s.sky] || lines;
            a.partner = b; b.partner = a;
            const sideBySide = a.seat && b.seat && Math.abs(a.seat.z - b.seat.z) < 0.3 && Math.hypot(a.x - b.x, a.z - b.z) < 1.2;
            const startTalk = () => { if (!st.chat) return; };
            if (sideBySide) { st.chat = { a, b, lines, k: 0, t: 0.6 }; }
            else {
              // they meet up somewhere between them and face each other
              const mx = (a.x + b.x) / 2, mz = Math.min(-5.4, Math.max(-7.6, (a.z + b.z) / 2));
              let ready = 0;
              const ch = { a, b, lines, k: 0, t: 1e9 };
              const meet = m => () => { if (st.chat !== ch) { m.state = 'idle'; m.t = 1; return; } m.state = 'chat'; if (++ready === 2) ch.t = 0.3; };
              standThen(a, () => walkTo(a, mx - 0.32, mz, meet(a))); standThen(b, () => walkTo(b, mx + 0.32, mz, meet(b)));
              st.chat = ch;
            }
            startTalk();
          }
        }
      }
      st.people.forEach(m => { if (m.bubble) { m.bubbleT -= dt; if (m.bubbleT < 0) killBubble(m); } });

      /* pigeons */
      st.pigeons.forEach((p, k) => {
        p.t -= dt;
        if (st.pigeonAway) {
          if (p.state !== 'fly') { p.state = 'fly'; p.fly = 0; p.dir = -Math.PI / 2 + (rand() - 0.5) * 1.6; }
          p.fly += dt;
          const u = p.fly;
          p.g.position.set(p.home.x + Math.sin(p.dir) * u * 3.2, H + Math.min(9, u * u * 1.4 + u * 1.2), p.home.z + Math.cos(p.dir) * u * 3.2 - u * 1.4);
          p.g.rotation.set(-0.3, p.dir, 0);
          const up = Math.sin(t * 40 + k) > 0; p.up.visible = up; p.down.visible = !up;
          p.g.visible = u < 4;
        } else {
          if (p.state === 'fly') { p.state = 'land'; p.fly = 1.4; p.g.visible = true; }
          if (p.state === 'land') {
            p.fly = Math.max(0, p.fly - dt); const u = p.fly;
            p.g.position.set(p.home.x - u * 2, H + u * u * 2.2, p.home.z - u * 1.5);
            const up = u > 0.15 && Math.sin(t * 34 + k) > 0; p.up.visible = up; p.down.visible = !up;
            if (u <= 0) { p.state = 'peck'; p.t = 1; p.g.rotation.x = 0; p.up.visible = false; p.down.visible = true; }
          } else {
            if (p.hop > 0) {                                  // out of the pointer's way: a hop, or a short flight
              p.hop = Math.max(0, p.hop - dt); const u = 1 - p.hop / p.hopD, fly = p.up2 > 1, up = fly && p.hop > 0.08 && Math.sin(t * 38 + k) > 0;
              p.g.position.set(p.from[0] + (p.home.x - p.from[0]) * u, H + 4 * u * (1 - u) * p.up2, p.from[1] + (p.home.z - p.from[1]) * u); p.g.rotation.x = fly ? -0.2 : 0; p.up.visible = up; p.down.visible = !up; p.t = Math.max(p.t, 0.6); return;
            }
            // peck, look around, hop
            const pk = Math.max(0, Math.sin(t * 6 + k * 2)) ;
            p.g.rotation.x = pk * 0.45;
            if (p.t < 0) {
              p.t = 1 + rand() * 3; p.g.rotation.y += (rand() - 0.5) * 2.4;
              const step = 0.25 * rand();
              p.home.x = Math.max(-len / 2 + 0.4, Math.min(len / 2 - 0.4, p.home.x + Math.sin(p.g.rotation.y) * step));
              p.home.z = Math.max(-8.2, Math.min(-2.2, p.home.z + Math.cos(p.g.rotation.y) * step));
            }
            p.g.position.x += (p.home.x - p.g.position.x) * Math.min(1, dt * 8);
            p.g.position.z += (p.home.z - p.g.position.z) * Math.min(1, dt * 8);
            p.g.position.y = H;
          }
        }
      });

      /* the cat: sits, washes, curls up, strolls */
      const c = st.cat;
      c.t -= dt;
      c.tail.rotation.z = Math.sin(t * 1.6) * 0.5; c.tail.rotation.x = -0.6 + Math.sin(t * 0.9) * 0.2;
      if (c.state === 'walk') {
        const dx = c.target.x - c.g.position.x, dz = c.target.z - c.g.position.z, dd = Math.hypot(dx, dz);
        if (dd < 0.05) { c.state = rand() < 0.5 ? 'lie' : 'sit'; c.t = 6 + rand() * 10; }
        else { const v = Math.min(dd, 0.35 * dt); c.g.position.x += dx / dd * v; c.g.position.z += dz / dd * v; c.g.rotation.y = Math.atan2(dx, dz); c.legs.forEach((l, k) => { l.rotation.x = Math.sin(t * 10 + (k % 2 ? 0 : Math.PI) + (k > 1 ? Math.PI : 0)) * 0.6; }); }
        c.lie += (0 - c.lie) * Math.min(1, dt * 4);
      } else if (c.state === 'stretch') {                     // paws out, chest down, tail up; then a sit and a look round
        const u = Math.min(1, (2.6 - c.t) * 2.2, c.t * 2.6), e = u * u * (3 - 2 * u); c.lie += (0 - c.lie) * Math.min(1, dt * 6); c.str = e;
        c.legs[0].rotation.x = c.legs[1].rotation.x = -1.05 * e; c.legs[2].rotation.x = c.legs[3].rotation.x = 0.28 * e; c.head.rotation.x = -0.5 * e; c.head.rotation.y = 0; c.tail.rotation.x = -0.1; c.tail.rotation.z = Math.sin(t * 5) * 0.16;
        if (c.t < 0) { c.state = 'sit'; c.t = 5 + rand() * 5; c.str = 0; }
      } else {
        c.legs.forEach(l => { l.rotation.x = 0; });
        const want = c.state === 'lie' ? 1 : 0;
        c.lie += (want - c.lie) * Math.min(1, dt * 2);
        c.head.rotation.x = c.state === 'sit' ? Math.sin(t * 0.5) * 0.15 : 0.2;
        c.head.rotation.y = Math.sin(t * 0.37) * 0.5;
        if (c.t < 0) {
          if (st.pigeonAway || rand() < 0.5 || (raining && c.g.position.z < -4.6)) { c.state = 'walk'; c.target.set(Math.max(-len / 2 + 0.6, Math.min(len / 2 - 0.6, c.g.position.x + (rand() - 0.5) * 3)), H, raining ? -3.4 - rand() * 0.8 : -5.4 - rand() * 2.4); }
          else { c.state = c.state === 'sit' ? 'lie' : 'sit'; c.t = 5 + rand() * 8; }
        }
      }
      const sr = c.state === 'stretch' ? c.str || 0 : 0;
      c.body.rotation.x = c.state === 'sit' ? -0.35 * (1 - c.lie) : 0.36 * sr;
      c.body.position.y = 0.15 - c.lie * 0.06;
      c.head.position.y = 0.26 - c.lie * 0.12 - sr * 0.1; c.head.position.z = 0.19 + sr * 0.05;
    }

    function update(dt, t, s) {
      if (reduce) dt = Math.min(dt, 0.05);
      raining = s.rain > 0.3;
      // which station is near, and is it near enough to be seen
      let best = null, bd = 1e9;
      camV.copy(s.camera.position);
      ST.forEach(st => {
        st.d = wrap(s.trainS - s.S[st.i], s.L);
        wp.set(st.info.x, 0, st.info.z);
        const cd = wp.distanceTo(camV);
        st.camD = cd;
        st.g.visible = cd < 150;
        if (cd < bd) { bd = cd; best = st; }
      });
      // the station the train is at or coming into is the one that talks and plays its sounds
      let bt = null, bdd = 1e9;
      ST.forEach(st => { const ad = Math.abs(st.d + (s.vel > 0.5 ? 8 : s.vel < -0.5 ? -8 : 0)); if (ad < bdd) { bdd = ad; bt = st; } });
      cur = bdd < 70 ? bt : best; near = !!cur && cur.camD < 80 && !s.walking;
      meStep(dt, t, s); regStep(dt, cur); if (ptr.on) react(cur, dt, t, s);
      // signals run near the train; people and animals only where someone can see them
      ST.forEach(st => {
        if (st === cur || st.camD < 75) stepStation(st, dt, t, s);
        else if (Math.abs(st.d) < 110) lightOnly(st, s);
      });
      // clocks: the line's time, which is the visitor's (or the hour they are looking at), once a second
      const sec = new Date().getUTCSeconds(), shownMin = Math.floor(o.clock.minutes());
      if (sec !== clockSec || shownMin !== clockMin) {
        clockSec = sec; clockMin = shownMin;
        const mins = shownMin, hr = (mins / 60) % 12, mi = mins % 60;
        clockHands = [hr / 12, mi / 60 + sec / 3600, sec / 60];
        drawClock(clockCanvas.getContext('2d')); clockTex.needsUpdate = true;     // every clock shares this one face
      }
      glowMats.forEach(([m, a, b]) => { m.emissiveIntensity = a + s.lights * b; });
      // bubbles follow the people's heads
      positionBubbles(s);
    }
    function lightOnly(st, s) {
      // a station the train is approaching but which isn't the nearest: keep the signals right
      const d = st.d, nose = d + 4.1;
      setAspect(st.home, s.vel > 0.5 && nose < st.homeX && nose > st.homeX - 80 ? (s.walking ? [1] : [2]) : [3]);
      if (st.startGreen && (d - 13.8 >= st.len / 2 + 1.8 || d < -1 || d > 30)) st.startGreen = 0;
      if (!st.startGreen) { setAspect(st.start, [2]); st.ind.visible = false; }
    }
    const hp = new T.Vector3();
    function positionBubbles(s) {
      const W = innerWidth, Hh = canvasEl.clientHeight, show = !s.walking;
      layer.classList.toggle('off', !show);
      if (!show) return;
      s.camera.updateMatrixWorld();
      ST.forEach(st => st.people.forEach(m => {
        if (!m.bubble) return;
        hp.set(0, (m.state === 'sit' ? 1.35 : 1.95), 0);
        m.P.root.localToWorld(hp);
        hp.project(s.camera);
        const vis = hp.z < 1 && Math.abs(hp.x) < 1.1 && Math.abs(hp.y) < 1.1 && st.g.visible && st.camD < 110;
        if (m.bubble._vis !== vis) { m.bubble._vis = vis; m.bubble.style.visibility = vis ? '' : 'hidden'; }
        if (vis) { const b = m.bubble; b._x = (hp.x + 1) / 2 * W; b._y = (1 - hp.y) / 2 * Hh; shown.push(b); }
      }));
      // bubbles that would overlap are stacked, the lower one first
      shown.sort((a, b) => b._y - a._y);
      for (let k = 0; k < shown.length; k++) for (let j = 0; j < k; j++) {
        const a = shown[k], o2 = shown[j];
        if (Math.abs(a._x - o2._x) < (a._w + o2._w) / 2 + 4 && a._y > o2._y - o2._h - 6 && a._y - a._h < o2._y) a._y = o2._y - o2._h - 8;
      }
      shown.forEach(b => { const x = Math.max(b._w / 2 + 6, Math.min(W - b._w / 2 - 6, b._x)); b.style.transform = `translate(${x.toFixed(1)}px, ${b._y.toFixed(1)}px) translate(-50%, -100%)`; });
      shown.length = 0;
    }
    const shown = [];

    return {
      update,
      shutter,
      // the station's cat goes along for a ride (and comes home when the visitor gets off)
      catAboard(on) { if (on) { const st = cur || ST[0]; st.cat.away = true; st.cat.g.visible = false; return st.cat.colors; } ST.forEach(st => { st.cat.away = false; st.cat.g.visible = true; }); return null; },
      me: () => me && { station: me.st.i, state: me.state, x: me.x, z: me.z, root: me.P.root },
      // where the pointer is, in the view (-1 … 1); tap: a click or a finger
      pointer(x, y, tap) { ptr.x = x; ptr.y = y; ptr.t = tNow; ptr.on = true; if (tap) ptr.tap = true; },
      _react: () => ({ see: cur && cur.people.filter(m => m.see > 0).length, wave: cur && cur.people.filter(m => m.wave > 0).length, cat: cur && cur.cat.state, hop: cur && cur.pigeons.filter(p => p.hop > 0).length }),
      _where(kind) { const st = cur, m = kind === 'cat' ? st.cat.g : kind === 'pigeon' ? st.pigeons[0].g : (st.people.find(q => !q.me && q.state === 'idle' && q.arm === 'none' && !q.partner) || st.people.find(q => !q.me)).P.root, q = m.getWorldPosition(new T.Vector3()); return [q.x, q.y, q.z]; },
      _spot(kind, camera) { const q = new T.Vector3(...this._where(kind)); q.y += kind === 'person' ? 0.8 : 0.15; q.project(camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * canvasEl.clientHeight]; },      // tests only
      meStation, tapAt: meTap, meAt: mePoint,
      riders: () => riders.slice(),
      // a rider who walked out of a coach door you were watching: they carry on, on the platform outside it
      alightAt(i, look, x, z) {
        const st = ST[i]; if (!st) return;
        const m = spawn(st, false, x, look);
        m.z = z; m.k = m.kT = 1 / SC;
        m.P.root.position.set(m.x, H, m.z);
      },
      // whether the train's doors stand open at the station it is at: open once it has stood a moment, shut when told or moving
      doorsOpen: s => !!(cur && cur.opened && cur.stoppedNow && !(s && s.shut)),
      _people: () => ST.map(st => st.people.map(m => ({ id: m.id, st: st.i, x: m.x, z: m.z, w: m.P.root.getWorldPosition(new T.Vector3()).toArray(), state: m.state, train: !!m.train, offPlat: !!m.offPlat, fade: !!m.fadeOut, appear: m.appear, k: m.k, vis: m.P.root.visible }))),
      setNews(rows) { news = rows || []; drawNews(); },
      debug: () => ({ riders: riders.length, stations: ST.map(st => ({ i: st.i, people: st.people.length, d: +st.d.toFixed(1), home: st.home.aspect, start: st.start.aspect, dwell: +st.dwell.toFixed(1), chat: !!st.chat })), cur: cur && cur.i, near, ppl: cur ? cur.people.map(m => [m.state[0] + (m.train ? 'T' : '') + (m.offPlat ? 'O' : '') + (m.fadeOut ? 'F' : ''), +m.x.toFixed(2), +m.z.toFixed(2), +m.appear.toFixed(2), +m.k.toFixed(2), m.P.root.visible ? 1 : 0]) : [] })
    };
  };
})();
