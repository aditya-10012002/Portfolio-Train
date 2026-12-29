/* Aditya Line: the sound of each place.
   Everything is synthesised: waves and gulls at Writing, a warbler under Fuji, a koel and bicycle bells by the campus,
   the hum of the city, crickets after dark, rain on the roof, the river under the bridge, the crossing's bell and the
   express going by. From inside the coaches it is all muffled until the doors open.
   main.js makes the audio context after the visitor's first tap; nothing here plays before that. */
window.AdityaSound = function (o) {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let G = null;                                            // the graph, made the first time there is sound to play

  function build(audio) {
    const { ctx } = audio, sr = ctx.sampleRate, n = sr * 4, noise = (brown) => {
      const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let l = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { l = 0.985 * l + 0.015 * w; d[i] = l * 9; } else d[i] = w; }
      for (let i = 0, k = Math.floor(sr * 0.2); i < k; i++) { const f = i / k; d[i] = d[i] * f + d[n - k + i] * (1 - f); }      // no click where the loop meets
      return b;
    };
    const white = noise(false), brown = noise(true), out = ctx.createGain(), wall = ctx.createBiquadFilter(), near = ctx.createGain();
    wall.type = 'lowpass'; wall.frequency.value = 16000; wall.Q.value = 0.3; out.gain.value = 0;
    out.connect(wall).connect(ctx.destination); near.gain.value = 1; near.connect(ctx.destination);      // out: the world, through the walls. near: what is with you in the coach
    const layer = (buf, type, f, q, dest = out) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(bp).connect(g).connect(dest); s.start(0, Math.random() * 3); return { g, f: bp }; };
    G = {
      ctx, out, wall, near, white, brown,
      wind: layer(brown, 'bandpass', 340, 0.5), sea: layer(white, 'lowpass', 700, 0.2), city: layer(brown, 'lowpass', 230, 0.4), crowd: layer(brown, 'bandpass', 480, 1.3),
      rain: layer(white, 'highpass', 1500, 0.2), river: layer(white, 'bandpass', 900, 0.6), cicada: layer(white, 'bandpass', 4300, 7), express: layer(brown, 'bandpass', 500, 0.4),
      roof: layer(white, 'bandpass', 620, 0.5, near), tube: layer(brown, 'lowpass', 420, 0.6, near)
    };
  }
  const set = (l, v, k = 0.4) => l.g.gain.setTargetAtTime(v, G.ctx.currentTime, k);

  // a note that glides through a few pitches: [seconds, hertz], ...
  function voice(points, vol, type = 'sine', dest = G.out, vib) {
    const { ctx } = G, t0 = ctx.currentTime + 0.02, os = ctx.createOscillator(), g = ctx.createGain(), end = points[points.length - 1][0];
    os.type = type; os.frequency.setValueAtTime(points[0][1], t0); points.slice(1).forEach(([t, f]) => os.frequency.exponentialRampToValueAtTime(f, t0 + t));
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.05, end * 0.25)); g.gain.setValueAtTime(vol, t0 + end * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t0 + end);
    if (vib) { const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = vib[0]; vg.gain.value = vib[1]; v.connect(vg).connect(os.frequency); v.start(t0); v.stop(t0 + end + 0.05); }
    os.connect(g).connect(dest); os.start(t0); os.stop(t0 + end + 0.05);
  }
  const later = (ms, f) => setTimeout(() => { if (G && o.on()) f(); }, ms);
  const CALLS = {
    sparrow() { const n = 2 + Math.floor(Math.random() * 4), f = rnd(3600, 4800); for (let k = 0; k < n; k++) later(k * rnd(110, 170), () => voice([[0, f * 0.86], [0.03, f * 1.12], [0.075, f * 0.9]], 0.018)); },
    koel() { for (let k = 0; k < 4; k++) later(k * 720, () => { const f = 860 * (1 + k * 0.075); voice([[0, f], [0.16, f * 1.06], [0.2, f * 1.42], [0.5, f * 1.5]], 0.02 + k * 0.004); }); },          // an Indian summer morning
    warbler() { voice([[0, 1700], [0.95, 1720]], 0.02); later(980, () => voice([[0, 2300], [0.07, 3300], [0.14, 2200], [0.24, 3000], [0.42, 1900]], 0.026)); },                                              // hoo… hokekyo
    kite() { voice([[0, 2500], [0.35, 3100], [0.6, 2900]], 0.014); later(620, () => voice([[0, 2900], [1.3, 1900]], 0.014, 'sine', G.out, [13, 150])); },                                                      // a kite circling, far up
    gull() { const n = 2 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) later(k * 330, () => voice([[0, 900], [0.06, 1500], [0.26, 980]], 0.011, 'sawtooth')); },
    cricket() { for (let j = 0; j < 3; j++) later(j * 460, () => { for (let k = 0; k < 4; k++) later(k * 46, () => voice([[0, 4350], [0.03, 4400]], 0.012)); }); },
    bell() { for (let k = 0; k < 2; k++) later(k * 170, () => { voice([[0, 2350], [0.4, 2345]], 0.013); voice([[0, 3870], [0.3, 3865]], 0.007); }); },                                                                 // a bicycle, passing
    horn() { voice([[0, 415], [0.32, 413]], 0.011, 'triangle'); voice([[0, 523], [0.32, 521]], 0.009, 'triangle'); },
    owl() { for (const [d, l] of [[0, 0.28], [420, 0.18], [640, 0.5]]) later(d, () => voice([[0, 370], [l, 345]], 0.024)); }
  };
  // who calls where, by day and after dark, and how often (seconds between)
  const WHO = [
    { day: ['sparrow', 'kite', 'sparrow'], night: ['cricket', 'owl', 'cricket'], gap: 5 }, { day: ['koel', 'sparrow', 'bell', 'sparrow'], night: ['cricket', 'bell', 'cricket'], gap: 6 }, { day: ['horn', 'bell', 'sparrow'], night: ['horn', 'cricket'], gap: 9 },
    { day: ['sparrow', 'cricket'], night: ['cricket', 'cricket', 'owl'], gap: 4 }, { day: ['gull', 'gull', 'kite'], night: ['cricket', 'gull'], gap: 6 }, { day: ['warbler', 'sparrow', 'warbler'], night: ['owl', 'cricket'], gap: 7 }, { day: ['sparrow', 'bell', 'horn'], night: ['cricket', 'bell'], gap: 7 }
  ];
  let next = 3, swell = 0, meet = 0;

  /* e: dt, t, cp (where along the line, 0…6), speed 0…1, day 0…1, season, warm (a summer's day, not just green trees), rain, snow, view 'out' | 'cab' | 'coach', open 0…1 (the coach doors),
     dark 0…1 (in the tunnel), river, express (distances along the line) */
  function update(e) {
    const audio = o.audio(); if (!audio || !o.on() || audio.ctx.state !== 'running') return;
    if (!G) build(audio);
    const w = i => smooth(0.75, 0.12, Math.min(Math.abs(e.cp - i), Math.abs(e.cp - 7 - i))), quiet = (1 - e.dark) * (1 - e.speed * 0.45), now = G.ctx.currentTime;
    // the walls: open air outside, a pane of glass in the cab, a coach with its doors shut or open
    const cut = e.dark > 0.5 ? 700 : e.view === 'out' ? 16000 : e.view === 'cab' ? 1900 : 460 * Math.pow(26, smooth(0.05, 0.9, e.open)), vol = e.view === 'out' ? 0.85 : e.view === 'cab' ? 0.7 : 0.6 + 0.4 * e.open;
    G.wall.frequency.setTargetAtTime(cut, now, 0.12); G.out.gain.setTargetAtTime(vol, now, 0.2);
    swell = Math.sin(e.t * 0.62) * 0.5 + 0.5; const wash = Math.pow(swell, 1.6) * 0.75 + Math.pow(Math.sin(e.t * 0.37 + 1) * 0.5 + 0.5, 3) * 0.4;
    set(G.wind, (0.035 + 0.05 * (e.wind - 0.8) + 0.02 * Math.sin(e.t * 0.31) + (e.snow ? 0.02 : 0)) * quiet * (1 - 0.6 * w(2)));
    set(G.sea, w(4) * (0.025 + wash * 0.085) * quiet, 0.3); G.sea.f.frequency.setTargetAtTime(420 + wash * 900, now, 0.3);
    set(G.city, w(2) * 0.12 * quiet + w(6) * 0.03 * quiet); set(G.crowd, (w(2) * 0.05 + w(6) * 0.045 + w(1) * 0.025) * (0.7 + 0.3 * Math.sin(e.t * 0.9) * Math.sin(e.t * 0.53)) * quiet * (0.45 + 0.55 * e.day));
    set(G.rain, e.rain * 0.026 * (1 - e.dark)); set(G.roof, e.rain * (e.view === 'out' ? 0 : e.view === 'cab' ? 0.03 : 0.045) * (1 - e.dark), 0.3);
    set(G.cicada, e.warm ? e.day * (1 - e.rain) * quiet * 0.02 * (0.55 + 0.45 * Math.sin(e.t * 1.7) * Math.sin(e.t * 0.23)) * (1 - w(2) - w(4) > 0 ? 1 - w(2) - w(4) : 0) : 0, 0.15);
    const rv = Math.exp(-((e.river / 22) ** 2)); set(G.river, rv * 0.075 * (1 - e.dark) * (0.85 + 0.15 * Math.sin(e.t * 5)), 0.25);
    set(G.tube, e.dark * (e.view === 'out' ? 0 : 0.10 + 0.22 * e.speed), 0.08);
    // the express: a rush that rises as it comes and drops as it goes
    const d = e.express, ax = Math.abs(d); set(G.express, ax < 90 ? (e.view === 'out' ? 0.30 : 0.5) * Math.exp(-((ax / 24) ** 2)) + 0.03 * Math.exp(-((ax / 60) ** 2)) : 0, 0.05); if (ax < 90) G.express.f.frequency.setTargetAtTime(d > 0 ? 720 : 430, now, 0.12);
    // birds and the rest, one at a time, when the train isn't rushing
    next -= e.dt;
    if (next < 0) {
      const i = ((Math.round(e.cp) % 7) + 7) % 7, who = WHO[i]; next = who.gap * rnd(0.5, 1.5) * (e.rain > 0.4 ? 3 : 1);
      if (e.speed < 0.4 && e.dark < 0.2 && !(e.snow && Math.random() < 0.6)) { const list = e.day > 0.4 ? who.day : who.night; let c = list[Math.floor(Math.random() * list.length)]; if (e.season === 'winter' && (c === 'cricket' || c === 'warbler' || c === 'koel')) c = e.day > 0.4 ? 'sparrow' : 'owl'; CALLS[c](); }
    }
  }
  // the crossing's bell: two notes, one after the other
  let tick = 0;
  function kan(dist) {
    const audio = o.audio(); if (!audio || !o.on() || !G) return;
    const v = 0.05 * Math.exp(-((dist / 34) ** 2)); if (v < 0.002) return;
    const f = tick++ % 2 ? 690 : 735; voice([[0, f], [0.3, f * 0.995]], v, 'triangle'); voice([[0, f * 2.76], [0.12, f * 2.75]], v * 0.4);
  }
  // rails over the bridge ring hollow
  function hollow(s) { if (!G || !o.on()) return; voice([[0, 150], [0.12, 96]], 0.10 * s, 'triangle'); }
  return { update, kan, hollow, _graph: () => G, _calls: CALLS };
};
