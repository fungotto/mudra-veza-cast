// MÚDRA VEŽA – TV CONNECT 0.1: prispôsobenie TV obrazovky (rozlíšenie, bezpečné okraje, kvalita animácií, režim pre seniorov).
// Čisté funkcie (testované v Node.js) + meranie plynulosti v prehliadači. Zásady:
//  - Obrazovka sa navrhuje na pevné logické plátno 1920×1080 (16:9) a zmenší/zväčší sa celá → rovnaké rozloženie
//    na 720p, 1080p, 1440p aj 4K, pomer strán sa zachová (iný pomer = čierne pásy, nič sa neoreže ani nenatiahne).
//  - Bezpečné okraje proti orezaniu TV (overscan): 0 / 3 / 5 % – plátno sa zmenší dovnútra bezpečnej oblasti.
//  - Kvalita animácií závisí LEN od nameranej plynulosti a údajov o zariadení (jadrá, pamäť) a od voľby používateľa,
//    NIKDY od rozlíšenia: 4K televízor nedostane náročnejšie efekty, len ostrejší text.
(function (root, factory) {
 if (typeof module === 'object' && module.exports) module.exports = factory();
 else root.MVTcDisplay = factory();
})(typeof self !== 'undefined' ? self : this, function () {
 'use strict';
 var W = 1920, H = 1080;
 var TIERS = ['plna', 'stredna', 'uspora'];   // plná kvalita, stredná (bez hviezd a tieňov), úsporná (bez animácií, časovač po sekundách)

 // Trieda rozlíšenia podľa fyzických pixelov (CSS rozmer × devicePixelRatio). Len informácia do diagnostiky.
 function classify(cssW, cssH, dpr) {
  var w = Math.round(cssW * (dpr || 1)), h = Math.round(cssH * (dpr || 1));
  var long = Math.max(w, h), short = Math.min(w, h);
  var name = short >= 2000 || long >= 3600 ? '4K' : short >= 1400 || long >= 2500 ? '1440p' : short >= 1000 || long >= 1800 ? '1080p' : short >= 700 || long >= 1200 ? '720p' : 'menej ako 720p';
  return { name, w, h, ratio: Math.round((long / short) * 100) / 100 };
 }
 // Umiestnenie plátna: mierka zachová pomer strán a plátno sa zmestí do bezpečnej oblasti (okraj v % z každej strany).
 function layout(cssW, cssH, safePct) {
  var m = Math.max(0, Math.min(10, safePct || 0)) / 100;
  var aw = cssW * (1 - 2 * m), ah = cssH * (1 - 2 * m);
  var k = Math.min(aw / W, ah / H);
  return { k, x: (cssW - W * k) / 2, y: (cssH - H * k) / 2, w: W * k, h: H * k, safe: Math.round(m * 100) };
 }
 // Najmenšie písmo na TV (logické px) a jeho skutočná veľkosť na obrazovke – kontrola čitateľnosti z diaľky.
 var MIN_FONT = { normal: 26, velke: 34 };
 function physicalFont(logicalPx, k, dpr) { return logicalPx * k * (dpr || 1); }

 // Kvalita animácií: hint = { cores, memory } z navigator; fps = nameraná plynulosť (snímky/s, null = ešte nemerané).
 // user: 'auto' | 'obmedzene' (seniori, citlivosť na pohyb) | 'plna'. reduced = prefers-reduced-motion systému.
 function tier(o) {
  var x = o || {};
  if (x.user === 'obmedzene' || x.reduced) return 'uspora';
  var t = 'plna';
  if ((x.cores && x.cores <= 2) || (x.memory && x.memory <= 1)) t = 'stredna';      // slabé zariadenie – opatrne už od začiatku
  if (x.fps != null) { if (x.fps < 30) t = 'uspora'; else if (x.fps < 50 && t === 'plna') t = 'stredna'; }
  if (x.user === 'plna' && t !== 'uspora') t = 'plna';
  return t;
 }
 // Kvalita sa počas hry len znižuje (nikdy neskáče hore-dole): nový stupeň = horší z dvoch.
 function worse(a, b) { return TIERS[Math.max(TIERS.indexOf(a), TIERS.indexOf(b))]; }

 // Meranie plynulosti v prehliadači (requestAnimationFrame počas ms). Volá done(fps). Bez rAF = null.
 function measure(win, ms, done) {
  if (!win || !win.requestAnimationFrame) return done(null);
  var n = 0, t0 = 0;
  function f(t) {
   if (!t0) t0 = t;
   n++;
   if (t - t0 < ms) win.requestAnimationFrame(f); else done(Math.round((n - 1) * 1000 / Math.max(1, t - t0)));
  }
  win.requestAnimationFrame(f);
 }
 // Nastavenia obrazovky z adresy TV (napr. tv.html#pismo=velke&animacie=obmedzene&okraj=5) – pre TV prehliadač bez telefónu.
 function fromParams(get) {
  var p = get('pismo'), a = get('animacie'), o = get('okraj');
  var r = {};
  if (p === 'velke' || p === 'normal') r.text = p;
  if (a === 'obmedzene' || a === 'auto' || a === 'plna') r.anim = a;
  if (o !== '' && o != null && !isNaN(+o)) r.safe = Math.max(0, Math.min(10, +o));
  if (get('diag') === '1') r.diag = true;
  return r;
 }
 var DEFAULTS = { text: 'normal', anim: 'auto', safe: 3 };
 function normalize(d) {
  var x = d || {};
  return { text: x.text === 'velke' ? 'velke' : 'normal', anim: ['obmedzene', 'plna'].indexOf(x.anim) >= 0 ? x.anim : 'auto',
   safe: isFinite(+x.safe) && x.safe !== '' && x.safe != null ? Math.max(0, Math.min(10, +x.safe)) : DEFAULTS.safe, diag: !!x.diag };
 }
 return { W, H, TIERS, MIN_FONT, DEFAULTS, classify, layout, physicalFont, tier, worse, measure, fromParams, normalize };
});
