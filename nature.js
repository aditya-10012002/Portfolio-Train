/* Aditya Line: the seasons, the weather, and everything that moves in the wind.
   Seasons: blossom and flowers in spring, deep green in summer, red and gold in autumn, bare branches in winter. Which one
   it is, and the weather, are those of the place the visitor is in (place.js): rain where it rains, snow only where it snows
   or lies. When that weather can't be had the line makes up its own, three hours at a time. Visitors can look at another
   season or another sky.
   Trees and grass are merged into one mesh per stretch of line, so many kinds of tree cost no more to draw than one,
   and the graphics card bends them in the wind. */
window.AdityaNature = function (T, o) {
  const { scene, mobile, reduce, zf, height, lineDist, trackGap, RZ } = o, TAU = Math.PI * 2;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c1 = new T.Color(), c2 = new T.Color();

  /* ---------- what every weathered surface shares ---------- */
  const U = { uWT: { value: 0 }, uWind: { value: 1 }, uSnow: { value: 0 }, uWet: { value: 0 }, uWetC: { value: new T.Color('#c3cbd1') } };
  const GUST = 'float gust(vec2 p){ float a = sin(p.x * 0.10 + p.y * 0.06 - uWT * 1.1); return 0.5 + 0.5 * a * sin(p.x * 0.23 - p.y * 0.19 - uWT * 1.7 + a * 1.3); }\n';
  // snow settles on what faces the sky (above minY, so platforms stay swept); rain darkens it and lays the sky's shine on it.
  // where it lies thick or thin, and the gusts over the grass, are worked out at the corners of each face, so the pixels cost almost nothing
  function weathered(mat, x = {}) {
    const minY = x.minY === undefined ? -9 : x.minY, before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (before) before(sh, r);
      for (const k in U) sh.uniforms[k] = U[k];
      if (!/uniform float uWT/.test(sh.vertexShader)) sh.vertexShader = 'uniform float uWT;\n' + GUST + sh.vertexShader;
      sh.vertexShader = 'varying vec3 vWx; uniform float uSnow;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        { vec4 w0 = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          w0 = instanceMatrix * w0;
          #endif
          vec3 w1 = (modelMatrix * w0).xyz;
          vWx = vec3(0.0, 0.0, w1.y); float dw = distance(w1, cameraPosition);
          if (uSnow > 0.001) {
            float n = sin(w1.x * 0.61 + sin(w1.z * 0.43 + w1.x * 0.17) * 1.6) * sin(w1.z * 0.67 + sin(w1.x * 0.37) * 1.9) * 0.5 + 0.5;
            float lies = max(smoothstep(26.0, 60.0, dw), smoothstep(4.0, 9.0, w1.y));           // far off and high up it lies evenly
            vWx.x = mix(n * 0.7 + 0.06, 0.66, lies * 0.85) + 0.22;
          }${x.ripple ? '\n          if (dw < 120.0) vWx.y = (gust(w1.xz) - 0.42) * smoothstep(120.0, 30.0, dw);' : ''} }
        #include <project_vertex>`);
      sh.fragmentShader = 'uniform float uSnow, uWet; uniform vec3 uWetC; varying vec3 vWx;\n' + sh.fragmentShader.replace('#include <lights_physical_fragment>', `
        ${x.ripple ? 'diffuseColor.rgb *= 1.0 + vWx.y * 0.34 * step(diffuseColor.r, diffuseColor.g * 1.1);' : ''}
        if (uSnow + uWet > 0.002) {
          float up = dot(normal, viewMatrix[1].xyz);
          if (uSnow > 0.001 && up > 0.28) {
            float s = smoothstep(1.02 - uSnow * 1.12, 1.24 - uSnow * 0.98, vWx.x) * ${(x.amount || 1).toFixed(2)} * smoothstep(0.28, 0.62, up)${minY > -8 ? ` * step(${minY.toFixed(2)}, vWx.z)` : ''};
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.56, 0.68) * mix(0.66, 1.0, up * up), s);
          }
          if (uWet > 0.001 && up > 0.3) {
            float w = uWet * smoothstep(0.3, 0.9, up) * smoothstep(110.0, 45.0, length(vViewPosition));
            diffuseColor.rgb *= 1.0 - 0.45 * w;
            float fr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); fr *= fr;
            totalEmissiveRadiance += uWetC * uWetC * w * w * w * (0.05 + fr * 0.5) * ${(x.shine === undefined ? 1 : x.shine).toFixed(2)};
          }
        }
        #include <lights_physical_fragment>`);
    };
    const key = 'wx' + minY + '-' + (x.amount || 1) + '-' + x.shine + (x.ripple ? 'r' : '') + (x.key || '');
    mat.customProgramCacheKey = () => key;
    return mat;
  }

  /* ---------- small shapes, made of coloured triangles ---------- */
  function Kit(seed) {
    const P = [], C = [], F = [], r = rng(seed);
    const K = {
      P, C, F, r,
      tri(a, b, c, col, k = 1, f = 0) {
        P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); c1.set(col).multiplyScalar(k * (0.95 + r() * 0.1));
        for (let i = 0; i < 3; i++) C.push(Math.min(1, c1.r), Math.min(1, c1.g), Math.min(1, c1.b)); F.push(f, f, f);
      },
      // a tapering stick between two points
      stick(a, ra, b, rb, n, col, f = 0) {
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map(x => x / l), u = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const s = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], sl = Math.hypot(...s); s.forEach((x, i) => { s[i] = x / sl; });
        const v = [s[1] * w[2] - s[2] * w[1], s[2] * w[0] - s[0] * w[2], s[0] * w[1] - s[1] * w[0]];
        const at = (p, rr, k) => { const g = k / n * TAU, c = Math.cos(g) * rr, q = Math.sin(g) * rr; return [p[0] + s[0] * c + v[0] * q, p[1] + s[1] * c + v[1] * q, p[2] + s[2] * c + v[2] * q]; };
        for (let k = 0; k < n; k++) {
          const A = at(a, ra, k), B = at(a, ra, k + 1), D = at(b, rb, k), E = at(b, rb, k + 1);
          K.tri(A, D, B, col, 1, f); if (rb > 0.001) K.tri(B, D, E, col, 1, f);
        }
      },
      cone(y0, rad, h, n, col, f, under) {
        const ph = r() * TAU, at = k => { const g = ph + k / n * TAU, j = 0.9 + 0.2 * Math.abs(Math.sin(k * 2.4 + 1)); return [Math.cos(g) * rad * j, y0 - 0.06 * (k % 2), Math.sin(g) * rad * j]; };
        for (let k = 0; k < n; k++) { const A = at(k % n), B = at((k + 1) % n); K.tri([0, y0 + h, 0], B, A, col, 0.94 + 0.12 * (k % 2), f); if (under) K.tri([0, y0 + 0.05, 0], A, B, col, 0.6, f); }
      },
      // a leafy mass: a rough ball, brighter where it faces the sky
      blob(c, rad, col, f, lo) {
        const g = lo === 'tiny' ? new T.OctahedronGeometry(1, 0) : new T.IcosahedronGeometry(1, 0), q = (g.index ? g.toNonIndexed() : g).attributes.position, jit = {}, sp = r() * TAU, cs = Math.cos(sp), sn = Math.sin(sp);
        const at = i => { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), id = x.toFixed(2) + y.toFixed(2) + z.toFixed(2), j = jit[id] || (jit[id] = 0.84 + r() * 0.3); return [c[0] + (x * cs - z * sn) * rad[0] * j, c[1] + y * rad[1] * j, c[2] + (x * sn + z * cs) * rad[2] * j]; };
        for (let i = 0; i < q.count; i += 3) { const A = at(i), B = at(i + 1), D = at(i + 2), my = ((A[1] + B[1] + D[1]) / 3 - c[1]) / rad[1]; K.tri(A, B, D, col, 0.84 + 0.2 * my, f); }
        g.dispose();
      },
      done(h) { return { P: new Float32Array(P), C: new Float32Array(C), F: new Float32Array(F), n: P.length / 3, h }; }
    };
    return K;
  }

  /* ---------- the kinds of tree, season by season ----------
     each is about as tall as its h; f is how much a part gives to the wind */
  const BARK = '#7a5a3c', DARKBARK = '#5b4636';
  function boughs(K, n, y, len, col) {                     // bare branches, for winter
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + K.r() * 0.8, l = len * (0.7 + K.r() * 0.5), b = [Math.cos(a) * l * 0.62, y + 0.35 + l * 0.75, Math.sin(a) * l * 0.62];
      K.stick([0, y + k * 0.09, 0], 0.055, b, 0.028, 3, col, 0.5);
      for (const s of [-1, 1]) K.stick(b, 0.028, [b[0] + Math.cos(a + s * 0.9) * l * 0.4, b[1] + l * 0.42, b[2] + Math.sin(a + s * 0.9) * l * 0.4], 0.008, 3, col, 0.8);
    }
  }
  const by = (se, sp, su, au) => (se === 'spring' ? sp : se === 'summer' ? su : au);
  const KINDS = {
    cedar(K, se, lo, v) {                                  // tall and dark, in tiers
      const c = ['#3f6b45', '#4a7a4c', '#376141'][v % 3];
      K.stick([0, 0, 0], 0.15, [0, 1.1, 0], 0.11, lo ? 3 : 5, DARKBARK);
      if (lo) { K.cone(0.7, 1.0, 2.1, 6, c, 0.5); K.cone(1.9, 0.72, 2.2, 6, c, 0.9); return 4.1; }
      K.cone(0.65, 0.98, 1.75, 7, c, 0.5, true); K.cone(1.6, 0.8, 1.55, 7, c, 0.75); K.cone(2.5, 0.58, 1.5, 6, c, 1);
      return 4;
    },
    pine(K, se, lo, v) {                                   // a leaning trunk and flat pads of needles, as on an old screen
      const c = ['#4c7a4b', '#5a8550', '#446f49'][v % 3], b = 0.35 + K.r() * 0.3;
      K.stick([0, 0, 0], 0.17, [b, 1.1, 0.1], 0.13, lo ? 3 : 5, '#8a5a42'); K.stick([b, 1.1, 0.1], 0.13, [b * 0.4, 2.4, -0.05], 0.07, lo ? 3 : 4, '#8a5a42', 0.4);
      K.blob([b * 0.4, 2.75, 0], [1.12, 0.56, 1.0], c, 1, lo);
      if (!lo) { K.stick([b, 1.1, 0.1], 0.06, [b + 0.8, 1.6, 0.25], 0.03, 3, '#8a5a42', 0.3); K.blob([b + 0.85, 1.85, 0.3], [0.92, 0.44, 0.8], c, 0.8); K.blob([b * 0.6, 2.15, -0.5], [0.9, 0.42, 0.7], c, 0.9); }
      K.blob([b - 1.0, 1.95, -0.15], [0.98, 0.46, 0.84], c, 0.8, lo);
      return 3.2;
    },
    broad(K, se, lo, v) {                                  // a round field tree
      K.stick([0, 0, 0], 0.16, [0, 1.3, 0], 0.11, lo ? 3 : 5, BARK);
      if (se === 'winter') { boughs(K, lo ? 3 : 5, 1.0, 1.35, DARKBARK); return 3; }
      const c = by(se, ['#8fb35c', '#9dbd66', '#84a957'], ['#5f8f48', '#6d9a4e', '#548543'], ['#c98a3c', '#b9702f', '#d6a34a'])[v % 3];
      K.blob([0, 2.05, 0], [1.12, 0.92, 1.05], c, 0.8, lo);
      if (!lo) { K.blob([0.62, 1.75, 0.3], [0.7, 0.55, 0.66], c, 0.7); K.blob([-0.5, 2.55, -0.2], [0.66, 0.56, 0.62], c, 1); }
      return 3;
    },
    maple(K, se, lo, v) {                                  // low and wide: the one that burns red
      K.stick([0, 0, 0], 0.13, [0.12, 0.95, 0], 0.09, lo ? 3 : 4, DARKBARK);
      if (se === 'winter') { boughs(K, lo ? 3 : 5, 0.7, 1.2, '#6a4a3c'); return 2.6; }
      const c = by(se, ['#a6bd58', '#b6864f', '#9bb85a'], ['#6a9a4c', '#7aa553', '#5f8f48'], ['#c8372a', '#d9542f', '#b32a2c'])[v % 3];
      if (!lo) { K.stick([0.1, 0.8, 0], 0.06, [0.75, 1.5, 0.2], 0.03, 3, DARKBARK, 0.4); K.stick([0.1, 0.8, 0], 0.06, [-0.65, 1.55, -0.2], 0.03, 3, DARKBARK, 0.4); }
      K.blob([0.1, 2.15, 0], [0.98, 0.5, 0.92], c, 1, lo);
      if (!lo) { K.blob([0.85, 1.65, 0.25], [0.76, 0.4, 0.7], c, 0.8); K.blob([-0.75, 1.7, -0.2], [0.8, 0.42, 0.72], c, 0.8); }
      return 2.6;
    },
    ginkgo(K, se, lo, v) {                                 // upright, and pure gold for two weeks a year
      K.stick([0, 0, 0], 0.13, [0, 1.3, 0], 0.09, lo ? 3 : 5, '#8a7a66');
      if (se === 'winter') { boughs(K, lo ? 3 : 4, 1.1, 1.5, '#8a7a66'); return 3.6; }
      const c = by(se, ['#a9c25e', '#b4c96a'], ['#7ba452', '#86ad58'], ['#e6b52e', '#f0c545'])[v % 2];
      K.blob([0, 2.0, 0], [0.86, 1.05, 0.82], c, 0.7, lo); if (!lo) K.blob([0.05, 3.0, 0], [0.55, 0.85, 0.52], c, 1);
      return 3.7;
    },
    palm(K, se, lo, v) {                                   // the campus and the shore
      const b = 0.5 + K.r() * 0.5;
      K.stick([0, 0, 0], 0.14, [b * 0.45, 1.6, 0], 0.1, 5, '#94806a'); K.stick([b * 0.45, 1.6, 0], 0.1, [b, 3.2, 0], 0.075, 4, '#94806a', 0.4);
      const n = lo ? 5 : 8, c = ['#6d9a4a', '#5f8f48'][v % 2];
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU + 0.2, dx = Math.cos(a), dz = Math.sin(a), m = [b + dx * 0.75, 3.5 - (k % 2) * 0.12, dz * 0.75], e = [b + dx * 1.45, 2.85 - (k % 2) * 0.25, dz * 1.45], s = 0.2, l = [-dz * s, -0.09, dx * s], t0 = [b, 3.2, 0];
        for (const q of [1, -1]) {
          const w = [m[0] + l[0] * q, m[1] + l[1], m[2] + l[2] * q];
          if (q > 0) { K.tri(t0, w, m, c, 1.05, 0.9); K.tri(m, w, e, c, 0.95, 1.2); } else { K.tri(t0, m, w, c, 0.85, 0.9); K.tri(m, e, w, c, 0.8, 1.2); }
        }
      }
      if (!lo) for (let k = 0; k < 3; k++) K.blob([b + Math.cos(k * 2.1) * 0.13, 3.08, Math.sin(k * 2.1) * 0.13], [0.09, 0.1, 0.09], '#8a6a3a', 0.5, 'tiny');
      return 3.6;
    },
    bamboo(K, se, lo, v) {
      const n = lo ? 3 : 6;
      for (let k = 0; k < n; k++) {
        const a = k * 2.4, x = Math.cos(a) * 0.45 * (k % 3) * 0.6, z = Math.sin(a) * 0.45 * (k % 3) * 0.6, h = 3.2 + K.r() * 1.2, lx = x + Math.cos(a) * 0.5, lz = z + Math.sin(a) * 0.5, g = ['#8aa652', '#7d9a4a', '#9bb562'][k % 3];
        K.stick([x, 0, z], 0.045, [x + (lx - x) * 0.4, h * 0.65, z + (lz - z) * 0.4], 0.035, 3, g, 0.4); K.stick([x + (lx - x) * 0.4, h * 0.65, z + (lz - z) * 0.4], 0.035, [lx, h, lz], 0.012, 3, g, 1);
        for (let j = 0; j < (lo ? 1 : 2); j++) K.blob([x + (lx - x) * (0.55 + j * 0.4), h * (0.72 + j * 0.24), z + (lz - z) * (0.55 + j * 0.4)], [0.42, 0.3, 0.42], ['#7fa04e', '#91b05a'][j], 1.2, 'tiny');
      }
      return 4.2;
    },
    sakura(K, se, lo, v) {                                 // Detours keeps its blossom all year: that stop runs on its own calendar
      K.stick([0, 0, 0], 0.17, [0.1, 1.1, 0], 0.12, lo ? 3 : 5, '#5a4038');
      if (!lo) { K.stick([0.1, 1, 0], 0.08, [0.95, 1.75, 0.25], 0.035, 3, '#5a4038', 0.4); K.stick([0.1, 1, 0], 0.08, [-0.85, 1.8, -0.2], 0.035, 3, '#5a4038', 0.4); }
      const c = ['#f4b6c6', '#f8d2dc', '#f0a9bd'];
      K.blob([0.1, 2.25, 0], [1.05, 0.72, 1], c[v % 3], 0.9, lo);
      if (!lo) { K.blob([0.95, 1.95, 0.3], [0.78, 0.52, 0.72], c[(v + 1) % 3], 0.8); K.blob([-0.85, 2.0, -0.25], [0.82, 0.55, 0.76], c[v % 3], 0.8); }
      return 3;
    },
    flame(K, se, lo, v) {                                  // gulmohar: flat, wide, and scarlet all through an Indian summer
      K.stick([0, 0, 0], 0.17, [0.1, 1.4, 0], 0.12, lo ? 3 : 5, '#8f7f6c'); if (!lo) { K.stick([0.1, 1.3, 0], 0.08, [0.95, 2.05, 0.2], 0.04, 3, '#8f7f6c', 0.3); K.stick([0.1, 1.3, 0], 0.08, [-0.8, 2.1, -0.2], 0.04, 3, '#8f7f6c', 0.3); }
      const hot = se === 'summer' || se === 'spring', c = hot ? ['#e2532c', '#7fa04e', '#ea6a34'] : ['#6f9a4c', '#7fa552', '#658f47'];
      K.blob([0.1, 2.5, 0], [1.25, 0.42, 1.2], c[0], 0.9, lo); if (!lo) { K.blob([1.0, 2.25, 0.3], [0.85, 0.3, 0.8], c[1], 0.8); K.blob([-0.9, 2.3, -0.3], [0.9, 0.34, 0.85], c[2], 0.8); }
      return 2.9;
    }
  };

  /* ---------- one material for every tree, one for the grass: both lean with the same gusts ---------- */
  const bend = (sh, k) => {
    sh.vertexShader = 'attribute vec2 aW; uniform float uWT, uWind;\n' + GUST + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 wq = (modelMatrix * vec4(position, 1.0)).xyz; float g = gust(wq.xz), a = aW.x * uWind;
        transformed.x += (g * ${k} + sin(uWT * 1.5 + aW.y) * 0.32) * a; transformed.z += sin(uWT * 1.15 + aW.y * 1.7) * 0.34 * a;
        transformed.y -= g * a * a * 0.12; }`);
  };
  const treeMat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  treeMat.onBeforeCompile = sh => { for (const k in U) sh.uniforms[k] = U[k]; bend(sh, '1.15'); };
  weathered(treeMat, { key: 'tree' });
  const treeDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  treeDepth.onBeforeCompile = sh => { for (const k in U) sh.uniforms[k] = U[k]; bend(sh, '1.15'); };
  treeDepth.customProgramCacheKey = () => 'treedepth';
  const grassMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
  grassMat.onBeforeCompile = sh => {
    for (const k in U) sh.uniforms[k] = U[k]; bend(sh, '1.5');
    // blades take the light of the ground they stand in, whichever way they face
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb *= 0.9 + 0.34 * gust((modelMatrix * vec4(position, 1.0)).xz) * step(0.02, aW.x);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;');
  };
  grassMat.customProgramCacheKey = () => 'grass';

  /* ---------- where things grow, in stretches of the line ---------- */
  const SPAN = 64, stretches = new Map();                    // key: which stretch, and near, far or behind
  function stretch(kind, x, z) {
    const n = Math.floor((x + 200) / SPAN), band = kind === 'grass' ? 'g' : z > 30 ? 'b' : z < -40 ? 'm' : 'f', key = band + n;
    let s = stretches.get(key);
    if (!s) { s = { band, x: n * SPAN - 200 + SPAN / 2, z: band === 'b' ? RZ : band === 'm' ? -75 : 0, items: [], mesh: null }; stretches.set(key, s); }
    return s;
  }
  const plant = (kind, x, y, z, size, v, lo) => { stretch(kind, x, z).items.push({ kind, x, y, z, size, v, lo }); if (o.onPlant) o.onPlant(x, z, size); };
  const free = o.free || (() => true);                       // the river, the road, the tunnel and the tracks stay clear

  // the scattered woods: which tree grows where follows the station it is near
  const WOODS = [['cedar', 'maple', 'pine', 'broad', 'cedar'], ['palm', 'flame', 'broad', 'palm', 'broad'], ['ginkgo', 'broad', 'ginkgo', 'maple'], ['pine', 'broad', 'maple', 'cedar'], ['pine', 'pine', 'palm', 'broad'], ['cedar', 'maple', 'bamboo', 'cedar'], ['broad', 'ginkgo', 'cedar', 'maple', 'pine']];
  const r0 = rng(77);
  (o.trees || []).forEach(([x, y, z, s], i) => {
    if (!free(x, z, 1.6)) return;
    if (z > zf(x) && z < 30 && Math.abs(x - Math.round(x / o.SP) * o.SP) < 24) return;                              // nothing tall between a station and whoever is looking
    const st = Math.max(0, Math.min(6, Math.round(x / o.SP))), w = WOODS[st]; let k = w[Math.floor(r0() * w.length)];
    if (z < -48 || y > 6) k = r0() < 0.62 ? 'cedar' : k === 'palm' || k === 'flame' ? 'broad' : k;       // the hills are mostly cedar
    plant(k, x, y - 0.08, z, s * (z < -40 ? 1.1 : 1), Math.floor(r0() * 3), z < -40 || z > 34);
  });
  (o.sakura || []).forEach(([x, y, z, s]) => { if (free(x, z, 1.4)) plant('sakura', x, y - 0.08, z, s * 1.05, Math.floor(r0() * 3), z < -44); });
  // and a few set by hand: an avenue in the city, palms by the campus and the shore, bamboo behind the torii, a maple by the first station
  const set = (k, x, dz, s, v = 0) => { const z = zf(x) + dz; if (free(x, z, 1.2)) plant(k, x, height(x, z) - 0.06, z, s, v, false); };
  for (let k = 0; k < 8; k++) { const x = o.SP * 2 - 26 + k * 7.4; if (Math.abs(x - 2 * o.SP) > 11) set('ginkgo', x, -9.5 - (k % 2), 0.85 + (k % 3) * 0.08, k); }
  [[-15, -10.6, 1.05, 'maple'], [13.5, -11.5, 0.95, 'maple'], [-20, -9.5, 0.9, 'pine'], [17.5, -8.6, 0.8, 'broad']].forEach(([x, dz, s, k], i) => set(k, x, dz, s, i));
  [[-13.5, -10, 1.05, 'palm'], [-17, -13, 1.25, 'palm'], [13.6, -10.6, 1.1, 'flame'], [18, -14.5, 1.2, 'palm'], [-23, -10, 0.9, 'flame']].forEach(([dx, dz, s, k], i) => set(k, o.SP + dx, dz, s, i));
  [[-13, -11, 1.0], [14.5, -10, 1.15], [18.5, -9, 0.85], [-19, -9.5, 1.1]].forEach(([dx, dz, s], i) => set(i === 1 ? 'maple' : 'pine', 3 * o.SP + dx, dz, s, i));
  [[-16, -9.6, 0.95], [-20.5, -8.6, 0.8], [17, -9.4, 0.9]].forEach(([dx, dz, s], i) => set(i === 2 ? 'palm' : 'pine', 4 * o.SP + dx, dz, s, i));
  for (let k = 0; k < 7; k++) set('bamboo', 5 * o.SP - 9 + (k % 4) * 1.7, -13.4 - Math.floor(k / 4) * 1.6 - (k % 2) * 0.6, 0.95 + (k % 3) * 0.12, k);
  [[-15.5, -10, 1.0, 'maple'], [15.8, -10, 1.05, 'ginkgo'], [-19.5, -9, 0.9, 'cedar'], [19, -12, 1.1, 'cedar']].forEach(([dx, dz, s, k], i) => set(k, 6 * o.SP + dx, dz, s, i));

  // a few on the tunnel's hill
  if (o.hill) [[-5.5, -7, 1.0, 'cedar'], [-1, -9.5, 1.2, 'cedar'], [4.5, -6.5, 1.05, 'maple'], [6.5, -10.5, 1.1, 'cedar'], [-3, -3, 0.8, 'maple'], [1.5, 0.5, 0.75, 'broad'], [5, 5.5, 0.8, 'maple'], [-5.5, 7.5, 0.85, 'pine'], [0.5, 9.5, 0.8, 'broad'], [-7, 12.5, 0.8, 'maple'], [7, 12, 0.75, 'cedar']].forEach(([dx, dz, s, k], i) => { const x = o.hillX + dx, z = zf(x) + 2.3 + dz; plant(k, x, o.hill(x, z) - 0.12, z, s, i, false); });

  // the grass: tufts on both sides of the front line, thicker near it
  const gSpots = [];
  {
    const r = rng(313), n = mobile ? 5200 : 10500;
    for (let i = 0; i < n; i++) {
      const x = -52 + r() * 468, u = r(), side = r() < 0.52 ? -1 : 1, z = zf(x) + (side < 0 ? -(2.6 + u * u * 17) : 7.0 + u * u * 18);
      if (Math.abs(z - zf(x)) < 2.5) continue;
      const q = r(), h = r(), y = height(x, z);
      if (y < 0.02 && z < zf(x) - 6 && o.seaW(x, z) > 0.02) continue;
      if (!free(x, z, 0.4) || o.onPlatform(x, z) || trackGap(x, z) < 2.3) continue;
      gSpots.push([x, y - 0.03, z, q, h]);
    }
  }

  /* ---------- building one stretch for a season ---------- */
  const templates = {};
  const template = (kind, se, lo, v) => { const key = kind + se + lo + v; if (!templates[key]) { const K = Kit(101 + v * 37 + kind.length * 13), h = KINDS[kind](K, se, lo, v); templates[key] = K.done(h); } return templates[key]; };
  function geometryOf(list, cx, cz, total) {
    const pos = new Float32Array(total * 3), nor = new Int8Array(total * 4), col = new Uint8Array(total * 4), wind = new Float32Array(total * 2);
    return { pos, nor, col, wind, at: 0, cx, cz, finish(sphereY) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 4, true)); g.setAttribute('aW', new T.BufferAttribute(wind, 2));
      g.computeBoundingSphere(); g.boundingSphere.radius += 0.6; return g;
    } };
  }
  function treesFor(s, se) {
    const T0 = s.items.map(it => template(it.kind, se, !!it.lo, it.v % 3)), total = T0.reduce((n, t) => n + t.n, 0);
    if (!total) return null;
    const G = geometryOf(null, s.x, s.z, total), { pos, nor, col, wind } = G; let k = 0;
    s.items.forEach((it, i) => {
      const t = T0[i], seed = Math.abs(Math.sin(it.x * 12.9 + it.z * 78.2) * 43758.5) % 1, a = seed * TAU, cs = Math.cos(a), sn = Math.sin(a), sc = it.size, sy = sc * (0.92 + seed * 0.2), dx = it.x - s.x, dz = it.z - s.z, tint = 0.92 + (seed * 7.3 % 1) * 0.16;
      const k0 = k;
      for (let j = 0; j < t.n; j++, k++) {
        const x = t.P[j * 3], y = t.P[j * 3 + 1], z = t.P[j * 3 + 2], u = Math.max(0, y - 0.3) / t.h;
        pos[k * 3] = dx + (x * cs - z * sn) * sc; pos[k * 3 + 1] = it.y + y * sy; pos[k * 3 + 2] = dz + (x * sn + z * cs) * sc;
        for (let q = 0; q < 3; q++) col[k * 4 + q] = Math.min(255, t.C[j * 3 + q] * 255 * tint); col[k * 4 + 3] = 255;
        wind[k * 2] = reduce ? 0 : u * Math.sqrt(u) * (0.05 + 0.12 * t.F[j]) * sc; wind[k * 2 + 1] = seed * 20;
      }
      faceNormals(pos, nor, k0, k);
    });
    return G.finish();
  }
  function faceNormals(pos, nor, a, b) {
    for (let k = a; k < b; k += 3) {
      const i = k * 3, ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by2 = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      let x = ay * bz - az * by2, y = az * bx - ax * bz, z = ax * by2 - ay * bx; const l = 127 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
      for (let q = 0; q < 3; q++) { nor[(k + q) * 4] = x; nor[(k + q) * 4 + 1] = y; nor[(k + q) * 4 + 2] = z; }
    }
  }
  const GRASS = {
    spring: { base: '#56794a', tip: ['#a5c56e', '#93b862', '#b4cd78'], h: 0.42, extra: 0.14, flowers: ['#f7d64a', '#f4a9bd', '#ffffff', '#f7d64a'] },
    summer: { base: '#45693f', tip: ['#7fa955', '#8fb45e', '#719c4c'], h: 0.56, extra: 0.07, flowers: ['#ffffff', '#f2b234', '#7a8fe0'] },
    autumn: { base: '#6d7442', tip: ['#c2ac5c', '#b39a4c', '#a7a558'], h: 0.52, extra: 0.1, flowers: ['#c8372a', '#e8d9b4', '#f3e8cc'], plume: true },
    winter: { base: '#7d7a55', tip: ['#c4b57e', '#b5a873', '#a29c6c'], h: 0.36, extra: 0, flowers: [], thin: 0.45 }
  };
  function grassFor(list, cx, cz, se) {
    const g = GRASS[se], pick = list.filter(p => p[3] > (g.thin || 0) || p[4] > 0.995), blades = mobile ? 3 : 4, per = blades * 3;
    let total = 0; pick.forEach(p => { total += per + (p[4] < g.extra ? (g.plume && p[4] < g.extra * 0.6 ? 9 : 6) : 0); });
    if (!total) return null;
    const G = geometryOf(null, cx, cz, total), { pos, nor, col, wind } = G; let k = 0; const r = rng(5 + Math.abs(Math.round(cx)));
    const put = (x, y, z, c, w, ph) => { pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; nor[k * 4 + 1] = 127; col[k * 4] = c.r * 255; col[k * 4 + 1] = c.g * 255; col[k * 4 + 2] = c.b * 255; col[k * 4 + 3] = 255; wind[k * 2] = reduce ? 0 : w; wind[k * 2 + 1] = ph; k++; };
    pick.forEach(p => {
      const x = p[0] - cx, y = p[1], z = p[2] - cz, tall = g.h * (0.7 + p[4] * 0.8), ph = p[3] * 20;
      for (let b = 0; b < blades; b++) {
        const a = r() * Math.PI, l = r() * TAU, w = 0.045 + r() * 0.03, bx = x + Math.cos(l) * 0.14 * b * 0.5, bz = z + Math.sin(l) * 0.14 * b * 0.5, h = tall * (0.7 + r() * 0.5), lean = h * 0.34;
        c1.set(g.base); c2.set(g.tip[Math.floor(r() * g.tip.length)]);
        put(bx - Math.cos(a) * w, y, bz - Math.sin(a) * w, c1, 0, ph); put(bx + Math.cos(a) * w, y, bz + Math.sin(a) * w, c1, 0, ph); put(bx + Math.cos(l) * lean, y + h, bz + Math.sin(l) * lean, c2, h * 0.34, ph);
      }
      if (p[4] < g.extra) {
        const h = tall * 1.15 + 0.08, s = 0.07;
        if (g.plume && p[4] < g.extra * 0.6) {               // pampas grass, silver in the light
          const H = 1.0 + p[3] * 0.4; c1.set('#a8965c'); put(x - 0.02, y, z, c1, 0, ph); put(x + 0.02, y, z, c1, 0, ph); put(x + 0.12, y + H, z, c1, H * 0.3, ph);
          c1.set('#e9dcc0'); c2.set('#fbf3e0'); put(x + 0.07, y + H * 0.66, z, c1, H * 0.22, ph); put(x + 0.2, y + H * 0.9, z, c1, H * 0.28, ph); put(x + 0.26, y + H * 1.16, z, c2, H * 0.36, ph);
          put(x + 0.08, y + H * 0.7, z + 0.03, c1, H * 0.22, ph); put(x + 0.05, y + H * 0.95, z, c1, H * 0.28, ph); put(x + 0.2, y + H * 1.2, z + 0.02, c2, H * 0.36, ph);
        } else {
          c1.set(g.flowers[Math.floor(p[3] * 97) % g.flowers.length]);
          put(x - s, y + h, z, c1, h * 0.3, ph); put(x + s, y + h, z, c1, h * 0.3, ph); put(x, y + h + s * 1.7, z + s * 0.4, c1, h * 0.3, ph);
          put(x - s, y + h + s, z + s * 0.4, c1, h * 0.3, ph); put(x + s, y + h + s, z + s * 0.4, c1, h * 0.3, ph); put(x, y + h - s * 0.7, z, c1, h * 0.3, ph);
        }
      }
    });
    return G.finish();
  }
  const grassOf = new Map();
  gSpots.forEach(p => { const s = stretch('grass', p[0], p[2]); s.items.push(p); });

  let season = null, queue = [];
  function grow(s, se) {
    const geo = s.band === 'g' ? grassFor(s.items, s.x, s.z, se) : treesFor(s, se);
    if (!s.mesh) {
      s.mesh = new T.Mesh(geo || new T.BufferGeometry(), s.band === 'g' ? grassMat : treeMat); s.mesh.position.set(s.x, 0, s.z);
      if (s.band !== 'g') { s.mesh.castShadow = s.band === 'f'; s.mesh.receiveShadow = s.band === 'f'; s.mesh.customDepthMaterial = treeDepth; } else s.mesh.receiveShadow = true;
      s.mesh.renderOrder = { f: 1, g: 1.4, m: 1.2, b: 1.3 }[s.band];      // nearer things first, so what they hide costs nothing
      s.mesh.updateMatrixWorld(); s.mesh.matrixAutoUpdate = false; scene.add(s.mesh);
    } else { s.mesh.geometry.dispose(); s.mesh.geometry = geo || new T.BufferGeometry(); }
    s.mesh.visible = !!geo;
  }
  // a new season goes along the line stretch by stretch, a few a frame, starting where the visitor is
  function setSeason(se, near) {
    if (se === season) return;
    const first = season === null; season = se; if (o.onSeason) o.onSeason(se);
    const list = [...stretches.values()];
    if (first) { list.forEach(s => grow(s, se)); return; }
    queue = list.sort((a, b) => Math.abs(b.x - near) - Math.abs(a.x - near));
  }

  /* ---------- the calendar and the sky's plan ---------- */
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const PL = window.AdityaPlace, seasonNow = () => PL.season(PL.now);
  const ODDS = { winter: [0.42, 0.14], spring: [0.18, 0.2], summer: [0.34, 0.18], autumn: [0.17, 0.2] };
  function skyNow() {                                        // three hours at a time
    if (PL.state === 'asking') return 'clear';
    const b = Math.floor((Date.now() + PL.offset(PL.now.tz) * 60000) / 108e5), h = Math.abs(Math.sin(b * 127.1 + 11.7) * 43758.5453) % 1, [wet, grey] = ODDS[seasonNow()];
    return h < wet ? 'wet' : h < wet + grey ? 'cloud' : 'clear';
  }
  let pickedSeason = null, pickedSky = null, checked = -99;
  const S = { season: 'winter', sky: 'clear', rain: 0, snow: 0, leaves: 0, petals: 0, gloom: 0, wind: 1, wet: 0, cover: 0, fog: 0, icy: false, warm: false };      // icy: what falls is snow
  const aim = {};
  function plan() {
    // the weather outside the visitor's own window, unless they are looking at another
    const real = PL.now.wx && !pickedSeason && !pickedSky ? PL.sky(PL.now.wx) : null, T0 = PL.now.wx ? PL.now.wx.t : PL.usual(PL.now);
    const se = pickedSeason || seasonNow(), sk = pickedSky || (real || PL.now.wx ? (real || PL.sky(PL.now.wx)).sky : skyNow()), wet = sk === 'wet', w = se === 'winter' && (!!pickedSeason || T0 < 2.5);
    S.season = se; S.sky = sk; S.icy = real ? real.snow > real.rain : w; S.warm = pickedSeason ? se === 'summer' : se === 'summer' && T0 > 21;
    aim.fog = real ? real.fog : 0;
    if (real) {
      const falls = Math.max(real.rain, real.snow);
      aim.rain = real.rain; aim.snow = real.snow; aim.wet = real.rain ? 0.6 + 0.4 * real.rain : 0; aim.cover = real.lying;
      aim.leaves = se === 'autumn' ? (wet ? 0.35 : 1) : 0; aim.petals = se === 'spring' ? (wet ? 0.2 : 0.75) : 0;
      aim.gloom = Math.max(smooth(35, 100, real.cloud) * 0.6, falls ? 0.66 + 0.26 * falls : 0, real.fog * 0.8); aim.wind = Math.min(2, 0.72 + real.wind * 0.1);
      return;
    }
    aim.rain = wet && !w ? 1 : 0; aim.snow = wet && w ? 1 : 0;
    aim.leaves = se === 'autumn' ? (wet ? 0.35 : 1) : 0; aim.petals = se === 'spring' ? (wet ? 0.2 : 0.75) : 0;
    aim.gloom = wet ? (w ? 0.8 : 0.92) : sk === 'cloud' ? 0.5 : 0;
    aim.wind = wet ? (w ? 0.8 : 1.7) : sk === 'cloud' ? 1.25 : se === 'autumn' ? 1.2 : 0.95;
    aim.wet = wet && !w ? 1 : 0; aim.cover = w ? (wet ? 0.94 : pickedSeason || !PL.now.wx ? 0.66 : PL.sky(PL.now.wx).lying) : 0;
  }

  /* ---------- rain: one draw of thin streaks that fall past the camera ---------- */
  const SIZE = new T.Vector3(92, 36, 74), box = new T.Vector3(), camV = new T.Vector3(), lastC = new T.Vector3(), dirV = new T.Vector3();
  const RU = { uC: { value: box }, uS: { value: SIZE }, uFall: { value: 0 }, uDrift: { value: 0 }, uTail: { value: new T.Vector3() }, uCol: { value: new T.Color('#dfe8f0') }, uA: { value: 0 } };
  const rainM = (() => {
    const n = mobile ? 620 : 1250, r = rng(91), p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; for (let k = 0; k < 2; k++) { p.set(a, i * 6 + k * 3); e[i * 2 + k] = k; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aE', new T.BufferAttribute(e, 1));
    const m = new T.LineSegments(g, new T.ShaderMaterial({
      uniforms: RU, transparent: true, depthWrite: false,
      vertexShader: `attribute float aE; uniform vec3 uC, uS, uTail; uniform float uFall, uDrift; varying float vA;
        void main(){ vec3 q = position * uS; q.y -= uFall * (0.85 + 0.3 * fract(position.x * 37.0)); q.x += uDrift;
          vec3 p = uC + mod(q - uC, uS) - uS * 0.5; p -= uTail * aE * (0.7 + 0.6 * fract(position.z * 53.0));
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = (1.0 - aE * 0.75) * smoothstep(1.2, 5.0, -mv.z) * smoothstep(62.0, 24.0, -mv.z); }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA * uA); }'
    }));
    m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m); return m;
  })();

  /* ---------- snow, falling leaves and drifting petals share one draw ---------- */
  const FU = { uC: { value: box }, uS: { value: SIZE }, uFall: { value: 0 }, uWT: U.uWT, uDrift: { value: 0 }, uPx: { value: 1 }, uSize: { value: 0.1 }, uKind: { value: 0 }, uA: { value: 0 }, uLit: { value: new T.Color('#ffffff') }, uNear: { value: 1.4 } };
  const flakeN = mobile ? 1100 : 2300;
  const flakes = (() => {
    const r = rng(17), p = new Float32Array(flakeN * 3); for (let i = 0; i < p.length; i++) p[i] = r();
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    const m = new T.Points(g, new T.ShaderMaterial({
      uniforms: FU, transparent: true, depthWrite: false,
      vertexShader: `uniform vec3 uC, uS; uniform float uFall, uWT, uDrift, uPx, uSize, uKind, uNear; varying float vS, vF;
        void main(){ float s = fract(position.x * 41.0 + position.z * 17.0); vec3 q = position * uS; q.y -= uFall * (0.75 + 0.5 * s); q.x += uDrift * (0.7 + 0.6 * s) + sin(uWT * (0.8 + s) + s * 40.0) * (0.5 + uKind * 0.8); q.z += cos(uWT * (0.6 + s * 0.8) + s * 23.0) * (0.4 + uKind * 0.7);
          vec3 p = uC + mod(q - uC, uS) - uS * 0.5; vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uPx * uSize * (0.7 + 0.8 * s) / -mv.z, 1.2, uPx * 0.03); vS = s; vF = smoothstep(uNear, uNear * 2.6, -mv.z) * smoothstep(66.0, 30.0, -mv.z); }`,
      fragmentShader: `uniform float uA, uKind, uWT; uniform vec3 uLit; varying float vS, vF;
        void main(){ vec2 d = gl_PointCoord - 0.5; vec3 c = vec3(1.0); float a;
          if (uKind < 0.5) a = smoothstep(0.5, 0.12, length(d));
          else { float t = uWT * (1.2 + vS * 1.6) + vS * 50.0, cs = cos(t * 0.7), sn = sin(t * 0.7); d = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs); d.y /= 0.35 + 0.5 * abs(sin(t)); d.x *= 1.0 + d.y * 0.5; a = smoothstep(0.5, 0.38, length(d));
            c = uKind < 1.5 ? (vS < 0.45 ? vec3(0.80, 0.22, 0.14) : vS < 0.75 ? vec3(0.91, 0.66, 0.18) : vec3(0.72, 0.42, 0.18)) : mix(vec3(0.97, 0.72, 0.80), vec3(1.0, 0.90, 0.93), fract(vS * 7.0)); }
          a *= uA * vF; if (a < 0.02) discard; gl_FragColor = vec4(c * uLit, a); }`
    }));
    m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m); return m;
  })();

  /* ---------- every frame ----------
     e: dt, t, camera, near (x of the train), night 0…1, hor (the horizon's colour), H (canvas pixels high), dark (0…1: in a tunnel) */
  let started = false, fall = 0, drift = 0, slow = false;
  const gC = new T.Vector3();
  function update(e) {
    const { dt, t, camera } = e;
    if (t - checked > 20 || t < checked) { checked = t; plan(); }
    const k = !started || reduce ? 1 : Math.min(1, dt / (slow ? 9 : 1.6));
    for (const f of ['rain', 'snow', 'leaves', 'petals', 'gloom', 'wind', 'fog']) S[f] += (aim[f] - S[f]) * k;
    S.wet += (aim.wet - S.wet) * (started && !reduce ? Math.min(1, dt / (aim.wet > S.wet ? 2.4 : 7)) : 1);
    S.cover += (aim.cover - S.cover) * (started && !reduce ? Math.min(1, dt / (pickedSeason ? 1.8 : 6)) : 1);
    if (!started) camera.getWorldPosition(lastC); started = true;
    setSeason(S.season, e.near);
    for (let i = 0; i < 2 && queue.length; i++) grow(queue.pop(), season);
    // far off, the grass thins out: a blade there is smaller than a pixel (the tufts are in random order, so fewer of them is an even thinning)
    camera.getWorldPosition(gC);
    for (const s of stretches.values()) if (s.band === 'g' && s.mesh && s.mesh.visible) {
      const d = Math.hypot(Math.max(0, Math.abs(gC.x - s.x) - SPAN / 2), gC.z - zf(Math.max(s.x - SPAN / 2, Math.min(s.x + SPAN / 2, gC.x)))), n = s.mesh.geometry.attributes.position.count;
      const w = Math.max(0.16, 1 - Math.max(0, d - 42) / 110); s.mesh.geometry.setDrawRange(0, w > 0.99 ? Infinity : Math.floor(n * w / 3) * 3);
    }
    U.uWT.value = reduce ? 0 : t; U.uWind.value = S.wind; U.uSnow.value = S.cover; U.uWet.value = S.wet; U.uWetC.value.copy(e.hor);

    // the box of rain or snow hangs in front of the camera, and its drops belong to the world, not to the camera
    camera.getWorldDirection(dirV); dirV.y *= 0.3; box.copy(camera.position).addScaledVector(dirV, 26); box.y += e.high ? -3 : 7;
    camV.subVectors(camera.position, lastC).divideScalar(Math.max(dt, 1e-3)); lastC.copy(camera.position); if (camV.length() > 130) camV.set(0, 0, 0);
    drift += dt * S.wind * 1.6;
    rainM.visible = S.rain > 0.02 && !(e.dark > 0.5);
    if (rainM.visible) {
      if (!reduce) fall = (fall + dt * 27) % 3600;
      RU.uFall.value = fall; RU.uDrift.value = drift * 1.5; RU.uA.value = S.rain * (0.55 - e.night * 0.2); RU.uCol.value.copy(e.hor).lerp(c1.set('#ffffff'), 0.45);
      RU.uTail.value.set(S.wind * 2.4, -27, 0).sub(camV).multiplyScalar(0.034);
    }
    const kind = S.snow > 0.02 ? 0 : S.leaves > S.petals ? 1 : 2, amt = kind === 0 ? S.snow : kind === 1 ? S.leaves : S.petals;
    flakes.visible = amt > 0.02 && !(e.dark > 0.5);
    if (flakes.visible) {
      if (FU.uKind.value !== kind) FU.uKind.value = kind;
      FU.uSize.value = [0.23, 0.2, 0.13][kind]; if (!reduce) FU.uFall.value = (FU.uFall.value + dt * [3.2, 1.5, 1.2][kind]) % 3600; FU.uDrift.value = drift * [0.9, 1.5, 1.1][kind];
      FU.uNear.value = e.high ? 7 : 1.4; FU.uPx.value = e.H * camera.projectionMatrix.elements[5] * 0.5; FU.uA.value = Math.min(1, amt * 1.4) * [0.95, 1, 0.9][kind];
      flakes.geometry.setDrawRange(0, Math.round(flakeN * [1, 0.06, 0.07][kind] * Math.max(0.2, amt)));
      FU.uLit.value.copy(e.hor).lerp(c1.set('#ffffff'), 0.7).multiplyScalar(1 - e.night * (kind ? 0.55 : 0.3));
    }
  }
  plan();

  return {
    U, weathered, S, SEASONS, seasonNow, update,
    // a visitor's own choice (null: back to the calendar and the line's own weather)
    choose(se, sk) { if (se !== undefined) pickedSeason = se; if (sk !== undefined) pickedSky = sk; slow = false; plan(); setTimeout(() => { slow = true; }, 9000); },
    get chosen() { return pickedSeason !== null || pickedSky !== null; }, get picked() { return [pickedSeason, pickedSky]; },
    // the visitor's place is known now, or its weather is; at once if nobody has seen the line yet
    moved(unseen) { plan(); if (unseen) started = false; else { slow = false; setTimeout(() => { slow = true; }, 9000); } },
    begin(near) { plan(); setSeason(S.season, near); },
    rainAmount: () => S.rain, _stats: () => { let v = 0, m = 0; stretches.forEach(s => { if (s.mesh && s.mesh.geometry.attributes.position) { v += s.mesh.geometry.attributes.position.count; m++; } }); return { meshes: m, verts: v, trees: [...stretches.values()].filter(s => s.band !== 'g').reduce((n, s) => n + s.items.length, 0), tufts: gSpots.length }; }
  };
};
