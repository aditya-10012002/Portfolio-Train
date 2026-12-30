/* Aditya Line: the news for the departure board, and the visitor's own sky.
   Runs on Cloudflare beside the static files and answers two addresses.

   /live.json: the newest articles on Loose Leaf, Aditya's blog, and when each public project on the site last changed.
   Nothing private, nothing about visitors.
   Loose Leaf's feed holds only what is published (drafts and pages waiting for their day never leave the blog), newest publish date first.
   It is read again after a minute, so a new article is on the board soon after it is out; GitHub is asked every half hour.
   If a source is down, its last good answer is served, and the page has its own to fall back on.

   /here.json: roughly which city the request comes from (Cloudflare reads that from the connection) and the weather there.
   Nothing about a visitor is stored or passed on: the weather service is asked by this server for a square of the map about
   25 km wide, and only that square's weather is kept, for the next visitor from around there.
   The forecast is MET Norway's (api.met.no, CC BY 4.0). Their terms: say who is asking, ask through a server, not before the
   last answer runs out, and credit them on the page. */
const BLOG = 'https://looseleaf.adityakr1001.workers.dev';
const OWNER = 'aditya-10012002';
// only projects that are on the site already, under the names they have there
const PROJECTS = {
  'obi-downloads': 'Obi', 'hikari-downloads': 'Hikari', 'PR-Review-AI-Agent': 'PR Review AI Agent', 'NewsGenie-AI_News_Tool': 'NewsGenie', 'PDF-Chatbot_RAG': 'Multimodal PDF chatbot',
  'Nuclei-Segmentation-Using-Stardist': 'Nuclei segmentation', 'SocialBook_facebook-clone_API': 'SocialBook', 'Portfolio-Train': 'This railway'
};
const UA = { 'user-agent': 'aditya-line-departure-board', accept: 'application/rss+xml, application/xml, application/json' };
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const text = s => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').replace(/<[^>]*>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => { try { return e[0] === '#' ? String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : NAMED[e.toLowerCase()] || m; } catch (x) { return m; } })
  .replace(/\s+/g, ' ').trim();
const field = (item, name) => { const m = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(item); return m ? text(m[1]) : ''; };
const day = v => { const d = new Date(v); return isNaN(d) || d > Date.now() + 864e5 ? null : d.toISOString().slice(0, 10); };
const safe = (href, host) => { try { const u = new URL(href); if (u.protocol !== 'https:' || u.host !== host) return null; u.search = u.hash = ''; return u.href; } catch (e) { return null; } };

const newest = a => a.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));      // same day: as the source has them
// the blog's own sample pages are called "Sample: ..."; they are not articles
export function readFeed(xml) {
  return newest((xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).map(i => ({ title: field(i, 'title').slice(0, 140), url: safe(field(i, 'link'), new URL(BLOG).host), date: day(field(i, 'pubDate')) }))
    .filter(p => p.title && p.url && p.date && !/^sample:/i.test(p.title))).slice(0, 3);
}
export function readRepos(list) {
  return newest(list.filter(r => r && !r.private && PROJECTS[r.name] && day(r.pushed_at)).map(r => ({ name: PROJECTS[r.name], url: `https://github.com/${OWNER}/${r.name}`, date: day(r.pushed_at) }))).slice(0, 4);
}
const get = async (url, cf) => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(6000), cf }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; };

const SOURCES = {
  posts: { every: 60, read: async () => readFeed(await (await get(`${BLOG}/rss.xml`)).text()) },
  work: { every: 1800, read: async () => readRepos(await (await get(`https://api.github.com/users/${OWNER}/repos?sort=pushed&per_page=50`, { cacheTtl: 1800, cacheEverything: true })).json()) }
};
const reply = (body, cc) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cc, 'x-content-type-options': 'nosniff' } });

// one source's news: { list, at }. Kept in this server's memory and in Cloudflare's cache, and read again once it is older than `every` seconds
const memo = {};
async function news(name, origin, ctx) {
  const { every, read } = SOURCES[name], key = new Request(`${origin}/live-${name}.json`), now = Date.now();
  const young = k => k && now - k.at < every * 1000;
  let kept = memo[name];
  if (!young(kept)) {
    const c = await caches.default.match(key).then(r => (r ? r.json() : null)).catch(() => null);
    if (c && (!kept || c.at > kept.at)) kept = c;
  }
  if (!young(kept)) {
    try {
      kept = { list: await read(), at: now };
      ctx.waitUntil(caches.default.put(key, reply(kept, 'public, max-age=1209600')).catch(() => {}));
    } catch (e) { kept = { list: kept ? kept.list : [], at: now - every * 1000 + 30000 }; }        // the last good one, and another try in half a minute
  }
  memo[name] = kept;
  return kept;
}

/* ---------- the weather over one square of the map ---------- */
const num = v => (v !== null && v !== '' && isFinite(v) ? +v : null);
// what the page needs of a forecast: hour by hour for the next two days and a half, and whether they are warm, cold or snowy as a whole
export function readForecast(j, now) {
  const steps = [], ahead = now + 7 * 864e5; let warm = 0, hours = 0, snow = 0;
  const all = j.properties.timeseries;
  all.forEach((e, i) => {
    const at = Date.parse(e.time), d = e.data || {}, q = (d.instant && d.instant.details) || {}, n = d.next_1_hours || d.next_6_hours || d.next_12_hours || {}, span = d.next_1_hours ? 1 : d.next_6_hours ? 6 : 12;
    const t = num(q.air_temperature); if (!(at > 0) || t === null) return;
    const sym = String((n.summary && n.summary.symbol_code) || '').replace(/_\w+$/, '').slice(0, 40), mm = num(n.details && n.details.precipitation_amount) || 0;
    const until = i + 1 < all.length ? Date.parse(all[i + 1].time) : at, h = Math.max(0, (Math.min(until, ahead) - Math.max(at, now)) / 36e5);
    warm += t * h; hours += h; if (/snow|sleet/.test(sym)) snow += mm * Math.min(1, h / span) * (/sleet/.test(sym) ? 0.4 : 1);
    if (at < now + 2.5 * 864e5) steps.push([at, t, num(q.cloud_area_fraction), num(q.wind_speed), sym, Math.round(mm / span * 100) / 100]);
  });
  if (!steps.length) throw new Error('an empty forecast');
  return { steps, mean: hours > 12 ? Math.round(warm / hours * 10) / 10 : null, snow: Math.round(snow * 10) / 10 };
}
// the weather at one moment of it; nothing once the forecast has run out
export function weatherAt(f, now) {
  let k = -1; while (k + 1 < f.steps.length && f.steps[k + 1][0] <= now) k++;
  if (k < 0) k = 0;
  const [at, t, cloud, wind, sym, mm] = f.steps[k];
  return now - at > 7 * 36e5 || at - now > 36e5 * 2 ? null : { t, cloud, wind, sym, mm, mean: f.mean, snow: f.snow };
}
const skies = new Map(), asking = new Map();
async function weather(lat, lon, origin, ctx) {
  const at = `${lat},${lon}`, key = new Request(`${origin}/weather/${at}.json`), now = Date.now(), fresh = k => k && k.until > now;
  let kept = skies.get(at);
  if (!fresh(kept)) { const c = await caches.default.match(key).then(r => (r ? r.json() : null)).catch(() => null); if (c && (!kept || c.until > kept.until)) kept = c; }
  if (!fresh(kept)) {
    // two visitors from the same place at once: one question
    if (!asking.has(at)) asking.set(at, (async () => {
      const last = kept, keep = (f, until, since) => { kept = { f, until, since }; if (f) ctx.waitUntil(caches.default.put(key, reply(kept, 'public, max-age=172800')).catch(() => {})); };
      try {
        const headers = { 'user-agent': `aditya-line/1.0 (+${origin})`, accept: 'application/json' }; if (last && last.f && last.since) headers['if-modified-since'] = last.since;
        const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, { headers, signal: AbortSignal.timeout(6000) });
        const ends = Date.parse(r.headers.get('expires') || ''), until = Math.min(now + 6 * 36e5, Math.max(now + 6e5, ends > 0 ? ends : 0) + Math.random() * 6e4);
        if (r.status === 304 && last && last.f) keep(last.f, until, last.since);
        else if (r.ok) keep(readForecast(await r.json(), now), until, r.headers.get('last-modified') || '');
        else throw new Error(`${r.status} from the forecast`);
      } catch (e) { kept = { f: last ? last.f : null, until: now + 3e5, since: last ? last.since : '' }; }                  // the last forecast still holds for days; another try in five minutes
      if (skies.size > 300) skies.delete(skies.keys().next().value);
      skies.delete(at); skies.set(at, kept); return kept;
    })().finally(() => asking.delete(at)));
    kept = await asking.get(at);
  } else if (skies.get(at) !== kept) skies.set(at, kept);
  return kept.f ? weatherAt(kept.f, now) : null;
}
async function here(request, url, ctx) {
  const cf = request.cf || {}, lat = num(cf.latitude), lon = num(cf.longitude);
  if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { here: null, wx: null };
  const sq = v => Math.round(v * 4) / 4, sky = weather(sq(lat), sq(lon), url.origin, ctx).catch(() => null); ctx.waitUntil(sky);
  // the place goes out at once; the weather too, unless it has to be fetched and that takes long (the page then asks again)
  let late = false; const wx = await Promise.race([sky, new Promise(done => setTimeout(() => { late = true; done(null); }, 900))]);
  return { here: { city: cf.city || '', region: cf.region || '', country: cf.country || '', lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10, tz: cf.timezone || '' }, wx, late };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/live.json' && url.pathname !== '/here.json') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    if (url.pathname === '/here.json') return reply(await here(request, url, ctx), 'private, no-store');
    const [posts, work] = await Promise.all([news('posts', url.origin, ctx), news('work', url.origin, ctx)]);
    return reply({ posts: posts.list, work: work.list, read: { posts: new Date(posts.at).toISOString(), work: new Date(work.at).toISOString() } }, 'no-cache');
  }
};
