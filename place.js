/* Aditya Line: whose sky it is.
   The hour, the season and the weather on the line are the visitor's own. The server (live.js) reads, from the connection
   alone, roughly which city a request comes from, and answers /here.json with that and the weather there. Nothing is asked
   of the visitor and nothing is kept, here or there.
   Until that answer arrives, and if it never does, the browser's own time zone gives the right clock and a fair guess at the
   rest, so the sky is already right when the mist lifts. The small Aditya keeps his own time, in Hyderabad. */
window.AdityaPlace = (() => {
  const RAD = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;
  const HOME = { city: 'Hyderabad', lat: 17.385, lon: 78.4867, tz: 'Asia/Kolkata' };

  // minutes ahead of UTC in a time zone at a moment, summer time included
  const formats = {};
  function offset(tz, ms = Date.now()) {
    try {
      const f = formats[tz] || (formats[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
      const p = {}; f.formatToParts(ms).forEach(q => { p[q.type] = +q.value; });
      const m = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - Math.floor(ms / 6e4) * 6e4) / 6e4);
      if (m === m) return m;
    } catch (e) {}
    return -new Date(ms).getTimezoneOffset();
  }

  /* ---------- a first guess, from the browser's time zone ---------- */
  const ZONES = 'Kolkata 20 78,Calcutta 20 78,Dhaka 24 90,Kathmandu 28 85,Katmandu 28 85,Colombo 7 80,Karachi 28 68,Tashkent 41 69,Almaty 45 77,Dubai 25 55,Riyadh 24 46,Qatar 25 51,Baghdad 33 44,Tehran 35 51,Jerusalem 32 35,Istanbul 40 30,Yangon 18 96,Rangoon 18 96,Bangkok 14 100,Ho_Chi_Minh 12 107,Saigon 12 107,Jakarta -6 107,Singapore 1 104,Kuala_Lumpur 3 102,Manila 14 121,Hong_Kong 22 114,Shanghai 34 115,Taipei 25 121,Seoul 37 127,Tokyo 36 139,Ulaanbaatar 48 107,Novosibirsk 55 83,Vladivostok 43 132,Yekaterinburg 57 61,Moscow 56 38,Kiev 50 31,Kyiv 50 31,Helsinki 60 25,Stockholm 59 18,Oslo 60 11,Copenhagen 56 12,Berlin 51 10,Amsterdam 52 5,Brussels 51 4,Paris 48 2,London 52 -1,Dublin 53 -6,Lisbon 39 -9,Madrid 40 -4,Rome 42 12,Zurich 47 8,Vienna 48 16,Prague 50 14,Budapest 47 19,Warsaw 52 21,Bucharest 45 26,Athens 38 24,Reykjavik 64 -22,New_York 40 -76,Toronto 44 -79,Halifax 45 -64,Chicago 41 -90,Winnipeg 50 -97,Denver 39 -106,Edmonton 53 -113,Phoenix 33 -112,Los_Angeles 36 -119,Vancouver 49 -123,Anchorage 61 -150,Honolulu 21 -157,Mexico_City 19 -99,Panama 9 -80,Puerto_Rico 18 -66,Bogota 5 -74,Caracas 10 -67,Lima -12 -77,La_Paz -16 -68,Santiago -33 -71,Buenos_Aires -35 -59,Montevideo -35 -56,Sao_Paulo -23 -47,Bahia -13 -39,Manaus -3 -60,Cairo 30 31,Lagos 7 4,Accra 6 0,Casablanca 33 -7,Algiers 36 3,Tunis 36 10,Addis_Ababa 9 39,Nairobi -1 37,Harare -18 31,Johannesburg -27 28,Sydney -34 151,Melbourne -37 145,Hobart -43 147,Brisbane -27 153,Adelaide -35 139,Darwin -12 131,Perth -32 116,Auckland -38 176,Fiji -18 178';
  const REGIONS = { Africa: 5, America: 40, Asia: 32, Atlantic: 40, Australia: -33, Europe: 50, Indian: -12, Pacific: -12, Antarctica: -75, Arctic: 78 };
  function guess() {
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    const hit = tz && ZONES.split(',').map(z => z.split(' ')).find(z => z[0] === tz.split('/').pop()), jan = -new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset();
    if (hit) return { city: '', lat: +hit[1], lon: +hit[2], tz };
    const lat = REGIONS[tz.split('/')[0]];
    return lat === undefined && !jan ? Object.assign({}, HOME, { city: '', tz }) : { city: '', lat: lat === undefined ? 40 : lat, lon: Math.max(-180, Math.min(180, jan / 4)), tz };
  }

  // where the sun stands: its hour angle and its height, in radians
  function sunAt(ms, lat, lon) {
    const d = ms / 864e5 - 10957.5, e = 23.439 * RAD, g = (357.529 + 0.98560028 * d) * RAD, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
    const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), h = (mod(18.697374558 + 24.06570982441908 * d, 24) * 15 + lon) * RAD - ra;
    return { H: Math.atan2(Math.sin(h), Math.cos(h)), el: Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(h)) };
  }

  /* ---------- what kind of season a place is having ----------
     how warm it usually is there at this time of year, leaned toward the mean of the days ahead when the weather is known */
  const MEAN = [[0, 27], [20, 26], [30, 21], [35, 16], [40, 13], [50, 9], [60, 4], [70, -7], [90, -22]], SWING = [[0, 1], [20, 4], [30, 8], [35, 11], [45, 12], [60, 12], [70, 14], [90, 15]];
  const along = (tab, x) => { let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; const [a, u] = tab[i], [b, v] = tab[i + 1]; return u + (v - u) * Math.min(1, Math.max(0, (x - a) / (b - a))); };
  function usual(p, ms = Date.now()) {
    const a = Math.abs(p.lat), day = (ms / 864e5 + 0.5) % 365.25, k = Math.cos((day - 201) / 365.25 * Math.PI * 2);
    const sea = a > 32 && p.lat > 0 ? (p.lon > -25 && p.lon < 30 ? [3.5, 3.5] : p.lon > -130 && p.lon < -116 ? [1.5, 5] : null) : null;      // the ocean keeps Europe and the American west mild
    return along(MEAN, a) + (sea ? sea[0] : 0) + (along(SWING, a) - (sea ? sea[1] : 0)) * (p.lat < 0 ? -0.58 : 1) * k;
  }
  const warmth = (p, ms) => (p.wx && typeof p.wx.mean === 'number' ? p.wx.mean * 0.6 + usual(p, ms) * 0.4 : usual(p, ms));
  // spring, summer, autumn or winter as the line can dress it: turned about south of the equator, no bare trees where it's warm, no autumn where leaves don't turn
  function season(p, ms = Date.now()) {
    const T = warmth(p, ms), m = (new Date(ms + offset(p.tz, ms) * 6e4).getUTCMonth() + (p.lat < 0 ? 6 : 0)) % 12;
    if (T < 2) return 'winter';
    if (Math.abs(p.lat) < 26) return 'summer';
    if (m < 2 || m === 11) return T < 10 ? 'winter' : 'summer';
    if (m < 5) return T < 4 ? 'winter' : T < 21 ? 'spring' : 'summer';
    if (m < 8) return 'summer';
    return T < 16.5 ? 'autumn' : 'summer';
  }

  // the season by the calendar there; near the equator there is none to speak of
  function calendar(p, ms = Date.now()) {
    if (Math.abs(p.lat) < 20) return '';
    const m = (new Date(ms + offset(p.tz, ms) * 6e4).getUTCMonth() + (p.lat < 0 ? 6 : 0)) % 12; return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  }

  /* ---------- the weather there, as the line can show it ----------
     from the numbers the server sends: t (°C), cloud (%), wind (m/s), sym (the forecast's word for it), mean and snow (mm) over the days ahead */
  const SAY = { clearsky: 'clear', fair: 'mostly clear', partlycloudy: 'partly cloudy', cloudy: 'cloudy', fog: 'fog' };
  function sky(wx) {
    const s = wx.sym || '', heavy = /heavy/.test(s), light = /light/.test(s), wet = /rain|sleet|snow/.test(s), much = heavy ? 1 : light ? 0.45 : 0.78, thunder = /thunder/.test(s);
    const snow = /snow/.test(s) ? much : /sleet/.test(s) ? much * 0.5 : 0, rain = /rain/.test(s) ? much : /sleet/.test(s) ? much * 0.6 : 0, fog = s === 'fog' ? 1 : 0;
    const cloud = typeof wx.cloud === 'number' ? wx.cloud : { clearsky: 0, fair: 25, partlycloudy: 50 }[s] === undefined ? 90 : { clearsky: 0, fair: 25, partlycloudy: 50 }[s];
    const wind = typeof wx.wind === 'number' ? wx.wind : 3, cold = typeof wx.mean === 'number' ? wx.mean : wx.t, fell = wx.snow || 0;
    // snow on the ground: a guess from how cold the days are and how much of it is about
    const lying = cold > 0.5 || wx.t > 4 ? 0 : Math.min(0.92, Math.min(1, (0.5 - cold) / 3) * Math.min(1, fell / 8 + (cold < -5 ? 0.35 : 0)));
    const word = !wet ? SAY[s] || (cloud > 70 ? 'cloudy' : cloud > 30 ? 'partly cloudy' : 'clear') : (heavy ? 'heavy ' : light ? 'light ' : '') + (/sleet/.test(s) ? 'sleet' : /snow/.test(s) ? 'snow' : 'rain') + (/showers/.test(s) ? ' showers' : '');
    return { sky: wet ? 'wet' : cloud > 62 || fog ? 'cloud' : 'clear', rain, snow, fog, cloud, wind, lying: snow && wx.t < 1.5 ? Math.max(lying, 0.3 + snow * 0.5) : lying, words: word + (thunder ? ', thunder' : '') };
  }
  // only numbers get in; a forecast without a temperature is no forecast
  function tidy(wx) {
    const n = v => (typeof v === 'number' && isFinite(v) ? v : null);
    return wx && n(wx.t) !== null ? { t: wx.t, cloud: n(wx.cloud), wind: n(wx.wind), sym: typeof wx.sym === 'string' ? wx.sym : '', mean: n(wx.mean), snow: n(wx.snow) } : null;
  }
  const degrees = p => (p.wx && typeof p.wx.t === 'number' ? (/^(US|LR|BS|BZ|KY|PW|FM|MH)$/.test(p.country || '') ? Math.round(p.wx.t * 1.8 + 32) + '°F' : Math.round(p.wx.t) + '°C').replace(/^-0/, '0').replace('-', '\u2212') : '');

  /* ---------- the place shown now ----------
     state: 'asking' until the server has answered, then 'known', or 'unknown' when it can't say */
  const P = {
    HOME, now: guess(), state: 'asking', offset, sunAt, usual, warmth, season, calendar, sky, degrees,
    set(p, state = 'known') { P.now = Object.assign({}, p, { wx: tidy(p.wx) }); P.state = state; dispatchEvent(new CustomEvent('aditya-place', { detail: p })); }
  };
  // the mist takes the colour of the hour before anything else is drawn (and keeps it: changing it while it hangs there would show)
  function tint() { const e = sunAt(Date.now(), P.now.lat, P.now.lon).el / RAD; document.documentElement.dataset.hour = e < -7 ? 'night' : e < 10 ? 'low' : 'day'; }
  tint();

  const land = c => { try { return c ? new Intl.DisplayNames(['en'], { type: 'region' }).of(c) || '' : ''; } catch (e) { return ''; } };
  let again = 0;
  const lost = () => { if (P.state === 'asking') P.set(P.now, 'unknown'); };
  function ask() {
    fetch('here.json', { credentials: 'omit', cache: 'no-store' }).then(r => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null)).then(d => {
      const h = d && d.here; if (!h || typeof h.lat !== 'number' || typeof h.lon !== 'number') return lost();
      if (!d.wx && d.late && again < 3) setTimeout(ask, 1200 * ++again);                 // the weather is still on its way
      P.set({ city: String(h.city || h.region || land(h.country)).slice(0, 60), country: h.country || '', lat: h.lat, lon: h.lon, tz: h.tz || P.now.tz, wx: d.wx || (P.state === 'known' && P.now.lat === h.lat ? P.now.wx : null) });
    }).catch(lost);
  }
  if (/^https?:$/.test(location.protocol)) { ask(); setInterval(() => { if (!document.hidden) { again = 0; ask(); } }, 18e5); } else setTimeout(lost, 0);
  return P;
})();
