// Telefon uczestnika: wybór pytania i krótki wpis na tablicę burzy mózgów. Bez logowania.
// Każdy wpis to wiadomość „retained” na publicznych serwerach MQTT (wysyłana na wszystkie naraz).
// Wpis czeka w telefonie, dopóki rzutnik nie potwierdzi, że go ma; do tego czasu telefon ponawia wysyłkę.
(function () {
  'use strict';
  var D = window.DASIE, B = window.BURZA, esc = D.esc;
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var kod = (new URLSearchParams(location.search).get('k') || '').replace(/\D/g, '');
  var KLUCZ = 'gcuw-burza-telefon';
  var U = null, klient = null, T = null, stan = null, wybrane = 0, ileWpisow = {}, ponow = null;

  function zapisz() { D.zapisz(KLUCZ, U); }
  function status(t, k) { var s = $('status'); s.textContent = t; s.className = 'status ' + (k || ''); }

  function ekranKodu(blad) {
    status('', 'ukryte');
    widok.innerHTML = '<div class="karta"><h1>Burza mózgów</h1><p>Proszę wpisać kod z ekranu prowadzącego (6 cyfr).</p>' +
      '<input id="kod" inputmode="numeric" maxlength="6" placeholder="np. 577475" autocomplete="off">' +
      (blad ? '<p class="komunikat zle">Nie znamy takiego kodu. Proszę sprawdzić cyfry na ekranie.</p>' : '') +
      '<button class="btn" id="dalej">Dalej</button></div>';
    $('dalej').onclick = function () {
      var k = $('kod').value.replace(/\D/g, '');
      if (!B.sesja(k)) return ekranKodu(true);
      kod = k; history.replaceState(null, '', '?k=' + kod + (D.testowy ? '&broker=' + encodeURIComponent(D.testowy) : '')); start();
    };
  }

  function start() {
    var s = B.sesja(kod);
    $('dzien').textContent = s.krotko; $('dzien').classList.remove('ukryte');
    U = D.czytaj(KLUCZ);
    if (!U || U.kod !== kod) { U = { kod: kod, pid: D.losowyId(), ep: null, moje: {} }; zapisz(); }
    T = B.tematy(kod);
    rysuj();
    status('Łączenie…');
    klient = D.polaczWszystkie();
    klient.on('connect', function (n) {
      status('Połączono', 'ok');
      klient.subscribe([T.stan, T.wpisy, T.ok(U.pid)], { qos: 1 });
      setTimeout(wyslijZalegle, 1200);
    });
    klient.on('offline', function () { status('Brak internetu, ponawiam…', 'zle'); });
    klient.on('message', odbierz);
    ponow = setInterval(wyslijZalegle, 8000);
  }

  function odbierz(temat, bufor) {
    var cz = temat.split('/'), txt = bufor.toString(), m = null;
    try { m = txt ? JSON.parse(txt) : null; } catch (e) { m = null; }
    if (temat === T.stan) {
      if (!m) return;
      // nowa epoka = prowadzący wyczyścił tablicę: stare wpisy z telefonu znikają
      if (U.ep !== null && m.ep !== U.ep) { U.moje = {}; }
      U.ep = m.ep || 0; zapisz();
      stan = m; rysuj();
    } else if (cz[3] === 'wpis') {
      var id = cz[4];
      if (!txt) { delete ileWpisow[id]; } else { ileWpisow[id] = 1; }
      var w = U.moje[id];
      if (w && txt && w.s < 1) { w.s = 1; zapisz(); planuj(); }
      planuj();
    } else if (cz[3] === 'ok' && cz[4] === U.pid && Array.isArray(m)) {
      var zm = false;
      m.forEach(function (id) { var w = U.moje[id]; if (w && w.s < 2) { w.s = 2; zm = true; } });
      if (zm) { zapisz(); planuj(); }
    }
  }
  var rt = null;
  function planuj() { clearTimeout(rt); rt = setTimeout(mojeWpisy, 120); }

  function otwarte() {
    var o = stan && Array.isArray(stan.otwarte) ? stan.otwarte : B.PYTANIA.map(function (p) { return p.id; });
    return B.PYTANIA.filter(function (p) { return o.indexOf(p.id) >= 0; });
  }

  function rysuj() {
    if (stan && stan.zamknieta) {
      widok.innerHTML = '<div class="karta srodek"><h1>Tablica zamknięta</h1><p>Dziękujemy za wszystkie wpisy! Proszę spojrzeć na ekran prowadzącego.</p></div><div id="moje"></div>';
      return mojeWpisy();
    }
    var lista = otwarte();
    if (!lista.length) {
      widok.innerHTML = '<div class="karta srodek"><h1>Chwila przerwy</h1><p>Prowadzący zaraz otworzy kolejne pytanie. Ta strona odświeży się sama.</p></div><div id="moje"></div>';
      return mojeWpisy();
    }
    if (!lista.some(function (p) { return p.id === wybrane; })) wybrane = lista.length === 1 ? lista[0].id : 0;
    var stary = $('t') ? $('t').value : '';
    widok.innerHTML = '<div class="karta"><h1>' + (lista.length === 1 ? esc(lista[0].t) : 'Proszę wybrać pytanie') + '</h1>' +
      (lista.length > 1 ? '<div class="pyt-wybor">' + lista.map(function (p) {
        return '<button type="button" data-p="' + p.id + '" style="--k:' + p.k + '" class="' + (p.id === wybrane ? 'on' : '') + '"><span class="ik">' + p.ik + '</span>' + esc(p.t) + '</button>';
      }).join('') + '</div>' : '') +
      '<label for="t" class="pole">Odpowiedź <small>(krótko, jak na karteczce)</small></label>' +
      '<textarea id="t" maxlength="' + B.MAX + '" rows="3" placeholder="np. odpisywanie na podobne maile"></textarea>' +
      '<div class="pod-polem"><span class="wskazowka">Bez nazwisk i danych ze spraw. Wpisy są anonimowe.</span><span id="licz" class="wskazowka">0/' + B.MAX + '</span></div>' +
      '<button class="btn" id="wyslij">Wyślij na tablicę</button><p id="komunikat" class="komunikat"></p>' +
      '<p class="wskazowka">Można wysłać kilka odpowiedzi, każdą osobno.</p></div><div id="moje"></div>';
    $('t').value = stary; licz();
    $('t').oninput = licz;
    Array.prototype.forEach.call(widok.querySelectorAll('[data-p]'), function (b) {
      b.onclick = function () { wybrane = +b.dataset.p; Array.prototype.forEach.call(widok.querySelectorAll('[data-p]'), function (x) { x.classList.toggle('on', x === b); }); $('t').focus(); };
    });
    $('wyslij').onclick = wyslij;
    mojeWpisy();
  }
  function licz() { $('licz').textContent = $('t').value.length + '/' + B.MAX; }
  function komunikat(t, k) { var e = $('komunikat'); if (e) { e.textContent = t; e.className = 'komunikat ' + (k || ''); } }

  function wyslij() {
    var t = $('t').value.replace(/\s+/g, ' ').trim();
    if (!wybrane) return komunikat('Proszę najpierw wybrać pytanie.', 'zle');
    if (t.length < 2) { $('t').focus(); return komunikat('Proszę wpisać odpowiedź.', 'zle'); }
    var id = D.losowyId();
    U.moje[id] = { p: wybrane, t: t, czas: Date.now(), s: 0 }; zapisz();
    $('t').value = ''; licz();
    wyslijJeden(id);
    komunikat(klient && klient.connected ? 'Wysłane! Można dopisać kolejną odpowiedź.' : 'Zapisane w telefonie. Wyślemy, gdy wróci internet.', klient && klient.connected ? 'ok' : '');
    mojeWpisy();
  }
  function wyslijJeden(id) {
    var w = U.moje[id];
    if (!w || !klient || !klient.connected) return;
    klient.publish(T.wpis(id), JSON.stringify({ p: w.p, t: w.t, a: U.pid, czas: w.czas }), { qos: 1, retain: true });
  }
  // ponawia wpisy, których rzutnik jeszcze nie potwierdził (darmowy serwer mógł coś zgubić)
  function wyslijZalegle() {
    if (!U || !klient || !klient.connected) return;
    Object.keys(U.moje).forEach(function (id) { if (U.moje[id].s < 2) wyslijJeden(id); });
  }

  function mojeWpisy() {
    var e = $('moje');
    if (!e || !U) return;
    var ids = Object.keys(U.moje).sort(function (a, b) { return U.moje[b].czas - U.moje[a].czas; });
    var razem = Object.keys(ileWpisow).length;
    if (!ids.length) { e.innerHTML = razem ? '<p class="wskazowka srodek">Na tablicy jest już ' + razem + ' ' + odm(razem) + '.</p>' : ''; return; }
    e.innerHTML = '<div class="moje"><h2>Moje wpisy</h2>' + ids.map(function (id) {
      var w = U.moje[id], p = B.pytanie(w.p) || {};
      var st = w.s >= 2 ? '<span class="st ok">✓ na tablicy</span>' : w.s === 1 ? '<span class="st">wysłane, czeka na tablicę</span>' : '<span class="st czeka">wysyłanie…</span>';
      return '<div class="moj" style="--k:' + p.k + '"><p>' + esc(w.t) + '</p><small>' + esc(p.t || '') + '</small>' + st + '</div>';
    }).join('') + (razem ? '<p class="wskazowka srodek">Na tablicy jest już ' + razem + ' ' + odm(razem) + '.</p>' : '') + '</div>';
  }
  function odm(n) { return n === 1 ? 'wpis' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'wpisy' : 'wpisów'; }

  if (B.sesja(kod)) start(); else ekranKodu(false);
})();
