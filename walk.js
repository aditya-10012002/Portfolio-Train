/* Aditya Line: a walk through the coaches.
   Five coaches and the driver's cab, built at human scale and drawn over the world from inside the
   moving train, so the world only shows through the windows. main.js runs the train and the world;
   this file builds the coaches, moves the walker and runs the walk's own controls.
   The words in each coach live in index.html, in #coaches. The back of the train holds the oldest
   stories and the front holds the present; the driver's cab is past the front coach. */
// rain on a pane of glass, for the coach windows and the driver's windscreen: each drop shows the view upside down,
// bright below and dark above, as real ones do. wiper: the blade's sweep, which clears the glass behind it
window.AdityaWetGlass = function (T, U, wiper) {
  return new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: wiper ? 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
      : 'varying vec2 vP; void main(){ vP = vec2(abs(normal.x) > 0.5 ? position.z : position.x, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uT, uR, uV; uniform vec3 uHi, uLo; ${wiper ? 'uniform vec4 uW; uniform float uK;' : ''}
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec2 p = vP ${wiper ? '* uK' : ''}; float fresh = 1.0;
        ${wiper ? `// how long since the blade passed here (uW: pivot x, y, reach, period)
        vec2 w = vP - uW.xy; float r0 = length(w) / uW.z, a = atan(w.y, w.x) / 3.14159;
        if (r0 < 1.0 && a > 0.0 && a < 1.0) { float u = fract(uT / uW.w), q = a, d1 = fract(u - q * 0.5), d2 = fract(u - (1.0 - q * 0.5)); fresh = smoothstep(0.0, 0.5, min(d1, d2) * uW.w); fresh = mix(fresh, 1.0, smoothstep(0.96, 1.0, r0)); }` : ''}
        vec3 c = vec3(0.0); float A = 0.0;
        // beads
        for (int i = 0; i < 2; i++) {
          float s = i == 0 ? 17.0 : 31.0; vec2 g = p * s + float(i) * 7.3, id = floor(g), f = fract(g) - 0.5; float n = h(id), life = fract(n * 9.7 + uT * (0.05 + n * 0.06)), on = step(n, uR * 0.62) * fresh;
          vec2 o = (vec2(h(id + 1.7), h(id + 4.1)) - 0.5) * 0.6; float r = max(0.004, (0.1 + 0.2 * h(id + 8.3)) * smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.85, 1.0, life))); vec2 d = f - o; float l = length(d);
          float k = on * step(0.02, r) * (1.0 - smoothstep(r * 0.72, r, l)); c = mix(c, mix(uHi, uLo, smoothstep(-r, r, d.y)), k); A = max(A, k * 0.62);
        }
        // runs: down when standing, back and down when moving
        vec2 q = vec2(p.x - ${wiper ? '0.0' : 'p.y * uV * 1.7 * -1.0'}, p.y); 
        for (int i = 0; i < 2; i++) {
          float s = i == 0 ? 7.0 : 12.0, col = floor(q.x * s), n = h(vec2(col, 3.0 + float(i))), sp = (0.14 + 0.3 * n) * (1.0 + uV * 2.2);
          float y = q.y * 0.85 + uT * sp + n * 13.0, row = floor(y), fy = fract(y), m = h(vec2(col, row + 9.0));
          if (m < uR * 0.55) {
            float x = fract(q.x * s) - 0.5 - (m * 40.0 - floor(m * 40.0) - 0.5) * 0.5 - sin(q.y * 9.0 + m * 30.0) * 0.09, head = fy - 0.12, w2 = 0.075 * (0.6 + n);
            float body = (1.0 - smoothstep(w2 * 0.45, w2, abs(x))) * smoothstep(0.02, 0.1, head) * (1.0 - smoothstep(0.15, 0.85, head)) * 0.55;
            vec2 d = vec2(x, (fy - 0.13) * s * 0.85); float bead = 1.0 - smoothstep(w2 * 1.2, w2 * 1.9, length(d));
            float k = max(body * 0.6, bead) * fresh; c = mix(c, mix(uHi, uLo, clamp(d.y / (w2 * 3.0) + 0.5, 0.0, 1.0)), k); A = max(A, k * 0.66);
          }
        }
        if (A < 0.01) discard; gl_FragColor = vec4(c, A);
      }`
  });
};
window.AdityaWalk = function (T, opt) {
  const reduce = !!opt.reduce, mobile = !!opt.mobile, canvas = opt.canvas;
  const cars = [...document.querySelectorAll('#coaches .car')];
  const NC = cars.length;
  if (!NC) return null;
  const CL = 16, GW = 1.2, HW = 1.4, HT = 2.35, EYE = 1.6, TAU = Math.PI * 2;
  const PITCH = CL + GW, zR = i => -i * PITCH, zF = i => zR(i) - CL;
  const WINS = [3, 8, 13], PANS = [5.5, 10.5], W0 = 0.85, W1 = 1.85, WW = 2.4;
  const SDOOR = [0.6, CL - 0.6], DWD = 0.74, DH = 1.9;   // side doors near each end: distance from the coach's rear, width, height
  const CAB = zF(NC - 1), CABL = 2.7;
  const ZMAX = -0.8, ZMIN = CAB + 0.6;
  const JP = '"Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", sans-serif', SANS = '"IBM Plex Sans", sans-serif', DOT = '"DotGothic16", monospace';

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, 0.04, 140);
  cam.rotation.order = 'YXZ';
  const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  /* ---------- textures drawn in code ---------- */
  const texts = [];
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), t = new T.CanvasTexture(c);
    t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
    t.redraw();
    return t;
  }
  const textTex = (w, h, draw) => { const t = canvasTex(w, h, draw); texts.push(t); return t; };
  if (document.fonts) document.fonts.ready.then(() => texts.forEach(t => t.redraw()));

  const woodTex = canvasTex(256, 512, g => {
    const cols = ['#8d5d3a', '#976641', '#825636', '#9d6c46', '#8a5a38', '#93633e', '#7e5333', '#9a6943'];
    for (let k = 0; k < 8; k++) {
      g.fillStyle = cols[k]; g.fillRect(k * 32, 0, 32, 512);
      g.strokeStyle = 'rgba(60,34,18,.16)'; g.lineWidth = 1;
      for (let l = 0; l < 6; l++) { const x = k * 32 + 3 + l * 5 + rand() * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 3, 170, x - 3, 340, x + 1, 512); g.stroke(); }
      g.fillStyle = 'rgba(38,22,12,.55)'; g.fillRect(k * 32, 0, 1.5, 512); g.fillRect(k * 32, (k * 197) % 512, 32, 1.5);
    }
  }, true);
  const linoTex = canvasTex(128, 128, g => {
    g.fillStyle = '#7f8b7c'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 700; k++) { g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; g.fillRect(rand() * 128, rand() * 128, 1.5, 1.5); }
  }, true);
  const tatamiTex = canvasTex(256, 512, g => {
    g.fillStyle = '#c8be7c'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 3) { g.fillStyle = y % 6 ? 'rgba(120,110,50,.12)' : 'rgba(255,250,210,.12)'; g.fillRect(0, y, 256, 1.5); }
    g.fillStyle = '#23283a'; g.fillRect(0, 0, 14, 512); g.fillRect(242, 0, 14, 512);
    g.fillStyle = 'rgba(210,190,120,.5)'; for (let y = 6; y < 512; y += 12) { g.fillRect(4, y, 6, 2); g.fillRect(246, y, 6, 2); }
    g.fillStyle = 'rgba(80,70,30,.35)'; g.fillRect(0, 254, 256, 3);
  }, true);
  const runnerTex = c => canvasTex(64, 256, g => {
    g.fillStyle = c; g.fillRect(0, 0, 64, 256);
    g.fillStyle = '#d9b45a'; g.fillRect(4, 0, 3, 256); g.fillRect(57, 0, 3, 256);
    g.fillStyle = 'rgba(255,230,170,.18)'; for (let y = 16; y < 256; y += 32) { g.beginPath(); g.arc(32, y, 6, 0, TAU); g.fill(); }
  }, true);
  const glassTex = canvasTex(256, 128, g => {
    const gr = g.createLinearGradient(0, 128, 256, 0);
    gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(0.37, 'rgba(255,255,255,.9)'); gr.addColorStop(0.43, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(0.53, 'rgba(255,255,255,.5)'); gr.addColorStop(0.56, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  });

  /* ---------- materials ---------- */
  const M = {};
  const mat = (k, c, o = {}) => (M[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.78, metalness: 0, side: T.DoubleSide }, o)));
  mat('cream', '#efe5cf'); mat('cream2', '#e6d9bc'); mat('ceil', '#f5efe0', { roughness: 0.95, emissive: '#6e5e4a', emissiveIntensity: 0.45 });
  mat('panel', '#c59a76', { map: woodTex }); mat('floor', '#c8a07c', { map: woodTex, roughness: 0.6 }); mat('lino', '#ffffff', { map: linoTex, roughness: 0.55 });
  mat('wood', '#7b4f30', { roughness: 0.5 }); mat('woodDark', '#4a2e1e', { roughness: 0.55 }); mat('sill', '#8a5a38', { roughness: 0.45 });
  mat('brass', '#c79c46', { metalness: 0.75, roughness: 0.32 }); mat('chrome', '#d3d7da', { metalness: 0.85, roughness: 0.25 });
  mat('silver', '#c4c9cc', { metalness: 0.6, roughness: 0.35 }); mat('dark', '#2f2d2b', { roughness: 0.9 }); mat('rib', '#1f1e1d', { roughness: 0.95 });
  mat('frame', '#d8cdb4'); mat('blind', '#ead9b0', { roughness: 1 }); mat('cloth', '#f8f5ec', { roughness: 1 });
  mat('seatFrame', '#3a3330', { roughness: 0.7 }); mat('heater', '#8e8577', { roughness: 0.6, metalness: 0.3 });
  mat('door', '#b48a5e', { roughness: 0.5 }); mat('tatami', '#ffffff', { map: tatamiTex, roughness: 1 }); mat('lacquer', '#3d1b14', { roughness: 0.25 });
  mat('zabuton', '#2c4677', { roughness: 1 }); mat('cabWall', '#8db3a1'); mat('dash', '#456457'); mat('dashTop', '#2c3934', { roughness: 0.95 }); mat('black', '#1c1b1a', { roughness: 0.4 });
  mat('frameWood', '#5a3a24', { roughness: 0.45 }); mat('stepLine', '#e8b830', { roughness: 0.6 }); mat('doorLeaf', '#cfd3d4', { metalness: 0.45, roughness: 0.4 }); mat('gwall', '#2f4b45', { roughness: 0.9 }); mat('mat', '#f7f3ea', { roughness: 0.95 });
  const lampMats = [mat('lamp', '#fff3d6', { emissive: '#ffd08a', emissiveIntensity: 0.4 }), mat('lantern', '#fbe9c4', { emissive: '#ffb45a', emissiveIntensity: 0.5 })];
  M.glass = new T.MeshBasicMaterial({ map: glassTex, transparent: true, opacity: 0.07, depthWrite: false, side: T.DoubleSide });
  cars.forEach((c, i) => {
    mat('seat' + i, c.dataset.seat || '#3f6a57', { roughness: 1 });
    mat('runner' + i, '#ffffff', { map: runnerTex(c.dataset.color || '#7a2a22'), roughness: 1 });
  });

  /* ---------- static geometry, merged by material so the coaches cost few draw calls ---------- */
  const batches = new Map(), _v = new T.Vector3(), _n = new T.Vector3(), _m3 = new T.Matrix3();
  function add(key, geo, m) {
    let b = batches.get(key);
    if (!b) batches.set(key, b = { p: [], n: [], uv: [], i: [], c: 0 });
    const P = geo.attributes.position, Nn = geo.attributes.normal, U = geo.attributes.uv;
    _m3.getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(m); b.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(Nn, k).applyMatrix3(_m3).normalize(); b.n.push(_n.x, _n.y, _n.z);
      if (U) b.uv.push(U.getX(k), U.getY(k)); else b.uv.push(0, 0);
    }
    if (geo.index) { const I = geo.index; for (let k = 0; k < I.count; k++) b.i.push(b.c + I.getX(k)); }
    else for (let k = 0; k < P.count; k++) b.i.push(b.c + k);
    b.c += P.count; geo.dispose();
  }
  let panes = null;                                  // every window pane, for the rain to run down
  function flush() {
    batches.forEach((b, key) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      g.setIndex(b.i); g.computeBoundingSphere();
      const m = new T.Mesh(g, M[key]);
      if (key === 'glass') { m.renderOrder = 5; panes = g; }
      scene.add(m);
    });
    batches.clear();
  }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(1, 1, 1), _p = new T.Vector3();
  function put(key, geo, x, y, z, rx = 0, ry = 0, rz = 0) { _q.setFromEuler(_e.set(rx, ry, rz)); _m.compose(_p.set(x, y, z), _q, _s); add(key, geo, _m); }
  const box = (key, w, h, d, x, y, z, rx, ry, rz) => put(key, new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
  const rodZ = (key, r, len, x, y, z) => put(key, new T.CylinderGeometry(r, r, len, 8), x, y, z, Math.PI / 2);
  const rodY = (key, r, len, x, y, z) => put(key, new T.CylinderGeometry(r, r, len, 8), x, y, z);
  function plane(key, w, h, x, y, z, rx = 0, ry = 0, us = 0, vs = 0) {
    const g = new T.PlaneGeometry(w, h);
    if (us) { const U = g.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) * us, U.getY(k) * vs); }
    put(key, g, x, y, z, rx, ry);
  }
  const rectPath = (p, x0, y0, x1, y1) => { p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.lineTo(x0, y0); return p; };
  function holed(key, x0, y0, x1, y1, holes, px, py, pz, ry, notches) {     // a wall with openings cut out of it (notches: door gaps up from the bottom edge)
    let s;
    if (notches) {
      s = new T.Shape(); s.moveTo(x0, y0);
      notches.forEach(([a, b, top]) => { s.lineTo(a, y0); s.lineTo(a, top); s.lineTo(b, top); s.lineTo(b, y0); });
      s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
    } else s = rectPath(new T.Shape(), x0, y0, x1, y1);
    holes.forEach(h => s.holes.push(rectPath(new T.Path(), h[0], h[1], h[2], h[3])));
    put(key, new T.ShapeGeometry(s), px, py, pz, 0, ry);
  }

  /* ---------- the coaches ---------- */
  // the window seat of each coach: where you sit (metres, z from the window's middle) and which way you look.
  // its window is one clear pane, without the bars the others have
  const SEAT = {
    study: { x: -0.66, y: 1.2, dz: 0.74, yaw: 1.06, pitch: -0.05 }, workshop: { x: -0.66, y: 1.2, dz: 0.74, yaw: 1.06, pitch: -0.05 }, commute: { x: 0.98, y: 1.18, dz: 0.5, yaw: 1.4, pitch: -0.02 },
    gallery: { x: 0.6, y: 1.16, dz: 0.62, yaw: -1.08, pitch: -0.05 }, zashiki: { x: -0.52, y: 1.14, dz: 0.98, yaw: 0.99, pitch: -0.09 }
  };
  const doors = [], sideDoors = [];
  const doorway = [-0.46, 0, 0.46, 1.96];
  function doorFrame(z, dz) {
    box('frame', 0.07, 2.0, 0.07, -0.495, 1.0, z + dz); box('frame', 0.07, 2.0, 0.07, 0.495, 1.0, z + dz); box('frame', 1.06, 0.07, 0.07, 0, 1.995, z + dz);
  }
  function slidingDoor(z) {                          // on the coach side of the wall at z, sliding toward +x
    const s = rectPath(new T.Shape(), -0.48, 0, 0.48, 1.97);
    s.holes.push(rectPath(new T.Path(), -0.22, 1.06, 0.22, 1.72));
    const g = new T.Group();
    g.add(new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }), M.door));
    const kick = new T.Mesh(new T.BoxGeometry(0.96, 0.18, 0.04), M.brass); kick.position.set(0, 0.09, 0.02); g.add(kick);
    const handle = new T.Mesh(new T.BoxGeometry(0.035, 0.3, 0.05), M.brass); handle.position.set(-0.4, 1.0, 0.05); g.add(handle);
    const gl = new T.Mesh(new T.PlaneGeometry(0.44, 0.66), M.glass); gl.position.set(0, 1.39, 0.018); g.add(gl);
    g.position.set(0, 0, z + 0.08); scene.add(g);
    const d = { g, z, open: 0, want: 0 }; doors.push(d); return d;
  }
  const signs = [];                                  // car plates and the shared LED panel
  function plate(text, sub, x, y, z, ry, w = 0.6) {
    const t = textTex(512, 80, g => {
      g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, 512, 80);
      g.fillStyle = '#1f7a4a'; g.fillRect(0, 62, 512, 18);
      g.fillStyle = '#1c1a17'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.font = `900 34px ${JP}`; g.fillText(text, 256, 32);
      if (sub) { g.fillStyle = '#ffffff'; g.font = `700 13px ${SANS}`; g.fillText(sub, 256, 71); }
    });
    const m = new T.Mesh(new T.PlaneGeometry(w, w * 80 / 512), new T.MeshBasicMaterial({ map: t }));
    m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); signs.push(m); return m;
  }
  let led = ['次は', ''];
  const ledTex = textTex(512, 96, g => {
    g.fillStyle = '#0b0b0a'; g.fillRect(0, 0, 512, 96);
    g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `38px ${DOT}`; g.fillStyle = '#7fe37a'; g.fillText(led[0], 22, 50);
    g.fillStyle = '#ff9b30'; g.fillText(led[1], 22 + g.measureText(led[0]).width + 26, 50);
  });
  const ledMat = new T.MeshBasicMaterial({ map: ledTex });
  function ledPanel(z) {
    box('black', 0.68, 0.14, 0.03, 0, 2.2, z + 0.015);
    const m = new T.Mesh(new T.PlaneGeometry(0.62, 0.116), ledMat); m.position.set(0, 2.2, z + 0.032); scene.add(m);
  }

  function coach(i) {
    const car = cars[i], th = car.dataset.theme, r = zR(i), f = zF(i), mid = r - CL / 2;
    // floor, ceiling, coved corners
    if (th === 'commute') plane('lino', 2 * HW + 0.06, CL + 0.06, 0, 0, mid, -Math.PI / 2, 0, 3, 18);
    else plane('floor', 2 * HW + 0.06, CL + 0.06, 0, 0, mid, -Math.PI / 2, 0, 1.94, 5.5);
    if (th === 'study' || th === 'workshop' || th === 'gallery') plane('runner' + i, 0.78, CL - 0.3, 0, 0.004, mid, -Math.PI / 2, 0, 1, 7);
    plane('ceil', 2 * HW + 0.06, CL + 0.06, 0, HT, mid, Math.PI / 2);
    for (const s of [-1, 1]) box('cream2', 0.4, 0.04, CL + 0.04, s * (HW - 0.15), HT - 0.1, mid, 0, 0, -s * 0.6);
    // side walls: cream above with the windows cut out, wood below
    for (const s of [-1, 1]) {
      const wallOnly = th === 'gallery' && s < 0;      // the gallery's left wall is all photographs, no windows
      holed(wallOnly ? 'gwall' : 'cream', -0.04, W0 - 0.06, CL + 0.04, HT + 0.04, wallOnly ? [] : WINS.map(d => [d - WW / 2, W0, d + WW / 2, W1]), s * HW, 0, r, Math.PI / 2, SDOOR.map(d => [d - DWD / 2, d + DWD / 2, DH]));
      // the wood below the windows and its brass rail, in pieces between the doors
      [[-0.02, SDOOR[0] - DWD / 2], [SDOOR[0] + DWD / 2, SDOOR[1] - DWD / 2], [SDOOR[1] + DWD / 2, CL + 0.02]].forEach(([a, b]) => {
        plane('panel', b - a, W0 - 0.02, s * (HW - 0.006), (W0 - 0.02) / 2, r - (a + b) / 2, 0, Math.PI / 2, 11 * (b - a) / CL, 0.3);
        box('brass', 0.04, 0.03, b - a, s * (HW - 0.02), W0 - 0.05, r - (a + b) / 2);
      });
      // side doors: a steel frame, a yellow-edged step plate, and leaves that slide away into the wall
      SDOOR.forEach(d => {
        const zc = r - d, x = s * (HW - 0.025);
        box('silver', 0.06, DH + 0.04, 0.05, x, DH / 2, zc + DWD / 2 + 0.025); box('silver', 0.06, DH + 0.04, 0.05, x, DH / 2, zc - DWD / 2 - 0.025);
        box('silver', 0.06, 0.06, DWD + 0.1, x, DH + 0.02, zc);
        box('silver', 0.3, 0.012, DWD, s * (HW - 0.12), 0.006, zc); box('stepLine', 0.04, 0.014, DWD, s * (HW - 0.26), 0.008, zc);
        sideDoors.push({ x: s * (HW + 0.03), z: zc, s, ci: i, id: sideDoors.length });
      });
      if (wallOnly) { rodZ('brass', 0.012, CL - 0.6, s * (HW - 0.03), 2.2, mid); continue; }
      WINS.forEach(d => {
        const zc = r - d, x = s * (HW - 0.03);
        box('silver', 0.07, 0.05, WW + 0.1, x, W1 + 0.025, zc); box('silver', 0.07, 0.05, WW + 0.1, x, W0 - 0.025, zc);
        box('silver', 0.07, W1 - W0 + 0.1, 0.05, x, (W0 + W1) / 2, zc + WW / 2 + 0.025); box('silver', 0.07, W1 - W0 + 0.1, 0.05, x, (W0 + W1) / 2, zc - WW / 2 - 0.025);
        if (!(d === WINS[1] && s === (th === 'gallery' ? 1 : -1))) { box('silver', 0.05, 0.03, WW, x, 1.3, zc); box('silver', 0.05, W1 - W0, 0.03, x, (W0 + W1) / 2, zc); }
        box('sill', 0.2, 0.035, WW + 0.16, s * (HW - 0.1), W0 - 0.017, zc);
        rodZ('blind', 0.04, WW - 0.04, s * (HW - 0.08), W1 + 0.06, zc); box('brass', 0.02, 0.05, 0.08, s * (HW - 0.12), W1 + 0.02, zc);
        plane('glass', WW, W1 - W0, s * (HW - 0.004), (W0 + W1) / 2, zc, 0, -s * Math.PI / 2);
      });
      // luggage rack above the windows
      rodZ('chrome', 0.012, CL - 1.4, s * (HW - 0.12), 2.0, mid); rodZ('chrome', 0.012, CL - 1.4, s * (HW - 0.4), 2.03, mid);
      for (let z = r - 0.8; z > f + 0.8; z -= 0.16) box('chrome', 0.3, 0.008, 0.01, s * (HW - 0.26), 2.015, z);
      for (let z = r - 1; z > f + 0.9; z -= 2.2) box('chrome', 0.03, 0.18, 0.03, s * (HW - 0.4), 2.1, z);
    }
    // the ends: a doorway at the back (the last coach has a big rear window instead) and a door at the front
    holed('cream', -HW - 0.04, -0.04, HW + 0.04, HT + 0.04, [i === 0 ? [-0.95, 0.95, 0.95, 1.85] : doorway], 0, 0, r, 0);
    if (i === 0) {
      box('silver', 1.98, 0.05, 0.06, 0, 1.875, r - 0.03); box('silver', 1.98, 0.05, 0.06, 0, 0.925, r - 0.03);
      box('silver', 0.05, 1.0, 0.06, -0.975, 1.4, r - 0.03); box('silver', 0.05, 1.0, 0.06, 0.975, 1.4, r - 0.03);
      plane('glass', 1.9, 0.9, 0, 1.4, r - 0.004, 0, Math.PI);
      plate('最後尾', 'THE VERY BACK OF THE TRAIN', 0, 2.08, r - 0.02, Math.PI);
    } else {
      doorFrame(r, -0.035);
      plate(`${car.dataset.no}号車  ${car.dataset.ja}`, (car.dataset.name || '').toUpperCase(), 0, 2.1, r - 0.02, Math.PI);
    }
    holed('cream', -HW - 0.04, -0.04, HW + 0.04, HT + 0.04, [doorway], 0, 0, f, 0);
    doorFrame(f, 0.035);
    slidingDoor(f);
    ledPanel(f);
    const nx = cars[i + 1];
    plate(nx ? `→ ${nx.dataset.no}号車  ${nx.dataset.ja}` : '→ 運転室', nx ? (nx.dataset.name || '').toUpperCase() : "DRIVER'S CAB", 0, 2.07, f + 0.03, 0, 0.5);
    for (const s of [-1, 1]) box('panel', 0.6, W0 - 0.02, 0.02, s * 1.03, (W0 - 0.02) / 2, f + 0.012);
    // the gangway to the next coach (bellows), or nothing before the cab
    if (i < NC - 1) {
      const gm = f - GW / 2;
      box('dark', 1.12, 0.03, GW + 0.08, 0, -0.016, gm); box('dark', 1.12, 0.04, GW + 0.08, 0, 1.99, gm);
      for (const s of [-1, 1]) box('dark', 0.04, 2.02, GW + 0.08, s * 0.53, 1.0, gm);
      for (let k = 0; k < 5; k++) { const z = f - 0.14 - k * 0.23; for (const s of [-1, 1]) box('rib', 0.07, 2.0, 0.05, s * 0.5, 1.0, z); box('rib', 1.04, 0.07, 0.05, 0, 1.96, z); }
    }
    // seats and furniture, by the coach's theme
    if (th === 'commute') commuterCar(i); else if (th === 'gallery') galleryCar(i); else if (th === 'zashiki') zashikiCar(i); else boxSeats(i);
    // lamps
    if (th === 'commute') { for (let z = r - 1.2; z > f + 1; z -= 1.6) for (const s of [-1, 1]) box('lamp', 0.09, 0.035, 1.3, s * 0.56, HT - 0.02, z); }
    else if (th === 'zashiki') { for (let z = r - 4.9; z > f + 1.2; z -= 3.3) lantern(0, z); }
    else for (let z = r - 1.6; z > f + 1; z -= 2.6) { put('lamp', new T.SphereGeometry(0.12, 14, 8, 0, TAU, 0, Math.PI / 2), 0, HT - 0.005, z, Math.PI); put('brass', new T.CylinderGeometry(0.14, 0.14, 0.015, 16), 0, HT - 0.006, z); }
  }
  const keep = [];                                   // places kept free for a visitor who sits down
  const seatList = [];                               // where a rider can sit: x, seat height, z, which way they face, kneeling?
  function boxSeats(i) {
    const r = zR(i), key = 'seat' + i;
    for (const d of WINS) for (const s of [-1, 1]) {
      const zc = r - d, xc = s * 0.93;
      for (const f of [-1, 1]) {
        const zb = zc + f * 1.03, zs = zc + f * 0.69;
        box('seatFrame', 0.84, 0.34, 0.48, xc, 0.19, zs);
        box(key, 0.86, 0.13, 0.52, xc, 0.42, zs);
        box(key, 0.86, 0.7, 0.12, xc, 0.84, zb, f * 0.12);
        box('cloth', 0.34, 0.2, 0.014, xc - 0.2, 1.06, zb - f * 0.04, f * 0.12); box('cloth', 0.34, 0.2, 0.014, xc + 0.2, 1.06, zb - f * 0.04, f * 0.12);
        box('seatFrame', 0.06, 0.18, 0.44, s * 0.5, 0.6, zs);
        for (const dx of [-0.2, 0.2]) seatList.push({ x: xc + dx, y: 0.485, z: zs, ry: f > 0 ? Math.PI : 0, sp: [xc + dx, zc] });
      }
      box('sill', 0.3, 0.03, 0.46, s * (HW - 0.17), 0.79, zc); box('brass', 0.02, 0.14, 0.02, s * (HW - 0.06), 0.72, zc);
    }
    for (const d of PANS) for (const s of [-1, 1]) box('heater', 0.16, 0.26, 2.2, s * (HW - 0.09), 0.13, r - d);
  }
  const straps = [];
  function commuterCar(i) {
    const r = zR(i), f = zF(i), mid = r - CL / 2, key = 'seat' + i, len = CL - 2.2;
    for (const s of [-1, 1]) {
      box('seatFrame', 0.44, 0.34, len, s * (HW - 0.25), 0.17, mid);
      box(key, 0.52, 0.12, len, s * (HW - 0.27), 0.4, mid);
      box(key, 0.1, 0.4, len, s * (HW - 0.07), 0.66, mid, 0, 0, s * 0.1);
      for (let z = r - 1.1 - 2.3; z > f + 1.2; z -= 2.3) box('chrome', 0.04, 0.5, 0.04, s * (HW - 0.4), 0.6, z);  // seat dividers
      rodZ('chrome', 0.014, CL - 1.6, s * 0.62, 2.2, mid);
      for (let z = r - 1; z > f + 0.9; z -= 2) box('chrome', 0.012, 0.15, 0.012, s * 0.62, 2.28, z);
      for (let z = r - 1.1; z > f + 1.1; z -= 0.56) straps.push([s * 0.62, z]);
      for (let z = r - 1.5; z > f + 1.4; z -= 0.62) seatList.push({ x: s * (HW - 0.34), y: 0.46, z, ry: -s * Math.PI / 2, sp: [s * (HW - 0.82), z] });
    }
    for (const z of [r - 3.4, mid, f + 3.4]) for (const s of [-1, 1]) rodY('chrome', 0.018, 2.2, s * 0.86, 1.1, z);   // grab poles at the seat ends
  }
  function galleryCar(i) {
    const r = zR(i), key = 'seat' + i;
    for (const d of WINS) {
      const zc = r - d;
      for (const k of [-1, 1]) {                       // lounge chairs facing the right-hand windows
        const z = zc + k * 0.6;
        box('woodDark', 0.46, 0.36, 0.46, 0.86, 0.18, z);
        box(key, 0.52, 0.12, 0.52, 0.86, 0.42, z);
        box(key, 0.12, 0.62, 0.52, 0.56, 0.8, z, 0, 0, 0.16);
        box('woodDark', 0.5, 0.05, 0.06, 0.82, 0.62, z + 0.27); box('woodDark', 0.5, 0.05, 0.06, 0.82, 0.62, z - 0.27);
        seatList.push({ x: 0.9, y: 0.48, z, ry: Math.PI / 2, sp: [0.86, zc] });
      }
      box('sill', 0.3, 0.03, 0.6, HW - 0.17, 0.79, zc);
      // on the left, a padded bench under each window to sit and look at the photos opposite
      box('woodDark', 0.42, 0.34, 2.0, -(HW - 0.24), 0.17, zc); box(key, 0.48, 0.12, 2.0, -(HW - 0.26), 0.4, zc);
      for (const dz of [-0.5, 0.5]) seatList.push({ x: -(HW - 0.32), y: 0.46, z: zc + dz, ry: Math.PI / 2, sp: [-(HW - 0.78), zc + dz] });
    }
  }
  function lantern(x, z) {
    rodY('black', 0.006, 0.22, x, HT - 0.11, z);
    put('lantern', new T.CylinderGeometry(0.15, 0.15, 0.34, 14, 1, true), x, 2.05, z);
    put('black', new T.CylinderGeometry(0.12, 0.12, 0.035, 14), x, 2.23, z); put('black', new T.CylinderGeometry(0.12, 0.12, 0.035, 14), x, 1.87, z);
  }
  function zashikiCar(i) {
    const r = zR(i), f = zF(i), mid = r - CL / 2, len = CL - 1.6;
    for (const s of [-1, 1]) {
      box('woodDark', 0.86, 0.3, len, s * 0.98, 0.15, mid);
      plane('tatami', 0.84, len, s * 0.98, 0.302, mid, -Math.PI / 2, 0, 1, len / 1.8);
      box('woodDark', 0.04, 0.04, len, s * 0.56, 0.31, mid);
      WINS.forEach(d => {
        const zc = r - d;
        box('lacquer', 0.6, 0.04, 0.8, s * 0.98, 0.64, zc);
        for (const a of [-1, 1]) for (const b of [-1, 1]) box('lacquer', 0.04, 0.32, 0.04, s * 0.98 + a * 0.26, 0.47, zc + b * 0.36);
        for (const b of [-1, 1]) { box('zabuton', 0.5, 0.07, 0.5, s * 0.98, 0.335, zc + b * 0.72); seatList.push({ x: s * 0.98, y: 0.37, z: zc + b * 0.72, ry: b > 0 ? Math.PI : 0, seiza: true, sp: [s * 0.42, zc + b * 0.72] }); }
      });
    }
    // the table by the clear window is laid for a visitor: tea, a sweet, and a camera left by whoever sat here last
    { const z = r - WINS[1], x = -0.98, y = 0.66, sy = W0 + 0.002;
      const cup = (cx, cz) => { put('cream', new T.CylinderGeometry(0.042, 0.032, 0.075, 14), cx, y + 0.038, cz); put('cabWall', new T.CylinderGeometry(0.036, 0.036, 0.004, 14), cx, y + 0.074, cz); };
      cup(x - 0.12, z + 0.1);
      put('dash', new T.SphereGeometry(0.075, 14, 10), x - 0.02, y + 0.06, z - 0.16); put('dash', new T.CylinderGeometry(0.012, 0.018, 0.09, 8), x - 0.1, y + 0.075, z - 0.12, 0.5, 0, 0.8); put('black', new T.SphereGeometry(0.014, 8, 6), x - 0.02, y + 0.14, z - 0.16);
      put('cabWall', new T.CylinderGeometry(0.075, 0.06, 0.012, 18), x + 0.06, y + 0.008, z + 0.06); put('cloth', new T.SphereGeometry(0.026, 10, 8), x + 0.045, y + 0.034, z + 0.045); put('zabuton', new T.BoxGeometry(0.03, 0.026, 0.05), x + 0.085, y + 0.028, z + 0.08);
      const cz = z - 0.34, cxx = -(HW - 0.11);                                                      // the camera, on the sill
      box('black', 0.048, 0.05, 0.12, cxx, sy + 0.026, cz, 0, 0.35); box('silver', 0.05, 0.02, 0.12, cxx, sy + 0.06, cz, 0, 0.35); box('silver', 0.045, 0.018, 0.045, cxx, sy + 0.078, cz, 0, 0.35); put('black', new T.CylinderGeometry(0.026, 0.029, 0.045, 14), cxx + 0.042, sy + 0.03, cz - 0.015, 0, 0.35, Math.PI / 2); }
    // a noren hangs in the doorway as you come in
    const nt = textTex(512, 200, g => {
      g.clearRect(0, 0, 512, 200);
      for (let k = 0; k < 3; k++) { g.fillStyle = '#23365e'; g.fillRect(k * 172, 0, 168, 200); }
      g.fillStyle = '#f3efe4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 96px ${JP}`;
      ['寄', 'り', '道'].forEach((c, k) => g.fillText(c, k * 172 + 84, 108));
    });
    const noren = new T.Mesh(new T.PlaneGeometry(0.9, 0.3), new T.MeshStandardMaterial({ map: nt, alphaTest: 0.5, side: T.DoubleSide, roughness: 1 }));
    noren.position.set(0, 1.81, r - 0.08); scene.add(noren);
    rodZ('wood', 0.015, 0.02, 0, 1.96, r - 0.08); box('wood', 0.96, 0.03, 0.03, 0, 1.955, r - 0.08);
  }
  function cabRoom() {
    const f = CAB, front = CAB - CABL, mid = (f + front) / 2;
    plane('dark', 2 * HW + 0.06, CABL + 0.06, 0, 0, mid, -Math.PI / 2); plane('cabWall', 2 * HW + 0.06, CABL + 0.06, 0, HT, mid, Math.PI / 2);
    for (const s of [-1, 1]) {
      holed('cabWall', -0.04, -0.04, CABL + 0.04, HT + 0.04, [[0.35, 1.08, 1.85, 1.9]], s * HW, 0, f, Math.PI / 2);
      box('cream', 0.05, 0.05, 1.56, s * (HW - 0.02), 1.08, f - 1.1); box('cream', 0.05, 0.05, 1.56, s * (HW - 0.02), 1.9, f - 1.1);
      plane('glass', 1.5, 0.82, s * (HW - 0.004), 1.49, f - 1.1, 0, -s * Math.PI / 2);
    }
    holed('cabWall', -HW - 0.04, -0.04, HW + 0.04, HT + 0.04, [[-1.15, 1.04, 1.15, 1.98]], 0, 0, front, 0);
    box('cream', 2.36, 0.05, 0.06, 0, 2.0, front + 0.03); box('cream', 2.36, 0.05, 0.06, 0, 1.02, front + 0.03);
    plane('glass', 2.3, 0.94, 0, 1.51, front + 0.004);
    box('dash', 2.7, 0.98, 0.7, 0, 0.49, front + 0.4); box('dashTop', 2.7, 0.05, 0.76, 0, 1.0, front + 0.4);
    box('seatFrame', 0.5, 0.5, 0.5, -0.45, 0.25, front + 1.35); box('seat' + (NC - 1), 0.56, 0.12, 0.52, -0.45, 0.56, front + 1.35); box('seat' + (NC - 1), 0.56, 0.75, 0.12, -0.45, 1.0, front + 1.64, 0.1);
    box('black', 0.14, 0.1, 0.14, 0.35, 1.07, front + 0.6); rodY('chrome', 0.012, 0.22, 0.35, 1.2, front + 0.6); put('black', new T.SphereGeometry(0.04, 10, 8), 0.35, 1.32, front + 0.6);
    plate('運転室', "DRIVER'S CAB", 0, 2.1, f - 0.03, Math.PI);
  }

  cars.forEach((c, i) => coach(i));
  cabRoom();
  flush();

  /* ---------- rain on the glass: beads that sit, and runs that find their way down and stream back as the train gathers speed ---------- */
  const wetU = { uT: { value: 0 }, uR: { value: 0 }, uV: { value: 0 }, uHi: { value: new T.Color('#dfe8f0') }, uLo: { value: new T.Color('#33404a') } };
  const wet = new T.Mesh(panes, AdityaWetGlass(T, wetU));
  wet.renderOrder = 6; wet.visible = false; scene.add(wet);

  /* ---------- the station's name board, seen from inside: it stands on the platform beside the cab, clear of every door ----------
     (two of them: the station you're at or coming to, and the one you just left as it slides away behind) */
  const SIGNZ = CAB - 3.2, SIGNX = -(HW + 1.6);   // its near end a good metre past the front coach's last door, beside the cab
  const signBoards = [0, 1].map(() => {
    const g = new T.Group(), fr = new T.Group();
    const face = new T.Mesh(new T.PlaneGeometry(4.4, 1.72), new T.MeshBasicMaterial({ color: '#ffffff' }));
    face.position.set(0, 1.1, 0.07); g.add(face);   // low enough that its name shows through the coach windows
    const back = new T.Mesh(new T.BoxGeometry(4.6, 1.9, 0.12), M.black); back.position.set(0, 1.1, 0); fr.add(back);
    for (const k of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(0.12, 0.2, 0.12), M.black); p.position.set(k * 1.9, 0.1, 0); fr.add(p); }
    g.add(fr); g.rotation.y = Math.PI / 2; g.visible = false; scene.add(g);
    return { g, face };
  });
  function setSigns(list) {
    signBoards.forEach((b, k) => {
      const it = list[k];
      if (!it || !it.map || Math.abs(it.offset) > 95) { b.g.visible = false; return; }
      // the board of the station you just left slides back along the front coach as you pull out, and is gone behind its end wall;
      // it never stands beside another coach's doors (the coaches are longer than a platform)
      if (it.leaving && (it.offset < -(SIGNZ - zR(NC - 1)) - 2.4 || st.z > zR(NC - 1) + 0.5)) { b.g.visible = false; return; }
      if (b.face.material.map !== it.map) { b.face.material.map = it.map; b.face.material.needsUpdate = true; }
      b.g.position.set(SIGNX, 0, SIGNZ - it.offset); b.g.visible = true;
    });
  }

  /* ---------- the side doors' leaves: one instanced mesh for every coach; the platform side (left) opens at stations ---------- */
  const LW = DWD / 2 + 0.01;
  const leafShape = rectPath(new T.Shape(), 0, 0, LW, DH);
  leafShape.holes.push(rectPath(new T.Path(), 0.07, 1.05, LW - 0.06, 1.72));
  const leafI = new T.InstancedMesh(new T.ExtrudeGeometry(leafShape, { depth: 0.03, bevelEnabled: false }), M.doorLeaf, sideDoors.length * 2);
  leafI.frustumCulled = false; scene.add(leafI);
  const doorSt = { open: 0, want: 0, shown: -1 };
  const _lq = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0)), _ls = new T.Vector3();
  function placeLeaves() {
    if (doorSt.shown === doorSt.open) return;
    doorSt.shown = doorSt.open;
    sideDoors.forEach((d, n) => [1, -1].forEach((k, j) => {
      const off = d.s < 0 ? -k * LW * 0.98 * doorSt.open : 0;
      _m.compose(_p.set(d.x - 0.015, 0, d.z + off), _lq, _ls.set(k, 1, 1));
      leafI.setMatrixAt(n * 2 + j, _m);
    }));
    leafI.instanceMatrix.needsUpdate = true;
  }
  placeLeaves();

  /* ---------- straps that swing as the train sways ---------- */
  let bandI = null, ringI = null;
  if (straps.length) {
    const bg = new T.BoxGeometry(0.026, 0.24, 0.008); bg.translate(0, -0.12, 0);
    const rg = new T.TorusGeometry(0.06, 0.011, 6, 18); rg.translate(0, -0.3, 0);
    bandI = new T.InstancedMesh(bg, new T.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.9 }), straps.length);
    ringI = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ color: '#e8e2d2', roughness: 0.5 }), straps.length);
    scene.add(bandI, ringI);
  }

  /* ---------- the exhibits: posters on the walls and hanging from the ceiling ---------- */
  const stops = [], tappable = [], prints = [];
  function wrap(g, text, x, y, maxW, lh, maxLines) {
    const words = text.split(/\s+/); let line = '', n = 0;
    for (const wd of words) {
      const t = line ? line + ' ' + wd : wd;
      if (g.measureText(t).width > maxW && line) {
        if (n === maxLines - 1) { g.fillText(line + '…', x, y + n * lh); return n + 1; }
        g.fillText(line, x, y + n * lh); n++; line = wd;
      } else line = t;
    }
    if (line) { g.fillText(line, x, y + n * lh); n++; }
    return n;
  }
  function cover(g, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
    g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }
  function blackHole(g, x, y, w, h) {
    g.fillStyle = '#0d0b14'; g.fillRect(x, y, w, h);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.6})`; g.fillRect(x + rand() * w, y + rand() * h, 1.6, 1.6); }
    const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.2;
    g.save(); g.translate(cx, cy); g.scale(1, 0.28);
    const disk = g.createRadialGradient(0, 0, R * 1.1, 0, 0, R * 2.6);
    disk.addColorStop(0, 'rgba(255,240,200,1)'); disk.addColorStop(0.4, 'rgba(255,150,60,.9)'); disk.addColorStop(1, 'rgba(255,90,30,0)');
    g.fillStyle = disk; g.beginPath(); g.arc(0, 0, R * 2.6, 0, TAU); g.fill(); g.restore();
    const ring = g.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.5);
    ring.addColorStop(0, 'rgba(255,235,190,1)'); ring.addColorStop(0.3, 'rgba(255,160,70,.8)'); ring.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = ring; g.beginPath(); g.arc(cx, cy, R * 1.5, 0, TAU); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.rect(x, cy, w, h); g.clip(); g.translate(cx, cy); g.scale(1, 0.28);
    const front = g.createRadialGradient(0, 0, R * 1.1, 0, 0, R * 2.6);
    front.addColorStop(0, 'rgba(255,245,215,1)'); front.addColorStop(0.45, 'rgba(255,160,70,.85)'); front.addColorStop(1, 'rgba(255,100,40,0)');
    g.fillStyle = front; g.beginPath(); g.arc(0, 0, R * 2.6, 0, TAU); g.fill(); g.restore();
  }
  function drawPoster(g, W, H, a, car, img, hanging) {
    const u = W / 1000, col = car.dataset.color || '#3f6a57';
    const kick = (a.querySelector('.ek') || {}).textContent || '', title = (a.querySelector('h3') || {}).textContent || '', line = (a.querySelector('.es') || {}).textContent || '';
    g.fillStyle = '#f6efdd'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,90,50,.05)'; for (let k = 0; k < 500; k++) g.fillRect(rand() * W, rand() * H, 2 * u, 2 * u);
    const band = (hanging ? 84 : 70) * u;
    g.fillStyle = col; g.fillRect(0, 0, W, band);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
    g.textAlign = 'left'; g.font = `700 ${(hanging ? 38 : 32) * u}px ${JP}`; wrap(g, kick, 30 * u, band / 2, W * 0.78, 40 * u, 1);
    g.textAlign = 'right'; g.font = `900 ${(hanging ? 38 : 32) * u}px ${JP}`; g.fillText(`${car.dataset.no}号車`, W - 30 * u, band / 2);
    let tx = 44 * u, tw = W - 88 * u, ty = band + 70 * u;
    const art = a.dataset.draw, hasImg = img && img.complete && (img.naturalWidth || img.width);
    if (hasImg || art) {
      const flip = !!a.dataset.live && (a.dataset.slot || '')[0] === 'R';       // on the right wall the reading card stands on the left, so the picture goes right
      const iw = W * 0.47, ih = H - band - 76 * u, ix = flip ? W - 36 * u - iw : 36 * u, iy = band + 34 * u;
      g.fillStyle = '#fffdf7'; g.fillRect(ix - 8 * u, iy - 8 * u, iw + 16 * u, ih + 16 * u);
      if (hasImg) cover(g, img, ix, iy, iw, ih);
      else if (art === 'bh') blackHole(g, ix, iy, iw, ih);
      else { g.fillStyle = col; g.fillRect(ix, iy, iw, ih); g.fillStyle = 'rgba(255,255,255,.92)'; g.textAlign = 'center'; g.font = `900 ${Math.min(iw / (a.dataset.mark || '字').length * 0.8, ih * 0.62)}px ${JP}`; g.fillText(a.dataset.mark || '', ix + iw / 2, iy + ih / 2 + 6 * u); }
      if (flip) { tx = 44 * u; tw = ix - tx - 40 * u; } else { tx = ix + iw + 46 * u; tw = W - tx - 40 * u; }
    } else if (a.dataset.mark) {
      g.save(); g.globalAlpha = 0.13; g.fillStyle = col; g.textAlign = 'right'; g.font = `900 ${H * 0.62}px ${JP}`; g.fillText(a.dataset.mark, W - 24 * u, H * 0.58); g.restore();
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#1c1a17';
    let big = (hasImg || art ? 58 : hanging ? 74 : 70) * u;
    g.font = `900 ${big}px ${JP}`;
    const longest = title.split(/\s+/).reduce((m, w) => Math.max(m, g.measureText(w).width), 0);
    if (longest > tw) { big *= tw / longest; g.font = `900 ${big}px ${JP}`; }
    const n = wrap(g, title, tx, ty + big * 0.4, tw, big * 1.12, hanging ? 2 : 3);
    let y = ty + big * 0.4 + n * big * 1.12 + 6 * u;
    if (a.dataset.rows) {
      a.dataset.rows.split(';').forEach(row => {
        const [l, rr] = row.split('|');
        g.fillStyle = '#c8432c'; g.font = `${30 * u}px ${DOT}`; g.fillText(l.trim(), tx, y + 30 * u);
        g.fillStyle = '#1c1a17'; g.font = `700 ${30 * u}px ${JP}`; wrap(g, rr.trim(), tx + 190 * u, y + 30 * u, tw - 190 * u, 32 * u, 1);
        g.fillStyle = 'rgba(28,26,23,.25)'; g.fillRect(tx, y + 46 * u, tw, 2 * u); y += 60 * u;
      });
    } else if (a.dataset.chips) {
      g.font = `600 ${27 * u}px ${SANS}`; let cx = tx, cy = y + 8 * u;
      a.dataset.chips.split(',').forEach(c => {
        const t = c.trim(), w = g.measureText(t).width + 28 * u;
        if (cx + w > tx + tw) { cx = tx; cy += 54 * u; }
        g.strokeStyle = '#1c1a17'; g.lineWidth = 2.5 * u; g.fillStyle = '#fbf8f0'; g.fillRect(cx, cy, w, 42 * u); g.strokeRect(cx, cy, w, 42 * u);
        g.fillStyle = '#1c1a17'; g.fillText(t, cx + 14 * u, cy + 30 * u); cx += w + 10 * u;
      });
    } else {
      g.fillStyle = '#4a453c'; g.font = `500 ${(hanging ? 36 : 32) * u}px ${SANS}`;
      wrap(g, line, tx, y + 34 * u, tw, (hanging ? 46 : 42) * u, hanging ? 2 : 4);
    }
    g.fillStyle = 'rgba(28,26,23,.5)'; g.fillRect(36 * u, H - 34 * u, W - 72 * u, 2 * u);
    g.font = `700 ${18 * u}px ${JP}`; g.textBaseline = 'middle'; g.fillText('アディティヤ線 · ADITYA LINE', 36 * u, H - 17 * u);
  }
  const living = window.AdityaPosters ? window.AdityaPosters(T, { reduce, mobile }) : null;   // the posters that move (posters.js)
  const posterMat = t => new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.1, roughness: 0.9 });
  function poster(a, car, w, h, hanging) {
    const q = mobile ? 0.7 : 1, W = Math.round((hanging ? 720 : 1000) * q), H = Math.round(W * h / w);
    let img = null;
    const t = textTex(W, H, g => drawPoster(g, W, H, a, car, img, hanging));
    if (a.dataset.img) { img = new Image(); img.onload = () => t.redraw(); img.src = a.dataset.img; }
    return t;
  }
  cars.forEach((car, i) => {
    const r = zR(i);
    [...car.querySelectorAll('.ex')].forEach(a => {
      const slot = a.dataset.slot || 'H', stop = { el: a, i, slot };
      if (slot === 'P') { (prints[i] = prints[i] || []).push(stop); stops.push(stop); return; }
      if (slot[0] === 'H') {
        const z = r - (slot === 'H2' ? 12.8 : car.dataset.theme === 'gallery' ? 1.3 : 3.4), w = 0.9, h = 0.56;   // the gallery's hangs by the door, clear of the photos
        const t = poster(a, car, w, h, true), m = posterMat(t);
        const g = new T.Group(); g.position.set(0, 2.06, z);
        const front = new T.Mesh(new T.PlaneGeometry(w, h), m); front.position.z = 0.006; g.add(front);
        const back = new T.Mesh(new T.PlaneGeometry(w, h), m); back.rotation.y = Math.PI; back.position.z = -0.006; g.add(back);
        const rail = new T.Mesh(new T.BoxGeometry(w + 0.04, 0.025, 0.025), M.brass); rail.position.y = h / 2 + 0.01; g.add(rail);
        for (const s of [-1, 1]) { const hk = new T.Mesh(new T.BoxGeometry(0.008, 0.06, 0.008), M.chrome); hk.position.set(s * 0.38, h / 2 + 0.05, 0); g.add(hk); }
        scene.add(g); front.userData.stop = back.userData.stop = stop; tappable.push(front, back);
        const sz = Math.min(z + 1.75, r - 0.3);
        Object.assign(stop, { z, side: 0, standZ: sz, yaw: 0, pitch: Math.atan2(2.06 - EYE, sz - z), mesh: g });
      } else {
        const s = slot[0] === 'L' ? -1 : 1, z = r - PANS[slot[1] === '2' ? 1 : 0], w = 1.84, h = 1.06;
        const t = poster(a, car, w, h, false);
        const m = new T.Mesh(new T.PlaneGeometry(w, h), posterMat(t));
        m.position.set(s * (HW - 0.045), 1.4, z); m.rotation.y = -s * Math.PI / 2; scene.add(m);
        const fr = new T.Mesh(new T.BoxGeometry(0.04, h + 0.12, w + 0.12), M.frameWood); fr.position.set(s * (HW - 0.02), 1.4, z); scene.add(fr);
        const lampB = new T.Mesh(new T.BoxGeometry(0.1, 0.03, 0.5), M.brass); lampB.position.set(s * (HW - 0.08), 2.0, z); scene.add(lampB);
        m.userData.stop = stop; tappable.push(m);
        if (living && a.dataset.live) {                  // laid over the picture drawPoster prints on the left of the poster
          const u = w / 1000, Hu = h / u, iw = 470, ih = Hu - 146;
          living.on(a.dataset.live, m, z, (s > 0 ? 1 : -1) * (464 - iw / 2) * u, (Hu / 2 - 104 - ih / 2) * u, iw * u, ih * u, a.dataset.src);
        }
        Object.assign(stop, { z, side: s, x: -s * 0.3, standZ: z + 0.84, yaw: -s * 1.1, pitch: -0.1, mesh: m });
      }
      stops.push(stop);
    });
  });
  // photographs on the gallery wall, hung salon style: tall prints alone, wide ones in pairs
  const printMats = [];
  prints.forEach((list, i) => {
    if (!list) return;
    const cols = [];
    for (let k = 0; k < list.length; k++) {
      const ar = +list[k].el.dataset.ar || 1;
      if (ar > 1 && list[k + 1] && +list[k + 1].el.dataset.ar > 1) { cols.push([list[k], list[k + 1]]); k++; }
      else cols.push([list[k]]);
    }
    const wOf = c => c.length > 1 || (+c[0].el.dataset.ar || 1) > 1 ? 1.0 : 0.7;
    const u0 = 2.25, u1 = CL - 1.15, used = cols.reduce((m, c) => m + wOf(c) + 0.12, 0), gap = (u1 - u0 - used) / Math.max(1, cols.length - 1);
    let u = u0, r = zR(i);
    cols.forEach(c => {
      const cw = wOf(c), zc = r - (u + (cw + 0.12) / 2);
      c.forEach((stop, k) => {
        const ar = +stop.el.dataset.ar || 1, w = ar > 1 ? cw : cw, h = ar > 1 ? w / ar : Math.min(1.3, w / ar);
        const y = c.length > 1 ? (k === 0 ? 1.83 : 1.0) : 1.42;
        const g = new T.Group(); g.position.set(-(HW - 0.035), y, zc); g.rotation.y = Math.PI / 2;
        const fr = new T.Mesh(new T.BoxGeometry(w + 0.16, h + 0.16, 0.04), M.frameWood); g.add(fr);
        const mt = new T.Mesh(new T.PlaneGeometry(w + 0.1, h + 0.1), M.mat); mt.position.z = 0.021; g.add(mt);
        const pm = new T.MeshStandardMaterial({ color: '#cfc6b4', roughness: 0.8, emissive: '#000000', emissiveIntensity: 0.14 });
        const ph = new T.Mesh(new T.PlaneGeometry(w, h), pm); ph.position.z = 0.023; g.add(ph);
        scene.add(g); ph.userData.stop = stop; tappable.push(ph);
        printMats.push([pm, stop.el.dataset.thumb || stop.el.dataset.img]);
        const pitch = Math.atan2(y - EYE, 1.86);
        Object.assign(stop, { z: zc, side: -1, x: 0.3, standZ: zc + 0.84, yaw: 1.1, pitch, mesh: g, photo: true });
      });
      const lampB = new T.Mesh(new T.BoxGeometry(0.1, 0.03, cw * 0.6), M.brass); lampB.position.set(-(HW - 0.08), 2.28, zc); scene.add(lampB);
      u += cw + 0.12 + gap;
    });
  });
  let printsLoaded = false;
  function loadPrints() {                            // only when someone first walks in, so the page itself stays light
    if (printsLoaded) return; printsLoaded = true;
    const ld = new T.TextureLoader();
    printMats.forEach(([m, src]) => ld.load(src, t => { t.anisotropy = 4; m.map = t; m.emissiveMap = t; m.emissive.set('#ffffff'); m.color.set('#ffffff'); m.needsUpdate = true; }));
  }
  const cabStop = { cab: true, i: NC, z: CAB, standZ: ZMIN + 0.05, yaw: 0, pitch: 0 };
  stops.sort((a, b) => b.standZ - a.standZ || a.side - b.side || b.pitch - a.pitch);
  stops.push(cabStop);
  tappable.push(doors[doors.length - 1].g.children[0]); doors[doors.length - 1].g.children[0].userData.stop = cabStop;

  scene.traverse(m => { if (m.material && m.material.transparent) m.layers.set(1); });      // glass is drawn last, over the world outside

  /* ---------- light: the world's daylight through the windows, lamps at dusk ---------- */
  const hemi = new T.HemisphereLight(0xffffff, 0xa88d6e, 0.6), amb = new T.AmbientLight(0xffffff, 0.14), sunL = new T.DirectionalLight(0xffffff, 0.35), lamp = new T.PointLight('#ffd9a0', 0.4, 9, 1.4);
  scene.add(hemi, amb, sunL, lamp);
  const cTmp = new T.Color(), white = new T.Color('#ffffff');

  /* ---------- the walk's own screen: card, bar, hint ---------- */
  const ui = document.getElementById('walkui'), card = document.getElementById('wcard'), hint = document.getElementById('whint');
  const carLabel = document.getElementById('wcar'), dotsEl = document.getElementById('wdots');
  const cabTpl = document.querySelector('#coaches .cabin');
  const dots = [];
  cars.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Car ${c.dataset.no}: ${c.dataset.name}`); b.title = `${c.dataset.no}号車 · ${c.dataset.name}`;
    b.addEventListener('click', () => { const s = stops.find(x => x.i === i && x.slot === 'H') || stops.find(x => x.i === i); if (s) glideTo(s); });
    dotsEl.appendChild(b); dots.push(b);
  });
  { const b = document.createElement('button'); b.type = 'button'; b.className = 'cabdot'; b.setAttribute('aria-label', "The driver's cab"); b.title = "運転室 · Driver's cab";
    b.addEventListener('click', () => glideTo(cabStop)); dotsEl.appendChild(b); dots.push(b); }
  document.getElementById('wnext').addEventListener('click', () => go(1));
  document.getElementById('wprev').addEventListener('click', () => go(-1));
  let shown = null, cardTimer = 0, notice = '', hintTimer = 0;
  function fillCard(s) {
    if (s.cab) {
      card.innerHTML = cabTpl ? cabTpl.innerHTML : '';
      const b = card.querySelector('[data-cab]'); if (b) b.addEventListener('click', () => opt.onCab && opt.onCab());
      return;
    }
    const a = s.el, img = a.dataset.img, alt = (a.dataset.alt || (a.querySelector('h3') || {}).textContent || '').replace(/"/g, '&quot;');
    card.innerHTML = (img ? `<img class="wimg" src="${img}" alt="${alt}">` : '') + a.innerHTML;
  }
  function showCard(s) {
    clearTimeout(cardTimer);
    if (s === shown) return;
    shown = s;
    card.classList.remove('on');
    if (!s) { cardTimer = setTimeout(() => { if (!shown) card.innerHTML = ''; }, 400); return; }
    cardTimer = setTimeout(() => { fillCard(s); card.classList.toggle('right', s.side === -1); card.classList.toggle('photo', !!s.photo); card.scrollTop = 0; card.classList.add('on'); }, reduce ? 0 : 160);
  }
  function setHint(text, ms) {
    clearTimeout(hintTimer);
    hint.textContent = notice || text || '';
    hint.classList.toggle('on', !!(notice || text));
    if (!notice && text && ms) hintTimer = setTimeout(() => { if (!notice) hint.classList.remove('on'); }, ms);
  }
  const hideHint = () => { if (!notice) { clearTimeout(hintTimer); hint.classList.remove('on'); } };
  const startHint = matchMedia('(pointer: coarse)').matches
    ? 'Swipe up to walk forward, drag sideways to look around, or tap Next.'
    : 'Scroll or use ↑ ↓ to walk. Drag to look around. Next › goes stop by stop.';

  /* ---------- the window seat: sit down, and the world goes by ---------- */
  const seatOf = i => { const c = SEAT[cars[i].dataset.theme] || SEAT.study; return { i, x: c.x, y: c.y, z: zR(i) - WINS[1] + c.dz, yaw: c.yaw, pitch: c.pitch }; };
  const kept = k => { if (puss && puss.seat === k) return true; const s = seatList[k]; if (crew && crew.keeps(s)) return true; const i = Math.max(0, Math.min(NC - 1, Math.floor(-s.z / PITCH))), v = seatOf(i); return Math.abs(s.z - v.z) < 0.75 && Math.sign(s.x) === Math.sign(v.x); };   // riders leave the visitor's own place free

  /* ---------- some days the station's cat is on board, asleep on somebody's seat ---------- */
  let puss = null;
  function bringCat(on) {
    if (puss) { scene.remove(puss.g); puss.mesh.geometry.dispose(); puss = null; if (opt.onCat) opt.onCat(false); }
    const PPL = window.AdityaPeople;
    if (!on || !PPL || !PPL.makeCat || !opt.onCat || (!opt.always && Math.random() > 0.72)) return;
    const taken = new Set([...riderMeshes.values()].map(P => P.seat)), first = Math.floor(Math.random() * 3);
    const spots = seatList.map((q, k) => k).filter(k => { const q = seatList[k], c = seatCoach(q); return c >= first && c <= first + 1 && !taken.has(q) && !kept(k) && !q.seiza; });
    if (!spots.length) return;
    const k = spots[Math.floor(Math.random() * spots.length)], q = seatList[k], col = opt.onCat(true); if (!col) return;
    puss = PPL.makeCat(T, col[0], col[1]); puss.seat = k; puss.k = 0; puss.sleep = 1; puss.g.scale.setScalar(1.12); puss.g.position.set(q.x, q.y + 0.0, q.z); puss.g.rotation.y = q.ry + 0.9; puss.y = puss.g.rotation.y; scene.add(puss.g);
  }
  function catStep(t, dt) {
    if (!puss) return;
    const g = puss.g.position, d = Math.hypot(g.x - st.x, g.z - st.z), near = d < 2.5; g.y; puss.sleep += ((near ? 0 : 1) - puss.sleep) * Math.min(1, dt * (near ? 2.4 : 0.6));
    const z = puss.sleep, br = Math.sin(t * 1.5) * 0.012 * z;
    puss.body.position.y = 0.09; puss.body.rotation.x = 0; puss.mesh.position.y = -0.02; puss.body.scale.set(1 + br, 1 + br * 2, 1);
    puss.head.position.set(0.02, 0.13 + (1 - z) * 0.1, 0.17); const a = Math.atan2(st.x - g.x, st.z - g.z) - puss.y; puss.head.rotation.set(0.35 * z - 0.18 * (1 - z), Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a)))) * (1 - z) + 0.7 * z, 0.35 * z);
    puss.tail.position.set(0.02, 0.06, -0.16); puss.tail.rotation.set(-1.35, 0, 0.9 + Math.sin(t * 0.8) * 0.15 + (1 - z) * Math.sin(t * 3) * 0.2);
    puss.legs.forEach((l, k) => { l.position.y = 0.035; l.rotation.x = k < 2 ? -1.3 : 1.2; });
  }

  /* ---------- the walker ---------- */
  const st = { active: false, z: ZMAX, x: 0, xT: 0, v: 0, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, roll: 0, glide: null, aim: false, still: 0, lookT: -9, glanced: false, gz: 0, cur: -1, t: 0, step: 0, car: -1, focus: null, seat: null, seatK: 0, up: null, mx: 0, my: 0, sx: 0, sy: 0 };
  const keys = { f: 0, b: 0, l: 0, r: 0 };
  let swZ = 0, swZv = 0, swX = 0, swXv = 0;
  const angDiff = (a, b) => { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); return d; };
  function glideTo(s) {
    if (!s) return;
    st.glide = s; st.xT = s.x || 0; st.cur = stops.indexOf(s); st.yawT = st.yaw + angDiff(s.yaw, st.yaw); st.pitchT = s.pitch; st.aim = true; st.lookT = -9;
    hideHint();
  }
  function go(dir) {
    const near = st.cur >= 0 && Math.abs(st.z - stops[st.cur].standZ) < 0.3;
    let idx = -1;
    if (near) idx = st.cur + dir;
    else if (dir > 0) idx = stops.findIndex(s => s.standZ < st.z - 0.05);
    else for (let k = stops.length - 1; k >= 0; k--) if (stops[k].standZ > st.z + 0.05) { idx = k; break; }
    if (idx >= 0 && idx < stops.length) glideTo(stops[idx]);
    else if (dir < 0) { st.glide = { standZ: ZMAX }; st.cur = -1; st.yawT = 0; st.pitchT = 0; }
  }
  function nearest(maxDz) {
    let best = null, bs = 1e9;
    for (const s of stops) {
      if (s.cab) continue;
      const dz = Math.abs(st.z - s.standZ); if (dz > maxDz) continue;
      const sc = dz + Math.abs(angDiff(st.yaw, s.yaw)) * 0.35 + Math.abs(st.pitch - s.pitch) * 0.3;
      if (sc < bs) { bs = sc; best = s; }
    }
    return best;
  }

  /* --- input --- */
  const drag = { on: false, id: -1, x: 0, y: 0, sx: 0, sy: 0, moved: false, axis: '', walk: false, vY: 0, t: 0, type: '' };
  const clampZ = () => { if (st.z > ZMAX) { st.z = ZMAX; if (st.v < 0) st.v = 0; } if (st.z < ZMIN) { st.z = ZMIN; if (st.v > 0) st.v = 0; } };
  canvas.addEventListener('pointerdown', e => {
    if (!st.active || (e.pointerType === 'mouse' && e.button !== 0)) return;
    Object.assign(drag, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, axis: '', walk: false, vY: 0, t: performance.now(), type: e.pointerType });
    try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag.on || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dtm = Math.max(1, now - drag.t);
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    const tx = e.clientX - drag.sx, ty = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(tx, ty) > 7) {
      drag.moved = true;
      drag.axis = drag.type !== 'mouse' && Math.abs(ty) > Math.abs(tx) * 1.15 ? 'walk' : 'look';
      hideHint();
    }
    if (!drag.moved) return;
    if (st.seat) { st.sx = Math.max(-0.9, Math.min(0.9, st.sx + dx * 0.0032)); st.sy = Math.max(-0.35, Math.min(0.35, st.sy + dy * 0.0026)); st.lookT = st.t; return; }
    if (drag.axis === 'walk') {
      st.glide = null; drag.walk = true;
      const dz = dy * 0.013; st.z += dz; clampZ();
      drag.vY = drag.vY * 0.6 + (-dz / (dtm / 1000)) * 0.4;
    } else {
      st.yaw += dx * 0.0042; st.pitch = Math.max(-0.6, Math.min(0.6, st.pitch + dy * 0.0034));
      st.yawT = st.yaw; st.pitchT = st.pitch; st.aim = false; st.lookT = st.t;
    }
  });
  function endDrag(e) {
    if (!drag.on || e.pointerId !== drag.id) return;
    drag.on = false;
    if (!drag.moved && e.type === 'pointerup') { if (st.seat) { if (opt.onStand) opt.onStand(); } else tap(e.clientX, e.clientY); }
    if (drag.walk) { st.v = Math.max(-3, Math.min(3, drag.vY)); drag.walk = false; }
  }
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function tap(cx, cy) {
    const rc = canvas.getBoundingClientRect();
    ndc.set((cx - rc.left) / rc.width * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
    cam.updateMatrixWorld(); ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(tappable, false)[0];
    if (hit && hit.distance < 14) glideTo(hit.object.userData.stop);
  }
  addEventListener('wheel', e => {
    if (!st.active) return;
    if (e.target.closest && e.target.closest('.wcard')) return;
    e.preventDefault();
    if (st.seat || st.up) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    st.glide = null; st.v = Math.max(-3.2, Math.min(3.2, st.v + d * 0.024)); hideHint();
  }, { passive: false });
  const typing = e => e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
  addEventListener('keydown', e => {
    if (!st.active || st.seat || st.up || e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    const k = e.key.toLowerCase(), onBtn = e.target.closest && e.target.closest('button, a');
    let used = true;
    if (k === 'arrowup' || k === 'w') keys.f = 1;
    else if (k === 'arrowdown' || k === 's') keys.b = 1;
    else if (k === 'arrowleft' || k === 'a') keys.l = 1;
    else if (k === 'arrowright' || k === 'd') keys.r = 1;
    else if (k === 'pagedown' || k === 'n' || (k === ' ' && !onBtn)) go(1);
    else if (k === 'pageup' || k === 'p') go(-1);
    else if (k === 'enter' && !onBtn && st.focus && st.focus.cab) { if (opt.onCab) opt.onCab(); }
    else used = false;
    if (used) { e.preventDefault(); hideHint(); }
  });
  addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') keys.f = 0; else if (k === 'arrowdown' || k === 's') keys.b = 0;
    else if (k === 'arrowleft' || k === 'a') keys.l = 0; else if (k === 'arrowright' || k === 'd') keys.r = 0;
  });
  addEventListener('pointermove', e => { if (st.seat && e.pointerType === 'mouse') { st.mx = e.clientX / innerWidth - 0.5; st.my = e.clientY / innerHeight - 0.5; } }, { passive: true });
  addEventListener('blur', () => { keys.f = keys.b = keys.l = keys.r = 0; });

  /* ---------- riders: the people who got on at the stations, in the seats (life.js chooses who and where) ---------- */
  const riderMeshes = new Map(), riderGroup = new T.Group(); scene.add(riderGroup);
  // every rider walks one unbroken way: in through an open door, along the aisle, a step to the seat and down into it;
  // out the same way, onto the platform, where the station takes them over. Nobody appears or vanishes in view.
  const OUTX = -(HW + 0.55), SILLX = -(HW - 0.3);
  const seatCoach = seat => Math.max(0, Math.min(NC - 1, Math.floor(-seat.z / PITCH)));
  const platformDoors = ci => sideDoors.filter(d => d.s < 0 && d.ci === ci);
  let usable = new Set();
  const wp = (x, z, o) => Object.assign([x, z], o || {});
  function setRiders(list) {
    const PPL = window.AdityaPeople;
    if (!PPL) return;
    const keep = new Set();
    list.forEach(r => {
      const seat = seatList[r.seat];
      if (!seat) return;
      keep.add(r.id);
      if (riderMeshes.has(r.id)) return;
      const P = PPL.make(T, r.look);
      const k = r.id % 4; P.habit = r.look.habit || (r.id % 9 === 5 ? 'doze' : r.id % 7 === 3 ? 'window' : null); P.arm = P.habit === 'eat' ? 'eat' : P.habit === 'read' ? 'hold' : P.habit ? 'lap' : k === 0 ? 'phone' : k === 1 ? 'hold' : 'lap';
      P.seat = seat; P.seed = r.id * 1.7; P.ph = 0; P.rid = r.id;
      const door = r.door !== undefined ? sideDoors[r.door] : null;
      if (st.active && !reduce && door && door.s < 0) {
        // stepping in from the platform through the door they walked up to
        P.path = [wp(OUTX, door.z), wp(SILLX, door.z, { gate: true }), wp(-0.05, door.z), wp(0, seat.sp[1]), wp(seat.sp[0], seat.sp[1], { sit: true })];
        P.root.position.set(OUTX, 0, door.z); P.root.rotation.y = Math.PI / 2;   // facing in, toward +x
        P.hold(null);
      } else {
        P.root.position.set(seat.x, 0, seat.z); P.root.rotation.y = seat.ry;
        settle(P);
      }
      riderGroup.add(P.root); riderMeshes.set(r.id, P);
    });
    riderMeshes.forEach((P, id) => {
      if (keep.has(id) || P.leaving) return;
      if (!st.active || reduce) { dropRider(id, P); return; }
      // their stop: get up, walk to a door that opens onto the platform, and step out
      P.leaving = true; P.hold(null); P.lunch(false); P.arm = 'none'; P.head.rotation.set(0, 0, 0);
      const doors = platformDoors(seatCoach(P.seat)), sz = P.seat.sp[1];
      const far = d => Math.abs(d.z - sz) + (Math.abs(d.z - st.z) < 1.5 ? 50 : 0);                  // not the door you're standing at, if there's another
      const pick = doors.filter(d => usable.has(d.id)).sort((a, b) => far(a) - far(b))[0]
        || doors.sort((a, b) => Math.abs(a.z - sz) - Math.abs(b.z - sz))[0];
      P.door = pick;
      P.trans = { k: 0, sit: false, from: [P.seat.x, P.seat.z], to: P.seat.sp.slice() };
      P.path = [wp(0, sz), wp(0, pick.z), wp(SILLX, pick.z, { sill: true }), wp(OUTX, pick.z, { gate: true, out: true })];
    });
  }
  // what they do once they're sitting: eat an ekiben, read, look at a phone, or nothing much
  function settle(P) { P.hold(P.arm === 'eat' ? 'sticks' : P.arm === 'phone' ? 'phone' : P.arm === 'hold' ? 'book' : null); P.lunch(P.arm === 'eat'); }
  function dropRider(id, P) { riderGroup.remove(P.root); P.mesh.geometry.dispose(); riderMeshes.delete(id); }
  function sitOpts(P, t) { const b = Math.sin(t * 0.55 + P.seed); return { bite: P.arm === 'eat' ? Math.max(0, b) ** 3 : 0, sit: true, seatY: P.seat.y / P.look.h, seiza: P.seat.seiza, arm: P.arm, t: t + P.seed, cross: P.seed % 3 < 1 }; }
  // someone walking past you turns a little to one side, and you to the other
  const inTheWay = P => !st.seat && !st.up && Math.abs(P.root.position.z - st.z) < 2 && Math.abs(P.root.position.x - (P.off || 0)) < 0.6;
  const passLeft = () => sideDoors.some(d => d.s < 0 && Math.abs(d.z - st.z) < 1.5);        // standing by a door on the platform side: they go by on that side, and you make room on the other
  function riderStep(P, id, dt, t) {
    const pos = P.root.position; pos.x -= P.off || 0;
    riderWay(P, id, dt, t);
    if (!riderMeshes.has(id)) return;
    const want = P.trans || !inTheWay(P) ? 0 : passLeft() ? Math.min(0, -0.46 - pos.x) : Math.max(0, 0.42 - pos.x);
    P.off = (P.off || 0) + (want - (P.off || 0)) * Math.min(1, dt * 5); pos.x += P.off;
  }
  function riderWay(P, id, dt, t) {
    const PPL = window.AdityaPeople, pos = P.root.position;
    // sitting down or getting up: half a second, from the step beside the seat into it (or back)
    if (P.trans) {
      const tr = P.trans; tr.k = Math.min(1, tr.k + dt / 0.55);
      const e = tr.k * tr.k * (3 - 2 * tr.k), [fx, fz] = tr.from, [tx, tz] = tr.to;
      pos.x = fx + (tx - fx) * e; pos.z = fz + (tz - fz) * e;
      if (tr.sit) P.root.rotation.y += angDiff(P.seat.ry, P.root.rotation.y) * Math.min(1, dt * 7);
      const stand = { walk: 0, arm: 'none', t: t + P.seed };
      if (tr.sit) PPL.blendPose(P, stand, sitOpts(P, t), tr.k); else PPL.blendPose(P, sitOpts(P, t), stand, tr.k);
      P.body.rotation.z = 0;
      if (tr.k >= 1) {
        P.trans = null;
        if (tr.sit) { P.path = null; settle(P); }
      }
      return;
    }
    const w = P.path[0], [tx, tz] = w, dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz);
    // at the sill on the way out: if this door doesn't open onto the platform, use the coach's other one
    if (w.out && P.leaving && !usable.has(P.door.id)) {
      const other = platformDoors(P.door.ci).find(o2 => o2.id !== P.door.id && usable.has(o2.id));
      if (other) { P.door = other; P.path = [wp(-0.05, pos.z), wp(0, other.z), wp(SILLX, other.z, { sill: true }), wp(OUTX, other.z, { gate: true, out: true })]; return; }
      dropRider(id, P); return;                         // a coach you're not in, its door away from the platform: off out of sight
    }
    const held = w.gate && doorSt.open < 0.85;          // the doors are shut: wait at them
    const v = held ? 0 : 1.05 * dt;
    if (!held) {
      if (d <= v) {
        pos.x = tx; pos.z = tz; P.path.shift();
        if (w.sit) { P.trans = { k: 0, sit: true, from: [tx, tz], to: [P.seat.x, P.seat.z] }; P.path = []; }
        else if (w.out) { if (opt.onAlight) opt.onAlight(P.look, pos.x, pos.z); dropRider(id, P); return; }
      } else { pos.x += dx / d * v; pos.z += dz / d * v; }
      const hd = d > 1e-4 ? Math.atan2(dx, dz) : P.root.rotation.y;
      P.root.rotation.y += angDiff(hd, P.root.rotation.y) * Math.min(1, dt * 8);
      P.ph += dt * 6.5;
    }
    PPL.pose(P, { walk: held ? 0 : 1, phase: P.ph, arm: 'none', t: t + P.seed });
    P.body.rotation.z = 0;
  }
  // where a rider's head is turned: to the window, a book, their lunch, down in a doze, and up at you for a moment as you pass
  function headStep(P, seat, dt, t) {
    const h = P.head.rotation, near = Math.abs(seat.z - st.z) < 1.9 && !st.seat, asleep = P.habit === 'doze' && !(P.wake > 0);
    if (P.wake > 0) P.wake -= dt; else if (P.habit === 'doze' && Math.abs(joltNow) > 2.6) P.wake = 3 + P.seed % 2;              // the train pulls up: eyes open for a moment
    P.met = P.met || 0; if (!near) P.met = Math.max(0, P.met - dt * 0.25); 
    if (near && !asleep && P.met < 1) { P.met += dt * 0.5; P.see = 1; } else P.see = 0;
    let x = 0, y = Math.sin(t * 0.31 + P.seed) * 0.35, z = 0;
    if (P.see) { const a = Math.atan2(st.x - P.root.position.x, st.z - P.root.position.z) - P.root.rotation.y; y = Math.max(-1.25, Math.min(1.25, Math.atan2(Math.sin(a), Math.cos(a)))); x = P.habit === 'eat' ? 0.12 + Math.max(0, Math.sin(P.met * 3.1)) * 0.3 : -0.14; }
    else if (asleep) { x = 0.42 + Math.sin(t * 0.7 + P.seed) * 0.09 + Math.max(0, Math.sin(t * 0.21 + P.seed)) ** 12 * -0.35; y = 0.1; z = 0.2; }
    else if (P.habit === 'window' || (!P.habit && P.rid % 4 > 1)) { const a = (seat.x > 0 ? 1 : -1) * Math.PI / 2 - P.root.rotation.y; y = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(a), Math.cos(a)))) * 0.92 + Math.sin(t * 0.4 + P.seed) * 0.12; }
    else if (P.arm === 'hold' || P.arm === 'phone') { x = 0.36; y = 0.05; }
    else if (P.arm === 'eat') x = 0.3 - Math.max(0, Math.sin(t * 0.55 + P.seed)) ** 3 * 0.18;
    const k = reduce ? 1 : Math.min(1, dt * (P.see ? 5 : 2.2)); h.x += (x - h.x) * k; h.y += (y - h.y) * k; h.z += (z - h.z) * k;
    if (P.look.kid && P.see) P.arms[0].rotation.set(-2.5, 0, -0.3 + Math.sin(t * 10) * 0.3);                                    // the child waves
  }
  // the conductor (crew.js)
  const crew = window.AdityaCrew ? window.AdityaCrew(T, { st, scene, cam, reduce, NC, CL, PITCH, zR, zF, angDiff, doors, riders: riderMeshes, canvas, theme: i => cars[i].dataset.theme, quiet: on => { if (on) hideHint(); else if (st.active && !st.seat && st.z > ZMAX - 0.3 && Math.abs(st.yaw) < 0.4) setHint(startHint, 6000); } }) : null;
  let joltNow = 0;
  function poseRiders(t) {
    const PPL = window.AdityaPeople;
    if (!PPL || !riderMeshes.size) return;
    riderMeshes.forEach((P, id) => {
      const lk = P.look;
      P.root.scale.set(lk.w, lk.h, lk.w);
      const dt = Math.min(0.05, t - (P.lastT === undefined ? t : P.lastT)); P.lastT = t;
      if (P.path || P.trans) { riderStep(P, id, dt, t); return; }
      const seat = P.seat;
      PPL.pose(P, sitOpts(P, t));
      P.root.rotation.y = seat.ry + (reduce ? 0 : Math.sin(t * 0.3 + P.seed) * 0.08);
      P.body.rotation.z = reduce ? 0 : st.roll * 0.6;
      headStep(P, seat, dt, t);
    });
  }

  /* ---------- each frame ---------- */
  // sitting down, sitting, and getting up again: the eye travels between the aisle and the seat
  const ease = k => k * k * (3 - 2 * k);
  function seatStep(dt) {
    const s = st.seat || st.up, dir = st.seat ? 1 : -1;
    st.seatK = reduce ? (dir > 0 ? 1 : 0) : Math.max(0, Math.min(1, st.seatK + dir * dt / 1.5));
    const e = ease(st.seatK), a = s.from;
    if (!drag.on && st.t - st.lookT > 5) { const k = Math.exp(-dt * 0.7); st.sx *= k; st.sy *= k; }    // the gaze drifts back to the window
    const lx = reduce ? 0 : -st.mx * 0.5 + Math.sin(st.t * 0.11) * 0.035, ly = reduce ? 0 : -st.my * 0.2 + Math.sin(st.t * 0.083 + 1) * 0.012;
    st.gx += (lx - st.gx) * Math.min(1, dt * 1.8); st.gy += (ly - st.gy) * Math.min(1, dt * 1.8);
    st.x = a.x + (s.x - a.x) * e; st.z = a.z + (s.z - a.z) * e; st.eye = EYE + (s.y - EYE) * ease(Math.min(1, st.seatK * 1.15));
    st.yaw = a.yaw + angDiff(s.yaw, a.yaw) * e + (st.gx + st.sx) * e; st.pitch = a.pitch + (s.pitch - (innerHeight > innerWidth ? -0.09 : 0) - a.pitch) * e + (st.gy + st.sy) * e;
    st.v = 0; st.glide = null;
    if (!st.seat && st.seatK <= 0) { Object.assign(st, { up: null, x: a.x, xT: a.x, z: a.z, yaw: a.yaw, yawT: a.yaw, pitch: a.pitch, pitchT: a.pitch, glanced: true, gz: a.z, lookT: st.t }); }
  }
  // at once: arrive already seated (from outside). car: which coach (the one you're in, or the front one with the tatami)
  function sit(at, car) {
    const i = car === undefined ? Math.max(0, Math.min(NC - 1, Math.floor(-st.z / PITCH))) : car, v = seatOf(i);
    v.from = at ? { x: 0, z: v.z, yaw: 0, pitch: 0 } : { x: 0, z: Math.abs(st.z - v.z) > 6 ? v.z : st.z, yaw: st.yaw, pitch: st.pitch };
    if (at) v.from.yaw = v.yaw * 0.4;
    keys.f = keys.b = keys.l = keys.r = 0; drag.walk = false;
    Object.assign(st, { seat: v, up: null, seatK: at ? 1 : 0, sx: 0, sy: 0, gx: 0, gy: 0, mx: 0, my: 0, eye: at ? v.y : EYE, focus: null, lookT: -9 });
    showCard(null); hideHint();
  }
  function stand() { if (!st.seat) return; st.up = st.seat; st.seat = null; st.lookT = -9; }

  const sv = new T.Vector3();
  function update(dt, env) {
    st.t += dt;
    if (st.seat || st.up) seatStep(dt); else {
    const dir = keys.f - keys.b;
    if (dir) { st.glide = null; st.v += (dir * 2.1 - st.v) * Math.min(1, dt * 6); }
    else if (st.glide) {
      const d = st.z - st.glide.standZ, want = Math.sign(d) * Math.min(2.6, Math.abs(d) * 2.2 + 0.05);
      st.v += (want - st.v) * Math.min(1, dt * 5);
      if (reduce || Math.abs(d) < 0.015) { st.z = st.glide.standZ; st.v = 0; st.glide = null; st.glanced = true; st.gz = st.z; }
    } else if (!drag.walk) st.v *= Math.exp(-dt * 3.2);
    if (!drag.walk) { const before = st.z; st.z -= st.v * dt; if (st.glide) { const d0 = before - st.glide.standZ, d1 = st.z - st.glide.standZ; if (d0 * d1 < 0) { st.z = st.glide.standZ; st.v = 0; st.glide = null; st.glanced = true; st.gz = st.z; } } }
    clampZ();
    // looking: keys, easing back to the way ahead while walking, and a glance at what's beside you when you stop
    if (keys.l || keys.r) { st.yawT += (keys.l - keys.r) * 1.8 * dt; st.yaw = st.yawT; st.lookT = st.t; st.aim = false; }
    const walkingNow = (Math.abs(st.v) > 0.3 || drag.walk) && !st.glide;
    if (walkingNow) st.xT = 0;
    st.x += (st.xT - st.x) * (reduce ? 1 : Math.min(1, dt * 2.5));
    if (walkingNow && st.t - st.lookT > 1.2) { const k = Math.exp(-dt * 1.6); st.yawT *= k; st.pitchT *= k; st.aim = false; }
    if (Math.abs(st.v) < 0.04 && !st.glide && !drag.on) st.still += dt; else st.still = 0;
    if (Math.abs(st.z - st.gz) > 0.6) st.glanced = false;
    if (st.still > 0.7 && !st.glanced && st.t - st.lookT > 2.5) {
      const s = nearest(1.1);
      if (s) { st.yawT = st.yaw + angDiff(s.yaw, st.yaw); st.pitchT = s.pitch; st.xT = s.x || 0; st.aim = true; }
      st.glanced = true; st.gz = st.z;
    }
    if (st.yaw > Math.PI) { st.yaw -= TAU; st.yawT -= TAU; } else if (st.yaw < -Math.PI) { st.yaw += TAU; st.yawT += TAU; }
    const a = reduce ? 1 : 1 - Math.exp(-dt * (st.aim ? 2.6 : 7));
    st.yaw += (st.yawT - st.yaw) * a; st.pitch += (st.pitchT - st.pitch) * a;
    // what you're looking at, shown as a card you can read
    let f = null, best = 9;
    if (st.z < ZMIN + 1.8 && Math.abs(angDiff(st.yaw, 0)) < 0.9) f = cabStop;
    else for (const s of stops) {
      if (s.cab) continue;
      const dz = Math.abs(st.z - s.standZ); if (dz > 1.0) continue;
      const da = Math.abs(angDiff(st.yaw, s.yaw)); if (da > 0.62 || Math.abs(st.pitch - s.pitch) > 0.45) continue;
      const sc = dz + da * 0.5 + Math.abs(st.pitch - s.pitch) * 0.6;
      if (sc < best) { best = sc; f = s; }
    }
    if (f !== st.focus) { st.focus = f; showCard(f); }
    }
    // which coach you're in
    const ci = Math.max(0, Math.min(NC, st.z < CAB ? NC : Math.floor(-st.z / PITCH)));
    if (ci !== st.car) {
      st.car = ci;
      const c = cars[Math.min(ci, NC - 1)];
      carLabel.textContent = `${c.dataset.no}号車 · ${c.dataset.name}`;
      dots.forEach((d, k) => d.classList.toggle('on', k === ci));
    }
    // doors open as you come near
    doors.forEach(d => {
      const mine = Math.abs(st.z - d.z) < 2.3, want = mine || crew && crew.nearDoor(d.z) ? 1 : 0;
      if (want && !d.want && opt.onDoor && Math.abs(st.z - d.z) < 9) opt.onDoor();
      d.want = want;
      d.open = reduce ? want : d.open + (want - d.open) * Math.min(1, dt * 4.5);
      d.g.position.x = d.open * 0.97;
    });
    // the coach sways with the curves and the rail joints; straps swing
    if (!reduce) {
      const rT = Math.max(-0.028, Math.min(0.028, env.lat * 0.00016)) + env.jolt * 0.04;
      st.roll += (rT - st.roll) * Math.min(1, dt * 3);
      swZv += (-swZ * 18 - swZv * 1.4 + env.lat * 0.004 + env.joltV * 0.25) * dt; swZ += swZv * dt;
      swXv += (-swX * 18 - swXv * 1.4 - env.acc * 0.015) * dt; swX += swXv * dt;
    }
    if (bandI) {
      straps.forEach(([x, z], k) => {
        const zr = Math.max(-0.5, Math.min(0.5, swZ * (0.9 + (k % 5) * 0.05))) - st.roll, xr = Math.max(-0.5, Math.min(0.5, swX * (0.9 + (k % 3) * 0.08)));
        _q.setFromEuler(_e.set(xr, 0, zr)); _m.compose(_p.set(x, 2.2, z), _q, _s);
        bandI.setMatrixAt(k, _m); ringI.setMatrixAt(k, _m);
      });
      bandI.instanceMatrix.needsUpdate = ringI.instanceMatrix.needsUpdate = true;
    }
    doorSt.open = reduce ? doorSt.want : Math.max(0, Math.min(1, doorSt.open + Math.sign(doorSt.want - doorSt.open) * dt * 1.6));
    placeLeaves();
    joltNow = env.acc; poseRiders(st.t); catStep(st.t, dt);
    if (crew) crew.update(dt);
    { let l = st.seat || st.up || !crew ? 0 : crew.lean();
      if (!st.seat && !st.up) for (const P of riderMeshes.values()) if (P.path && inTheWay(P)) l = passLeft() ? 0.32 - st.x : Math.min(l, -0.3 - st.x);
      st.lean = reduce ? l : (st.lean || 0) + (l - (st.lean || 0)) * Math.min(1, dt * 4); }
    if (living) living.update(dt, st.t, st.z, Math.min(1, 0.72 + env.lights * 0.2 + env.sunI * 0.1));
    let bob = 0;
    if (!reduce && Math.abs(st.v) > 0.2) { st.step += Math.abs(st.v) * dt * 0.9; bob = Math.sin(st.step * TAU) * 0.014 * Math.min(1, Math.abs(st.v) / 1.4); }
    const eyeY = st.seat || st.up ? st.eye : EYE;
    cam.position.set(st.x + (st.lean || 0), eyeY + bob + (reduce ? 0 : env.jolt * 0.004), st.z);
    cam.rotation.set(st.pitch, st.yaw, st.roll);
    // light from the world outside
    cTmp.copy(env.hor).lerp(white, 0.45);
    hemi.color.copy(cTmp); hemi.intensity = 0.42 + env.sunI * 0.22;
    const h = env.heading, cx = Math.cos(h), cz = Math.sin(h);
    sv.set(env.sunDir.x * -cz + env.sunDir.z * cx, Math.max(0.15, env.sunDir.y), -(env.sunDir.x * cx + env.sunDir.z * cz));
    sunL.position.copy(sv).normalize(); sunL.color.copy(env.sunC); sunL.intensity = env.sunI * 0.32;
    lamp.position.set(0, 2.1, st.z - 0.6); lamp.intensity = 0.15 + env.lights * 0.75;
    lampMats.forEach(m => { m.emissiveIntensity = 0.25 + env.lights * 1.3; });
    const dk = env.dark || 0; if (dk > 0) { hemi.intensity *= 1 - dk * 0.72; amb.intensity = 0.14 - dk * 0.06; sunL.intensity *= 1 - dk; lamp.intensity = Math.max(lamp.intensity, 0.85 * dk); lampMats.forEach(m => { m.emissiveIntensity = Math.max(m.emissiveIntensity, 1.4 * dk); }); } else amb.intensity = 0.14;
    M.glass.opacity = 0.05 + env.lights * 0.05 + dk * 0.05;
    wet.visible = (env.rain || 0) > 0.03;
    if (wet.visible) { wetU.uT.value = reduce ? 3 : st.t; wetU.uR.value = env.rain * (1 - dk * 0.5); wetU.uV.value += ((env.speed || 0) - wetU.uV.value) * Math.min(1, dt * 1.5); wetU.uHi.value.copy(env.hor).lerp(white, 0.25).multiplyScalar(1 - dk * 0.8); wetU.uLo.value.copy(env.hor).multiplyScalar(0.34); }
    return { s: 2.5 - (st.z - ZMIN) * 0.06, yaw: st.yaw, pitch: st.pitch, roll: st.roll, bob: bob + (st.seat || st.up ? (eyeY - EYE) * 0.6 : 0) };
  }

  return {
    scene, cam,
    offset: () => 2.5 - (st.z - ZMIN) * 0.06,
    update,
    setRiders,
    seatCount: () => seatList.length, seatKept: k => kept(k),
    setDoors(open) { doorSt.want = open ? 1 : 0; },
    setSigns,
    _signs: () => signBoards.map(b => ({ vis: b.g.visible, z: b.g.position.z, x: b.g.position.x })),
    _riders: () => [...riderMeshes].map(([id, P]) => ({ id, x: P.root.position.x, z: P.root.position.z, moving: !!(P.path || P.trans), leaving: !!P.leaving, ci: seatCoach(P.seat), door: P.door ? P.door.id : null })),
    _walkerCoach: () => Math.max(0, Math.min(NC - 1, Math.floor(-st.z / PITCH))),
    _view(z, yaw, pitch = 0, x = 0) { Object.assign(st, { z, x, xT: x, yaw, yawT: yaw, pitch, pitchT: pitch, v: 0, glide: null, glanced: true, gz: z, lookT: st.t + 1e9 }); },   // for the debug camera only
    busy: () => { for (const P of riderMeshes.values()) if (P.path || P.trans) return true; return false; },
    // the doors on the platform side, at the spot just outside each (where riders hand over to the station), and where you stand
    doorPoints: () => sideDoors.filter(d => d.s < 0).map(d => ({ id: d.id, x: OUTX, z: d.z })),
    pos: () => ({ x: st.x, z: st.z }), doorsOpen: () => doorSt.open, cat: () => puss && { seat: puss.seat, z: puss.g.position.z, x: puss.g.position.x, sleep: puss.sleep },
    setUsable(ids) { usable = ids; },
    seatsFor(id) { const d = sideDoors[id]; if (!d) return []; return seatList.map((s2, k) => [k, s2]).filter(([k, s2]) => seatCoach(s2) === d.ci && !kept(k)).sort((a, b) => Math.abs(a[1].sp[1] - d.z) - Math.abs(b[1].sp[1] - d.z)).map(([k]) => k); },
    setProjection(pm, pmi) { cam.projectionMatrix.copy(pm); cam.projectionMatrixInverse.copy(pmi); },
    setLed(k, t) { if (k === led[0] && t === led[1]) return; led = [k, t]; ledTex.redraw(); },
    notice(text) { notice = text || ''; setHint('', 0); },
    enter() {
      st.active = true; Object.assign(st, { z: ZMAX, x: 0, xT: 0, v: 0, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, roll: 0, glide: null, aim: false, still: 0, lookT: -9, glanced: true, gz: ZMAX, cur: -1, car: -1, focus: null, seat: null, up: null, seatK: 0 });
      doors.forEach(d => { d.open = d.want = 0; d.g.position.x = 0; });
      notice = ''; shown = null; card.classList.remove('on'); card.innerHTML = '';
      ui.hidden = false; setHint(startHint, 9000); loadPrints(); bringCat(true); if (crew) crew.enter();
    },
    leave() {
      setSigns([]); bringCat(false); if (crew) crew.leave();
      st.active = false; keys.f = keys.b = keys.l = keys.r = 0; drag.on = false; notice = ''; ui.hidden = true; showCard(null);
      riderMeshes.forEach((P, id) => { if (P.leaving) dropRider(id, P); else if (P.path || P.trans) { P.path = null; P.trans = null; P.root.position.set(P.seat.x, 0, P.seat.z); P.root.rotation.y = P.seat.ry; settle(P); } });
    },
    crew: () => crew && crew.debug(),
    sit, stand, get seated() { return !!st.seat; }, frontCar: NC - 1,
    get active() { return st.active; },
    debug: () => ({ riders: riderMeshes.size, moving: [...riderMeshes.values()].filter(P => P.path || P.trans).length, mz: [...riderMeshes.values()].filter(P => P.path || P.trans).map(P => [+P.root.position.x.toFixed(2), +P.root.position.z.toFixed(1), P.leaving ? 'out' : 'in']), door: +doorSt.open.toFixed(2), z: +st.z.toFixed(2), x: +(st.x + (st.lean || 0)).toFixed(2), yaw: +st.yaw.toFixed(2), pitch: +st.pitch.toFixed(2), cur: st.cur, curName: st.cur >= 0 && stops[st.cur].el ? stops[st.cur].el.querySelector('h3').textContent : '', glide: !!st.glide, focus: st.focus ? (st.focus.cab ? 'cab' : st.focus.el.querySelector('h3').textContent) : null })
  };
};
