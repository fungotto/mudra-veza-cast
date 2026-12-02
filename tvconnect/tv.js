// MÚDRA VEŽA – TV CONNECT 0.1: obrazovka televízora (prezentácia z aplikácie, prehliadač Smart TV alebo PC simulátor).
// Zobrazuje len to, čo pošle telefón: otázku BEZ možností, časovač, kto už odpovedal, vyhodnotenie a výsledky. ES5 kvôli starším TV.
// Prispôsobenie (tc-display.js): pevné plátno 1920×1080 → 720p až 4K so zachovaným pomerom strán a bezpečným okrajom;
// kvalita animácií podľa nameranej plynulosti (nie podľa rozlíšenia); veľké písmo a obmedzené animácie pre seniorov.
(function () {
 'use strict';
 var D = window.MVTcDisplay, K = window.MVTcClient;
 var stage = document.getElementById('stage');
 var TOWER = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4l9 14H23z" fill="#f6c453"/><rect x="22" y="18" width="20" height="40" rx="3" fill="#6b4fd8"/>' +
  '<rect x="27" y="26" width="10" height="9" rx="4" fill="#ffdf8a"/><rect x="27" y="41" width="10" height="9" rx="4" fill="#ffdf8a"/><rect x="16" y="56" width="32" height="5" rx="2" fill="#f6c453"/></svg>';
 var view = null, meta = null, link = 'ok', tick = null, lastSound = null, ac = null, seen = {}, lastKey = '', pair = null;
 var urlDisplay = D.fromParams(K.param), disp = D.normalize(urlDisplay);
 var perf = { fps: null, fpsMin: null, tier: null, measuring: false };
 var fit = { k: 1, safe: 0 }, res = { name: '', w: 0, h: 0 };
 function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
 function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
 var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 function currentTier() {
  return D.tier({ cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || 0, fps: perf.fpsMin, user: disp.anim, reduced: reduced });
 }

 // ---------- mierka a bezpečný okraj ----------
 function place() {
  var w = window.innerWidth || 1920, h = window.innerHeight || 1080, dpr = window.devicePixelRatio || 1;
  fit = D.layout(w, h, disp.safe);
  res = D.classify(w, h, dpr);
  stage.style.transform = 'translate(' + fit.x + 'px,' + fit.y + 'px) scale(' + fit.k + ')';
 }
 window.addEventListener('resize', function () { paint(); });

 // Plynulosť sa meria pri štarte a pri každom prechode (keď beží animácia). V režime „auto“ sa kvalita len znižuje (nekmitá).
 function probe(ms) {
  if (perf.measuring || perf.tier === 'uspora') return;
  perf.measuring = true;
  D.measure(window, ms, function (fps) {
   perf.measuring = false;
   if (fps == null) return;
   perf.fps = fps; perf.fpsMin = perf.fpsMin == null ? fps : Math.min(perf.fpsMin, fps);
   var t = currentTier();
   if (t !== perf.tier) { perf.tier = t; applyClasses(false); var d = document.getElementById('diagbox'); if (d) d.outerHTML = diagBox(); }
  });
 }
 function applyClasses(enter) {
  perf.tier = currentTier();      // používateľ (obmedzené/plné) má prednosť; „auto“ = podľa najhoršej nameranej plynulosti
  stage.className = 'tc-stage q-' + perf.tier + (disp.text === 'velke' ? ' velke' : '') + (enter && perf.tier !== 'uspora' ? ' enter' : '');
 }

 // ---------- obsah ----------
 function players(v, reveal) {
  var r0 = {};
  if (reveal && v.results) for (var i = 0; i < v.results.length; i++) r0[v.results[i].id] = v.results[i];
  var h = '';
  for (var j = 0; j < v.players.length; j++) {
   var p = v.players[j], r = r0[p.id], cls = 'tc-player' + (seen[p.id] ? '' : ' new') + (p.online ? '' : ' off') + (p.answered ? ' done' : '') + (r ? (r.ok ? ' ok' : ' bad') : '');
   h += '<div class="' + cls + '" data-p="' + esc(p.id) + '"><span class="av">' + esc(p.avatar) + '</span><span class="nm">' + esc(p.name) + '</span>' +
 (v.phase === 'lobby' ? '' : r ? '<span class="tc-gain ' + (r.ok ? 'ok' : 'bad') + '">' + (r.ok ? '+' + r.gained : r.answered ? '0' : 'bez odpovede') + '</span>' : '<span class="sc">' + p.score + ' b</span>') +
    (p.online ? '' : '<span class="tc-gain bad">odpojený</span>') + '</div>';
  }
  for (var k = 0; k < v.players.length; k++) seen[v.players[k].id] = 1;
  return '<div class="tc-players" id="players">' + h + '</div>';
 }
 function top(v) {
  var right = v.phase === 'question' || v.phase === 'reveal' ? 'Otázka ' + (v.qi + 1) + ' / ' + v.total : v.phase === 'results' ? 'Výsledky' : 'Pripájanie hráčov';
  return '<div class="tc-top"><div class="tc-brand">' + TOWER + 'MÚDRA VEŽA</div><div class="tc-pill">' + right + '</div></div>';
 }
 function lobby(v) {
  var qr = window.MVQr && v.joinUrl ? window.MVQr.svg(v.joinUrl) : '';
  return '<div class="tc-center" id="center"><p class="tc-sub">Pripojte sa telefónom – stačí prehliadač, aplikácia nie je potrebná</p>' +
   '<div class="tc-lobby">' + (qr ? '<div class="tc-qr" id="qr">' + qr + '</div>' : '') +
   '<div class="tc-join"><h2 class="fit" data-min="44">Naskenuj QR kód</h2><p class="fit" data-min="30">alebo otvor v telefóne v tej istej Wi‑Fi:</p><div class="tc-url fit" data-min="32" id="join-url">' + esc(v.joinUrl || '…') + '</div>' +
   '<p class="fit" data-min="30">' + (v.players.length ? 'Pripojení: ' + v.players.length + ' · hru spustí hostiteľ na svojom telefóne' : 'Čakám na hráčov…') + '</p></div></div></div>' + players(v, false);
 }
 function question(v) {
  var q = v.q, answered = 0;
  for (var i = 0; i < v.players.length; i++) if (v.players[i].answered) answered++;
  return '<div class="tc-center" id="center"><div class="tc-cat">' + esc(q.icon) + ' ' + esc(q.catName) + '</div><h1 class="tc-q fit" id="q">' + esc(q.text) + '</h1>' +
   '<p class="tc-hint">Odpovedajte na svojich telefónoch · odpovedali ' + answered + ' z ' + v.players.length + '</p></div>' +
   '<div class="tc-secs" id="secs"></div><div class="tc-timer" id="timer"><i id="bar"></i></div>' + players(v, false);
 }
 function reveal(v) {
  var ok = 0; for (var i = 0; i < (v.results || []).length; i++) if (v.results[i].ok) ok++;
  return '<div class="tc-center" id="center"><div class="tc-cat">Správna odpoveď</div><h1 class="tc-q small fit" id="q">' + esc(v.q.text) + '</h1>' +
   '<p class="tc-answer fit" id="correct">' + esc(v.correct.text) + '</p><p class="tc-hint">Správne odpovedali: ' + ok + ' z ' + v.players.length + '</p></div>' + players(v, true);
 }
 function results(v) {
  var r = v.ranking || [], order = [1, 0, 2], h = '';
  for (var i = 0; i < order.length; i++) {
   var p = r[order[i]]; if (!p) continue;
   h += '<div class="tc-step p' + Math.min(3, p.place) + '"><span class="av">' + esc(p.avatar) + '</span>' + p.place + '. ' + esc(p.name) + '<br>' + p.score + ' b</div>';
  }
  var rest = r.slice(3).map(function (p) { return p.place + '. ' + esc(p.name) + ' (' + p.score + ' b)'; }).join(' · ');
  return '<div class="tc-center" id="center"><h1 class="tc-title mid">Výsledky</h1><div class="tc-podium" id="podium">' + h + '</div>' + (rest ? '<p class="tc-rest">' + rest + '</p>' : '') + '</div>';
 }
 function overlay(v) {
  if (!v.pause || !v.pause.length) return '';
  var t = v.pause.indexOf('hraci') >= 0 ? 'Všetci hráči sa odpojili. Hra pokračuje, keď sa niekto vráti.' : 'Obrazovka TV bola odpojená – hra čakala. Pokračujeme o chvíľu.';
  return '<div class="tc-overlay" id="pause"><h2>Hra je pozastavená</h2><p>' + t + '</p></div>';
 }
 function diagBox() {
  if (!disp.diag) return '';
  return '<div class="tc-diagbox" id="diagbox">' + esc(res.name) + ' · ' + res.w + '×' + res.h + ' px · CSS ' + window.innerWidth + '×' + window.innerHeight + ' · DPR ' +
   (window.devicePixelRatio || 1) + ' · mierka ' + fit.k.toFixed(3) + ' · okraj ' + fit.safe + ' % · animácie: ' + perf.tier + (perf.fps != null ? ' (' + perf.fps + ' fps)' : '') +
   ' · písmo: ' + disp.text + '</div>';
 }

 // Dlhý text sa zmenší, kým sa nezmestí do svojej oblasti (nie pod hranicu čitateľnosti z diaľky).
 function fitText() {
  var center = document.getElementById('center');
  if (!center) return;
  var qr = document.getElementById('qr');      // QR kód sa zmenší (nie pod 260 px), keď je v lobby veľa hráčov alebo veľké písmo
  for (var g = 0; qr && g < 12 && center.scrollHeight > center.clientHeight + 1; g++) {
   var size = Math.max(260, qr.offsetWidth - 40);
   qr.style.width = size + 'px'; qr.style.height = size + 'px';
   if (size === 260) break;
  }
  var els = center.querySelectorAll('.fit'), min = D.MIN_FONT[disp.text] + 18;
  for (var guard = 0; guard < 30 && center.scrollHeight > center.clientHeight + 1; guard++) {
   var changed = false;
   for (var i = 0; i < els.length; i++) {
    var fs = parseFloat(window.getComputedStyle(els[i]).fontSize), mn = +(els[i].getAttribute('data-min') || min);
    if (fs > mn) { els[i].style.fontSize = Math.max(mn, Math.round(fs * 0.92)) + 'px'; changed = true; }
   }
   if (!changed) break;
  }
 }
 // Výška pásu hráčov (1 alebo 2 riadky) posunie časovač a stred – nič sa neprekrýva ani pri 8 hráčoch a veľkom písme.
 function layoutPlayers() {
  var pl = document.getElementById('players');
  stage.style.setProperty('--pl', (pl ? pl.offsetHeight : 0) + 'px');
 }

 function paint() {
  if (tick) { clearInterval(tick); tick = null; }
  disp = D.normalize(merge(view && view.display ? view.display : {}, urlDisplay));
  place();
  if (!view) {
   applyClasses(false);
   stage.innerHTML = '<div class="tc-stars"></div>' + '<div class="tc-center" id="center"><h1 class="tc-title">Múdra veža</h1>' + (pair ?
    '<p class="tc-sub">Spárovanie televízora – na telefóne hostiteľa ťukni na „Povoliť TV“ a skontroluj kód:</p><p class="tc-answer" id="pair">' + esc(pair) + '</p>' :
    '<p class="tc-sub" id="status">' + (link === 'kluc' ? 'Neplatný odkaz – otvor adresu, ktorú ukazuje telefón hostiteľa.' : 'Pripájam sa k telefónu…') + '</p>') + '</div>' + diagBox();
   return;
  }
  var v = view, body = v.phase === 'question' ? question(v) : v.phase === 'reveal' ? reveal(v) : v.phase === 'results' ? results(v) : lobby(v);
  var key = v.phase + ':' + v.qi + ':' + v.round, enter = key !== lastKey;
  lastKey = key;
  applyClasses(enter);
  stage.innerHTML = '<div class="tc-stars"></div>' + top(v) + body + overlay(v) +
   (link === 'obnovujem' ? '<div class="tc-link" id="link">Obnovujem spojenie s telefónom…</div>' : '') +
   (ac ? '<div class="tc-sound">🔊 zvuk: ' + esc(ac.state) + '</div>' : '') + diagBox();
  stage.setAttribute('data-phase', v.phase);
  layoutPlayers();
  fitText();
  if (v.phase === 'question' && v.timer) runTimer(v.timer);
  if (enter) probe(1000);
 }
 function runTimer(t) {
  var bar = document.getElementById('bar'), secs = document.getElementById('secs');
  var end = K.deadline(t, meta), total = t.total || 1, smooth = perf.tier !== 'uspora';
  function frac() { return t.paused || end == null ? (t.left || 0) / total : Math.max(0, end - Date.now()) / total; }
  bar.style.transform = 'scaleX(' + frac() + ')';
  if (smooth && !t.paused && end != null) {
   bar.getBoundingClientRect();     // vynúti vykreslenie počiatočného stavu
   bar.style.transition = 'transform ' + Math.max(0, end - Date.now()) + 'ms linear';
   bar.style.transform = 'scaleX(0)';
  }
  // úsporný režim: časovač sa posúva po sekundách (žiadna plynulá animácia)
  function upd() { secs.textContent = Math.ceil(frac() * total / 1000) + ' s'; if (!smooth) bar.style.transform = 'scaleX(' + frac() + ')'; }
  upd(); tick = setInterval(upd, smooth ? 250 : 1000);
 }
 // Overenie zvuku na TV (diagnostika z telefónu hostiteľa). V hre sa hudba ani zvukové efekty nepoužívajú (vyžaduje schválenie).
 function beep() {
  try {
   var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
   ac = ac || new C();
   if (ac.resume) ac.resume();
   var o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime;
   o.frequency.value = 660; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
   o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + 1);
  } catch (e) { /* zvuk nie je dostupný */ }
 }
 // Prehliadač TV povolí zvuk až po stlačení OK na ovládači – prvé stlačenie ho odomkne.
 document.addEventListener('keydown', function () { if (!ac) { beep(); paint(); } });
 document.addEventListener('click', function () { if (!ac) { beep(); paint(); } });

 window.MVTcTv = { state: function () {
  return { view: view, link: link, audio: ac ? ac.state : 'nezapnutý', res: res, fit: fit, tier: perf.tier, fps: perf.fps, display: disp };
 } };
 K.connect({ role: 'tv',
  onView: function (v, m) {
   var snd = v.sound || 0;
   if (lastSound !== null && snd !== lastSound) beep();
   lastSound = snd; view = v; meta = m; pair = null; paint();
  },
  onPair: function (code) { if (code !== pair) { pair = code; paint(); } },
  onLink: function (s) { link = s; paint(); } });
 paint();
 probe(1500);
})();
