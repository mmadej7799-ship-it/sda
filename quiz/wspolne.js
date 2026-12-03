// Wspólne funkcje: połączenie na żywo przez publiczny serwer MQTT (bez kont i logowania).
(function () {
  'use strict';
  // Prowadzący i telefony łączą się ze WSZYSTKIMI serwerami naraz: wystarczy, że w danej sieci działa jeden.
  var SERWERY = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
    'wss://mqtt.eclipseprojects.io:443/mqtt'
  ];
  var params = new URLSearchParams(location.search);
  var testowy = params.get('broker'); // tylko do testów lokalnych

  function serwer(i) { return testowy || SERWERY[i]; }

  function losowyId() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  // Łączy z serwerem nr i; opcja proba=true: bez ponawiania, z krótkim limitem czasu.
  function polacz(i, opcje) {
    opcje = opcje || {};
    var klient = mqtt.connect(serwer(i), {
      clientId: 'dasie_' + losowyId(),
      clean: true,
      keepalive: 30,
      connectTimeout: opcje.proba ? 7000 : 10000,
      reconnectPeriod: opcje.proba ? 0 : 2000,
      protocolVersion: 4,
      will: opcje.will
    });
    return klient;
  }

  // Jedno „połączenie” złożone z połączeń do wszystkich serwerów. Ma te same funkcje co klient MQTT
  // (on, subscribe, publish, end, connected). Wysyła na wszystkie połączone serwery, a tę samą wiadomość
  // z kilku serwerów przekazuje dalej tylko raz.
  function polaczWszystkie() {
    var adresy = testowy ? testowy.split(',') : SERWERY;
    var h = {}, subs = {}, widziane = {};
    var M = { klienci: [], connected: false };
    function emit(e) { var a = [].slice.call(arguments, 1); (h[e] || []).forEach(function (f) { f.apply(null, a); }); }
    function ile() { return M.klienci.filter(function (k) { return k.connected; }).length; }
    M.ile = ile; M.ileWszystkich = adresy.length;
    M.on = function (e, f) { (h[e] = h[e] || []).push(f); return M; };
    M.subscribe = function (t, o) {
      [].concat(t).forEach(function (x) { subs[x] = o; });
      M.klienci.forEach(function (k) { if (k.connected) k.subscribe(t, o); });
    };
    M.publish = function (t, m, o, cb) {
      var ok = M.klienci.filter(function (k) { return k.connected; });
      ok.forEach(function (k) { k.publish(t, m, o || {}); });
      if (cb) cb(ok.length ? null : new Error('brak połączenia'));
    };
    M.end = function (f) { M.klienci.forEach(function (k) { try { k.end(f); } catch (e) {} }); };
    adresy.forEach(function (url) {
      var k = mqtt.connect(url, { clientId: 'dasie_' + losowyId(), clean: true, keepalive: 30,
        connectTimeout: 10000, reconnectPeriod: 3000, protocolVersion: 4 });
      k.on('connect', function () {
        Object.keys(subs).forEach(function (t) { k.subscribe(t, subs[t]); });
        M.connected = true; emit('connect', ile());
      });
      k.on('close', function () {
        var n = ile(); M.connected = n > 0;
        if (!n) emit('offline'); else emit('zmiana', n);
      });
      k.on('error', function () {});
      k.on('message', function (t, b) {
        var klucz = t + '|' + b.toString(), teraz = Date.now();
        if (widziane[klucz] && teraz - widziane[klucz] < 1500) return; // duplikat z innego serwera
        widziane[klucz] = teraz;
        for (var x in widziane) if (teraz - widziane[x] > 5000) delete widziane[x];
        emit('message', t, b);
      });
      M.klienci.push(k);
    });
    return M;
  }

  // Prowadzący (stara wersja): próbuje kolejnych serwerów, aż któryś odpowie.
  function polaczZZapasowymi(start, gotowe, blad) {
    var liczba = testowy ? 1 : SERWERY.length;
    var proba = 0;
    function nastepny() {
      if (proba >= liczba) { blad(); return; }
      var i = (start + proba) % liczba;
      proba++;
      var k = polacz(i, { proba: true });
      var zakonczone = false;
      function porazka() {
        if (zakonczone) return;
        zakonczone = true;
        try { k.end(true); } catch (e) {}
        nastepny();
      }
      k.once('connect', function () {
        if (zakonczone) return;
        zakonczone = true;
        k.options.reconnectPeriod = 2000; // od teraz wznawiaj połączenie
        gotowe(k, i);
      });
      k.once('error', porazka);
      k.once('close', porazka);
      setTimeout(porazka, 8000);
    }
    nastepny();
  }

  function tematy(kod) {
    var baza = 'dasie-pck-quiz/v1/' + kod + '/';
    return {
      stan: baza + 'stan',
      glos: baza + 'glos',
      wejscie: baza + 'wejscie',
      potwierdzenie: function (pid) { return baza + 'ok/' + pid; }
    };
  }

  function czytaj(klucz) {
    try { var v = localStorage.getItem(klucz); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function zapisz(klucz, wartosc) {
    try { localStorage.setItem(klucz, JSON.stringify(wartosc)); } catch (e) {}
  }
  function usun(klucz) {
    try { localStorage.removeItem(klucz); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  window.DASIE = {
    SERWERY: SERWERY, testowy: testowy, polacz: polacz, polaczWszystkie: polaczWszystkie, polaczZZapasowymi: polaczZZapasowymi,
    tematy: tematy, losowyId: losowyId, czytaj: czytaj, zapisz: zapisz, usun: usun, esc: esc,
    LITERY: ['A', 'B', 'C', 'D'],
    KLUCZ_TABLICY: 'dasie-tablica-druzyn',
    PKT_ZA_MIEJSCE: [10, 7, 5, 3, 2, 1],
    // zespoły w trybie drużynowym (nazwa i kolor)
    ZESPOLY: [
      { nazwa: 'Orły', kolor: '#2B5876' }, { nazwa: 'Sowy', kolor: '#4D7C0F' }, { nazwa: 'Lisy', kolor: '#B45309' },
      { nazwa: 'Wilki', kolor: '#6B4C9A' }, { nazwa: 'Bobry', kolor: '#0F766E' }, { nazwa: 'Żubry', kolor: '#9F1239' }
    ]
  };
})();
