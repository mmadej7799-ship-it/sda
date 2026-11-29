// Tablica postępu na rzutniku: stan gry trzyma ta przeglądarka, grupy wysyłają zdarzenia przez MQTT.
(function () {
  'use strict';
  var D = window.DASIE, Z = window.SZTAFETA, esc = D.esc;
  var KLUCZ = 'dasie-sztafeta-tablica';
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var S = D.czytaj(KLUCZ);
  var klient = null, T = null, potwierdzKoniec = false, qrDuzy = false;
  var ZWROT = 'Przeczytajcie drugą część karty utrudnienia i powiedzcie Claude, co się zmieniło.';

  function teraz() { return Date.now(); }
  function zapisz() { if (S) D.zapisz(KLUCZ, S); }
  function kod() { return S.kodBaza + String((S.b || 0) + 1); }
  function status(t, k) { var s = $('status'); s.textContent = t; s.className = 'status ' + (k || ''); }

  function pusteGrupy() {
    var g = {};
    for (var i = 1; i <= 6; i++) g[i] = { gotowe: [], linki: [], paczki: {} };
    return g;
  }

  function nowaGra() {
    S = { sesja: D.losowyId(), kodBaza: String(Math.floor(10000 + Math.random() * 90000)), b: 0,
          start: 0, grupy: pusteGrupy(), zegar: { start: 0, pauza: 0, czas: 25 * 60000 }, zwrot: false, widziane: {} };
    polacz(0);
  }

  function polacz(start) {
    status('Łączenie…');
    D.polaczZZapasowymi(start, function (k, i) {
      klient = k; S.b = i; T = Z.tematy(kod()); zapisz();
      status('Połączono', 'ok');
      k.on('connect', function () { status('Połączono', 'ok'); sub(); publikuj(); });
      k.on('offline', function () { status('Brak połączenia, ponawiam…', 'zle'); });
      k.on('message', odbierz);
      sub(); publikuj(); rysuj();
    }, function () {
      status('Brak połączenia z serwerem', 'zle');
      widok.innerHTML = '<div class="start"><h1>Nie udało się połączyć</h1><p class="podtytul">Żaden z trzech darmowych serwerów nie odpowiada. ' +
        'Spróbuj innej sieci (np. internet z telefonu) i odśwież stronę.</p><button class="przycisk" onclick="location.reload()">Spróbuj ponownie</button></div>';
    });
  }

  function sub() { klient.subscribe(T.zdarzenie, { qos: 1 }); }

  function publikuj() {
    if (!klient || !S) return;
    klient.publish(T.stan, JSON.stringify({ sesja: S.sesja, start: S.start, grupy: S.grupy, zwrot: S.zwrot, zegar: S.zegar, teraz: teraz() }), { qos: 1, retain: true });
  }

  function odbierz(temat, bufor) {
    var m;
    try { m = JSON.parse(bufor.toString()); } catch (e) { return; }
    if (!m || typeof m.id !== 'string' || m.id.length > 40 || typeof m.pid !== 'string' || m.pid.length > 40) return;
    var odp = function (o) { klient.publish(T.ok(m.pid), JSON.stringify(o), { qos: 1 }); };
    if (m.sesja && m.sesja !== S.sesja) return odp({ id: m.id, ok: false, powod: 'Tablica została uruchomiona od nowa. Zeskanuj nowy kod.' });
    if (S.widziane[m.id]) return odp({ id: m.id, ok: true });
    var g = S.grupy[m.g];
    if (!g) return odp({ id: m.id, ok: false, powod: 'Nieznana grupa.' });
    if (!S.start) return odp({ id: m.id, ok: false, powod: 'Gra jeszcze się nie zaczęła. Poczekaj na start prowadzącego.' });
    var etap = g.gotowe.length + 1;
    if (m.typ === 'gotowe') {
      if (m.etap !== etap) return odp({ id: m.id, ok: false, powod: 'Tablica ma Waszą grupę na etapie ' + etap + '.' });
      g.gotowe.push(teraz());
      var link = Z.czystyLink(m.link);
      if (link) g.linki.push({ etap: m.etap, url: link, opis: String(m.opis || '').slice(0, 60) });
      var p = String(m.paczka || '').slice(0, 4000);
      if (p) g.paczki[m.etap] = p;
    } else if (m.typ === 'link') {
      var l = Z.czystyLink(m.link);
      if (!l) return odp({ id: m.id, ok: false, powod: 'To nie wygląda na link.' });
      g.linki.push({ etap: Math.min(5, Math.max(1, m.etap | 0)), url: l, opis: String(m.opis || '').slice(0, 60) });
    } else if (m.typ === 'cofnij') {
      if (!g.gotowe.length) return odp({ id: m.id, ok: false, powod: 'Nie ma czego cofnąć.' });
      var e = g.gotowe.length;
      g.gotowe.pop(); delete g.paczki[e];
    } else return;
    S.widziane[m.id] = 1;
    zapisz(); publikuj(); odp({ id: m.id, ok: true });
    if (m.typ === 'gotowe' && g.gotowe.length === 5) meta(m.g);
    rysuj();
  }

  // ---------- zegar etapu (wspólny dla sali) ----------
  function zostalo() {
    var z = S.zegar;
    if (!z.start) return z.czas;
    var minelo = (z.pauza || teraz()) - z.start;
    return z.czas - minelo;
  }
  function zegarStart() {
    var z = S.zegar;
    if (z.start && z.pauza) { z.start += teraz() - z.pauza; z.pauza = 0; }
    else if (!z.start) { z.start = teraz(); z.pauza = 0; }
    else { z.pauza = teraz(); }
    if (!S.start) S.start = teraz();
    zapisz(); publikuj(); rysuj();
  }
  function zegarReset() { S.zegar = { start: 0, pauza: 0, czas: 25 * 60000 }; zapisz(); publikuj(); rysuj(); }

  function meta(g) {
    var b = document.createElement('div');
    b.className = 'baner meta';
    b.innerHTML = '<div>Grupa ' + g + ' na mecie!</div>';
    document.body.appendChild(b);
    setTimeout(function () { b.remove(); }, 5000);
  }

  // ---------- widoki ----------
  function adres(pelny) {
    var u = location.origin + location.pathname.replace(/tablica\.html$/, '');
    if (pelny) { u += '?k=' + kod(); if (D.testowy) u += '&broker=' + encodeURIComponent(D.testowy); }
    return u;
  }
  function qr(t) { var q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }

  function rysujStart() {
    $('stopka').classList.add('ukryte');
    widok.innerHTML = '<div class="start"><h1>Sztafeta Claude</h1><p class="podtytul">Tablica postępu na żywo: 6 grup, 5 etapów. Grupy klikają „Etap gotowy” na telefonie i wklejają linki do wyników.</p>' +
      (S ? '<p><button class="przycisk granat" id="wznow">Wznów tablicę (kod ' + esc(kod()) + ')</button></p>' : '') +
      '<button class="przycisk" id="nowa">Otwórz nową tablicę</button>' +
      '<div class="ramka-info"><strong>Uwaga:</strong> tablica działa przez publiczny serwer, bez kont. Linki i paczki są widoczne dla każdego, kto zna kod. ' +
      'Wpisujemy tylko dane fikcyjne, nigdy dane osobowe.</div></div>';
    $('nowa').onclick = nowaGra;
    if (S) $('wznow').onclick = function () { polacz(S.b); };
  }

  function rysuj() {
    potwierdzKoniec = false;
    if (!S || !T) return rysujStart();
    $('stopka').classList.remove('ukryte');
    $('kod-naglowek').innerHTML = 'kod <span class="kod-maly">' + esc(kod()) + '</span>';
    $('btn-zegar').textContent = !S.zegar.start ? 'Start etapu (25 min)' : (S.zegar.pauza ? 'Wznów zegar' : 'Pauza');
    $('btn-zwrot').textContent = S.zwrot ? 'Ukryj zwrot akcji' : 'Zwrot akcji!';
    var h = S.zwrot ? '<div class="zwrot-pasek"><small>Zwrot akcji</small> ' + esc(ZWROT) + '</div>' : '';
    h += '<div class="tablica">';
    h += '<div class="tor-lista">';
    var kolejnosc = [1, 2, 3, 4, 5, 6];
    kolejnosc.forEach(function (g) {
      var G = S.grupy[g], n = G.gotowe.length;
      h += '<div class="tor"><div class="tor-nazwa"><strong>Grupa ' + g + '</strong><span>' + esc(Z.temat(g)) + '</span></div><div class="odcinki">';
      Z.ETAPY.forEach(function (e, i) {
        var stan = i < n ? 'zrobione' : (i === n && S.start ? 'teraz' : '');
        var styl = i < n ? 'background:' + e.kolor + ';color:' + e.tekst : '';
        h += '<div class="odcinek ' + stan + '" style="' + styl + '"><b>' + e.nr + '</b><span>' + esc(e.rola) + '</span>' +
          (i < n ? '<i>' + Z.mmss(G.gotowe[i] - (i ? G.gotowe[i - 1] : S.start)) + '</i>' : '') + '</div>';
      });
      h += '</div><div class="tor-meta">' + (n === 5 ? '🏁' : (n ? n + '/5' : '')) + '</div></div>';
    });
    h += '</div><aside class="bok">';
    var ms = zostalo();
    h += '<div class="zegar-etapu ' + (ms < 0 ? 'po-czasie' : '') + '"><div>Czas etapu</div><strong id="zegar">' + (ms < 0 ? '+' : '') + Z.mmss(Math.abs(ms)) + '</strong></div>';
    h += '<div class="qr-maly" id="qr-maly" title="Kliknij, aby powiększyć">' + qr(adres(true)) + '<span>' + esc(adres(false).replace(/^https?:\/\//, '')) + '<br>kod <b>' + esc(kod()) + '</b></span></div>';
    h += '<h3>Galeria wyników</h3><div class="galeria">';
    var wszystkie = [];
    for (var g = 1; g <= 6; g++) S.grupy[g].linki.forEach(function (l) { wszystkie.push([g, l]); });
    if (!wszystkie.length) h += '<p class="wskazowka">Tu pojawią się linki do stron, infografik i prezentacji.</p>';
    wszystkie.slice(-12).reverse().forEach(function (x) {
      var e = Z.ETAPY[x[1].etap - 1];
      h += '<a href="' + esc(x[1].url) + '" target="_blank" rel="noopener"><span class="znaczek" style="background:' + e.kolor + ';color:' + e.tekst + '">' + e.nr + '</span>' +
        'G' + x[0] + ': ' + esc(x[1].opis || e.rola) + '</a>';
    });
    h += '</div></aside></div>';
    if (qrDuzy) h += '<div class="qr-duzy" id="qr-duzy"><div class="karta">' + qr(adres(true)) + '<div class="kod-duzy">' + esc(kod()) + '</div><p>' + esc(adres(false).replace(/^https?:\/\//, '')) + '</p><p class="wskazowka">Kliknij, aby zamknąć</p></div></div>';
    widok.innerHTML = h;
    $('qr-maly').onclick = function () { qrDuzy = true; rysuj(); };
    if (qrDuzy) $('qr-duzy').onclick = function () { qrDuzy = false; rysuj(); };
  }

  setInterval(function () {
    var z = $('zegar');
    if (!z || !S) return;
    var ms = zostalo();
    z.textContent = (ms < 0 ? '+' : '') + Z.mmss(Math.abs(ms));
    z.parentNode.classList.toggle('po-czasie', ms < 0);
  }, 500);

  $('btn-zegar').onclick = zegarStart;
  $('btn-reset').onclick = function () { zegarReset(); };
  $('btn-zwrot').onclick = function () { S.zwrot = !S.zwrot; zapisz(); publikuj(); rysuj(); };
  $('btn-csv').onclick = function () {
    var w = [['grupa', 'temat', 'etap', 'czas_ukonczenia', 'link']];
    for (var g = 1; g <= 6; g++) {
      var G = S.grupy[g];
      G.gotowe.forEach(function (t, i) { w.push([g, Z.temat(g), i + 1, new Date(t).toLocaleTimeString('pl-PL'), '']); });
      G.linki.forEach(function (l) { w.push([g, Z.temat(g), l.etap, '', l.url]); });
    }
    var csv = '﻿' + w.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'sztafeta_wyniki.csv'; a.click();
  };
  $('btn-koniec').onclick = function () {
    if (!potwierdzKoniec) {
      potwierdzKoniec = true; this.textContent = 'Na pewno? Kliknij jeszcze raz';
      var b = this; setTimeout(function () { potwierdzKoniec = false; b.textContent = 'Zakończ tablicę'; }, 4000);
      return;
    }
    if (klient && T) klient.publish(T.stan, JSON.stringify({ sesja: S.sesja, zamknieta: true }), { qos: 1, retain: true });
    S = null; T = null; D.usun(KLUCZ); this.textContent = 'Zakończ tablicę'; rysujStart();
  };
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' && S && T) { e.preventDefault(); zegarStart(); }
  });

  rysujStart();
})();
