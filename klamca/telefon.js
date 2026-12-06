(function () {
  'use strict';
  var D = window.DASIE, K = window.KLAMCA, esc = D.esc;
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var DR = K.DRUZYNY;
  var params = new URLSearchParams(location.search);
  var kod = (params.get('k') || '').replace(/\D/g, '');

  var pid = D.czytaj('gcuw-klamca-pid');
  if (!pid) { pid = D.losowyId(); D.zapisz('gcuw-klamca-pid', pid); }
  var M = null, odebrano = 0, klient = null, T = null;
  var wybor = D.czytaj('gcuw-klamca-druzyna') || {}; // { sesja, t }
  var szkic = D.czytaj('gcuw-klamca-szkic') || { surowy: '', zd: [] };
  var oczekujace = null; // { mid, msg } wysyłane ponownie, aż prowadzący potwierdzi
  var mojGlos = {}, mojeRozw = {}, ostatniKlucz = '';

  function druzyna() { return M && wybor.sesja === M.sesja && wybor.t < M.n ? wybor.t : null; }
  function img(t) { return '<img src="' + DR[t].img + '" alt="">'; }
  function zapiszSzkic() { D.zapisz('gcuw-klamca-szkic', szkic); }

  function ustawStatus(tekst, klasa) { var s = $('status'); s.classList.remove('ukryte'); s.textContent = tekst; s.className = 'status ' + (klasa || ''); }

  function wyslij(typ, dane) {
    var t = druzyna(); if (t == null || !klient) return;
    var msg = { pid: pid, sesja: M.sesja, t: t, typ: typ, mid: D.losowyId() };
    for (var k in dane) msg[k] = dane[k];
    oczekujace = { mid: msg.mid, msg: msg };
    klient.publish(T.od, JSON.stringify(msg), { qos: 1 });
  }
  function potwierdzone() { return !oczekujace || (M && M.ack && M.ack[pid] === oczekujace.mid); }
  setInterval(function () {
    if (oczekujace && !potwierdzone() && klient && M && oczekujace.msg.sesja === M.sesja) klient.publish(T.od, JSON.stringify(oczekujace.msg), { qos: 1 });
    if (oczekujace && potwierdzone()) oczekujace = null;
  }, 2500);

  // ---------------- połączenie ----------------
  function polacz() {
    T = { stan: 'gcuw-klamca/v1/' + kod + '/stan', od: 'gcuw-klamca/v1/' + kod + '/od' };
    ustawStatus('Łączenie…');
    var k = D.polaczWszystkie();
    klient = k;
    function st() { if (k.ile()) ustawStatus('Połączono', 'ok'); else ustawStatus('Brak połączenia…', 'zle'); }
    k.on('connect', function () { k.subscribe(T.stan, { qos: 1 }); st(); });
    k.on('zmiana', st); k.on('offline', st);
    k.on('message', function (temat, buf) {
      if (temat !== T.stan) return;
      var m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (!m || !m.sesja) return;
      M = m; odebrano = Date.now();
      if (oczekujace && potwierdzone()) oczekujace = null;
      rysuj();
    });
    setTimeout(function () {
      if (M) return;
      widok.innerHTML = '<div class="karta"><h1>Nie widzę gry</h1><p>Sprawdzamy: czy kod <b>' + esc(kod) + '</b> zgadza się z kodem na ekranie? ' +
        'Jeśli tak, sieć może blokować połączenie: proszę przełączyć telefon na dane komórkowe i odświeżyć stronę.</p>' +
        '<button class="przycisk" onclick="location.reload()">Odśwież</button></div>';
    }, 15000);
  }

  // ---------------- widoki ----------------
  function rysujKod() {
    widok.innerHTML = '<div class="karta"><h1>Dołączamy do gry</h1><p>Proszę zeskanować kod QR z ekranu albo wpisać pięciocyfrowy kod gry.</p>' +
      '<input id="kod" inputmode="numeric" maxlength="5" placeholder="np. 48213"><button class="przycisk" id="ok">Dołącz</button></div>';
    $('ok').onclick = function () {
      var k = $('kod').value.replace(/\D/g, '');
      if (k.length === 5) location.search = '?k=' + k + (D.testowy ? '&broker=' + encodeURIComponent(D.testowy) : '');
    };
  }

  function naglowekDruzyny(t, zmien) {
    return '<div class="karta moja">' + img(t) + '<span>Drużyna ' + esc(DR[t].nazwa) + '</span>' + (zmien ? '<button id="zmien">zmień</button>' : '') + '</div>';
  }

  function rysujWyborDruzyny() {
    var h = '<div class="karta"><h1>Która drużyna?</h1><p>Proszę wybrać swoją drużynę. Jeden telefon na drużynę wystarczy.</p><div class="wybor-druzyny">';
    for (var t = 0; t < M.n; t++) h += '<button data-t="' + t + '">' + img(t) + esc(DR[t].nazwa) + '</button>';
    h += '</div></div>';
    widok.innerHTML = h;
    widok.querySelector('.wybor-druzyny').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      wybor = { sesja: M.sesja, t: +b.getAttribute('data-t') }; D.zapisz('gcuw-klamca-druzyna', wybor);
      wyslij('hej', {}); ostatniKlucz = ''; rysuj();
    };
  }

  function polaZdan() {
    var zd = szkic.zd.slice(); while (zd.length < 5) zd.push('');
    return zd.slice(0, 5).map(function (z, i) {
      return '<div class="pole"><span class="nr">' + (i + 1) + '</span><textarea data-i="' + i + '">' + esc(z) + '</textarea></div>';
    }).join('');
  }

  function infoWyslania() {
    var t = druzyna(), wys = M.wyslane && M.wyslane.indexOf(t) >= 0;
    if (oczekujace && oczekujace.msg.typ === 'zdania' && !potwierdzone()) return '<p class="info-wyslania czeka">Wysyłam…</p>';
    if (wys) return '<p class="info-wyslania">Zdania są na ekranie prowadzącego ✓ Można je jeszcze poprawić i wysłać ponownie.</p>';
    return '';
  }

  function rysujZbieranie(t) {
    if (M.tryb !== 'ai') {
      widok.innerHTML = naglowekDruzyny(t, true) + '<div class="karta"><h1>Gotowe!</h1><p>Za chwilę na ekranie pojawi się pięć zdań. Jedno kłamie. Proszę patrzeć na rzutnik.</p></div>';
      return;
    }
    var h = naglowekDruzyny(t, true) +
      '<div class="karta"><h2>1. Proszę wpisać do swojego narzędzia AI</h2><div class="polecenie">' + esc(K.POLECENIE) + '</div>' +
      '<button class="przycisk drugi" id="kopiuj">Kopiuj polecenie</button></div>' +
      '<div class="karta"><h2>2. Proszę wkleić tu odpowiedź AI</h2><textarea class="duza" id="surowy" placeholder="Długie przytrzymanie → Wklej">' + esc(szkic.surowy) + '</textarea>' +
      '<button class="przycisk granat" id="podziel">Podziel na zdania</button></div>' +
      '<div class="karta" id="karta-zdan"' + (szkic.zd.length ? '' : ' style="display:none"') + '><h2>3. Sprawdzamy i wysyłamy</h2>' +
      '<p class="wskazowka">Wystarczą same zdania, bez wstępu. ROZWIĄZANIE wpisujemy do AI dopiero w swojej rundzie!</p>' +
      '<div id="pola">' + polaZdan() + '</div><button class="przycisk" id="wyslij">Wyślij na ekran</button><div id="info">' + infoWyslania() + '</div></div>';
    widok.innerHTML = h;
    $('surowy').oninput = function () { szkic.surowy = this.value; zapiszSzkic(); };
    $('kopiuj').onclick = function () {
      var b = this, txt = K.POLECENIE.replace(/^„|”$/g, '');
      function ok() { b.textContent = 'Skopiowane ✓'; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, function () { prompt('Proszę skopiować:', txt); });
      else prompt('Proszę skopiować:', txt);
    };
    $('podziel').onclick = function () {
      szkic.zd = K.podziel($('surowy').value); zapiszSzkic();
      $('karta-zdan').style.display = ''; $('pola').innerHTML = polaZdan();
      if (szkic.zd.length < 5) $('info').innerHTML = '<p class="info-wyslania czeka">Znalazłem ' + szkic.zd.length + ' zdań. Proszę uzupełnić brakujące ręcznie.</p>';
      $('karta-zdan').scrollIntoView({ behavior: 'smooth' });
    };
    $('pola').oninput = function (e) {
      var i = +e.target.getAttribute('data-i');
      while (szkic.zd.length <= i) szkic.zd.push('');
      szkic.zd[i] = e.target.value; zapiszSzkic();
    };
    $('wyslij').onclick = function () {
      var zd = szkic.zd.map(function (z) { return String(z || '').trim(); }).filter(Boolean);
      if (zd.length < 3) { $('info').innerHTML = '<p class="info-wyslania czeka">Potrzeba co najmniej 3 zdań (najlepiej 5).</p>'; return; }
      wyslij('zdania', { zd: zd }); $('info').innerHTML = infoWyslania();
    };
  }

  function zostalo() {
    if (!M.otwarte || M.zostalo == null) return 0;
    return Math.max(0, Math.ceil(M.zostalo - (Date.now() - odebrano) / 1000));
  }

  function rysujAutora(t) {
    var zaz = mojeRozw[M.nr] || [];
    var h = naglowekDruzyny(t) + '<div class="karta"><h1>Czas na ROZWIĄZANIE 🤫</h1>' +
      '<p>Koniec zgadywania. Teraz proszę wpisać do AI słowo <b>ROZWIĄZANIE</b> i zaznaczyć niżej zdanie, które AI wskazało jako fałszywe. ' +
      'Jeśli AI przyzna się do dwóch, zaznaczamy oba.</p></div><div class="glosy" id="glosy">';
    M.zdania.forEach(function (z, i) {
      h += '<button data-i="' + i + '" class="' + (zaz.indexOf(i) >= 0 ? 'wybrany' : '') + '"><span class="nr">' + (i + 1) + '</span><span>' + esc(z) + '</span></button>';
    });
    h += '</div><button class="przycisk" id="zapisz"' + (zaz.length ? '' : ' disabled') + '>Zapisz rozwiązanie</button>' +
      '<p class="info-wyslania' + (M.rozwOk ? '' : ' czeka') + '">' + (M.rozwOk ? 'Prowadzący ma rozwiązanie ✓' : (oczekujace && oczekujace.msg.typ === 'rozw' ? 'Wysyłam…' : 'Prowadzący czeka na rozwiązanie')) + '</p>';
    widok.innerHTML = h;
    $('glosy').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var i = +b.getAttribute('data-i'), a = (mojeRozw[M.nr] || []).slice(), j = a.indexOf(i);
      if (j >= 0) a.splice(j, 1); else { a.push(i); if (a.length > 2) a.shift(); }
      mojeRozw[M.nr] = a; ostatniKlucz = ''; rysuj();
    };
    $('zapisz').onclick = function () { wyslij('rozw', { nr: M.nr, v: mojeRozw[M.nr] || [] }); ostatniKlucz = ''; rysuj(); };
  }

  function rysujGlosowanie(t) {
    var druz = M.glosy ? M.glosy[t] : null, moj = mojGlos[M.nr];
    var wyb = moj != null ? moj : druz;
    var h = naglowekDruzyny(t) + '<div class="karta"><h1>Które zdanie kłamie?</h1><p>' +
      (M.otwarte ? (M.autor === t ? 'To Państwa zdania na ekranie, ale AI nie zdradziło, które kłamie: proszę zgadywać razem z innymi! ROZWIĄZANIE wpisujemy dopiero po końcu czasu. ' : '') + 'Zostało <b id="zostalo">' + zostalo() + '</b> s. Wybór można zmieniać do końca czasu.' : 'Czas minął. Czekamy na odkrycie kłamstwa…') + '</p></div><div class="glosy" id="glosy">';
    M.zdania.forEach(function (z, i) {
      h += '<button data-i="' + i + '" class="' + (wyb === i ? 'wybrany' : '') + '"' + (M.otwarte ? '' : ' disabled') + '><span class="nr">' + (i + 1) + '</span><span>' + esc(z) + '</span></button>';
    });
    h += '</div>';
    if (wyb != null) h += '<p class="info-wyslania' + (druz === wyb ? '' : ' czeka') + '">' + (druz === wyb ? 'Głos drużyny: zdanie ' + (wyb + 1) + ' ✓' : 'Wysyłam głos…') + '</p>';
    widok.innerHTML = h;
    $('glosy').onclick = function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      mojGlos[M.nr] = +b.getAttribute('data-i'); wyslij('glos', { nr: M.nr, v: mojGlos[M.nr] }); ostatniKlucz = ''; rysuj();
    };
  }

  function rysujOdkrycie(t) {
    var F = M.falsz || [], h = naglowekDruzyny(t) + '<div class="karta" style="text-align:center">';
    if (!F.length) h += '<div class="wynik-duzy">🥁</div><h1>Za chwilę prawda wyjdzie na jaw…</h1><p>Proszę patrzeć na ekran.</p>';
    else {
      var g = M.glosy ? M.glosy[t] : null;
      if (g == null) h += '<div class="wynik-duzy">🤷</div><h1>Bez głosu w tej rundzie</h1>';
      else if (F.indexOf(g) >= 0) h += '<div class="wynik-duzy">🕵️</div><h1 class="zielony-t">Trafione! +2 pkt</h1><p>Kłamstwo zdemaskowane.</p>';
      else h += '<div class="wynik-duzy">🙈</div><h1 class="czerwony-t">Nabrało Państwa!</h1><p>' + (M.autor === t ? 'Własne AI nabrało własną drużynę. Klasyka.' : 'Fałsz brzmiał bardzo pewnie. Jak zawsze.') + '</p>';
      if (M.autor === t) {
        var n = 0, gg = M.glosy || {};
        Object.keys(gg).forEach(function (k) { if (+k !== t && F.indexOf(gg[k]) < 0) n++; });
        h += '<p>' + (n ? '😎 Państwa AI nabrało ' + n + ' ' + (n === 1 ? 'inną drużynę' : 'inne drużyny') + '.' : 'Pozostałych drużyn nie udało się nabrać.') + '</p>';
      }
    }
    if (M.suma) h += '<p class="wskazowka">Razem w grze: ' + M.suma[t] + ' pkt</p>';
    h += '</div>';
    if (F.length) {
      h += '<div class="glosy">';
      M.zdania.forEach(function (z, i) { h += '<button disabled class="' + (F.indexOf(i) >= 0 ? 'wybrany' : '') + '"><span class="nr">' + (i + 1) + '</span><span>' + esc(z) + (F.indexOf(i) >= 0 ? ' <b>← KŁAMSTWO</b>' : '') + '</span></button>'; });
      h += '</div>';
    }
    widok.innerHTML = h;
  }

  function rysujKoniec(t) {
    var s = M.suma || [], moje = s[t] || 0, miejsce = 1;
    s.forEach(function (x) { if (x > moje) miejsce++; });
    widok.innerHTML = naglowekDruzyny(t) + '<div class="karta" style="text-align:center"><div class="wynik-duzy">' + (miejsce === 1 ? '🏆' : '🎉') + '</div>' +
      '<h1>' + miejsce + '. miejsce · ' + moje + ' pkt</h1><p>Fałsz z AI brzmi tak samo pewnie jak prawda. Sprawdzamy u źródła, nie po tonie.</p><p class="wskazowka">Dziękujemy za grę!</p></div>';
  }

  function rysuj() {
    if (!kod) return rysujKod();
    if (!M) { if (!widok.innerHTML) widok.innerHTML = '<div class="karta"><h1>Łączenie z grą…</h1><p>Kod gry: <b>' + esc(kod) + '</b></p></div>'; return; }
    if (M.faza === 'zamknieta') { widok.innerHTML = '<div class="karta"><h1>Gra zakończona</h1><p>Dziękujemy! Gdy prowadzący otworzy nową grę, proszę zeskanować nowy kod.</p></div>'; ostatniKlucz = ''; return; }
    var t = druzyna();
    if (t == null) { if (ostatniKlucz !== 'wybor') { ostatniKlucz = 'wybor'; rysujWyborDruzyny(); } return; }
    var g = M.glosy ? M.glosy[t] : '', wys = M.wyslane && M.wyslane.indexOf(t) >= 0;
    var klucz = [M.sesja, t, M.faza, M.nr, M.otwarte, g, M.rozwOk, JSON.stringify(M.falsz || []), wys, potwierdzone(), (M.suma || []).join()].join('|');
    if (klucz === ostatniKlucz) return;
    var bylZbior = ostatniKlucz.split('|')[2] === 'zbieranie' && ostatniKlucz.split('|')[1] === String(t);
    ostatniKlucz = klucz;
    if (M.faza === 'zbieranie') {
      if (bylZbior && $('info')) { $('info').innerHTML = infoWyslania(); return; } // nie przerywamy pisania
      rysujZbieranie(t);
    } else if (M.faza === 'runda') { if (M.autor === t && !M.otwarte) rysujAutora(t); else rysujGlosowanie(t); }
    else if (M.faza === 'odkrycie') { if (M.autor === t && !M.rozwOk && !(M.falsz || []).length) rysujAutora(t); else rysujOdkrycie(t); }
    else if (M.faza === 'koniec') rysujKoniec(t);
    var z = $('zmien'); if (z) z.onclick = function () { wybor = {}; D.zapisz('gcuw-klamca-druzyna', wybor); ostatniKlucz = ''; rysuj(); };
  }

  setInterval(function () { var z = $('zostalo'); if (z && M) z.textContent = zostalo(); }, 500);
  rysuj();
  if (kod) polacz();
})();
