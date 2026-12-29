/* Aditya Line: lamplight and steam.
   Everything that glows after dark, kept to a handful of draw calls for the whole line: pools of light under the
   lamps, a soft halo round each one, lit windows in the houses, light from the train's windows on the ballast,
   the lighthouse's turning beam, and the engine's steam. main.js and life.js say where things go; build() makes them. */
window.AdityaGlow = function (T, o) {
  const { scene } = o, TAU = Math.PI * 2;
  const c = new T.Color(), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const additive = x => new T.MeshBasicMaterial(Object.assign({ vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }, x || {}));

  /* pools of light: flat discs, bright in the middle, nothing at the rim */
  const pp = [], pc = [];
  function pool(x, y, z, r, color, k = 0.5, rz = r) {
    c.set(color); const n = 18, mid = 0.42, m = k * 0.34;
    const P = (a, q) => [x + Math.cos(a) * r * q, y, z + Math.sin(a) * rz * q];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, b = (i + 1) / n * TAU, A = P(a, mid), B = P(b, mid), A2 = P(a, 1), B2 = P(b, 1);
      pp.push(x, y, z, ...B, ...A, ...A, ...B, ...B2, ...A, ...B2, ...A2);
      pc.push(c.r * k, c.g * k, c.b * k); for (let j = 0; j < 4; j++) pc.push(c.r * m, c.g * m, c.b * m);
      pc.push(0, 0, 0, c.r * m, c.g * m, c.b * m, 0, 0, 0, 0, 0, 0);
    }
  }
  /* halos: one soft sprite per lamp, all in one draw */
  const hp = [], hc = [], hs = [];
  function halo(x, y, z, size, color, k = 1) { c.set(color); hp.push(x, y, z); hc.push(c.r * k, c.g * k, c.b * k); hs.push(size); return hs.length - 1; }
  /* windows of the houses: glass by day, lamplit at night (a few are dark) */
  const wp = [], wc = [];
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function pane(x, y, z, w, h, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry), P = (a, b) => [x + a * w / 2 * cs, y + b * h / 2, z - a * w / 2 * sn];
    wp.push(...P(-1, -1), ...P(1, -1), ...P(1, 1), ...P(-1, -1), ...P(1, 1), ...P(-1, 1));
    const on = rnd() < 0.72; c.set(on ? (rnd() < 0.75 ? '#ffd48a' : '#ffe9c2') : '#4b5a78');
    for (let i = 0; i < 6; i++) wc.push(c.r, c.g, c.b);
  }

  const geo = (p, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeBoundingSphere(); return g; };
  let poolM = null, haloM = null, paneM = null, beamM = null, spillM = null, steamM = null;
  const paneMat = new T.MeshBasicMaterial({ vertexColors: true }), dayGlass = new T.Color(0.34, 0.44, 0.66), nightGlass = new T.Color(1.12, 1.06, 1);
  const haloU = { uA: { value: 0 }, uPx: { value: 1 } };

  /* steam: billboards that swell, thin out and drift back */
  const NS = 18, sPos = new Float32Array(NS * 4), sInf = new Float32Array(NS * 2), sT = new Float32Array(NS);
  for (let i = 0; i < NS; i++) sT[i] = i / NS;
  const steamU = { uLit: { value: new T.Color('#ffffff') }, uShade: { value: new T.Color('#b9c4d6') }, uTime: { value: 0 } };
  {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('aP', new T.InstancedBufferAttribute(sPos, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('aI', new T.InstancedBufferAttribute(sInf, 2).setUsage(T.DynamicDrawUsage));
    g.instanceCount = NS;
    steamM = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: steamU, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 aP; attribute vec2 aI; varying vec2 vU; varying vec2 vI; void main(){ vec4 mv = viewMatrix * vec4(aP.xyz, 1.0); mv.xy += position.xy * aP.w; gl_Position = projectionMatrix * mv; vU = uv * 2.0 - 1.0; vI = aI; }',
      fragmentShader: `varying vec2 vU; varying vec2 vI; uniform vec3 uLit, uShade; uniform float uTime;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float l = length(vU); if (l > 1.0) discard;
          float k = n(vU * 2.1 + vI.y * 17.0 + uTime * 0.25) * 0.65 + n(vU * 4.7 - vI.y * 9.0 - uTime * 0.4) * 0.35;
          float a = smoothstep(1.0, 0.25, l + (k - 0.5) * 0.75);
          gl_FragColor = vec4(mix(uShade, uLit, clamp(0.55 + vU.y * 0.45 + (k - 0.5) * 0.5, 0.0, 1.0)), a * vI.x); }`
    }));
    steamM.frustumCulled = false; steamM.renderOrder = 3; scene.add(steamM);
  }

  /* the lighthouse's beam: two long cones turning about the lamp */
  function beam(x, y, z) {
    const p = [], col = [], nor = [], n = 20, len = 78, r0 = 0.5, r1 = 6.5;
    for (const s of [0, Math.PI]) for (let i = 0; i < n; i++) {
      const V = (a, u) => { const r = r0 + (r1 - r0) * u, X = len * u; return [Math.cos(s) * X, Math.sin(a) * r, Math.cos(a) * r]; };
      const a = i / n * TAU, b = (i + 1) / n * TAU;
      const steps = [0, 0.25, 0.6, 1], lum = [0.62, 0.3, 0.1, 0];
      for (let k = 0; k < 3; k++) {
        p.push(...V(a, steps[k]), ...V(b, steps[k]), ...V(b, steps[k + 1]), ...V(a, steps[k]), ...V(b, steps[k + 1]), ...V(a, steps[k + 1]));
        for (const q of [k, k, k + 1, k, k + 1, k + 1]) col.push(lum[q], lum[q] * 0.93, lum[q] * 0.72);
        for (const q of [a, b, b, a, b, a]) nor.push(0, Math.sin(q), Math.cos(q));
      }
    }
    // seen from the low camera it passes overhead: where the cone turns away from the eye it fades, so the light has no outline
    const g = geo(p, col), m = additive({ side: T.DoubleSide }); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float vE;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vE = abs(dot(normalize(normalMatrix * normal), normalize(mvPosition.xyz)));');
      sh.fragmentShader = 'varying float vE;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= smoothstep(0.0, 0.8, vE);');
    };
    m.customProgramCacheKey = () => 'beam';
    beamM = new T.Mesh(g, m); beamM.position.set(x, y, z); beamM.frustumCulled = false; beamM.renderOrder = 4; scene.add(beamM);
  }

  /* light from the train's windows, falling on the ground beside each car */
  function spill(cars, len) {
    const p = [], col = [], y = 0.24, L = len / 2;
    for (const s of [-1, 1]) {
      const near = s * 1.0, far = s * 3.6, A = [-L * 0.9, y, near], B = [L * 0.9, y, near], C2 = [L * 1.25, y, far], D = [-L * 1.25, y, far];
      const T1 = s > 0 ? [A, C2, B, A, D, C2] : [A, B, C2, A, C2, D], K = s > 0 ? [1, 0, 1, 1, 0, 0] : [1, 1, 0, 1, 0, 0];
      T1.forEach((v, i) => { p.push(...v); col.push(K[i] * 0.62, K[i] * 0.42, K[i] * 0.18); });
    }
    spillM = new T.InstancedMesh(geo(p, col), additive({ side: T.DoubleSide }), cars.length); spillM.userData.cars = cars; spillM.frustumCulled = false; spillM.renderOrder = 1; scene.add(spillM);
  }

  function build() {
    if (pp.length) { poolM = new T.Mesh(geo(pp, pc), additive()); poolM.renderOrder = 2; poolM.frustumCulled = false; scene.add(poolM); }
    if (wp.length) { paneM = new T.Mesh(geo(wp, wc), paneMat); paneM.frustumCulled = false; scene.add(paneM); }
    if (hs.length) {
      const g = geo(hp, hc); g.setAttribute('aS', new T.Float32BufferAttribute(hs, 1)); g.attributes.position.setUsage(T.DynamicDrawUsage);
      haloM = new T.Points(g, new T.ShaderMaterial({
        uniforms: haloU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true,
        vertexShader: 'attribute float aS; uniform float uPx; varying vec3 vC; varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float z = -mv.z; mv.z += min(0.7, z * 0.1); gl_Position = projectionMatrix * mv; gl_PointSize = min(aS * uPx / max(z, 0.5), 300.0); vC = color; vF = 1.0 - smoothstep(90.0, 300.0, z); }',
        fragmentShader: 'varying vec3 vC; varying float vF; uniform float uA; void main(){ float l = length(gl_PointCoord - 0.5) * 2.0; if (l > 1.0) discard; float g = 1.0 - l; gl_FragColor = vec4(vC * (g * g * g * 0.55 + smoothstep(0.24, 0.0, l) * 0.5) * vF, uA); }'
      }));
      haloM.frustumCulled = false; haloM.renderOrder = 6; scene.add(haloM);
    }
  }
  const move = (i, x, y, z) => { if (haloM) { haloM.geometry.attributes.position.setXYZ(i, x, y, z); haloM.geometry.attributes.position.needsUpdate = true; } };

  // s: lights (0…1), day (0…1), t, dt, H (canvas height in pixels), proj5, beam (is the lighthouse near?), train (are the cars drawn?)
  function update(s) {
    const L = smooth(0.22, 0.95, s.lights);
    if (poolM) { poolM.visible = L > 0.02; poolM.material.opacity = L; }
    if (paneM) paneMat.color.copy(dayGlass).lerp(nightGlass, smooth(0.15, 0.8, s.lights));
    if (haloM) { haloM.visible = L > 0.02; haloU.uA.value = L; haloU.uPx.value = s.H * s.proj5 * 0.5; }
    if (beamM) { beamM.visible = s.beam && L > 0.3; if (beamM.visible) { beamM.rotation.y = s.reduce ? 0.6 : s.t * 0.42; beamM.material.opacity = 0.34 * L; } }
    if (spillM) {
      spillM.visible = s.train && L > 0.05;
      if (spillM.visible) { spillM.userData.cars.forEach((g, i) => spillM.setMatrixAt(i, g.matrix)); spillM.instanceMatrix.needsUpdate = true; spillM.material.opacity = L * 0.75; }
    }
  }
  // x, z: the chimney; hx, hz: which way the engine faces; speed 0…1
  function steam(dt, t, on, x, z, hx, hz, speed) {
    steamM.visible = on; if (!on) return;
    steamU.uTime.value = t;
    for (let i = 0; i < NS; i++) {
      sT[i] += dt * (0.24 + speed * 0.5); if (sT[i] > 1) sT[i] -= 1;
      const u = sT[i], back = u * (1.6 + speed * 6.5) + u * u * 1.2, k = i * 4;
      sPos[k] = x - hx * back + Math.sin(u * 5 + i * 2.1) * 0.25 * u; sPos[k + 1] = 3.25 + u * 4.6 - u * u * 0.8; sPos[k + 2] = z - hz * back + Math.sin(u * 6 + i) * 0.4 * u;
      sPos[k + 3] = 0.65 + u * 3.0; sInf[i * 2] = 0.62 * (1 - u) * (1 - u * 0.4) * Math.min(1, u / 0.06); sInf[i * 2 + 1] = (i * 0.37) % 1;
    }
    steamM.geometry.attributes.aP.needsUpdate = steamM.geometry.attributes.aI.needsUpdate = true;
  }
  const beamAt = (x, y, z) => { if (beamM) beamM.position.set(x, y, z); };
  return { paneMat, pool, halo, pane, beam, beamAt, spill, build, move, update, steam, steamU };
};
