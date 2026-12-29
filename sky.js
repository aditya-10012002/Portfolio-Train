/* Aditya Line: the light.
   window.AdityaFilm gives every lit surface a film-like response: light adds up the way real light does and
   very bright surfaces roll off gently instead of burning to white.
   window.AdityaSky works out where the sun and the moon stand over the visitor's own city (place.js) right now, and from that the colours
   of the sky, the light and the lamps. Each station leans that light a little toward its own mood.
   It also keeps the railway's clock: visitors can look at another hour of the day, and everything follows. */
window.AdityaFilm = function (T) {
  const S = T.ShaderLib.physical;
  if (S.adityaFilm) return;
  S.adityaFilm = true;
  // nothing here reflects an environment picture, so no pixel needs to work out how much of one it would show
  T.ShaderChunk.lights_fragment_end = T.ShaderChunk.lights_fragment_end.replace(/#if defined\( RE_IndirectSpecular \)[\s\S]*?#endif/, '');
  // nor does a matte surface need its highlight widened where it bends
  T.ShaderChunk.lights_physical_fragment = T.ShaderChunk.lights_physical_fragment.replace(/vec3 dxy = [^;]*;\s*float geometryRoughness = [^;]*;/, 'float geometryRoughness = 0.0;\nif ( roughness < 0.9 ) { vec3 dxy = max( abs( dFdx( geometryNormal ) ), abs( dFdy( geometryNormal ) ) ); geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z ); }');
  // colours are written as you see them (sRGB); the light is worked out in linear light and turned back at the end
  S.fragmentShader = S.fragmentShader
    .replace('void main() {', `
      vec3 filmLook(vec3 x) {
        float p = max(x.r, max(x.g, x.b));
        const float s = 0.58, d = 1.0 - s;                         // straight up to s, then a soft shoulder
        if (p > s) { float n = 1.0 - d * d / (p + d - s); x *= n / p; x = mix(x, vec3(n), 1.0 - 1.0 / (0.12 * (p - n) + 1.0)); }
        vec3 c = sqrt(max(x, 0.0));
        float l = dot(c, vec3(0.3, 0.59, 0.11));
        c = mix(vec3(l), c, 1.04);                                   // a touch richer
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);                   // and a gentle S for depth
        return c * 0.985 + vec3(0.010, 0.010, 0.016);                // blacks lift a little, toward blue
      }
      void main() {`)
    .replace('#include <emissivemap_fragment>', `
      #ifdef USE_EMISSIVEMAP
        { vec3 e = texture2D(emissiveMap, vUv).rgb; totalEmissiveRadiance *= e * e; }
      #endif`)
    .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb *= diffuseColor.rgb;\n#include <lights_physical_fragment>')
    // matte surfaces (grass, paint, plaster) skip the highlight they would hardly show: that pays for the film look
    .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(/(#ifdef USE_SHEEN[\s\S]*?#else)(\s*)(reflectedLight\.directSpecular[\s\S]*?;)(\s*)(#endif)/, '$1$2if (material.specularRoughness < 0.78) $3$4$5'))
    // and a lamp that doesn't reach a pixel costs it nothing
    .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace('irradiance += getLightProbeIrradiance( lightProbe, geometry );', '').replace(/RE_Direct\( directLight, geometry, material, reflectedLight \);/g, 'if (directLight.visible) RE_Direct( directLight, geometry, material, reflectedLight );')
      .replace(/all\( bvec2\( directLight\.visible, receiveShadow \) \)/g, '( directLight.visible && receiveShadow && dot( geometry.normal, directLight.direction ) > 0.0 )'))     // nor does the shadow on a side the sun can't reach
    // the headlamp is out by day (its reach is then next to nothing), and no pixel needs to ask where it points
    .replace('#include <lights_pars_begin>', T.ShaderChunk.lights_pars_begin.replace(/(void getSpotDirectLightIrradiance\([^{]*\{)/, '$1\n if ( spotLight.distance < 0.02 ) { directLight.color = directLight.direction = vec3( 0.0 ); directLight.visible = false; return; }'))
    // a soft shadow edge takes sixteen looks at the shadow map; most pixels are wholly lit or wholly shaded, and five looks settle those
    .replace('#include <shadowmap_pars_fragment>', T.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \([\s\S]*?1\.0 \/ 9\.0 \);/, `
      #define LOOK(a, b) texture2DCompare( shadowMap, uv + vec2( a, b ) * texelSize, shadowCoord.z )
      float s0 = LOOK(0.0, 0.0), c0 = LOOK(-1.0, -1.0), c1 = LOOK(2.0, -1.0), c2 = LOOK(-1.0, 2.0), c3 = LOOK(2.0, 2.0);
      shadow = (s0 + c0 + c1 + c2 + c3) * 0.2;
      if ( shadow > 0.1 && shadow < 0.9 ) shadow = ( s0 + LOOK(1.0, 0.0) + LOOK(0.0, 1.0) + LOOK(1.0, 1.0)
        + mix( LOOK(-1.0, 0.0), LOOK(2.0, 0.0), f.x ) + mix( LOOK(-1.0, 1.0), LOOK(2.0, 1.0), f.x )
        + mix( LOOK(0.0, -1.0), LOOK(0.0, 2.0), f.y ) + mix( LOOK(1.0, -1.0), LOOK(1.0, 2.0), f.y )
        + mix( mix( c0, c1, f.x ), mix( c2, c3, f.x ), f.y ) ) / 9.0;`))
    .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = filmLook(gl_FragColor.rgb);');
};

window.AdityaSky = function (T) {
  const RAD = Math.PI / 180, DAY = 1440, HOME = window.AdityaPlace.HOME;
  let where = window.AdityaPlace.now, LAT = where.lat, LON = where.lon, side = LAT < 0 ? -1 : 1;     // side: south of the equator the sun crosses the sky the other way
  let zone = 0, homeZone = 330, zoneAt = -1e9;          // minutes ahead of UTC there and in Hyderabad, asked again as each minute starts for the sake of summer time
  const OFFSET = () => { const n = Math.floor(Date.now() / 6e4); if (n !== zoneAt) { zone = window.AdityaPlace.offset(where.tz, n * 6e4); homeZone = window.AdityaPlace.offset(HOME.tz, n * 6e4); zoneAt = n; } return zone; };
  const mod = (a, n) => ((a % n) + n) % n;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const C = h => new T.Color(h);

  /* ---------- the railway's clock ---------- */
  let shift = 0, want = null, from = 0, k = 1;          // shift: minutes ahead of the real time
  const real = () => mod(Date.now() / 60000 + OFFSET(), DAY);
  const clock = {
    // the time shown on the line, as minutes since midnight where the visitor is, and as a date for the sky
    minutes: () => mod(real() + shift, DAY),
    home: () => mod(real() - zone + homeZone + shift, DAY),      // the same moment in Hyderabad, for the small Aditya
    where: () => window.AdityaPlace.now.city,
    ms: () => Date.now() + shift * 60000,
    live: () => shift === 0 && want === null,
    set(min, glide) {                                    // look at another hour (null: back to now)
      const t = min === null ? 0 : min - real();
      let to = t; while (to - shift > DAY / 2) to -= DAY; while (to - shift < -DAY / 2) to += DAY;
      if (min === null) { shift = shift > DAY / 2 ? shift - DAY : shift < -DAY / 2 ? shift + DAY : shift; to = 0; }
      if (glide) { from = shift; want = to; k = 0; } else { shift = to; want = null; }
    },
    tick(dt) { if (want === null) return; k = Math.min(1, k + dt / 1.8); shift = from + (want - from) * smooth(0, 1, k); if (k >= 1) { shift = want; want = null; } }
  };

  /* ---------- where the sun and the moon are ---------- */
  function place(ra, dec, d) {                           // hour angle and height above the horizon, in radians
    const lst = (mod(18.697374558 + 24.06570982441908 * d, 24) * 15 + LON) * RAD;
    const H = Math.atan2(Math.sin(lst - ra), Math.cos(lst - ra));
    return { H, el: Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos(H)), lst };
  }
  const sunP = { H: 0, el: 0 }, moonP = { H: 0, el: 0, age: 0, lit: 1 };
  let sidereal = 0;
  function astronomy(ms) {
    const d = ms / 864e5 - 10957.5, e = 23.439 * RAD;
    const g = (357.529 + 0.98560028 * d) * RAD, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
    const eq = (lon, lat) => [Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon)), Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon))];
    const s = eq(L, 0), sp = place(s[0], s[1], d);
    sunP.H = sp.H; sunP.el = sp.el; sidereal = sp.lst;
    const M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD, ml = (218.316 + 13.176396 * d) * RAD + 6.289 * RAD * Math.sin(M), mb = 5.128 * RAD * Math.sin(F);
    const m = eq(ml, mb), mp = place(m[0], m[1], d);
    moonP.H = mp.H; moonP.el = mp.el; moonP.age = mod(ml - L, Math.PI * 2); moonP.lit = (1 - Math.cos(moonP.age)) / 2;
  }

  // the parts of today there, in minutes since midnight: when the sun comes up, stands highest and goes down, and when it is dark.
  // Where it never rises or never sets just now, the nearest thing to it
  let partsKey = '', partsNow = null;
  function parts() {
    const day = Math.floor((Date.now() / 60000 + OFFSET()) / DAY), key = [LAT, LON, zone, day].join(); if (key === partsKey) return partsNow;
    const E = []; for (let m = 0; m < DAY; m += 5) E.push(window.AdityaPlace.sunAt((day * DAY + m - zone) * 60000, LAT, LON).el / RAD);
    const n = E.length, noon = E.indexOf(Math.max(...E)), at = i => mod(i, n) * 5, seek = (dir, h) => { for (let k = 0; k < n / 2; k++) if (E[mod(noon + dir * k, n)] < h) return noon + dir * k; return null; };
    let up = seek(-1, -2), down = seek(1, 2.5); const low = E.indexOf(Math.min(...E));
    if (up === null || down === null) { up = up === null ? low + 12 : up; down = down === null ? low - 12 : down; }       // midnight sun: either side of its lowest
    if (E[noon] < 2.5) { up = Math.min(up, noon - 12); down = Math.max(down, noon + 12); }                                  // polar night: either side of the day's faint glow
    const dark = seek(1, -14); partsKey = key;
    return (partsNow = { dawn: at(up), noon: at(noon), dusk: at(down), night: at(dark === null ? low : Math.min(dark + 24, noon + n / 2)), heights: E });
  }

  /* ---------- the colours of a day, by the sun's height in degrees ----------
     the sky's colours are as you see them; the light's colours and strengths are linear */
  const key = (e, top, hor, glow, sun, si, hs, hg, hi, lights, stars) => ({ e, top: C(top), hor: C(hor), glow: C(glow), sun: C(sun), si, hs: C(hs), hg: C(hg), hi, lights, stars });
  const EVE = [
    key(-17, '#101f52', '#3c559c', '#4a62a8', '#a9c0ff', 0.62, '#6f8ce0', '#2f3d66', 0.42, 1, 1),
    key(-9, '#1b2f70', '#6d72b4', '#c98592', '#b3bdf5', 0.42, '#7f93e0', '#3f4468', 0.52, 1, 0.75),
    key(-3.5, '#38529c', '#e09a92', '#ff9e68', '#ff9f78', 0.5, '#a3aee6', '#5c5066', 0.62, 0.95, 0.25),
    key(1, '#5279c0', '#ffb78a', '#ffae58', '#ff9250', 1.75, '#b3c2f0', '#75604f', 0.62, 0.75, 0),
    key(8, '#5f97d8', '#ffdcaf', '#ffd98e', '#ffc182', 2.2, '#c2d6f8', '#7c6d4f', 0.5, 0.3, 0),
    key(22, '#4a97df', '#e4f0ee', '#fff3d2', '#ffeccb', 2.15, '#c4dcfb', '#74805a', 0.44, 0.06, 0),
    key(50, '#3b8bda', '#d6ecf5', '#ffffff', '#fff6e6', 2.15, '#c8e0fc', '#758259', 0.45, 0, 0)
  ];
  const MORN = [
    EVE[0],
    key(-9, '#21367a', '#7f8cc8', '#e3a2b0', '#b3bdf5', 0.42, '#889de6', '#464c70', 0.55, 1, 0.7),
    key(-3.5, '#4e69b4', '#f2b9b6', '#ffb99c', '#ffb9a4', 0.5, '#b0bbec', '#665c74', 0.66, 0.8, 0.2),
    key(1, '#76a0dc', '#ffd2bf', '#ffcb92', '#ffb585', 1.75, '#c3d1f5', '#7c6b5e', 0.64, 0.5, 0),
    key(8, '#6fade6', '#fdead2', '#fff0c4', '#ffdcae', 2.15, '#c8dcfa', '#7a7755', 0.5, 0.15, 0),
    EVE[5], EVE[6]
  ];
  // each station's own mood, laid over the hour: how strongly, and toward which colours
  const MOOD = [
    { k: 0.3, top: C('#86bfe6'), hor: C('#ffe4bf'), sun: C('#ffe9c8'), dim: 1, lights: 0, stars: 0, az: -0.18 },
    { k: 0.12, top: C('#6fb2e5'), hor: C('#eef4f2'), sun: C('#ffffff'), dim: 1, lights: 0, stars: 0, az: -0.08 },
    { k: 0.25, top: C('#5f9ed8'), hor: C('#f8e7c9'), sun: C('#ffecce'), dim: 1, lights: 0.12, stars: 0, az: 0.1 },
    { k: 0.66, top: C('#363d80'), hor: C('#f5a37c'), sun: C('#ff9c5e'), dim: 0.62, lights: 0.85, stars: 0.5, az: 0.3 },
    { k: 0.4, top: C('#5a78bd'), hor: C('#ffc39c'), sun: C('#ffb27c'), dim: 0.88, lights: 0.5, stars: 0, az: 0.22 },
    { k: 0.34, top: C('#84a3d8'), hor: C('#ffd0c6'), sun: C('#ffd3bf'), dim: 0.96, lights: 0.1, stars: 0, az: -0.15 },
    { k: 0.34, top: C('#5f80c6'), hor: C('#ffcf98'), sun: C('#ffc98a'), dim: 0.94, lights: 0.35, stars: 0, az: 0.2 }
  ];
  const N = MOOD.length;

  const out = {
    top: new T.Color(), hor: new T.Color(), glow: new T.Color(), sun: new T.Color(), hs: new T.Color(), hg: new T.Color(),
    si: 1, hi: 1, lights: 0, stars: 0, day: 1, el: 0, disc: 0, moon: 0, age: 0,
    dir: new T.Vector3(0, 1, 0), sunV: new T.Vector3(0, 1, 0), moonV: new T.Vector3(0, 1, 0), spin: new T.Matrix3()
  };
  const _m4 = new T.Matrix4(), _ax = new T.Vector3(), _q = new T.Color(), axis = () => _ax.set(0, Math.sin(Math.abs(LAT) * RAD), -Math.cos(LAT * RAD)).normalize(); axis();
  const wx = { gloom: 0, white: 0 }, GREY = { top: C('#8795a6'), hor: C('#bcc7cf'), snow: C('#aebaca'), snowHor: C('#dde3ea') };     // set each frame from the weather (nature.js)
  let lastMs = 0;
  // the visitor's city turns out to be another one than guessed: the light eases over to it, unless nobody has seen it yet
  const _v = new T.Vector3(), MIXC = ['top', 'hor', 'glow', 'sun', 'hs', 'hg'], MIXN = ['si', 'hi', 'lights', 'stars', 'day', 'el', 'disc', 'moon'], MIXV = ['dir', 'sunV', 'moonV'], was = {}; let ease = 1;
  MIXC.forEach(c => { was[c] = new T.Color(); }); MIXV.forEach(v => { was[v] = new T.Vector3(); });
  function settle(p, soft) {
    if (soft) { MIXC.concat(MIXV).forEach(k => was[k].copy(out[k])); MIXN.forEach(k => { was[k] = out[k]; }); ease = 0; }
    const shown = clock.live() ? null : clock.minutes();
    where = p; LAT = p.lat; LON = p.lon; side = LAT < 0 ? -1 : 1; zoneAt = -1e9; lastMs = 0; axis();
    if (shown !== null) clock.set(shown);               // another hour was being looked at: keep that one
  }
  function sample(p) {
    const ms = clock.ms();
    if (Math.abs(ms - lastMs) > 1500) { astronomy(ms); lastMs = ms; }
    const e = sunP.el / RAD, rising = sunP.H < 0, tab = rising ? MORN : EVE;
    let j = 0; while (j < tab.length - 2 && e > tab[j + 1].e) j++;
    const a = tab[j], b = tab[j + 1], f = smooth(a.e, b.e, e);
    for (const c of ['top', 'hor', 'glow', 'sun', 'hs', 'hg']) out[c].copy(a[c]).lerp(b[c], f);
    for (const c of ['si', 'hi', 'lights', 'stars']) out[c] = a[c] + (b[c] - a[c]) * f;
    out.el = e; out.day = smooth(-7, 6, e);
    // the station's mood: strong by day, a hint of it at night
    const i = Math.floor(p), m = MOOD[mod(i, N)], n = MOOD[mod(i + 1, N)], g = smooth(0, 1, p - i), mix = c => m[c] + (n[c] - m[c]) * g;
    const mk = mix('k') * (0.2 + 0.8 * out.day);
    out.top.lerp(_q.copy(m.top).lerp(n.top, g), mk);
    out.hor.lerp(_q.copy(m.hor).lerp(n.hor, g), mk);
    out.sun.lerp(_q.copy(m.sun).lerp(n.sun, g), mk * out.day);
    out.hs.lerp(out.top, mk * 0.35); out.hg.lerp(out.hor, mk * 0.12);
    out.si *= 1 + (mix('dim') - 1) * out.day;
    out.lights = Math.max(out.lights, mix('lights')); out.stars = Math.max(out.stars, mix('stars'));

    // under rain or snow clouds the colours go soft and grey, the sun hides, and the lamps come on early
    const gl = wx.gloom;
    if (gl > 0.001) {
      const d = out.day, w = wx.white;
      out.top.lerp(_q.copy(GREY.top).lerp(GREY.snow, w).multiplyScalar(0.16 + 0.84 * d), gl * 0.9); out.hor.lerp(_q.copy(GREY.hor).lerp(GREY.snowHor, w).multiplyScalar(0.3 + 0.7 * d), gl * 0.86);
      out.glow.lerp(out.hor, gl); out.sun.lerp(_q.set('#e8eef5'), gl * 0.75); out.hs.lerp(_q.copy(GREY.hor), gl * 0.6 * d); out.hg.lerp(_q.set('#7f8486'), gl * 0.4 * d);
      out.si *= 1 - gl * 0.74; out.hi *= 1 + gl * 0.42 * d; out.stars *= 1 - gl; out.lights = Math.max(out.lights, gl * 0.58);
    }

    // the light comes from the sun by day and from the moon at night; between the two it is dim and soft
    const night = 1 - smooth(-7.2, -4.8, e), H = Math.max(-1.7, Math.min(1.7, sunP.H)), azs = mix('az');
    const up = Math.max(0, Math.sin(moonP.el));
    if (night < 0.5) {
      const az = H / 1.571 * 1.3 * side + azs * 0.5, el = Math.max(sunP.el, 0.13);
      out.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), 0.24 + 0.3 * Math.cos(az) * Math.cos(el));
    } else {
      const mh = up > 0.12 ? Math.max(-1.2, Math.min(1.2, moonP.H)) : 0.6;
      out.dir.set(Math.sin(mh * 0.9 * side) * 0.8, 0.72, 0.42);
      out.si *= 0.86 + 0.24 * up * moonP.lit;
    }
    out.si *= 0.35 + 0.65 * Math.abs(night * 2 - 1);
    out.dir.normalize();
    // where they show in the sky: rising on the left, setting on the right (the other way round in the south), low enough to be seen from the line
    const show = (P, v, spread) => { const az = P.H / 1.571 * spread * side + 0.12; v.set(Math.sin(az) * Math.cos(P.el), Math.sin(P.el), -Math.cos(az) * Math.cos(P.el)); };
    show(sunP, out.sunV, 0.5); show(moonP, out.moonV, 0.55);
    out.disc = smooth(-3, 0.5, e) * (1 - gl); out.moon = smooth(-0.02, 0.06, moonP.el) * smooth(8, -5, e) * (1 - gl * 0.9); out.age = moonP.age * side;          // and the moon is lit from the other side
    _m4.makeRotationAxis(_ax, -sidereal * side); out.spin.setFromMatrix4(_m4);
    return out;
  }

  /* ---------- the sky dome ---------- */
  const U = {
    uTop: { value: out.top }, uHor: { value: out.hor }, uGlow: { value: out.glow }, uSunC: { value: out.sun }, uSun: { value: out.sunV }, uMoon: { value: out.moonV }, uSpin: { value: out.spin },
    uDisc: { value: 0 }, uMoonA: { value: 0 }, uAge: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 }, uDay: { value: 1 }
  };
  const skyMat = night => new T.ShaderMaterial({
    uniforms: U, side: T.BackSide, depthWrite: false, defines: night ? { NIGHT: 1 } : {},     // the daytime sky leaves the stars and the moon out altogether
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD;
      uniform vec3 uTop, uHor, uGlow, uSunC, uSun, uMoon; uniform mat3 uSpin; uniform float uDisc, uMoonA, uAge, uStars, uTime, uDay;
      float h(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.0);
        vec3 c = mix(uHor, uTop, 1.0 - exp(-y * 3.6));
        float s = max(dot(d, uSun), 0.0);
        // the glow gathers along the horizon under the sun
        if (uDisc > 0.002) c = mix(c, uGlow, clamp(pow(s, 6.0) * exp(-y * 5.0) * 0.75 + pow(s, 90.0) * 0.55, 0.0, 1.0) * uDisc);
        #ifdef NIGHT
        if (uStars > 0.01) {
          vec3 q = uSpin * d;
          float band = dot(q, normalize(vec3(0.45, 0.5, 0.74))), way = exp(-band * band * 16.0);
          if (way > 0.05) { float n = vn(q * 5.0) * 0.6 + vn(q * 13.0) * 0.4; c += vec3(0.42, 0.5, 0.78) * way * smoothstep(0.32, 0.85, n) * 0.34 * uStars * smoothstep(0.02, 0.35, y); }
          vec3 g = q * 74.0, id = floor(g), f = fract(g) - 0.5; float r = h(id + 7.0);
          if (r > 0.86) {
            vec3 o = (vec3(h(id + 1.7), h(id + 3.1), h(id + 5.3)) - 0.5) * 0.6; float big = fract(r * 91.7);
            float st = smoothstep(0.05 + big * 0.07, 0.0, length(f - o)) * (0.35 + 0.65 * big) * (0.75 + 0.25 * sin(uTime * (1.0 + big * 2.0) + r * 400.0));
            c += mix(vec3(0.75, 0.84, 1.0), vec3(1.0, 0.9, 0.76), fract(r * 37.0)) * st * uStars * smoothstep(0.0, 0.16, y) * 1.3;
          }
        }
        #endif
        if (s > 0.999) c += (uSunC * 0.35 + 0.65) * smoothstep(0.99955, 0.99972, s) * uDisc;
        #ifdef NIGHT
        float m = dot(d, uMoon);
        if (uMoonA > 0.01 && m > 0.88) {
          float lit = 0.5 - 0.5 * cos(uAge);
          c += vec3(0.62, 0.72, 1.0) * (pow(m, 420.0) * 0.4 + pow(m, 50.0) * 0.13) * lit * uMoonA;
          if (m > 0.999) {
          vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), uMoon)), up = cross(uMoon, rt);
          vec2 q = vec2(-dot(d, rt), dot(d, up)) / 0.026; float l2 = dot(q, q);
          if (l2 < 1.0) {
            vec3 n = vec3(q, sqrt(1.0 - l2)), L = vec3(sin(uAge), 0.0, -cos(uAge));
            float sh = smoothstep(-0.05, 0.3, dot(n, L)), tex = 0.8 + 0.2 * smoothstep(-0.6, 0.0, sin(n.x * 5.2 + sin(n.y * 4.1 + 0.6) * 1.4) * sin(n.y * 4.6 - n.x * 2.2 + 1.1));
            c = mix(c, vec3(1.0, 0.975, 0.9) * tex, sh * uMoonA * smoothstep(1.0, 0.93, l2) * mix(1.0, 0.55, uDay));
          }
          }
        }
        #endif
        c += (h(vec3(gl_FragCoord.xy, 3.0)) - 0.5) / 200.0;                  // breaks up banding in the dark
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  const skies = [skyMat(false), skyMat(true)], dome = new T.Mesh(new T.SphereGeometry(500, 32, 20), skies[1]);
  dome.renderOrder = 5;                                  // drawn after the world, so only the sky you can see is worked out
  dome.frustumCulled = false;
  let lastT = 0;
  function update(p, t) {
    const s = sample(p);
    if (ease < 1) {
      ease = Math.min(1, ease + Math.min(0.1, Math.max(0, t - lastT)) / 2.4); const k = smooth(0, 1, ease);
      MIXC.forEach(c => s[c].copy(_q.copy(was[c]).lerp(s[c], k))); MIXN.forEach(n => { s[n] = was[n] + (s[n] - was[n]) * k; }); MIXV.forEach(v => s[v].copy(_v.copy(was[v]).lerp(s[v], k)).normalize());
    }
    lastT = t;
    U.uDisc.value = s.disc; U.uMoonA.value = s.moon; U.uAge.value = s.age; U.uStars.value = s.stars; U.uTime.value = t; U.uDay.value = s.day;
    dome.material = skies[s.stars > 0.01 || s.moon > 0.01 ? 1 : 0];
    return s;
  }
  return { clock, parts, settle, update, dome, skies, out, sunP, moonP, astronomy, wx };
};
