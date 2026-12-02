// Múdra veža – Google Cast Custom Web Receiver 0.1.0
// Verejný je len tento TV prijímač. Herný server beží v Android telefóne;
// prijímač neobsahuje otázky, dabing ani databázu hráčov.
(function () {
  'use strict';
  var VERSION = '0.1.0';
  var NS = 'urn:x-cast:sk.fungotto.mudraveza';
  var $ = function (id) { return document.getElementById(id); };

  function setStatus(text) { $('status').textContent = text; }

  function showScreen(msg) {
    var el = $('screen');
    // Len text – žiadne HTML zo správ (ochrana pred vložením kódu).
    el.textContent = typeof msg.text === 'string' ? msg.text.slice(0, 500) : '';
    el.hidden = !el.textContent;
  }

  function capabilities() {
    return {
      type: 'ready',
      receiver: VERSION,
      namespace: NS,
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: window.devicePixelRatio || 1
    };
  }

  // Mimo Cast zariadenia (bežný PC prehliadač) SDK nebeží – zobraz náhľad.
  if (typeof cast === 'undefined' || !cast.framework ||
      !/CrKey|Android TV|Google TV|AFT|Cast/i.test(navigator.userAgent)) {
    setStatus('Náhľad v prehliadači – prijímač je pripravený pre Google Cast.');
    $('ver').textContent = 'TV prijímač ' + VERSION + ' (náhľad)';
    return;
  }

  var context = cast.framework.CastReceiverContext.getInstance();
  var options = new cast.framework.CastReceiverOptions();
  options.disableIdleTimeout = true;   // hra nie je médium – nevypínať po nečinnosti
  options.skipPlayersLoad = true;      // nepotrebujeme mediálny prehrávač
  options.customNamespaces = {};
  options.customNamespaces[NS] = cast.framework.system.MessageType.JSON;

  context.addCustomMessageListener(NS, function (event) {
    var msg = event.data || {};
    switch (msg.type) {
      case 'hello':
        setStatus('Telefón je pripojený.');
        context.sendCustomMessage(NS, event.senderId, capabilities());
        break;
      case 'ping':
        context.sendCustomMessage(NS, event.senderId, { type: 'pong', t: msg.t });
        break;
      case 'status':
        if (typeof msg.text === 'string') setStatus(msg.text.slice(0, 200));
        break;
      case 'screen':
        showScreen(msg);
        break;
      default:
        context.sendCustomMessage(NS, event.senderId, { type: 'error', reason: 'unknown_type' });
    }
  });

  context.addEventListener(cast.framework.system.EventType.SENDER_CONNECTED, function () {
    setStatus('Telefón je pripojený.');
  });
  context.addEventListener(cast.framework.system.EventType.SENDER_DISCONNECTED, function () {
    if (context.getSenders().length === 0) setStatus('Čakám na telefón…');
  });

  setStatus('Čakám na telefón…');
  context.start(options);
})();
