// Telefon lub komputer pracownika: dopisz zadanie, które zabiera czas, albo kliknij „też to mam” przy cudzym wpisie.
// Wpisy trafiają na serwer jako wiadomości „retained”, więc działa to także wtedy, gdy mapa na rzutniku jest zamknięta.
(function () {
  'use strict';
  var D = window.DASIE, P = window.POTRZEBY, esc = D.esc;
  var KLUCZ = 'dasie-potrzeby-uczestnik';
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var kod = (new URLSearchParams(location.search).get('k') || '').replace(/\D/g, '');
  var U = D.czytaj(KLUCZ) || {};
  var klient = null, T = null, wpisy = {}, plusy = {}, usuniete = {}, zamknieta = false, galaz = 0, gotowy = false;

  function zapisz() { D.zapisz(KLUCZ, U); }
  function status(t, k) { var s = $('status'); s.className = 'status ' + (k || ''); s.textContent = t; }

  function ekranKodu() {
    widok.innerHTML = '<div class="karta"><h1>Mapa potrzeb AI</h1><p>Wpisz kod mapy (6 cyfr) z maila albo z rzutnika.</p>' +
      '<label for="kod">Kod mapy</label><input id="kod" inputmode="numeric" maxlength="6" placeholder="np. 482711">' +
      '<button class="przycisk" id="dalej">Dalej</button></div>';
    $('dalej').onclick = function () {
      var k = $('kod').value.replace(/\D/g, '');
      if (k.length !== 6) { $('kod').focus(); return; }
      kod = k; polacz();
    };
  }

  function polacz() {
    if (U.kod !== kod) { U = { kod: kod, pid: D.losowyId(), plusy: {}, moje: {} }; zapisz(); }
    var b = parseInt(kod.slice(-1), 10) - 1;
    if (!(b >= 0 && b < D.SERWERY.length)) b = 0;
    T = P.tematy(kod);
    status('Łączenie…');
    formularz();
    klient = D.polacz(b);
    klient.on('connect', function () { status('Połączono', 'ok'); klient.subscribe([T.stan, T.wpisy, T.plusy], { qos: 1 }); });
    klient.on('offline', function () { status('Brak połączenia, ponawiam…', 'zle'); });
    klient.on('message', function (temat, bufor) {
      var cz = temat.split('/'), txt = bufor.toString(), m = null;
      if (temat === T.stan) {
        try { m = JSON.parse(txt); } catch (e) { m = null; }
        usuniete = {}; ((m && m.usuniete) || []).forEach(function (id) { usuniete[id] = 1; });
        zamknieta = !!(m && m.zamknieta);
        if (zamknieta) { widok.innerHTML = '<div class="karta srodek"><h1>Mapa zamknięta</h1><p>Zbieranie zadań się zakończyło. Dziękujemy za wpisy!</p></div>'; gotowy = false; return; }
      } else if (cz[3] === 'wpis') {
        if (!txt) { delete wpisy[cz[4]]; } else { try { m = JSON.parse(txt); } catch (e) { m = null; } var w = P.wpis(cz[4], m); if (w) wpisy[w.id] = w; }
      } else if (cz[3] === 'plus' && txt === '1') {
        (plusy[cz[4]] = plusy[cz[4]] || {})[cz[5]] = 1;
      }
      planuj();
    });
  }
  var rt = null;
  function planuj() { clearTimeout(rt); rt = setTimeout(lista, 200); }

  function komunikat(t, k) { var e = $('komunikat'); if (e) { e.textContent = t; e.className = 'komunikat ' + k; } }
  function opcje(l) { return '<option value="">wybierz…</option>' + l.map(function (o) { return '<option value="' + o.id + '">' + esc(o.nazwa) + '</option>'; }).join(''); }

  function formularz() {
    gotowy = true;
    widok.innerHTML = '<div class="karta"><h1>Co zabiera Ci najwięcej czasu?</h1>' +
      '<p>Opisz jedno zadanie z Twojej pracy, w którym przydałaby się pomoc AI albo automatyzacja. Każde zadanie dodaj osobno, możesz dodać kilka. ' +
      'Wpisy są anonimowe. Zebrane zadania przekażemy AI, które zaproponuje konkretne rozwiązania, a najczęstsze omówimy na szkoleniu.</p>' +
      '<label class="pole">1. Gałąź mapy</label><div class="galezie-wybor" id="galezie">' +
      P.GALEZIE.map(function (g) { return '<button type="button" data-g="' + g.id + '" style="--k:' + g.kolor + '"><i></i><strong>' + esc(g.nazwa) + '</strong><span>' + esc(g.opis) + '</span></button>'; }).join('') + '</div>' +
      '<label class="pole" for="z">2. Zadanie <small>(co dokładnie robisz?)</small></label><textarea id="z" maxlength="220" placeholder="np. przepisuję listy obecności z papieru do Excela"></textarea>' +
      '<label class="pole" for="cz">3. Jak często?</label><select id="cz">' + opcje(P.CZESTO) + '</select>' +
      '<label class="pole" for="t">4. Ile czasu za każdym razem?</label><select id="t">' + opcje(P.CZAS) + '</select>' +
      '<label class="pole" for="zm">5. Co jest w nim najbardziej żmudne? <small>(nieobowiązkowe)</small></label><input type="text" id="zm" maxlength="220" placeholder="np. ręczne sprawdzanie nazwisk">' +
      '<label class="zgoda"><input type="checkbox" id="zgoda"><span>Nie wpisuję imion, nazwisk ani danych podopiecznych. Opisuję zadanie, nie osobę.</span></label>' +
      '<button class="przycisk" id="dodaj">Dodaj na mapę</button><p id="komunikat" class="komunikat"></p></div>' +
      '<div class="inne-wpisy" id="inne"></div>';
    Array.prototype.forEach.call(widok.querySelectorAll('[data-g]'), function (b) {
      b.onclick = function () {
        galaz = +b.dataset.g;
        Array.prototype.forEach.call(widok.querySelectorAll('[data-g]'), function (x) { x.classList.toggle('wybrana', x === b); });
      };
    });
    $('dodaj').onclick = dodaj;
  }

  function dodaj() {
    var z = $('z').value.trim();
    if (!galaz) return komunikat('Wybierz gałąź mapy.', 'zle');
    if (z.length < 3) { $('z').focus(); return komunikat('Opisz zadanie.', 'zle'); }
    if (!$('cz').value || !$('t').value) return komunikat('Wybierz, jak często i ile trwa.', 'zle');
    if (!$('zgoda').checked) return komunikat('Zaznacz, że wpis nie zawiera danych osobowych.', 'zle');
    if (!klient || !klient.connected) return komunikat('Brak połączenia. Sprawdź internet i spróbuj za chwilę.', 'zle');
    var id = D.losowyId(), dane = { g: galaz, z: z, cz: $('cz').value, t: $('t').value, zm: $('zm').value.trim(), czas: Date.now() };
    $('dodaj').disabled = true; komunikat('Wysyłam…', '');
    klient.publish(T.wpis(id), JSON.stringify(dane), { qos: 1, retain: true }, function (err) {
      $('dodaj').disabled = false;
      if (err) return komunikat('Nie udało się wysłać. Spróbuj ponownie.', 'zle');
      U.moje[id] = 1; zapisz();
      $('z').value = ''; $('zm').value = ''; $('zgoda').checked = false;
      komunikat('Dodane! Dziękujemy. Możesz dopisać kolejne zadanie.', 'ok');
    });
  }

  function lista() {
    var e = $('inne');
    if (!e || !gotowy) return;
    var w = Object.keys(wpisy).filter(function (id) { return !usuniete[id]; }).map(function (id) { return wpisy[id]; })
      .sort(function (a, b) { return b.czas - a.czas; });
    e.innerHTML = '<h2>Już na mapie (' + w.length + ')</h2><p class="wskazowka" style="margin:0">Masz to samo? Nie dubluj wpisu, tylko kliknij „też to mam”.</p>' +
      (w.length ? w.map(function (x) {
        var g = P.znajdz(P.GALEZIE, x.g), n = Object.keys(plusy[x.id] || {}).length;
        var moj = U.moje[x.id], dany = U.plusy[x.id];
        return '<div class="wpis-tel" style="--k:' + g.kolor + '"><div><p>' + esc(x.z) + '</p><small>' + esc(g.nazwa) + (n ? ' · +' + n : '') + (moj ? ' · Twój wpis' : '') + '</small></div>' +
          (moj ? '' : '<button class="plus' + (dany ? ' dane' : '') + '" data-plus="' + esc(x.id) + '"' + (dany ? ' disabled' : '') + '>' + (dany ? '✓ mam' : '+ też to mam') + '</button>') + '</div>';
      }).join('') : '<p class="pusto">Na razie nikt nic nie wpisał. Bądź pierwszy!</p>');
    Array.prototype.forEach.call(e.querySelectorAll('[data-plus]:not([disabled])'), function (b) {
      b.onclick = function () {
        if (!klient || !klient.connected) return;
        b.disabled = true;
        klient.publish(T.plus(b.dataset.plus, U.pid), '1', { qos: 1, retain: true }, function (err) {
          if (err) { b.disabled = false; return; }
          U.plusy[b.dataset.plus] = 1; zapisz(); lista();
        });
      };
    });
  }

  if (kod.length === 6) polacz(); else ekranKodu();
})();
