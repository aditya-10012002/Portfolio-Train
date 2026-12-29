/* Aditya Line: the news for the departure board.
   Runs on Cloudflare beside the static files and answers one address, /live.json: the newest posts from Aditya's two
   public blogs and when each public project on the site last changed. Nothing private, nothing about visitors.
   Every answer is kept for half an hour; if a source is down, the last good answer is served, and the page has its own to fall back on. */
const FEEDS = [
  { from: 'Medium', url: 'https://medium.com/feed/@adityakr1001', host: 'medium.com' },
  { from: 'Loose Leaf', url: 'https://looseleaf.adityakr1001.workers.dev/rss.xml', host: 'looseleaf.adityakr1001.workers.dev' }
];
const OWNER = 'aditya-10012002';
// only projects that are on the site already, under the names they have there
const PROJECTS = {
  'hikari-downloads': 'Hikari', 'PR-Review-AI-Agent': 'PR Review AI Agent', 'NewsGenie-AI_News_Tool': 'NewsGenie', 'PDF-Chatbot_RAG': 'Multimodal PDF chatbot',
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

export function readFeed(xml, f) {
  return (xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).slice(0, 20).map(i => ({ title: field(i, 'title').slice(0, 140), url: safe(field(i, 'link'), f.host), date: day(field(i, 'pubDate')), from: f.from }))
    .filter(p => p.title && p.url && p.date && !/^sample\b/i.test(p.title));
}
export function readRepos(list) {
  return list.filter(r => r && !r.private && PROJECTS[r.name] && day(r.pushed_at)).map(r => ({ name: PROJECTS[r.name], url: `https://github.com/${OWNER}/${r.name}`, date: day(r.pushed_at) }));
}
const newest = a => a.sort((x, y) => (x.date < y.date ? 1 : -1));
const get = async url => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 1800, cacheEverything: true } }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; };

async function news() {
  const feeds = await Promise.allSettled(FEEDS.map(async f => readFeed(await (await get(f.url)).text(), f)));
  const repos = await Promise.allSettled([get(`https://api.github.com/users/${OWNER}/repos?sort=pushed&per_page=50`).then(r => r.json()).then(readRepos)]);
  const seen = new Set(), posts = newest(feeds.flatMap(r => r.status === 'fulfilled' ? r.value : [])).filter(p => { const k = p.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40); return !seen.has(k) && seen.add(k); });
  return { posts: posts.slice(0, 3), work: repos[0].status === 'fulfilled' ? newest(repos[0].value).slice(0, 4) : [] };
}

const reply = (body, age) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${age}`, 'x-content-type-options': 'nosniff' } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/live.json') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    const cache = caches.default, fresh = new Request(url.origin + '/live.json'), last = new Request(url.origin + '/live-last.json');
    const hit = await cache.match(fresh); if (hit) return hit;
    const old = await cache.match(last).then(r => r ? r.json() : null).catch(() => null);
    const now = await news().catch(() => ({ posts: [], work: [] }));
    const body = { posts: now.posts.length ? now.posts : old ? old.posts : [], work: now.work.length ? now.work : old ? old.work : [] };
    const whole = now.posts.length && now.work.length, res = reply(body, whole ? 1800 : 300);
    ctx.waitUntil(Promise.all([cache.put(fresh, res.clone()), body.posts.length || body.work.length ? cache.put(last, reply(body, 1209600)) : null]));
    return res;
  }
};
