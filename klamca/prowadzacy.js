(function () {
  'use strict';
  var D = window.DASIE, K = window.KLAMCA, esc = D.esc;
  var KLUCZ = 'gcuw-klamca-prowadzacy';
  var USTAWIENIA = 'gcuw-klamca-ustawienia';
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var DR = K.DRUZYNY;

  var S = null, klient = null, T = null, potwierdzKoniec = false;
  var ust = D.czytaj(USTAWIENIA) || { n: 6, czas: 60, tryb: 'ai' };

  var ZARTY_OSZUKANI = [
    'Pewność siebie: 100%. Prawdziwość: 0%. Typowe AI.',
    'Brzmiało jak z Dziennika Ustaw, a jednak nie.',
    'AI kłamało z kamienną twarzą. Ono zawsze ma kamienną twarz.',
    'Gdyby to było pismo do mieszkańca, właśnie poszłoby z błędem.'
  ];
  var ZARTY_TRAFIENI = [
    'Detektywi na posterunku. Tym razem AI nie przeszło weryfikacji.',
    'Kłamstwo zdemaskowane! Inspektor danych byłby dumny.',
    'Ta sala czyta przepisy, nie ton głosu. Brawo.'
  ];

  function teraz() { return Date.now(); }
  function zapiszStan() { if (S) D.zapisz(KLUCZ, S); }
  function nazwa(t) { return DR[t] ? DR[t].nazwa : '?'; }
  function img(t, kl) { return DR[t] ? '<img class="' + (kl || 'maskotka') + '" src="' + DR[t].img + '" alt="">' : ''; }
  function plakietka(t, ok) { return '<span class="plakietka' + (ok ? ' ok' : '') + '">' + img(t, '') + esc(nazwa(t)) + '</span>'; }
  function odm(n, a, b, c) { return n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? b : c; }
  function losuj(a) { return a[Math.floor(Math.random() * a.length)]; }
  function tematy(kod) { var b = 'gcuw-klamca/v1/' + kod + '/'; return { stan: b + 'stan', od: b + 'od' }; }

  // ---------------- rundy i punkty ----------------
  function runda(r) { return S.rundy[r == null ? S.nr : r]; }
  function zdaniaRundy(r) {
    var R = runda(r);
    return R.gotowy != null ? K.GOTOWE[R.gotowy].zdania : (S.zdania[R.autor] || []);
  }
  function glosujace(r) {
    var a = [], R = runda(r);
    for (var t = 0; t < S.n; t++) a.push(t); // zgadują wszystkie drużyny, także autorzy
    return a;
  }
  function punktyRundy(r) {
    var R = runda(r), F = S.falsz[r] || [], g = S.glosy[r] || {}, p = {};
    if (!F.length) return p;
    glosujace(r).forEach(function (t) {
      if (g[t] == null) return;
      if (F.indexOf(g[t]) >= 0) p[t] = (p[t] || 0) + 2;
    });
    return p;
  }
  function suma(doRundy) {
    var s = [], ost = doRundy == null ? S.rundy.length - 1 : doRundy;
    for (var t = 0; t < S.n; t++) s.push({ t: t, pkt: 0, traf: 0, oszukani: 0 });
    for (var r = 0; r <= ost && r < S.rundy.length; r++) {
      if (!S.odkryte[r]) continue;
      var p = punktyRundy(r), R = runda(r), F = S.falsz[r] || [], g = S.glosy[r] || {};
      Object.keys(p).forEach(function (t) { s[t].pkt += p[t]; });
      glosujace(r).forEach(function (t) {
        if (g[t] == null || !F.length) return;
        if (F.indexOf(g[t]) >= 0) s[t].traf++; else if (R.autor >= 0 && t !== R.autor) s[R.autor].oszukani++;
      });
    }
    return s;
  }
  function ranking() {
    var s = suma().slice().sort(function (a, b) { return b.pkt - a.pkt || a.t - b.t; });
    s.forEach(function (x, i) { x.miejsce = i > 0 && x.pkt === s[i - 1].pkt ? s[i - 1].miejsce : i + 1; });
    return s;
  }

  // ---------------- połączenie ----------------
  function ustawStatus(tekst, klasa) { var s = $('status'); s.classList.remove('ukryte'); s.textContent = tekst; s.className = 'status ' + (klasa || ''); }
  function polacz(gotowe) {
    ustawStatus('Łączenie…');
    var k = D.polaczWszystkie(), byl = false;
    function st() { var n = k.ile(); if (n) ustawStatus('Połączono (' + n + ' z ' + k.ileWszystkich + ' serwerów)', 'ok'); else ustawStatus('Brak połączenia, ponawiam…', 'zle'); }
    k.on('connect', function () {
      st();
      if (!byl) { byl = true; klient = k; k.subscribe(T.od, { qos: 1 }); gotowe(); }
      publikuj();
    });
    k.on('zmiana', st);
    k.on('offline', st);
    k.on('message', odbierz);
    setTimeout(function () {
      if (byl) return;
      k.end(true);
      ustawStatus('Brak połączenia z serwerem', 'zle');
      widok.innerHTML = '<div class="start"><h1>Nie udało się połączyć</h1><p class="podtytul">Żaden z darmowych serwerów gry nie odpowiada. ' +
        'Najczęściej sieć w budynku blokuje takie połączenia. Proszę udostępnić internet z telefonu i odświeżyć stronę. ' +
        'Awaryjnie: gramy jak w prezentacji, na głos, bez telefonów.</p><button class="przycisk" onclick="location.reload()">Spróbuj ponownie</button></div>';
    }, 15000);
  }

  function publikuj() {
    if (!klient || !S) return;
    var m = { sesja: S.sesja, faza: S.faza, n: S.n, tryb: S.tryb, ack: S.ack, wyslane: Object.keys(S.zdania).map(Number) };
    if (S.faza === 'runda' || S.faza === 'odkrycie') {
      var R = runda();
      m.nr = S.nr; m.liczba = S.rundy.length; m.autor = R.autor; m.zdania = zdaniaRundy();
      m.otwarte = S.faza === 'runda' && S.otwarte;
      if (m.otwarte) m.zostalo = Math.max(0, Math.round((S.koniecCzasu - teraz()) / 1000));
      m.glosy = S.glosy[S.nr] || {};
      m.rozwOk = !!(S.rozw[S.nr] && S.rozw[S.nr].length);
    }
    if (S.faza === 'odkrycie') { m.falsz = falszPokazany() ? (S.falsz[S.nr] || []) : []; m.pr = punktyRundy(S.nr); }
    if (S.faza === 'odkrycie' || S.faza === 'koniec') m.suma = suma().map(function (x) { return x.pkt; });
    klient.publish(T.stan, JSON.stringify(m), { qos: 1, retain: true });
  }

  function odbierz(temat, buf) {
    if (!S || temat !== T.od) return;
    var m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
    if (!m || m.sesja !== S.sesja || typeof m.pid !== 'string' || m.pid.length > 40) return;
    var t = m.t;
    if (typeof t !== 'number' || t < 0 || t >= S.n) return;
    var zmiana = false;
    if (S.telefony[m.pid] !== t) { S.telefony[m.pid] = t; zmiana = true; }
    if (m.typ === 'zdania' && Array.isArray(m.zd) && S.faza === 'zbieranie') {
      var zd = m.zd.slice(0, 5).map(function (z) { return String(z || '').trim().slice(0, 400); }).filter(Boolean);
      if (zd.length >= 3) { S.zdania[t] = zd; zmiana = true; }
    } else if (m.typ === 'glos' && S.faza === 'runda' && S.otwarte && m.nr === S.nr) {
      if (typeof m.v === 'number' && m.v >= 0 && m.v < zdaniaRundy().length) { (S.glosy[S.nr] = S.glosy[S.nr] || {})[t] = m.v; zmiana = true; }
    } else if (m.typ === 'rozw' && m.nr === S.nr && t === runda().autor && (S.faza === 'runda' || S.faza === 'odkrycie') && Array.isArray(m.v)) {
      var v = m.v.filter(function (x) { return typeof x === 'number' && x >= 0 && x < zdaniaRundy().length; }).slice(0, 2);
      S.rozw[S.nr] = v;
      if (S.faza === 'odkrycie' && !S.recznie[S.nr]) S.falsz[S.nr] = v.slice();
      zmiana = true;
    }
    if (typeof m.mid === 'string') S.ack[m.pid] = m.mid;
    zapiszStan(); publikuj();
    if (zmiana) odswiez();
  }

  // ---------------- przebieg gry ----------------
  function nowaGra() {
    var kod = String(Math.floor(10000 + Math.random() * 90000));
    S = { sesja: D.losowyId(), kod: kod, n: ust.n, czas: ust.czas, tryb: ust.tryb, faza: 'zbieranie',
      zdania: {}, rundy: [], nr: 0, otwarte: false, koniecCzasu: 0, glosy: [], rozw: [], falsz: [], recznie: [], odkryte: [],
      ack: {}, telefony: {}, zapas: [] };
    start();
  }
  function start() {
    T = tematy(S.kod);
    $('dolacz-info').textContent = 'Kod gry: ' + S.kod;
    $('dolacz-info').classList.remove('ukryte');
    zapiszStan();
    polacz(function () { rysuj(); });
    rysuj();
  }
  function wolnyZapas() {
    for (var i = 0; i < K.GOTOWE.length; i++) if (S.zapas.indexOf(i) < 0) return i;
    return -1;
  }
  function dodajZapas() {
    var i = wolnyZapas(); if (i < 0) return false;
    S.zapas.push(i); S.rundy.push({ autor: -1, gotowy: i }); return true;
  }
  function zacznijZgadywanie() {
    var rundy = [];
    if (S.tryb === 'ai') for (var t = 0; t < S.n; t++) if (S.zdania[t]) rundy.push({ autor: t, gotowy: null });
    var zapas = S.rundy.filter(function (R) { return R.gotowy != null; });
    S.rundy = rundy.concat(zapas);
    if (S.tryb !== 'ai' && !S.rundy.length) for (var i = 0; i < Math.max(3, S.n); i++) dodajZapas();
    if (!S.rundy.length) return;
    S.nr = -1; nastepnaRunda();
  }
  function nastepnaRunda() {
    S.nr++;
    S.faza = 'runda'; S.otwarte = true; S.koniecCzasu = teraz() + S.czas * 1000;
    S.glosy[S.nr] = S.glosy[S.nr] || {};
    var R = runda();
    if (R.gotowy != null) S.rozw[S.nr] = [K.GOTOWE[R.gotowy].falsz];
    zapiszStan(); publikuj(); rysuj();
  }
  function odkryj() {
    S.faza = 'odkrycie'; S.otwarte = false;
    if (!S.recznie[S.nr]) S.falsz[S.nr] = (S.rozw[S.nr] || []).slice();
    S.odkryte[S.nr] = true;
    S.pokazane = S.pokazane || []; S.pokazane[S.nr] = []; sedzia = false;
    S.zart = null;
    zapiszStan(); publikuj(); rysuj();
  }
  var sedzia = false; // tryb sędziego: klik zmienia, które zdanie jest fałszywe
  function pokazane() { S.pokazane = S.pokazane || []; return S.pokazane[S.nr] = S.pokazane[S.nr] || []; }
  function wszystkiePokazane() { return pokazane().length >= zdaniaRundy().length; }
  function falszPokazany() { var F = S.falsz[S.nr] || [], P = pokazane(); return F.length > 0 && (F.some(function (i) { return P.indexOf(i) >= 0; }) || wszystkiePokazane()); }
  function pokaz(i) { var P = pokazane(); if (P.indexOf(i) < 0) P.push(i); zapiszStan(); publikuj(); rysuj(); }
  function pokazWszystkie() { var P = pokazane(); zdaniaRundy().forEach(function (z, i) { if (P.indexOf(i) < 0) P.push(i); }); zapiszStan(); publikuj(); rysuj(); }
  function przelaczFalsz(i) {
    if (S.faza !== 'odkrycie') return;
    var F = S.falsz[S.nr] = (S.falsz[S.nr] || []).slice();
    var j = F.indexOf(i);
    if (j >= 0) F.splice(j, 1); else F.push(i);
    S.recznie[S.nr] = true; S.zart = null;
    zapiszStan(); publikuj(); rysuj();
  }
  function zamknijGlosowanie() { S.otwarte = false; zapiszStan(); publikuj(); rysuj(); }
  function koniec() { S.faza = 'koniec'; zapiszStan(); publikuj(); rysuj(); }

  function dalej() {
    if (!S) return;
    if (S.faza === 'zbieranie') zacznijZgadywanie();
    else if (S.faza === 'runda') { if (S.otwarte && runda().autor >= 0) zamknijGlosowanie(); else odkryj(); }
    else if (S.faza === 'odkrycie') { if (!wszystkiePokazane() && (S.falsz[S.nr] || []).length) pokazWszystkie(); else if (S.nr < S.rundy.length - 1) nastepnaRunda(); else koniec(); }
  }

  function zakoncz() {
    if (!potwierdzKoniec) { potwierdzKoniec = true; $('btn-koniec').textContent = 'Na pewno? Kliknij ponownie'; return; }
    potwierdzKoniec = false; $('btn-koniec').textContent = 'Zakończ grę';
    if (klient) { try { klient.publish(T.stan, JSON.stringify({ sesja: S.sesja, faza: 'zamknieta' }), { qos: 1, retain: true }); } catch (e) {} }
    var k = klient; setTimeout(function () { if (k) k.end(true); }, 800);
    klient = null; S = null; D.usun(KLUCZ);
    $('dolacz-info').classList.add('ukryte'); $('status').classList.add('ukryte');
    rysuj();
  }

  // ---------------- widoki ----------------
  function adresGry(pelny) {
    var u = location.origin + location.pathname.replace(/prowadzacy\.html$/, '');
    if (pelny) { u += '?k=' + S.kod; if (D.testowy) u += '&broker=' + encodeURIComponent(D.testowy); }
    return u;
  }
  function qrSvg(tekst) { var q = qrcode(0, 'M'); q.addData(tekst); q.make(); return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }

  function rysujStart() {
    var zapis = D.czytaj(KLUCZ);
    var h = '<div class="start"><h1>Gra w kłamcę</h1>' +
      '<p class="podtytul">AI pisze pięć zdań, jedno z nich kłamie. Drużyny wklejają zdania telefonem, rzutnik pokazuje je po kolei, a reszta sali zgaduje, które zdanie to fałsz. ' +
      'Bez logowania i bez konta Claude: wystarczy dowolne narzędzie AI i telefon z aparatem.</p>';
    if (zapis && zapis.faza !== 'koniec') h += '<p><button class="przycisk" id="wznow">Wznów przerwaną grę (kod ' + esc(zapis.kod) + ')</button></p>';
    h += '<div class="etykieta">Liczba drużyn</div><div class="opcje" id="o-n">';
    for (var n = 3; n <= 6; n++) h += '<button class="opcja' + (ust.n === n ? ' wybrana' : '') + '" data-v="' + n + '">' + n + '</button>';
    h += '</div><div class="etykieta">Czas na zgadywanie w rundzie</div><div class="opcje" id="o-czas">';
    [30, 60, 90].forEach(function (c) { h += '<button class="opcja' + (ust.czas === c ? ' wybrana' : '') + '" data-v="' + c + '">' + c + ' s</button>'; });
    h += '</div><div class="etykieta">Skąd zdania</div><div class="opcje" id="o-tryb">' +
      '<button class="opcja' + (ust.tryb === 'ai' ? ' wybrana' : '') + '" data-v="ai">Z AI drużyn<small>każda drużyna wkleja zdania ze swojego narzędzia</small></button>' +
      '<button class="opcja' + (ust.tryb === 'gotowe' ? ' wybrana' : '') + '" data-v="gotowe">Gotowe zestawy<small>6 przygotowanych zestawów o RODO, gdy brak czasu albo AI</small></button></div>' +
      '<div class="zasady"><b>Punkty</b> (do przepisania na tablicę drużyn): <b>+2</b> za trafienie kłamstwa. Zgadują wszystkie drużyny, także autorzy zdań: ' +
      'AI ukryło fałsz również przed nimi, więc ROZWIĄZANIE wpisują dopiero po końcu zgadywania. Gdy AI pomyli własną zagadkę, rozstrzyga prowadzący na podstawie materiałów (przycisk „Sędzia”).</div>' +
      '<button class="przycisk" id="otworz">Otwórz grę ▶</button></div>';
    widok.innerHTML = h;
    [['o-n', 'n', Number], ['o-czas', 'czas', Number], ['o-tryb', 'tryb', String]].forEach(function (x) {
      $(x[0]).onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        ust[x[1]] = x[2](b.getAttribute('data-v')); D.zapisz(USTAWIENIA, ust); rysujStart();
      };
    });
    $('otworz').onclick = nowaGra;
    if ($('wznow')) $('wznow').onclick = function () { S = zapis; S.ack = S.ack || {}; start(); };
  }

  function telefonyDruzyny(t) { var c = 0; for (var p in S.telefony) if (S.telefony[p] === t) c++; return c; }

  function rysujZbieranie() {
    var ai = S.tryb === 'ai', ile = Object.keys(S.zdania).length;
    var zap = S.rundy.filter(function (R) { return R.gotowy != null; }).length;
    var h = '<div class="zbior"><div>';
    if (ai) {
      h += '<div class="etykieta">Krok 1 · Proszę wpisać do swojego narzędzia AI</div><div class="polecenie">' + esc(K.POLECENIE) + '</div>' +
        '<div class="zasady"><ol><li>Jeden telefon na drużynę skanuje kod i wybiera drużynę.</li>' +
        '<li>Proszę wkleić odpowiedź AI do telefonu i kliknąć „Wyślij na ekran”.</li>' +
        '<li>Ćśś: słowo ROZWIĄZANIE wpisujemy dopiero w swojej rundzie.</li>' +
        '<li>Wszystkie drużyny, także autorzy, mają ' + S.czas + ' s, żeby wskazać fałsz (+2 pkt za trafienie). Wolno zajrzeć do materiałów, rozdz. 4.</li></ol></div>';
    } else {
      h += '<div class="etykieta">Gotowe zestawy</div><div class="polecenie">Zagramy na ' + Math.max(3, S.n) + ' gotowych zestawach o RODO. ' +
        'Każda drużyna wskazuje telefonem zdanie, które kłamie.</div>' +
        '<div class="zasady">Proszę zeskanować kod i wybrać swoją drużynę. Jeden telefon na drużynę wystarczy.</div>';
    }
    h += '<div class="kafle">';
    for (var t = 0; t < S.n; t++) {
      var tel = telefonyDruzyny(t), got = !!S.zdania[t];
      var stan = ai ? (got ? 'zdania wysłane ✓' : (tel ? 'telefon jest, czekamy na zdania' : 'czekamy na telefon')) : (tel ? 'gotowa ✓' : 'czekamy na telefon');
      h += '<div class="kafel' + ((ai ? got : tel) ? ' gotowa' : '') + '">' + img(t, '') + '<div>' + esc(nazwa(t)) + '<span class="stan">' + stan + '</span></div></div>';
    }
    h += '</div>';
    if (ai) h += '<p class="wskazowka" style="margin-top:14px">Zdania wysłało: ' + ile + ' z ' + S.n + ' drużyn.' + (zap ? ' Rundy zapasowe z gotowych zestawów: ' + zap + '.' : '') + '</p>';
    h += '</div><div class="qr">' + qrSvg(adresGry(true)) + '<div class="kod">' + esc(S.kod) + '</div><div class="adres">' + esc(adresGry(false)) + '</div></div></div>';
    widok.innerHTML = h;
    var g = $('btn-glowny'), d = $('btn-drugi');
    g.textContent = 'Zaczynamy zgadywanie ▶';
    g.disabled = ai && ile + zap < 1;
    if (ai) {
      d.classList.remove('ukryte'); d.textContent = '+ runda z gotowego zestawu';
      d.disabled = wolnyZapas() < 0;
      d.onclick = function () { dodajZapas(); zapiszStan(); rysuj(); };
    }
  }

  function zegar() {
    var z = Math.max(0, Math.ceil((S.koniecCzasu - teraz()) / 1000));
    return '<span class="zegar' + (z <= 10 ? ' malo' : '') + '" id="zegar">' + (S.otwarte ? z : '0') + '</span>';
  }

  function rysujRunde() {
    var R = runda(), zd = zdaniaRundy(), odk = S.faza === 'odkrycie';
    var F = S.falsz[S.nr] || [], g = S.glosy[S.nr] || {};
    var tytul = R.autor >= 0 ? 'Zdania drużyny ' + esc(nazwa(R.autor)) : 'Gotowy zestaw nr ' + (R.gotowy + 1);
    var h = '<div class="runda-nag">' + (R.autor >= 0 ? img(R.autor, '') : '') + '<div><div class="male">Runda ' + (S.nr + 1) + ' z ' + S.rundy.length + '</div><h2>' + tytul + '</h2></div>' +
      (odk ? '' : zegar()) + '</div>';
    var trybSedzia = odk && (sedzia || !F.length), P = odk ? pokazane() : [];
    h += '<div class="zdania' + (odk ? ' odkryte' + (trybSedzia ? ' sedzia' : ' klik') : '') + '" id="zdania">';
    zd.forEach(function (z, i) {
      var kto = '', kl = '';
      if (odk) Object.keys(g).forEach(function (t) { if (g[t] === i) kto += img(+t, ''); });
      if (odk && (P.indexOf(i) >= 0 || trybSedzia)) kl = F.indexOf(i) >= 0 ? ' falsz' : (trybSedzia ? '' : ' prawda');
      h += '<div class="zdanie' + kl + '" data-i="' + i + '"><span class="nr">' + (i + 1) + '</span><div class="tresc">' + esc(z) + '</div>' +
        (kto ? '<div class="kto">' + kto + '</div>' : '') + '<span class="pieczatka">KŁAMSTWO</span><span class="pieczatka zielona">PRAWDA</span></div>';
    });
    h += '</div>';
    if (!odk) {
      h += '<div class="pasek"><span class="wskazowka">Głosy:</span>';
      glosujace().forEach(function (t) { h += plakietka(t, g[t] != null); });
      if (R.autor >= 0) h += '<span class="wskazowka" style="margin-left:14px">Autorzy:</span>' + plakietka(R.autor, S.rozw[S.nr] && S.rozw[S.nr].length) +
        '<span class="wskazowka">' + (S.rozw[S.nr] && S.rozw[S.nr].length ? 'rozwiązanie zaznaczone' : (S.otwarte ? 'też zgadują; ROZWIĄZANIE wpisują po końcu czasu' : 'teraz wpisują do AI: ROZWIĄZANIE i zaznaczają je w telefonie')) + '</span>';
      h += '</div>';
      if (!S.otwarte) h += '<div class="komunikat">Koniec zgadywania!' + (R.autor >= 0 ? ' Drużyna ' + esc(nazwa(R.autor)) + ' wpisuje teraz do AI: ROZWIĄZANIE.' : ' Za chwilę prawda wyjdzie na jaw.') + '</div>';
    } else {
      var p = punktyRundy(S.nr), traf = 0, glosow = 0;
      glosujace().forEach(function (t) { if (g[t] != null) { glosow++; if (F.indexOf(g[t]) >= 0) traf++; } });
      if (!F.length) {
        h += '<div class="komunikat zolty">Autorzy nie zaznaczyli rozwiązania. Proszę kliknąć zdanie, które jest fałszywe. Rozstrzygają materiały, nie AI.</div>';
      } else if (sedzia) {
        h += '<div class="komunikat zolty">Tryb sędziego: kliknięcie zdania zaznacza je jako kłamstwo albo zdejmuje zaznaczenie. Rozstrzygają materiały, nie AI.</div>';
      } else if (!falszPokazany()) {
        h += '<div class="komunikat">Proszę klikać zdania po kolei: prawda czy kłamstwo? Albo „Pokaż wszystkie”.</div>';
      } else {
        if (!S.zart) S.zart = glosow && traf === glosow ? losuj(ZARTY_TRAFIENI) : losuj(ZARTY_OSZUKANI);
        var opis = glosow ? 'Kłamstwo wskazało ' + traf + ' z ' + glosow + ' ' + (glosow === 1 ? 'drużyny' : 'drużyn') + '. ' : '';
        if (F.length > 1) opis += 'AI przemyciło więcej niż jeden fałsz: każdy z nich się liczy. ';
        h += '<div class="komunikat">' + opis + esc(S.zart) + '</div>';
        var pk = Object.keys(p);
        if (pk.length) { h += '<div class="punktyR">'; pk.forEach(function (t) { h += '<span class="plakietka">' + img(+t, '') + esc(nazwa(+t)) + ' <b>+' + p[t] + '</b></span>'; }); h += '</div>'; }
        if (R.gotowy != null) h += '<div class="wyjasnienie"><b>Jak jest naprawdę:</b> ' + esc(K.GOTOWE[R.gotowy].wyjasnienie) + '</div>';
        else h += '<div class="wyjasnienie"><b>Sprawdzamy u źródła:</b> czy pozostałe zdania na pewno są prawdziwe? Gdy AI pomyliło własną zagadkę: przycisk „Sędzia: zmień rozstrzygnięcie”.</div>';
      }
    }
    widok.innerHTML = h;
    if (odk) $('zdania').onclick = function (e) {
      var z = e.target.closest('.zdanie'); if (!z) return;
      var i = +z.getAttribute('data-i');
      if (!F.length) { przelaczFalsz(i); pokazWszystkie(); } // autorzy nie zaznaczyli: prowadzący wskazuje fałsz
      else if (trybSedzia) przelaczFalsz(i); else pokaz(i);
    };
    var gl = $('btn-glowny');
    if (!odk) gl.textContent = S.otwarte ? 'Koniec zgadywania ▶' : 'Odkryj kłamstwo ▶';
    else gl.textContent = !wszystkiePokazane() && F.length && !sedzia ? 'Pokaż wszystkie ▶' : (S.nr < S.rundy.length - 1 ? 'Następna runda ▶' : 'Wyniki końcowe ▶');
    if (odk && F.length) {
      var ds = $('btn-drugi'); ds.classList.remove('ukryte');
      ds.textContent = sedzia ? 'Gotowe, zamknij tryb sędziego' : 'Sędzia: zmień rozstrzygnięcie';
      ds.onclick = function () { sedzia = !sedzia; if (!sedzia) pokazWszystkie(); else rysuj(); };
    }
    if (!odk && S.otwarte) {
      var d = $('btn-drugi'); d.classList.remove('ukryte'); d.textContent = '+30 s';
      d.onclick = function () { S.koniecCzasu += 30000; zapiszStan(); publikuj(); };
    }
  }

  function rysujKoniec() {
    var rk = ranking(), s = suma();
    var h = '<div class="ranking"><h1>Wyniki gry w kłamcę</h1>';
    var kl = s.slice().sort(function (a, b) { return b.oszukani - a.oszukani; })[0];
    var de = s.slice().sort(function (a, b) { return b.traf - a.traf; })[0];
    h += '<div class="nagrody">';
    if (de && de.traf) h += '<div class="nagroda">' + img(de.t, '') + '<div><b>Detektywi dnia</b>' + esc(nazwa(de.t)) + ': ' + de.traf + ' ' + odm(de.traf, 'zdemaskowane kłamstwo', 'zdemaskowane kłamstwa', 'zdemaskowanych kłamstw') + '</div></div>';
    if (kl && kl.oszukani) h += '<div class="nagroda">' + img(kl.t, '') + '<div><b>Mistrzowie kamiennej twarzy</b>' + esc(nazwa(kl.t)) + ': ich AI nabrało ' + kl.oszukani + ' ' + odm(kl.oszukani, 'drużynę', 'drużyny', 'drużyn') + '</div></div>';
    h += '</div>';
    rk.forEach(function (x) {
      h += '<div class="rz"><span class="miejsce">' + x.miejsce + '.</span>' + img(x.t, '') + '<span>' + esc(nazwa(x.t)) +
        '<span class="opis">trafione: ' + x.traf + ' · nabrane drużyny: ' + x.oszukani + '</span></span><span class="pkt">' + x.pkt + ' pkt</span></div>';
    });
    h += '<p class="moral"><span>Fałsz z AI brzmi tak samo pewnie jak prawda.</span><br><span>Sprawdzamy u źródła, nie po tonie.</span></p>' +
      '<p class="wskazowka" style="text-align:center" id="kop-info">Kliknij „Kopiuj wyniki na tablicę”, a potem wciśnij Ctrl+V na tablicy drużyn.</p></div>';
    widok.innerHTML = h;
    var g = $('btn-glowny'); g.textContent = S.skopiowane ? 'Skopiowano ✓ · Ctrl+V na tablicy (kopiuj znów)' : 'Kopiuj wyniki na tablicę'; g.onclick = kopiujNaTablice;
    var d = $('btn-drugi'); d.classList.remove('ukryte'); d.textContent = 'Nowa gra'; d.onclick = function () { potwierdzKoniec = true; zakoncz(); };
  }

  // Wyniki na tablicę drużyn Gdańsk (artefakt Claude): tekst do wklejenia Ctrl+V.
  function kopiujNaTablice() {
    var pkt = suma().map(function (x) { return x.pkt; });
    var t = 'GCUW-WYNIKI ' + JSON.stringify({ wpisy: [{ za: 'Gra w kłamcę', pkt: pkt }] });
    function awaryjnie() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok; }
    var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(function () { return true; }, awaryjnie) : Promise.resolve(awaryjnie());
    p.then(function (ok) { S.skopiowane = !!ok; zapiszStan(); rysuj(); if (!ok && $('kop-info')) $('kop-info').textContent = 'Nie udało się skopiować. Proszę kliknąć jeszcze raz.'; });
  }

  function rysuj() {
    $('stopka').classList.toggle('ukryte', !S);
    var d = $('btn-drugi'); d.classList.add('ukryte'); d.disabled = false; d.onclick = null;
    var g = $('btn-glowny'); g.disabled = false; g.onclick = dalej;
    if (!S) return rysujStart();
    if (S.faza === 'zbieranie') rysujZbieranie();
    else if (S.faza === 'runda' || S.faza === 'odkrycie') rysujRunde();
    else rysujKoniec();
  }
  var oczekuje = false;
  function odswiez() {
    // nie przerysowuj w trakcie pisania i nie częściej niż co 200 ms
    if (oczekuje) return; oczekuje = true;
    setTimeout(function () { oczekuje = false; if (S) rysuj(); }, 200);
  }

  setInterval(function () {
    if (!S || S.faza !== 'runda') return;
    if (S.otwarte && teraz() >= S.koniecCzasu) { S.otwarte = false; zapiszStan(); publikuj(); rysuj(); return; }
    var z = $('zegar');
    if (z && S.otwarte) { var s = Math.max(0, Math.ceil((S.koniecCzasu - teraz()) / 1000)); z.textContent = s; z.classList.toggle('malo', s <= 10); }
  }, 250);
  setInterval(function () { if (S && S.faza === 'runda' && S.otwarte) publikuj(); }, 5000); // zegar w telefonach

  $('btn-koniec').onclick = zakoncz;
  function pelny() { if (!document.fullscreenElement) { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); } else document.exitFullscreen(); }
  $('btn-pelny').onclick = pelny;
  document.addEventListener('keydown', function (e) {
    if (!S || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (S.faza !== 'koniec') dalej(); }
    else if (e.key === 'f' || e.key === 'F') pelny();
  });
  rysuj();
})();
