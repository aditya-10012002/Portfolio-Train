/* Aditya Line: the departure board and the express.
   The board on Departure shows the newest article on Loose Leaf and the latest project update. The page carries the last ones known when it
   was built; live.js (on the server) sends newer ones. Anything newer than this browser's last visit is marked as new.
   The express is the short version for someone in a hurry: a card with the whole story in 30 seconds, and a way back. */
{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const list = document.getElementById('newsl');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const KEY = 'aditya-line-last-visit';
let lastVisit = '';
try { lastVisit = localStorage.getItem(KEY) || ''; } catch (e) {}

const nice = d => { const [y, m, n] = d.split('-').map(Number); return `${n} ${MONTHS[m - 1]} ${y}`; };
const rowOf = li => { const a = li.querySelector('a'); return { kind: a.querySelector('.nk').textContent, text: a.querySelector('b').textContent, url: a.href, date: a.querySelector('time').getAttribute('datetime') }; };
const ok = r => r && typeof r.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.date) && /^https:\/\//.test(r.url || '') && typeof r.text === 'string' && r.text;
let rows = list ? [...list.children].map(rowOf) : [];

function show(next) {
  next.forEach((r, i) => {
    let li = list.children[i];
    if (!li) { li = list.children[0].cloneNode(true); list.append(li); }
    const was = rows[i], a = li.querySelector('a'), b = a.querySelector('b');
    if (!was || was.text !== r.text) { li.classList.remove('roll'); void li.offsetWidth; li.classList.add('roll'); }
    a.href = r.url; a.querySelector('.nk').textContent = r.kind; b.textContent = r.text; b.title = r.text;
    const t = a.querySelector('time'); t.dateTime = r.date; t.textContent = nice(r.date);
    li.classList.toggle('fresh', !!lastVisit && r.date > lastVisit);
  });
  rows = next;
  window.AdityaNews = rows; dispatchEvent(new CustomEvent('aditya-news', { detail: rows }));      // the board on the platform shows the same
}
if (list) {
  show(rows);
  if (/^https?:$/.test(location.protocol)) fetch('live.json', { credentials: 'omit', cache: 'no-cache' }).then(r => r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null).then(d => {
    if (!d) return;
    const post = (d.posts || []).map(p => ({ kind: 'Newest post', text: p.title, url: p.url, date: p.date })).filter(ok)[0];
    // the railway itself changes often: another project's news goes first, when there is any
    const work = (d.work || []).map(w => ({ kind: 'Workshop', text: w.name, url: w.url, date: w.date })).filter(ok), other = work.find(w => w.text !== 'This railway') || work[0];
    const next = rows.slice();
    if (post) next[0] = post;                                             // the blog knows best: it may also have taken one down
    if (other && other.date >= rows[1].date) next[1] = other;
    show(next);
  }).catch(() => {});
  try { localStorage.setItem(KEY, new Date(Date.now() + 198e5).toISOString().slice(0, 10)); } catch (e) {}
}

/* ---------- the express ---------- */
const xp = document.getElementById('express');
if (xp) {
  const card = xp.querySelector('.xpc'), under = [...document.body.children].filter(e => e !== xp && e.tagName !== 'SCRIPT');
  let from = null;
  const setHash = u => { try { if (location.hash !== u) history.replaceState(null, '', u); } catch (e) {} };      // so the short version has an address of its own to share
  const open = () => {
    if (!xp.hidden) return;
    from = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    xp.hidden = false; xp.scrollTop = 0; under.forEach(e => { e.inert = true; }); document.documentElement.classList.add('xp-on');
    card.focus({ preventScroll: true });
    setHash('#express');
    dispatchEvent(new CustomEvent('aditya-express'));                       // and the real one comes by on the second track
  };
  const close = () => {
    if (xp.hidden) return;
    xp.hidden = true; under.forEach(e => { e.inert = false; }); document.documentElement.classList.remove('xp-on');
    if (location.hash === '#express') setHash(location.pathname + location.search);
    if (from && from.isConnected) from.focus({ preventScroll: true });
  };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-express],[data-express-close]');
    if (a) { e.preventDefault(); a.hasAttribute('data-express') ? open() : close(); } else if (e.target === xp) close();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !xp.hidden) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  addEventListener('hashchange', () => { if (location.hash === '#express') open(); });
  if (location.hash === '#express') open();
}
}
