/* Aditya Line: the news for the departure board.
   Runs on Cloudflare beside the static files and answers one address, /live.json: the newest articles on Loose Leaf,
   Aditya's blog, and when each public project on the site last changed. Nothing private, nothing about visitors.
   Loose Leaf's feed holds only what is published (drafts and pages waiting for their day never leave the blog), newest publish date first.
   It is read again after a minute, so a new article is on the board soon after it is out; GitHub is asked every half hour.
   If a source is down, its last good answer is served, and the page has its own to fall back on. */
const BLOG = 'https://looseleaf.adityakr1001.workers.dev';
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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/live.json') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    const [posts, work] = await Promise.all([news('posts', url.origin, ctx), news('work', url.origin, ctx)]);
    return reply({ posts: posts.list, work: work.list, read: { posts: new Date(posts.at).toISOString(), work: new Date(work.at).toISOString() } }, 'no-cache');
  }
};
