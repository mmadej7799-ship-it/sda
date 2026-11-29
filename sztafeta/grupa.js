// Ekran grupy (telefon lub laptop): „Etap gotowy”, link do wyniku, paczka dla następnej osoby.
(function () {
  'use strict';
  var D = window.DASIE, Z = window.SZTAFETA, esc = D.esc;
  var KLUCZ = 'dasie-sztafeta-grupa';
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var params = new URLSearchParams(location.search);
  var kod = (params.get('k') || '').replace(/\D/g, '');
  var U = D.czytaj(KLUCZ) || {};
  var klient = null, T = null, stan = null, oczekujace = {};

  function zapisz() { D.zapisz(KLUCZ, U); }
  function status(t, k) { var s = $('status'); s.classList.remove('ukryte'); s.textContent = t; s.className = 'status ' + (k || ''); }

  function ekranKodu() {
    widok.innerHTML = '<div class="karta"><h1>Sztafeta Claude</h1><p>Wpisz kod z tablicy na rzutniku.</p>' +
      '<label for="kod">Kod tablicy</label><input id="kod" inputmode="numeric" maxlength="6" placeholder="np. 482711">' +
      '<button class="przycisk" id="dalej">Dalej</button></div>';
    $('dalej').onclick = function () {
      var k = $('kod').value.replace(/\D/g, '');
      if (k.length !== 6) { $('kod').focus(); return; }
      kod = k; ekranGrupy();
    };
  }

  function ekranGrupy() {
    var h = '<div class="karta"><h1>Która grupa?</h1><p>Numer z losowania 1–5 to Grupa 1, 6–10 to Grupa 2 i tak dalej.</p><div class="grupy-wybor">';
    for (var g = 1; g <= 6; g++) h += '<button class="przycisk drugi" data-g="' + g + '"><strong>Grupa ' + g + '</strong><span>' + esc(Z.temat(g)) + '</span></button>';
    widok.innerHTML = h + '</div></div>';
    Array.prototype.forEach.call(widok.querySelectorAll('[data-g]'), function (b) {
      b.onclick = function () { U = { kod: kod, g: +b.dataset.g, pid: D.losowyId() }; zapisz(); polacz(); };
    });
  }

  function polacz() {
    var b = parseInt(kod.slice(-1), 10) - 1;
    if (!(b >= 0 && b < D.SERWERY.length)) b = 0;
    T = Z.tematy(kod);
    status('Łączenie…');
    widok.innerHTML = '<div class="karta srodek"><p class="kropki">Łączę z tablicą</p></div>';
    klient = D.polacz(b);
    var czas = setTimeout(function () {
      if (!stan) widok.innerHTML = '<div class="karta"><h1>Nie widzę tablicy</h1><p>Sprawdź kod (' + esc(kod) + ') albo internet. Jeśli Wi-Fi nie działa, przełącz na dane komórkowe.</p>' +
        '<button class="przycisk drugi" id="inny">Wpisz inny kod</button></div>', $('inny') && ($('inny').onclick = function () { D.usun(KLUCZ); location.href = location.pathname; });
    }, 12000);
    klient.on('connect', function () { status('Połączono', 'ok'); klient.subscribe([T.stan, T.ok(U.pid)], { qos: 1 }); wyslijOczekujace(); });
    klient.on('offline', function () { status('Brak połączenia, ponawiam…', 'zle'); });
    klient.on('message', function (temat, bufor) {
      var m; try { m = JSON.parse(bufor.toString()); } catch (e) { return; }
      if (temat === T.stan) {
        clearTimeout(czas);
        if (m.zamknieta) { widok.innerHTML = '<div class="karta srodek"><h1>Koniec gry</h1><p>Tablica została zamknięta. Dziękujemy!</p></div>'; return; }
        stan = m; rysuj();
      } else if (m && m.id && oczekujace[m.id]) {
        var o = oczekujace[m.id]; delete oczekujace[m.id];
        if (m.ok && o.dane.typ === 'gotowe') { if ($('link')) $('link').value = ''; if ($('paczka')) $('paczka').value = ''; }
        komunikat(m.ok ? o.sukces : (m.powod || 'Nie udało się.'), m.ok ? 'ok' : 'zle');
      }
    });
  }

  function wyslij(dane, sukces) {
    dane.id = D.losowyId(); dane.pid = U.pid; dane.g = U.g; dane.sesja = stan && stan.sesja;
    oczekujace[dane.id] = { dane: dane, sukces: sukces };
    if (klient && klient.connected) klient.publish(T.zdarzenie, JSON.stringify(dane), { qos: 1 });
    komunikat('Wysyłam…', '');
  }
  function wyslijOczekujace() {
    Object.keys(oczekujace).forEach(function (id) { klient.publish(T.zdarzenie, JSON.stringify(oczekujace[id].dane), { qos: 1 }); });
  }
  function komunikat(t, k) { var e = $('komunikat'); if (e) { e.textContent = t; e.className = 'komunikat ' + k; } }

  function rysuj() {
    var G = stan.grupy[U.g], n = G.gotowe.length, etap = Z.ETAPY[n];
    var h = '<div class="karta"><div class="gl-grupa">Grupa ' + U.g + ' · ' + esc(Z.temat(U.g)) + '</div><div class="pasek">';
    Z.ETAPY.forEach(function (e, i) {
      h += '<span class="' + (i < n ? 'zrobione' : (i === n ? 'teraz' : '')) + '" style="' + (i < n ? 'background:' + e.kolor + ';color:' + e.tekst : '') + '">' + e.nr + '</span>';
    });
    h += '</div>';
    if (stan.zwrot) h += '<div class="zwrot-tel"><strong>Zwrot akcji!</strong> Przeczytajcie drugą część karty utrudnienia.</div>';
    if (!stan.start) h += '<p class="wskazowka">Gra jeszcze się nie zaczęła. Poczekaj na start prowadzącego.</p>';
    if (n >= 5) {
      h += '<h1>Meta! 🏁</h1><p>Wszystkie 5 etapów gotowe. Wyślijcie prowadzącemu prezentację i przygotujcie 5-minutowe wystąpienie.</p>';
    } else {
      h += '<h1>Etap ' + etap.nr + ': ' + esc(etap.rola) + '</h1><p class="wskazowka">' + esc(etap.funkcja) + ' · kapelusz ' + esc(etap.kap) + ' · DASIE: ' + etap.dasie + '</p>';
      var poprz = G.paczki[n];
      if (poprz) h += '<label>Paczka od etapu ' + n + '</label><textarea id="paczka-od" readonly rows="6">' + esc(poprz) + '</textarea>' +
        '<button class="przycisk drugi" id="kopiuj">Kopiuj paczkę</button>';
      h += '<label for="link">Link do wyniku (opcjonalnie)</label><input id="link" placeholder="np. opublikowana strona lub infografika">' +
        '<label for="paczka">Paczka dla etapu ' + (n + 2 <= 5 ? n + 2 : 'prowadzącego') + ' (wklej z Claude)</label>' +
        '<textarea id="paczka" rows="6" maxlength="4000" placeholder="Bez danych osobowych: tablica jest publiczna."></textarea>' +
        '<button class="przycisk" id="gotowe">Etap ' + etap.nr + ' gotowy</button>';
    }
    h += '<div id="komunikat" class="komunikat"></div>';
    if (G.linki.length) {
      h += '<label>Linki grupy</label><div class="galeria">';
      G.linki.forEach(function (l) { h += '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">Etap ' + l.etap + ': ' + esc(l.opis || l.url) + '</a>'; });
      h += '</div>';
    }
    if (n > 0) h += '<button class="przycisk drugi" id="cofnij">Cofnij ostatni etap (pomyłka)</button>';
    h += '<p class="wskazowka" style="margin-top:14px">Nie wklejaj danych osobowych. Paczki i linki widzi każdy, kto zna kod tablicy.</p></div>';
    var aktywne = document.activeElement && document.activeElement.id;
    var zachowaj = { link: $('link') && $('link').value, paczka: $('paczka') && $('paczka').value };
    widok.innerHTML = h;
    if ($('link') && zachowaj.link) $('link').value = zachowaj.link;
    if ($('paczka') && zachowaj.paczka) $('paczka').value = zachowaj.paczka;
    if (aktywne && $(aktywne)) $(aktywne).focus();
    if ($('kopiuj')) $('kopiuj').onclick = function () {
      var t = $('paczka-od'); t.select();
      try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); }
      komunikat('Skopiowano. Wklej w nowym czacie Claude.', 'ok');
    };
    if ($('gotowe')) $('gotowe').onclick = function () {
      wyslij({ typ: 'gotowe', etap: n + 1, link: $('link').value, opis: Z.ETAPY[n].rola, paczka: $('paczka').value },
        'Zapisane! Przekażcie pałeczkę osobie z etapu ' + Math.min(5, n + 2) + '.');
    };
    if ($('cofnij')) $('cofnij').onclick = function () {
      if (!confirmCofnij) { confirmCofnij = true; this.textContent = 'Na pewno? Kliknij jeszcze raz'; return; }
      confirmCofnij = false; wyslij({ typ: 'cofnij' }, 'Cofnięto ostatni etap.');
    };
  }
  var confirmCofnij = false;

  if (kod && U.kod === kod && U.g) polacz();
  else if (kod) ekranGrupy();
  else if (U.kod && U.g) { kod = U.kod; polacz(); }
  else ekranKodu();
})();
