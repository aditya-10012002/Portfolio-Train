/* Aditya Line: living posters.
   A few of the posters in the coaches move while you stand near them: Lightbend's black hole turns, a photo is graded
   in Hikari as you walk past, Crack JLPT writes a kanji stroke by stroke, and Loose Leaf's desk drifts by.
   Each is one small picture laid over the printed one, worked out only while it is close enough to see. */
window.AdityaPosters = function (T, o) {
  const still = !!o.reduce, list = [];
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const lit = { value: 1 };
  const shader = (u, body) => new T.ShaderMaterial({ uniforms: Object.assign({ uLitP: lit }, u), vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform float uLitP;\n' + body });
  const loader = new T.TextureLoader();

  /* ---------- Lightbend: light really bent round a black hole, ray by ray ---------- */
  function blackHole(ar, tilt) {
    const u = { uT: { value: still ? 12 : 0 }, uAr: { value: ar }, uTilt: { value: tilt } };
    const m = shader(u, `uniform float uT, uAr, uTilt;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 q = (vUv - 0.5) * vec2(uAr, 1.0) * 1.02;
        float a = uT * 0.05, ti = uTilt + sin(uT * 0.11) * 0.07;
        vec3 ro = 15.0 * vec3(sin(a) * cos(ti), sin(ti), cos(a) * cos(ti)), f = normalize(-ro), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), up = cross(r, f);
        vec3 p = ro, v = normalize(f * 1.55 + q.x * r + q.y * up), col = vec3(0.0);
        float hh = dot(cross(p, v), cross(p, v)), left = 1.0; bool fell = false;
        for (int i = 0; i < STEPS; i++) {
          float r2 = dot(p, p), rr = sqrt(r2);
          if (rr < 1.02) { fell = true; break; }
          if (rr > 18.0 && dot(p, v) > 0.0) break;
          float dt = clamp(rr * 0.13, 0.07, 1.6); if (rr > 11.0) dt = rr - 9.5;
          v += -1.5 * hh * p / (r2 * r2 * rr) * dt; vec3 p2 = p + v * dt;
          if (p.y * p2.y < 0.0) {                                // the light crosses the disc of gas
            vec3 c = mix(p, p2, p.y / (p.y - p2.y)); float d = length(c.xz);
            if (d > 2.5 && d < 8.2) {
              float an = atan(c.z, c.x), w = uT * 3.2 / pow(d, 1.5);
              vec2 e = vec2(cos(an - w), sin(an - w));
              float gas = 0.4 + 0.75 * n(e * d * 1.1 + 7.0) * n(vec2(d * 5.0, 2.0)) + 0.35 * n(vec2(d * 11.0, 1.0));
              float edge = smoothstep(2.5, 3.1, d) * smoothstep(8.2, 4.6, d);
              vec3 fl = normalize(vec3(-c.z, 0.0, c.x)); float dop = 1.0 + 0.62 * dot(fl, -normalize(v)) / sqrt(d - 1.2) * 1.5;
              vec3 heat = mix(vec3(1.0, 0.34, 0.1), vec3(1.0, 0.9, 0.72), smoothstep(6.6, 2.7, d));
              float br = edge * gas * dop * dop * dop * 1.35;
              col += left * heat * br; left *= 1.0 - clamp(edge * gas * 0.85, 0.0, 0.92);
            }
          }
          p = p2;
        }
        if (!fell) {                                             // stars, moved aside by the bend
          vec3 d = normalize(v); vec2 g = vec2(atan(d.z, d.x) * 26.0, d.y * 30.0), id = floor(g); float s = h(id);
          vec2 of = vec2(h(id + 3.1), h(id + 7.7)) * 0.7 + 0.15;
          if (s > 0.6) col += left * vec3(0.85, 0.9, 1.0) * smoothstep(0.13, 0.0, length(fract(g) - of)) * (s - 0.5) * 1.8;
          col += left * vec3(0.16, 0.12, 0.3) * pow(n(g * 0.09 + 4.0), 2.0) * 0.5;
        }
        col = col / (1.0 + col * 0.45); col = pow(col, vec3(0.62));
        float e = 1.0 - smoothstep(0.72, 1.25, length(q) * 1.9) * 0.35;
        gl_FragColor = vec4(col * e * (0.35 + 0.65 * uLitP), 1.0);
      }`);
    m.defines = { STEPS: o.mobile ? 44 : 64 };
    return { m, tick(t) { if (!still) u.uT.value = t; } };
  }

  /* ---------- Hikari: one of his photos, before and after, with the line moving as you pass ---------- */
  function hikari(ar, src) {
    const lab = document.createElement('canvas'); lab.width = 512; lab.height = 64;
    const lt = new T.CanvasTexture(lab), dl = () => { const g = lab.getContext('2d'); g.clearRect(0, 0, 512, 64); g.font = '700 34px "Zen Kaku Gothic New", sans-serif'; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('RAW', 10, 34); g.textAlign = 'right'; g.fillText('光 Hikari', 502, 34); lt.needsUpdate = true; };
    dl(); if (document.fonts) document.fonts.ready.then(dl);
    const tex = loader.load(src); tex.anisotropy = 4;
    const u = { uTex: { value: tex }, uLab: { value: lt }, uAr: { value: ar }, uW: { value: 0.5 }, uLook: { value: 0 } };
    const m = shader(u, `uniform sampler2D uTex, uLab; uniform float uAr, uW, uLook;
      void main(){
        vec2 t = vec2(vUv.x, (vUv.y - 0.5) * 0.75 / uAr + 0.56);                 // the photo is 3:4, cut to fit
        vec3 c = texture2D(uTex, t).rgb; float l = dot(c, vec3(0.3, 0.59, 0.11));
        vec3 raw = mix(vec3(l), c, 0.42) * 0.62 + vec3(0.17, 0.175, 0.18);          // flat and grey, as the sensor saw it
        vec3 cool = mix(vec3(l), c, 0.8) * vec3(0.84, 1.0, 1.16) + vec3(0.0, 0.01, 0.03), mono = vec3(smoothstep(0.02, 0.92, l)) * vec3(1.03, 1.0, 0.95);
        vec3 done = uLook < 1.0 ? mix(c, mono, smoothstep(0.0, 0.12, uLook)) : uLook < 2.0 ? mix(mono, cool, smoothstep(1.0, 1.12, uLook)) : mix(cool, c, smoothstep(2.0, 2.12, uLook));
        if (uLook < 0.0) done = c;
        vec3 o = vUv.x < uW ? done : raw;
        float px = fwidth(vUv.x) * 1.5;
        o = mix(o, vec3(1.0), (1.0 - smoothstep(0.004, 0.004 + px, abs(vUv.x - uW))) * 0.95);
        vec2 k = (vUv - vec2(uW, 0.56)) * vec2(uAr, 1.0); float kr = length(k);
        o = mix(o, vec3(1.0), 1.0 - smoothstep(0.034, 0.038, kr)); o = mix(o, vec3(0.1), (1.0 - smoothstep(0.024, 0.028, kr)) * step(abs(k.y), 0.016 - abs(abs(k.x) - 0.012) * 1.1));
        // the panel along the foot, its sliders following the hand
        if (vUv.y < 0.2) {
          o = mix(o, vec3(0.075, 0.08, 0.09), 0.86);
          for (int i = 0; i < 3; i++) {
            float y = 0.155 - float(i) * 0.05, x0 = 0.1, x1 = 0.9, f = float(i), v = 0.5 + 0.38 * (uW - 0.5) * (i == 1 ? -1.4 : 1.0) * (1.0 - f * 0.2) + 0.1 * (f - 1.0);
            float on = step(x0, vUv.x) * step(vUv.x, x1), ln = 1.0 - smoothstep(0.003, 0.006, abs(vUv.y - y));
            vec3 tr = i == 0 ? vec3(0.55) : i == 1 ? mix(vec3(0.25, 0.55, 1.0), vec3(1.0, 0.7, 0.25), vUv.x) : mix(vec3(0.3, 0.8, 0.6), vec3(0.95, 0.4, 0.6), vUv.x);
            o = mix(o, tr, ln * on); vec2 b = (vUv - vec2(mix(x0, x1, v), y)) * vec2(uAr, 1.0); o = mix(o, vec3(0.96), 1.0 - smoothstep(0.011, 0.015, length(b)));
          }
        }
        if (vUv.y > 0.88) { vec2 q = vec2(vUv.x, (vUv.y - 0.88) / 0.12); float a = texture2D(uLab, vec2(1.0 - 0.0, 0.0)).a; vec4 w = texture2D(uLab, vec2(q.x < 0.5 ? q.x + 0.5 : q.x - 0.5, q.y)); o = mix(o, vec3(0.05), 0.35 * smoothstep(0.88, 1.0, vUv.y)); o = mix(o, vec3(1.0), w.a * 0.95 + a * 0.0); }
        gl_FragColor = vec4(o * (0.35 + 0.65 * uLitP), 1.0);
      }`);
    m.extensions = { derivatives: true };
    let w = 0.5, ph = 0, look = -1, lastDir = 1;
    return {
      m, tick(t, dt, dz) {
        if (still) { u.uW.value = 0.55; u.uLook.value = -1; return; }
        // walking past, the line goes with you; standing still, it moves back and forth and tries another look each time
        const near = Math.max(0, 1 - Math.abs(dz) / 0.75); ph += dt * 0.62 * near;
        const auto = 0.52 + 0.4 * Math.sin(ph), walk = Math.max(0.06, Math.min(0.94, 0.5 - dz * 0.36)), want = walk + (auto - walk) * near;
        w += (want - w) * Math.min(1, dt * 5);
        const dir = Math.cos(ph) > 0 ? 1 : -1; if (dir > 0 && lastDir < 0) look = look < 0 ? 0 : (Math.floor(look) + 1) % 3; lastDir = dir;
        u.uW.value = w; u.uLook.value = look < 0 ? -1 : look + 0.5;
      }
    };
  }

  /* ---------- Crack JLPT: a kanji written stroke by stroke, in the right order ---------- */
  // strokes on a 109-unit square, each a line of points smoothed as it is drawn (written out by hand for this poster)
  const KANJI = [
    ['木', 'き', 'tree', [[[14, 38], [94, 37]], [[54, 12], [54, 99]], [[52, 39], [38, 62], [12, 84]], [[56, 39], [71, 63], [99, 82]]]],
    ['山', 'やま', 'mountain', [[[54, 17], [54, 84]], [[21, 44], [22, 85], [88, 84]], [[88, 41], [88, 91]]]],
    ['水', 'みず', 'water', [[[54, 11], [54, 70], [54, 93], [43, 85]], [[17, 39], [43, 38], [34, 62], [11, 84]], [[88, 27], [76, 41], [61, 51]], [[57, 45], [72, 67], [98, 85]]]],
    ['日', 'ひ', 'sun, day', [[[28, 17], [28, 94]], [[28, 18], [81, 17], [81, 94]], [[30, 53], [79, 53]], [[30, 89], [79, 89]]]],
    ['火', 'ひ', 'fire', [[[22, 36], [30, 55]], [[87, 30], [75, 51]], [[54, 12], [51, 54], [36, 78], [13, 95]], [[54, 52], [70, 77], [97, 94]]]],
    ['川', 'かわ', 'river', [[[25, 18], [25, 54], [13, 90]], [[54, 23], [54, 79]], [[85, 16], [85, 94]]]],
    ['本', 'ほん', 'book, origin', [[[13, 34], [95, 33]], [[54, 10], [54, 99]], [[52, 36], [38, 59], [11, 79]], [[56, 36], [71, 60], [99, 78]], [[37, 77], [72, 77]]]],
    ['光', 'ひかり', 'light', [[[54, 9], [54, 42]], [[25, 17], [37, 36]], [[85, 15], [72, 36]], [[11, 45], [98, 44]], [[40, 47], [36, 74], [12, 96]], [[65, 47], [65, 80], [70, 91], [93, 91], [96, 74]]]]
  ];
  // a corner stays a corner, a sweep is smoothed: points along a stroke, evenly spaced
  function trace(pts) {
    const out = [], n = pts.length;
    if (n === 2) { for (let i = 0; i <= 30; i++) out.push([pts[0][0] + (pts[1][0] - pts[0][0]) * i / 30, pts[0][1] + (pts[1][1] - pts[0][1]) * i / 30]); return out; }
    for (let s = 0; s < n - 1; s++) {
      const a = pts[s], b = pts[s + 1], p0 = pts[s - 1] || a, p3 = pts[s + 2] || b;
      const sharp = q => { const i = pts.indexOf(q); if (i <= 0 || i >= n - 1) return true; const u = [q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]], v = [pts[i + 1][0] - q[0], pts[i + 1][1] - q[1]]; return (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)) < 0.55; };
      const ta = sharp(a) ? [0, 0] : [(b[0] - p0[0]) / 2, (b[1] - p0[1]) / 2], tb = sharp(b) ? [0, 0] : [(p3[0] - a[0]) / 2, (p3[1] - a[1]) / 2], N = 18;
      const ca = sharp(a) ? [(b[0] - a[0]), (b[1] - a[1])] : ta, cb = sharp(b) ? [(b[0] - a[0]), (b[1] - a[1])] : tb;
      for (let i = s ? 1 : 0; i <= N; i++) { const t = i / N, h1 = 2 * t ** 3 - 3 * t * t + 1, h2 = t ** 3 - 2 * t * t + t, h3 = -2 * t ** 3 + 3 * t * t, h4 = t ** 3 - t * t; out.push([h1 * a[0] + h2 * ca[0] + h3 * b[0] + h4 * cb[0], h1 * a[1] + h2 * ca[1] + h3 * b[1] + h4 * cb[1]]); }
    }
    return out;
  }
  KANJI.forEach(k => { k.push(k[3].map(trace)); });
  function jlpt(ar) {
    const H = 300, Wd = Math.round(H * ar), c = document.createElement('canvas'); c.width = Wd; c.height = H;
    const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.anisotropy = 4;
    const JP = '"Zen Kaku Gothic New", "Hiragino Kaku Gothic ProN", sans-serif';
    let k = 0, t0 = 0, drawn = -1;
    const PER = 0.62, HOLD = 2.6;
    function paint(e) {
      const [, yomi, mean, , st] = KANJI[k], S = 214, x0 = 22, y0 = 26, u = S / 109;
      g.fillStyle = '#6c55e8'; g.fillRect(0, 0, Wd, H);
      g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.arc(Wd * 0.92, H * 0.95, 120, 0, 7); g.fill();
      g.fillStyle = '#fffdf8'; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, S, S, 12); else g.rect(x0, y0, S, S); g.fill();
      g.strokeStyle = 'rgba(108,85,232,.35)'; g.lineWidth = 1.5; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(x0 + S / 2, y0 + 6); g.lineTo(x0 + S / 2, y0 + S - 6); g.moveTo(x0 + 6, y0 + S / 2); g.lineTo(x0 + S - 6, y0 + S / 2); g.stroke(); g.setLineDash([]);
      g.lineCap = g.lineJoin = 'round';
      const n = st.length;
      st.forEach((p, i) => {                                    // the whole kanji faintly, then the ink over it
        g.strokeStyle = 'rgba(28,26,23,.09)'; g.lineWidth = 9 * u; g.beginPath(); p.forEach(([x, y], j) => (j ? g.lineTo : g.moveTo).call(g, x0 + x * u, y0 + y * u)); g.stroke();
      });
      st.forEach((p, i) => {
        const f = Math.max(0, Math.min(1, (e - i * PER) / (PER * 0.8))); if (f <= 0) return;
        const m = Math.max(1, Math.round(f * (p.length - 1))), last = i === Math.min(n - 1, Math.floor(e / PER)) && e < n * PER;
        g.strokeStyle = last ? '#c8432c' : '#1c1a17'; g.lineWidth = 9 * u; g.beginPath(); for (let j = 0; j <= m; j++) (j ? g.lineTo : g.moveTo).call(g, x0 + p[j][0] * u, y0 + p[j][1] * u); g.stroke();
      });
      const a = Math.max(0, Math.min(1, (e - n * PER) / 0.4)), tx = x0 + S + 16, room = Wd - tx - 10;
      g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `700 15px ${JP}`; g.fillText(`${Math.min(n, Math.floor(e / PER) + 1)} / ${n}`, tx, 46);
      g.fillStyle = `rgba(255,255,255,${a})`; g.font = `900 25px ${JP}`; g.fillText(yomi, tx, 150, room); g.font = `700 15px ${JP}`; mean.split(', ').forEach((w, i) => g.fillText(w, tx, 176 + i * 19, room));
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `900 17px ${JP}`; g.fillText('Crack JLPT', x0, H - 24);
      tex.needsUpdate = true;
    }
    const m = shader({ uTex: { value: tex } }, 'uniform sampler2D uTex; void main(){ gl_FragColor = vec4(texture2D(uTex, vUv).rgb * (0.35 + 0.65 * uLitP), 1.0); }');
    paint(99); if (document.fonts) document.fonts.ready.then(() => paint(99));
    return {
      m, tick(t) {
        if (still) return;
        if (!t0) t0 = t; let e = t - t0; const n = KANJI[k][4].length;
        if (e > n * PER + HOLD) { k = (k + 1) % KANJI.length; t0 = t; e = 0; }
        const f = Math.floor(e * 24); if (f !== drawn && e < n * PER + 0.6) { drawn = f; paint(e); }        // drawn only while the brush moves
      }
    };
  }

  /* ---------- Loose Leaf: a slow look over the desk ---------- */
  function leaf(ar, src) {
    const tex = loader.load(src); tex.anisotropy = 4;
    const u = { uTex: { value: tex }, uC: { value: new T.Vector3(0.5, 0.5, 1) }, uAr: { value: ar } };
    const m = shader(u, 'uniform sampler2D uTex; uniform vec3 uC; uniform float uAr; void main(){ vec2 q = (vUv - 0.5) * vec2(uAr / 1.7778, 1.0) * uC.z + uC.xy; gl_FragColor = vec4(texture2D(uTex, q).rgb * (0.35 + 0.65 * uLitP), 1.0); }');
    const spots = [[0.5, 0.5, 1], [0.29, 0.44, 0.68], [0.72, 0.42, 0.68], [0.42, 0.68, 0.6]];
    return {
      m, tick(t) {
        const s = still ? 0 : (t * 0.16) % spots.length, i = Math.floor(s), f = Math.max(0, Math.min(1, (s - i - 0.35) / 0.65)), e = f * f * (3 - 2 * f), a = spots[i], b = spots[(i + 1) % spots.length];
        u.uC.value.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
      }
    };
  }

  /* put a living picture over a printed one: mesh is the poster, x, y, w, h where the picture sits on it (metres) */
  function on(kind, mesh, z, x, y, w, h, src) {
    const ar = w / h, p = kind === 'blackhole' ? blackHole(ar, 0.17) : kind === 'space' ? blackHole(ar, 0.42) : kind === 'hikari' ? hikari(ar, src) : kind === 'kanji' ? jlpt(ar) : kind === 'leaf' ? leaf(ar, src) : null;
    if (!p) return;
    const q = new T.Mesh(new T.PlaneGeometry(w, h), p.m); q.position.set(x, y, 0.004); q.visible = false; mesh.add(q);
    list.push(Object.assign(p, { q, z, seen: false }));
    q.onBeforeRender = () => { p.seen = true; };                 // only those on screen keep moving
  }
  // z: where the visitor stands; lights: how bright the coach is
  function update(dt, t, z, level) {
    lit.value = level;
    list.forEach(p => { const d = Math.abs(z - p.z); p.q.visible = d < 9; if (p.q.visible && (p.seen || !p.once)) { p.once = true; p.tick(t, dt, p.z + 0.84 - z); } p.seen = false; });
  }
  return { on, update, _list: list };
};
