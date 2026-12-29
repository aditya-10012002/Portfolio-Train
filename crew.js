/* Aditya Line: the conductor.
   One conductor works the train while you walk the coaches: waits a few steps ahead of you, bows, and says in a line what
   the coach is about, then goes on to the next one. When you sit down they do their round, and bow to each coach on the way in.
   They step aside for you, never through you, and open the doors between the coaches as they go. */
window.AdityaCrew = function (T, W) {
  const PPL = window.AdityaPeople;
  if (!PPL || !PPL.bow) return null;
  const { st, scene, cam, reduce, NC, CL, PITCH, zR, zF, angDiff } = W;
  const LOOK = { kind: 'crew', skin: '#c48a5f', hair: '#1b1612', top: '#263659', bottom: '#263659', shoe: '#16151a', hat: 'peak', hatC: '#263659', bag: null, scarf: null, glasses: false, long: false, h: 1.01, w: 0.98, voice: 1 };
  // what each coach is about, from the back of the train to the front
  const LINES = {
    study: ['Welcome aboard. This coach is where it all started: school, college, first code.', '5号車　原点'],
    commute: ['The day job rides in this one: the road from intern to senior engineer.', '4号車　本業'],
    workshop: ['Mind the sparks. Everything on these walls was built after hours.', '3号車　工房'],
    gallery: ['Tickets away, eyes left: photos from two trips to Japan. The writing is here too.', '2号車　書斎'],
    zashiki: ['Tatami coach, please make yourself at home. Life comes first here.', '1号車　寄り道']
  };
  const P = PPL.make(T, LOOK); P.root.visible = false; scene.add(P.root);
  const c = { on: false, i: 0, z: 0, x: 0, yaw: 0, tx: 0, tz: 0, state: 'post', t: 0, ph: 0, bow: 0, gait: 0, dir: 1, wait: 0, arm: 0, seen: false };
  const told = new Set();
  const theme = i => W.theme(i);
  // where the conductor stands: near either end of a coach, to the right, clear of the seats and the pictures
  const FAR = CL - 4.4, sideX = i => (theme(i) === 'zashiki' ? 0.35 : theme(i) === 'commute' ? 0.46 : 0.86);
  const post = (i, front) => ({ i, x: sideX(i), z: zR(i) - (front ? FAR : 4.4) });
  const coachOf = z => Math.max(0, Math.min(NC - 1, Math.floor(-z / PITCH)));

  /* --- their words --- */
  const layer = document.createElement('div'); layer.className = 'chatter crewtalk'; layer.setAttribute('aria-hidden', 'true'); W.canvas.after(layer);
  let bub = null, bubT = 0;
  function hush() { if (!bub) return; const b = bub; bub = null; W.quiet(false); b.classList.remove('on'); setTimeout(() => b.remove(), 300); }
  function say(line, sub) {
    hush();
    const b = document.createElement('div'); b.className = 'bub'; const p = document.createElement('p'); p.textContent = line; b.append(p);
    const s = document.createElement('small'); s.lang = 'ja'; s.textContent = sub; b.append(s); layer.append(b);
    b._w = b.offsetWidth || 160; b._h = b.offsetHeight || 80; bub = b; W.quiet(true); bubT = 2.2 + line.length * 0.062; requestAnimationFrame(() => b.classList.add('on'));
  }
  const v = new T.Vector3();
  function onScreen(x, z, y = 1.2) { v.set(x, y, z).project(cam); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.4; }
  // could the visitor see somebody standing there? Not behind them, and not past a shut door
  function visible(x, z) {
    if (!onScreen(x, z)) return false;
    const a = coachOf(st.z), b = coachOf(z); if (a === b) return true;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    for (let k = lo; k < hi; k++) { const d = W.doors[k]; if (d && d.open < 0.04 && Math.abs(st.z - d.z) > 2.2) return false; }
    return true;
  }

  function enter() {
    told.clear(); hush(); c.first = reduce ? 0.3 : 2.6;                        // the note on how to walk comes first
    const p = st.seat ? post(coachOf(st.z), false) : post(0, false);
    Object.assign(c, { on: true, i: p.i, x: p.x, z: p.z, tx: p.x, tz: p.z, yaw: 0, state: 'post', t: 0, bow: 0, gait: 0, arm: 0, dir: 1, wait: st.seat ? 14 : 0 });
    P.root.visible = true; place();
  }
  function leave() { c.on = false; P.root.visible = false; hush(); }
  function place() { P.root.position.set(c.x, 0, c.z); P.root.rotation.y = c.yaw; }
  function send(p) { c.i = p.i; c.tx = p.x; c.tz = p.z; c.state = 'go'; c.t = 0; }
  function hop(p) { Object.assign(c, { i: p.i, x: p.x, z: p.z, tx: p.x, tz: p.z, state: 'post', t: 0, yaw: 0, gait: 0 }); }

  // somebody walking the aisle just ahead of the conductor: let them by
  function riderAhead(dz) {
    for (const R of W.riders.values()) if (R.path || R.trans) { const r = R.root.position, a = (r.z - c.z) * Math.sign(dz || -1); if (a > -0.2 && a < 1.5 && Math.abs(r.x) < 0.75) return true; }
    return false;
  }
  function decide() {
    const me = coachOf(st.z), ahead = c.z < st.z - 0.6;                        // the front of the train is toward -z
    if (st.seat || st.up) return round();
    if (st.z < zF(NC - 1) + 0.9) return;                                        // in the doorway of the cab
    // a coach they haven't introduced yet: be there, a few steps ahead
    if (!told.has(theme(me))) {
      const p = post(me, st.z < zR(me) - 3.2);
      if (Math.abs(c.z - p.z) < 0.3) return;
      if (st.z > p.z + 1) { if (!visible(c.x, c.z) && !visible(p.x, p.z)) return hop(p); if (ahead && (coachOf(c.z) === me || c.t > 6)) return send(p); }
      // you walk faster than they do: they'll be in the next coach when you get there
      const q = me + 1 < NC && !told.has(theme(me + 1)) && post(me + 1, false);
      if (q && !visible(c.x, c.z) && !visible(q.x, q.z)) hop(q);
      return;
    }
    // this one is done: go and wait in the next, as long as the way there isn't past the visitor
    const next = me + 1;
    if (next < NC && !told.has(theme(next))) {
      const p = post(next, false); if (Math.abs(c.z - p.z) < 0.3) return;
      if (ahead && st.z - c.z > 1.2) send(p); else if (!visible(c.x, c.z) && !visible(p.x, p.z)) hop(p);
      return;
    }
    round();
  }
  // the round: post to post along the train, a while at each
  function round() {
    if (c.t < c.wait) return;
    let k = c.i + c.dir; if (k < 0 || k >= NC) { c.dir *= -1; k = c.i + c.dir; }
    c.wait = 7 + Math.random() * 9; send(post(k, c.dir < 0));
  }

  const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  function update(dt) {
    if (!c.on) return;
    c.t += dt;
    const dx = st.x - c.x, dz = st.z - c.z, dist = Math.hypot(dx, dz), sitting = st.seat || st.up, toYou = Math.atan2(dx, dz);
    let yawT = c.yaw, gait = 0, bowT = 0, armT = 0, look = 0;
    if (c.state === 'post') {
      yawT = c.dir < 0 && sitting ? Math.PI : dz < 0 ? Math.PI - 0.25 : -0.25;           // turned to the aisle, facing the way you'll come
      if (!sitting && dist < 7) { yawT = c.yaw + Math.max(-0.7, Math.min(0.7, angDiff(toYou, c.yaw))); look = 1; }
      const th = theme(c.i);
      if (!sitting && !told.has(th) && dist < 7 && dist > 1.1 && c.t > (told.size ? 0.3 : c.first) && visible(c.x, c.z) && (coachOf(st.z) === c.i || W.doors[coachOf(st.z)].open > 0.6)) { told.add(th); c.state = 'greet'; c.t = 0; c.th = th; }
      else if (c.t > 0.8) decide();
    } else if (c.state === 'greet') {
      yawT = toYou; look = 1;
      bowT = smooth(c.t / 0.55) * (1 - smooth((c.t - 1.15) / 0.6));
      if (c.t > 0.9 && c.th) { const l = LINES[c.th]; if (l) say(l[0], l[1]); c.th = null; c.end = c.t + bubT; }
      armT = c.th ? 0 : smooth((c.t - 1.7) / 0.5) * (1 - smooth((c.t - 3.6) / 0.6));      // a white glove shows the way round the coach
      if (!c.th && c.t > c.end - 0.4 || dist > 8.5) { c.th = null; c.state = 'post'; c.t = 0; c.wait = 6; }
    } else if (c.state === 'go') {
      if (!sitting && c.t > 0.7 && !visible(c.x, c.z) && !visible(c.tx, c.tz) && st.z < c.z) { hop({ i: c.i, x: c.tx, z: c.tz }); c.t = 1; place(); return; }
      const left = c.tz - c.z, along = Math.abs(left), s = Math.sign(left) || 1;
      // out into the aisle, along it, and aside again at the end
      const aisle = along > 0.7 ? 0 : c.tx, blocked = !sitting && (st.z - c.z) * s > -0.3 && (st.z - c.z) * s < 1.7;
      const hold = riderAhead(left) || blocked;
      let sp = 1.15; if (!sitting && (st.z - c.z) * s < 0 && dist < 2.6) sp = 1.15 + Math.min(1.7, Math.abs(st.v) * 0.8 + (st.glide ? 1 : 0));      // you're close behind: keep ahead of you
      if (hold) { const w = blocked ? sideX(coachOf(c.z)) : 0.42; c.x += (w - c.x) * Math.min(1, dt * 3); yawT = toYou; look = blocked ? 1 : 0; if (blocked && c.t > 1) bowT = 0.3; if (blocked && !visible(c.tx, c.tz) && !onScreen(c.x, c.z)) hop({ i: c.i, x: c.tx, z: c.tz }); }
      else {
        const door = W.doors.find(d => Math.abs(d.z - c.z - s * 0.6) < 0.7 && (d.z - c.z) * s > 0.1), shut = door && door.open < 0.7;
        const mv = shut ? 0 : Math.min(along, sp * dt);
        c.x += (aisle - c.x) * Math.min(1, dt * 2.6); c.z += s * mv;
        gait = shut ? 0 : Math.min(1, along * 2); yawT = along > 0.12 ? (s < 0 ? Math.PI : 0) + (along > 0.7 ? 0 : 0) : c.yaw;
        if (along < 0.02 && Math.abs(c.x - c.tx) < 0.06) { c.z = c.tz; c.state = sitting ? 'salute' : 'post'; c.t = 0; }
      }
    } else if (c.state === 'salute') {                                            // the bow every coach gets on the round
      yawT = c.dir > 0 ? Math.PI : 0; bowT = smooth((c.t - 0.5) / 0.6) * (1 - smooth((c.t - 1.7) / 0.6));
      if (c.t > 2.5) { c.state = 'post'; c.t = 0; }
    }
    const k = reduce ? 1 : Math.min(1, dt * 6);
    c.yaw += angDiff(yawT, c.yaw) * Math.min(1, k * 0.9); c.gait += (gait - c.gait) * k; c.bow += (bowT - c.bow) * (reduce ? 0 : Math.min(1, dt * 14)); c.arm += (armT - c.arm) * k; c.look = (c.look || 0) + (look - (c.look || 0)) * k;
    c.ph += dt * 6.6 * Math.max(0.6, c.gait);
    place();
    // drawn and posed only where you could see them
    const far = Math.abs(dz) > 24; P.root.visible = !far; if (far) { if (bub) hush(); return; }
    PPL.pose(P, { walk: c.gait, phase: c.ph, arm: 'none', t: st.t });
    if (c.arm > 0.01) { P.arms[0].rotation.x += -1.25 * c.arm; P.arms[0].rotation.z += -0.5 * c.arm; }
    const h = P.head.rotation, hy = Math.max(-1, Math.min(1, angDiff(toYou, c.yaw))) * c.look; h.y += (hy - h.y) * k; h.x = -0.08 * c.look; h.z = 0;
    if (c.bow > 0.004) PPL.bow(P, c.bow);
    P.body.rotation.z = reduce ? 0 : st.roll * 0.5;
    // the bubble follows the cap
    if (bub) {
      if ((bubT -= dt) < 0 || dist > 9 || !st.active) { hush(); return; }
      v.set(c.x, 1.98, c.z).project(cam); const w = innerWidth, hh = W.canvas.clientHeight, vis = v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.5 && dist > 0.8;
      if (bub._vis !== vis) { bub._vis = vis; bub.style.visibility = vis ? '' : 'hidden'; }
      if (vis) { const bx = Math.max(bub._w / 2 + 8, Math.min(w - bub._w / 2 - 8, (v.x + 1) / 2 * w)), by = Math.max((w <= 900 ? 122 : 72) + bub._h, (1 - v.y) / 2 * hh); bub.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -100%)`; }
    }
  }
  return {
    enter, leave, update,
    // the doors between coaches open for the conductor too
    nearDoor: z => c.on && c.state === 'go' && Math.abs(c.z - z) < 1.5,
    // where the visitor leans to let the conductor by in a narrow aisle (or to pass one who has stepped aside)
    lean() { const d = Math.abs(c.z - st.z); return !c.on || d > 1.6 ? 0 : Math.min(0, c.x - 0.7 - st.x) * smooth((1.6 - d) / 0.7); },
    // riders leave the places where the conductor stands free
    keeps: s => { const i = coachOf(s.z); return s.x > 0 && (Math.abs(s.z - post(i, false).z) < 0.5 || Math.abs(s.z - post(i, true).z) < 0.5); },
    debug: () => ({ on: c.on, state: c.state, x: +c.x.toFixed(2), z: +c.z.toFixed(2), i: c.i, t: +c.t.toFixed(1), told: [...told], bub: bub && bub.textContent, bow: +c.bow.toFixed(2) })
  };
};
