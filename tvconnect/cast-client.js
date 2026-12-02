// MÚDRA VEŽA – TV CONNECT 0.2: transport Google Cast pre TV obrazovku (tv.js) – nahrádza tc-client.js v prijímači.
// Rovnaké rozhranie ako tc-client.js (MVTcClient.connect / deadline / param), takže tv.js sa nemení.
// Telefón (odosielateľ) posiela cez vlastný kanál len pohľad pre TV: { type:'view', v, view }. TV nič nehrá a nič neukladá.
// Prijímač neobsahuje otázky, odpovede ani údaje hráčov – všetko príde z telefónu počas partie a zmizne po zatvorení.
(function (root) {
 'use strict';
 var NS = 'urn:x-cast:sk.fungotto.mudraveza', VERSION = '0.2.0';
 // Nastavenia obrazovky (veľké písmo, animácie, okraj) posiela telefón vo view.display – adresa prijímača je vždy rovnaká.
 function param() { return ''; }
 function deadline(timer, meta) { return timer && timer.left != null ? meta.at + timer.left - (meta.age || 0) : null; }
 function onCast() {
  return typeof cast !== 'undefined' && cast.framework && /CrKey/i.test(navigator.userAgent || '');
 }

 function connect(opts) {
  var v = -1, last = null, link = '';
  function setLink(s) { if (s !== link) { link = s; if (opts.onLink) opts.onLink(s, 0); } }
  var api = { id: 'tv-cast', key: '', act: function () { /* TV nič neposiela */ }, last: function () { return last; }, stop: function () { } };
  // Mimo Cast zariadenia (PC prehliadač, náhľad GitHub Pages) sa SDK nespúšťa – len čakacia obrazovka.
  if (!onCast()) { root.MVCastPreview = true; return api; }

  var ctx = cast.framework.CastReceiverContext.getInstance();
  var o = new cast.framework.CastReceiverOptions();
  o.disableIdleTimeout = true;   // hra nie je médium – prijímač sa nesmie zavrieť po nečinnosti
  o.skipPlayersLoad = true;      // mediálny prehrávač netreba
  o.customNamespaces = {};
  o.customNamespaces[NS] = cast.framework.system.MessageType.JSON;
  function send(id, m) { try { ctx.sendCustomMessage(NS, id, m); } catch (e) { /* odosielateľ odišiel */ } }
  function hello() {
   return { type: 'ready', receiver: VERSION, v: v, width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 };
  }
  ctx.addCustomMessageListener(NS, function (e) {
   var m = e.data;
   if (typeof m === 'string') { try { m = JSON.parse(m); } catch (x) { m = null; } }
   if (!m || typeof m !== 'object') return;
   if (m.type === 'hello') { send(e.senderId, hello()); setLink('ok'); }
   else if (m.type === 'ping') { send(e.senderId, { type: 'pong', t: m.t, v: v }); }
   else if (m.type === 'view' && m.view && typeof m.view === 'object' && typeof m.v === 'number') {
    if (m.v !== v) { v = m.v; last = m.view; setLink('ok'); opts.onView(m.view, { age: 0, at: Date.now() }); }
    send(e.senderId, { type: 'ack', v: v });
   }
  });
  ctx.addEventListener(cast.framework.system.EventType.SENDER_DISCONNECTED, function () {
   if (ctx.getSenders().length === 0) setLink('obnovujem');   // telefón odišiel – posledný stav ostáva, hra je v telefóne pozastavená
  });
  ctx.start(o);
  return api;
 }
 root.MVTcClient = { connect: connect, deadline: deadline, param: param, NS: NS, VERSION: VERSION };
})(this);
