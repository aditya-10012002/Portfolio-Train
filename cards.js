/* Aditya Line: the words beside the train, and how they make room for it.
   Every station's words hang from its name board, and fold down to it. Folded, the board keeps a short form of what is on it: the three ways to
   ride, the tickets as stubs, the photographs, the links.
   - on a computer the words start open, on paper the world shows through; folding leaves the board in the corner
   - on a phone they start folded, as a strip along the bottom, and open into a sheet that never takes more than the lower part of the screen. The
     page itself is what drives the train, so scrolling is the same whether they are open or not; between stations an open sheet ducks down
   What a visitor picks at one station holds at the next ones. Without 3D none of this happens: the page is a plain page with everything on it. */
window.AdityaCards = function (o) {
  const root = document.documentElement, { stops, reduce } = o, N = stops.length;
  const cols = stops.map(s => s.querySelector('.col')), btns = stops.map(s => s.querySelector('.fold')), words = stops.map(s => s.querySelector('.words')), tucks = [...document.querySelectorAll('.stop [data-tuck]')];
  const small = matchMedia('(max-width: 900px), (max-aspect-ratio: 9/10)'), side = matchMedia('(max-width: 960px) and (min-aspect-ratio: 9/10)');
  const EASE = 'cubic-bezier(.2,.75,.25,1)', SEARCH = 'onbeforematch' in root;      // SEARCH: the browser's own "find on page" can look into folded words
  let here = 0, away = false, ducked = false, read = [0, 0], foot = -1, kept = null, came = 'navigate';
  try { kept = sessionStorage.getItem('aditya-line-words'); came = performance.getEntriesByType('navigation')[0].type; } catch (e) {}
  const sent = came === 'navigate' && stops.some((s, i) => i && '#' + s.id === location.hash);          // someone sent to a station wants its words
  let folded = kept ? kept === 'folded' : small.matches && !sent;
  const sheet = () => small.matches, board = () => folded || small.matches, cl = (c, on) => root.classList.toggle(c, on);

  function dress() {
    cl('cards', true); cl('sheet', sheet()); cl('side', sheet() && side.matches); cl('board', board()); cl('folded', folded); cl('tucked', folded || (sheet() && ducked));
    tucks.forEach(e => { if (folded) e.setAttribute('hidden', SEARCH ? 'until-found' : ''); else e.removeAttribute('hidden'); });
    btns.forEach(b => { b.hidden = false; b.setAttribute('aria-expanded', String(!folded)); b.firstElementChild.textContent = folded ? 'Read' : 'Fold'; b.setAttribute('aria-label', `${folded ? 'Read' : 'Fold'}: ${b.dataset.name}`); });
  }
  // how much of the bottom of the screen the words take: the hint and the footer stay above them, and on a phone the picture slides up from behind them
  function size() {
    const px = board() ? cols[here].offsetHeight : 0; if (px === foot) return; foot = px;
    root.style.setProperty('--foot', px + 'px'); if (o.onFoot) o.onFoot();
  }
  const share = () => sheet() && !side.matches && foot > 0 ? foot / innerHeight : 0;
  // the strip and the sheet are one board that grows and shrinks
  function grow(w, from) { const to = w.offsetHeight; if (!reduce && w.animate && Math.abs(to - from) > 2) w.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 380, easing: EASE }); }

  /* fold or open. The page gets longer or shorter by it, so it is moved along to stay at the same place on the line */
  function set(f, to) {
    if (f === folded) return;
    const at = o.place(), c = cols[here], w = words[here], a = c.getBoundingClientRect(), h = w.offsetHeight; folded = f; ducked = false;
    try { sessionStorage.setItem('aditya-line-words', f ? 'folded' : 'open'); } catch (e) {}
    dress(); o.relayout(); o.restore(at); w.scrollTop = 0; size();
    if (to && !f) { if (sheet()) w.scrollTop = Math.max(0, to.getBoundingClientRect().top - w.getBoundingClientRect().top - 12); else o.reveal(to); }
    if (sheet()) grow(w, h);
    else if (!reduce && c.animate) {
      const b = c.getBoundingClientRect();
      if (f) c.animate([{ transform: `translate(${a.left - b.left}px, ${Math.max(60 - b.top, a.top - b.top)}px)` }, { transform: 'none' }], { duration: 460, easing: EASE });
      else c.animate([{ opacity: 0, transform: 'translateY(46px)' }, { opacity: 1, transform: 'none' }], { duration: 460, easing: EASE });
    }
  }
  btns.forEach((b, i) => {
    b.addEventListener('click', () => set(!folded));
    // the board itself is a bigger thing to press, and so is a ticket stub or a photograph on it
    b.closest('.sign').addEventListener('click', e => { if (board() && !e.target.closest('a, button') && !String(getSelection())) set(!folded); });
    words[i].addEventListener('click', e => { const t = folded && e.target.closest('.ticket, .polaroid'); if (t) { set(false, t); b.focus({ preventScroll: true }); } });
  });
  // "find on page" found something in the folded words: open them there
  if (SEARCH) document.addEventListener('beforematch', e => { const i = stops.findIndex(s => s.contains(e.target)); if (i < 0) return; if (folded) set(false); if (i !== here) o.go(i); });
  // reached with the Tab key, at a station that isn't here yet: go there
  document.addEventListener('focusin', e => { if (!board()) return; const i = stops.findIndex(s => s.contains(e.target)); if (i >= 0 && i !== here) o.go(i); });
  const again = () => { dress(); o.relayout(); size(); };
  for (const m of [small, side]) if (m.addEventListener) m.addEventListener('change', again); else m.addListener(again);
  if (window.ResizeObserver) { const ro = new ResizeObserver(size); cols.forEach(c => ro.observe(c)); }

  // p: where the page is, cp: where the train is (both in stations)
  function update(p, cp) {
    const h = ((Math.round(p) % N) + N) % N, d = Math.abs(((cp - h + N * 1.5) % N + N) % N - N / 2), off = Math.abs(p - Math.round(p)) > 0.02 || d > 0.1;
    if (h === here && off === away) return;
    const w = words[h], duck = off !== away && sheet() && !folded && off !== ducked, was = duck ? w.offsetHeight : 0, act = document.activeElement;
    if (h !== here) { stops[here].classList.remove('here'); stops[h].classList.add('here'); here = h; if (!off) w.scrollTop = 0; }
    if (off !== away) { away = off; cl('between', off); }
    if (duck) {
      if (off) { read = [h, w.scrollTop]; if (act && act.closest && act.closest('[data-tuck]')) btns[h].focus({ preventScroll: true }); }
      ducked = off; cl('tucked', off); w.scrollTop = !off && read[0] === h ? read[1] : 0; grow(w, was);        // back where they came from, it is open where they were reading
    }
    size();
  }
  stops[0].classList.add('here'); dress();
  return { update, size, share, set, col: () => cols[here], get folded() { return folded; }, get board() { return board(); }, get sheet() { return sheet(); }, get here() { return here; }, get right() { return board() ? 0 : cols[1].getBoundingClientRect().right; } };
};
