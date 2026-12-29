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
  function build(cars, len) {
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
    ridges.visible = e.out;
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

  return { camera, measure, pose, shade, sees, farOff, build, light, update, ridges, get tall() { return tall; } };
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
