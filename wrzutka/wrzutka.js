// Wrzutka zdjęć prac grup PCK: bez kont i logowania, przez publiczne serwery MQTT.
// Grupa wysyła zdjęcie na wszystkie serwery naraz, skrzynka prowadzącego odbiera z każdego.
(function () {
  'use strict';
  var SERWERY = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ];
  var p = new URLSearchParams(location.search);
  var testowy = p.get('broker');
  var KOD = (p.get('k') || 'pck-w7q4k2').replace(/[^a-z0-9-]/gi, '').slice(0, 30);
  var BAZA = 'dasie/wrzutka/' + KOD + '/';
  var KOL = ['#E41F13', '#091F2C', '#0F7C8C', '#C77700', '#6B3FA0', '#2E7D32'];

  function id() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5); }

  // Łączy ze wszystkimi serwerami; naPolaczenie(klient) przy każdym (ponownym) połączeniu.
  function polaczWszystkie(naPolaczenie, naZmiane) {
    var lista = (testowy ? [testowy] : SERWERY).map(function (url) {
      var k = mqtt.connect(url, { clientId: 'wrz_' + id(), clean: true, keepalive: 30,
        connectTimeout: 10000, reconnectPeriod: 3000, protocolVersion: 4 });
      k.on('connect', function () { naPolaczenie && naPolaczenie(k); naZmiane && naZmiane(); });
      k.on('close', function () { naZmiane && naZmiane(); });
      k.on('error', function () {});
      return k;
    });
    return lista;
  }
  function polaczone(lista) { return lista.filter(function (k) { return k.connected; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  window.WRZ = { KOD: KOD, BAZA: BAZA, KOL: KOL, id: id, polaczWszystkie: polaczWszystkie, polaczone: polaczone, esc: esc };
})();
