// Burza mózgów na rzutniku: wpisy z telefonów na żywo, grupowanie, eksport.
// Ta przeglądarka jest archiwum: zapisuje wpisy osobno dla każdego dnia (localStorage) i przy otwarciu
// odtwarza je na serwerach, gdyby darmowy serwer coś zgubił.
(function () {
  'use strict';
  var D = window.DASIE, B = window.BURZA, esc = D.esc;
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok'), stopka = $('stopka');
  var kod = '', S = null, T = null, klient = null;
  var fokus = 0, qrDuzy = false, zazn = {}, nowe = {}, edytuj = '', czyscPotw = false, przeciagany = '';

  function klucz(k) { return 'gcuw-burza-ekran-' + k; }
  function zapisz() { if (S) D.zapisz(klucz(kod), S); }
  function status(t, k) { var s = $('status'); s.textContent = t; s.className = 'status ' + (k || ''); }
  function adres(zKodem) {
    var u = location.href.split('?')[0].split('#')[0].replace(/ekran\.html$/, '');
    return zKodem ? u + '?k=' + kod + (D.testowy ? '&broker=' + encodeURIComponent(D.testowy) : '') : u;
  }
  function qr(t) { var q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }
  function nowyStan() { return { ep: 1, wpisy: {}, usuniete: {}, stare: {}, grupy: {}, otwarte: B.PYTANIA.map(function (p) { return p.id; }), zamknieta: false, zaslon: false }; }
  function odm(n) { return n === 1 ? 'wpis' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'wpisy' : 'wpisów'; }

  // ---------- start: wybór dnia ----------
  function startEkran() {
    stopka.classList.add('ukryte'); $('dzien').classList.add('ukryte'); $('kod-naglowek').textContent = '';
    widok.innerHTML = '<div class="start"><h1>Burza mózgów</h1><span class="fala"></span>' +
      '<p class="wskazowka" style="font-size:17px">Uczestnicy skanują kod QR i z telefonu, bez logowania, wpisują krótkie odpowiedzi na 6 pytań. ' +
      'Każdy dzień szkolenia ma osobną tablicę (własny kod), więc wpisy grup się nie mieszają.</p>' +
      '<div class="dni">' + B.SESJE.map(function (s) {
        var z = D.czytaj(klucz(s.kod)), n = z ? Object.keys(z.wpisy || {}).filter(function (id) { return !(z.usuniete || {})[id]; }).length : 0;
        return '<button data-kod="' + s.kod + '">' + esc(s.nazwa) + '<small>kod ' + s.kod + (n ? ' · ' + n + ' ' + odm(n) : '') + '</small></button>';
      }).join('') + '</div></div>';
    Array.prototype.forEach.call(widok.querySelectorAll('[data-kod]'), function (b) { b.onclick = function () { otworz(b.dataset.kod); }; });
  }

  function otworz(k) {
    if (klient) { try { klient.end(true); } catch (e) {} klient = null; }
    kod = k; S = D.czytaj(klucz(kod)) || nowyStan();
    ['wpisy', 'usuniete', 'stare', 'grupy'].forEach(function (x) { S[x] = S[x] || {}; });
    T = B.tematy(kod); fokus = 0; zazn = {}; odnowiono = false;
    history.replaceState(null, '', '?k=' + kod + (D.testowy ? '&broker=' + encodeURIComponent(D.testowy) : ''));
    var s = B.sesja(kod);
    $('dzien').textContent = s.nazwa; $('dzien').classList.remove('ukryte');
    $('kod-naglowek').textContent = 'kod ' + kod;
    zapisz(); rysuj();
    status('Łączenie…');
    klient = D.polaczWszystkie();
    klient.on('connect', function (n) { status('Połączono · serwery ' + n + '/' + klient.ileWszystkich, 'ok'); klient.subscribe([T.wpisy], { qos: 1 }); odnow(); });
    klient.on('zmiana', function (n) { status('Połączono · serwery ' + n + '/' + klient.ileWszystkich, 'ok'); });
    klient.on('offline', function () { status('Brak internetu, ponawiam…', 'zle'); });
    klient.on('message', odbierz);
  }

  function wyslijStan() {
    if (!klient || !klient.connected) return;
    klient.publish(T.stan, JSON.stringify({ ep: S.ep, otwarte: S.otwarte, zamknieta: !!S.zamknieta }), { qos: 1, retain: true });
  }
  var odnowiono = false;
  function odnow() {
    wyslijStan();
    if (odnowiono) return;
    odnowiono = true;
    setTimeout(function () {
      if (!klient || !klient.connected) { odnowiono = false; return; }
      Object.keys(S.wpisy).forEach(function (id) {
        if (S.usuniete[id]) return;
        var w = S.wpisy[id];
        klient.publish(T.wpis(id), JSON.stringify({ p: w.p, t: w.t, a: w.a, czas: w.czas }), { qos: 1, retain: true });
      });
      Object.keys(autorzy()).forEach(potwierdz);
    }, 3000);
  }

  function autorzy() {
    var a = {};
    Object.keys(S.wpisy).forEach(function (id) { var w = S.wpisy[id]; if (w.a) (a[w.a] = a[w.a] || []).push(id); });
    return a;
  }
  // potwierdzenie dla telefonu: lista jego wpisów, które są na tablicy (retained, więc dojdzie i po powrocie internetu)
  var potwT = {};
  function potwierdz(pid) {
    clearTimeout(potwT[pid]);
    potwT[pid] = setTimeout(function () {
      if (!klient || !klient.connected) return;
      klient.publish(T.ok(pid), JSON.stringify(autorzy()[pid] || []), { qos: 1, retain: true });
    }, 400);
  }

  function odbierz(temat, bufor) {
    var cz = temat.split('/'), txt = bufor.toString();
    if (cz[3] !== 'wpis' || !txt || !S) return;
    var id = cz[4], m;
    try { m = JSON.parse(txt); } catch (e) { return; }
    var w = B.wpis(id, m);
    if (!w) return;
    if (S.stare[id]) { klient.publish(T.wpis(id), '', { qos: 1, retain: true }); return; } // wpis sprzed wyczyszczenia
    if (S.usuniete[id]) { if (w.a) potwierdz(w.a); return; }
    if (S.wpisy[id]) { if (w.a) potwierdz(w.a); return; }
    if (Object.keys(S.wpisy).length >= 600) return;
    w.odebrano = Date.now();
    S.wpisy[id] = w; nowe[id] = 1;
    zapisz(); if (w.a) potwierdz(w.a);
    planuj();
  }
  var rt = null;
  function planuj() { clearTimeout(rt); rt = setTimeout(rysuj, 150); }

  // ---------- dane ----------
  function aktywne(p) {
    return Object.keys(S.wpisy).filter(function (id) { return !S.usuniete[id] && S.wpisy[id].p === p; })
      .map(function (id) { return S.wpisy[id]; }).sort(function (a, b) { return (a.odebrano || a.czas) - (b.odebrano || b.czas); });
  }
  function grupaWpisu(id) { for (var g in S.grupy) if (S.grupy[g].ids.indexOf(id) >= 0) return g; return ''; }
  function grupyPytania(p) {
    return Object.keys(S.grupy).filter(function (g) { return S.grupy[g].p === p; }).map(function (g) {
      var gr = S.grupy[g];
      gr.ids = gr.ids.filter(function (id) { return S.wpisy[id] && !S.usuniete[id]; });
      return { id: g, n: gr.n, ids: gr.ids };
    });
  }
  function sprzataj() { Object.keys(S.grupy).forEach(function (g) { grupyPytania(S.grupy[g].p); if (!S.grupy[g].ids.length) delete S.grupy[g]; }); }
  function wszystkieAktywne() { return Object.keys(S.wpisy).filter(function (id) { return !S.usuniete[id]; }); }

  // ---------- rysowanie ----------
  function karteczka(w, p, duza) {
    return '<div class="k' + (nowe[w.id] ? ' nowa' : '') + (zazn[w.id] ? ' zazn' : '') + '" style="--k:' + p.k + '" data-id="' + esc(w.id) + '"' + (duza ? ' draggable="true"' : '') + '>' +
      '<span class="tx">' + esc(w.t) + '</span><button class="x" data-usun="' + esc(w.id) + '" title="Usuń wpis">×</button></div>';
  }
  function grupyHtml(p, wpisy, duza) {
    var gr = grupyPytania(p), w = {}; wpisy.forEach(function (x) { w[x.id] = x; });
    var h = gr.map(function (g) {
      var naz = edytuj === g.id ? '<input id="edyt-in" value="' + esc(g.n) + '" maxlength="60"> <button data-zapisz="' + g.id + '">zapisz</button>'
        : esc(g.n) + ' <span class="n">' + g.ids.length + '</span>' + (duza ? ' <button data-edytuj="' + g.id + '">zmień nazwę</button><button data-rozgrupuj="' + g.id + '">rozgrupuj</button>' : '');
      return '<div class="grupa-k" style="--k:' + p.k + '" data-grupa="' + g.id + '"><h3>' + naz + '</h3><div class="karteczki">' +
        g.ids.map(function (id) { return w[id] ? karteczka(w[id], p, duza) : ''; }).join('') + '</div></div>';
    }).join('');
    var luzne = wpisy.filter(function (x) { return !grupaWpisu(x.id); });
    return h + (luzne.length || !gr.length ? '<div class="karteczki bez-grupy" data-grupa="">' + luzne.map(function (x) { return karteczka(x, p, duza); }).join('') + '</div>' : '<div class="karteczki bez-grupy" data-grupa=""></div>');
  }

  function naglowek() {
    var n = wszystkieAktywne().length;
    return '<div class="gora"><h1>' + (fokus ? '' : 'Proszę zeskanować kod i odpowiedzieć z telefonu') + '</h1>' +
      '<div class="liczba"><strong>' + n + '</strong><span>' + odm(n) + ' na tablicy</span></div>' +
      '<div class="qr-maly" id="qr-maly" title="Kliknij, aby powiększyć (klawisz Q)">' + qr(adres(true)) +
      '<span>' + esc(adres(false).replace(/^https?:\/\//, '')) + '<br>kod <b>' + kod + '</b></span></div></div>';
  }

  function rysuj() {
    if (!S) return startEkran();
    sprzataj();
    var h = '';
    if (fokus) {
      var p = B.pytanie(fokus), w = aktywne(fokus), ile = Object.keys(zazn).length;
      var tylko = S.otwarte.length === 1 && S.otwarte[0] === fokus;
      h = '<div class="fokus' + (S.zaslon ? ' zaslona' : '') + '" style="--k:' + p.k + '">' +
        '<div class="pasek"><button class="btn drugi" id="wroc" title="klawisz 0">← Wszystkie pytania</button>' +
        B.PYTANIA.map(function (x) { return '<button class="btn drugi' + (x.id === fokus ? ' on' : '') + '" data-fokus="' + x.id + '">' + x.id + '</button>'; }).join('') +
        '<span style="flex:1"></span><button class="btn drugi' + (tylko ? ' on' : '') + '" id="tylko">' + (tylko ? '✓ Na telefonach tylko to pytanie' : 'Na telefonach tylko to pytanie') + '</button></div>' +
        naglowek().replace('<h1></h1>', '<p class="podpowiedz">' + (w.length ? 'Proszę kliknąć karteczki, aby je zaznaczyć i połączyć w grupę. Można też przeciągnąć karteczkę na grupę albo na inną karteczkę.' : '') + '</p>') +
        '<h1>' + p.ik + ' ' + esc(p.t) + '</h1>' +
        (ile ? '<div class="grupuj"><strong>Zaznaczone: ' + ile + '</strong><input id="nazwa-grupy" maxlength="60" placeholder="Nazwa grupy, np. Maile do mieszkańców">' +
          '<button class="btn maly" id="grupuj">Połącz w grupę</button>' +
          (Object.keys(S.grupy).some(function (g) { return S.grupy[g].p === fokus; }) ? '<select id="do-grupy"><option value="">…albo dodaj do grupy</option>' +
            grupyPytania(fokus).map(function (g) { return '<option value="' + g.id + '">' + esc(g.n) + '</option>'; }).join('') + '</select>' : '') +
          '<button class="btn drugi" id="odznacz">Odznacz</button></div>' : '') +
        (w.length ? '<div class="obszar">' + grupyHtml(fokus, w, true) + '</div>' : '<p class="pusto" style="font-size:20px">Czekamy na pierwsze odpowiedzi…</p>') + '</div>';
    } else {
      h = naglowek() + '<div class="siatka' + (S.zaslon ? ' zaslona' : '') + '">' + B.PYTANIA.map(function (p) {
        var w = aktywne(p.id), otw = S.otwarte.indexOf(p.id) >= 0;
        return '<section class="pyt' + (otw ? '' : ' zamk') + '" style="--k:' + p.k + '"><h2 data-fokus="' + p.id + '" title="Pokaż na cały ekran (klawisz ' + p.id + ')"><span>' + p.ik + '</span><span>' + esc(p.t) + '</span><span class="n">' + w.length + '</span></h2>' +
          (otw ? '' : '<small class="wskazowka">zamknięte na telefonach</small>') +
          (w.length ? '<div class="obszar">' + grupyHtml(p.id, w, false) + '</div>' : '<p class="pusto">czeka na odpowiedzi</p>') + '</section>';
      }).join('') + '</div>';
    }
    if (qrDuzy) h += '<div class="qr-duzy" id="qr-duzy"><div><div class="k">' + qr(adres(true)) + '</div><div class="kod">' + kod + '</div><p>' + esc(adres(false).replace(/^https?:\/\//, '')) + '</p><p style="opacity:.75">Kliknij albo naciśnij Q, aby zamknąć</p></div></div>';
    var y = window.scrollY;
    widok.innerHTML = h; window.scrollTo(0, y);
    nowe = {};
    podepnij(); rysujStopke();
    if (edytuj && $('edyt-in')) { $('edyt-in').focus(); $('edyt-in').select(); }
  }

  function wszystkieEl(sel) { return Array.prototype.slice.call(widok.querySelectorAll(sel)); }
  function podepnij() {
    $('qr-maly').onclick = function () { qrDuzy = true; rysuj(); };
    if (qrDuzy) $('qr-duzy').onclick = function () { qrDuzy = false; rysuj(); };
    wszystkieEl('[data-fokus]').forEach(function (b) { b.onclick = function () { fokus = +b.dataset.fokus; zazn = {}; edytuj = ''; rysuj(); window.scrollTo(0, 0); }; });
    if ($('wroc')) $('wroc').onclick = function () { fokus = 0; zazn = {}; edytuj = ''; rysuj(); };
    if ($('tylko')) $('tylko').onclick = function () {
      var tylko = S.otwarte.length === 1 && S.otwarte[0] === fokus;
      S.otwarte = tylko ? B.PYTANIA.map(function (p) { return p.id; }) : [fokus];
      zapisz(); wyslijStan(); rysuj();
    };
    wszystkieEl('[data-usun]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var id = b.dataset.usun; S.usuniete[id] = 1; delete zazn[id];
        if (klient && klient.connected) klient.publish(T.wpis(id), '', { qos: 1, retain: true });
        zapisz(); rysuj();
      };
    });
    if (fokus) {
      wszystkieEl('.k').forEach(function (k) {
        k.onclick = function () { var id = k.dataset.id; if (zazn[id]) delete zazn[id]; else zazn[id] = 1; rysuj(); if ($('nazwa-grupy')) $('nazwa-grupy').focus(); };
        k.ondragstart = function (e) { przeciagany = k.dataset.id; e.dataTransfer.setData('text/plain', przeciagany); e.dataTransfer.effectAllowed = 'move'; };
      });
      wszystkieEl('[data-grupa]').forEach(function (g) {
        g.ondragover = function (e) { if (przeciagany) { e.preventDefault(); g.classList.add('cel'); } };
        g.ondragleave = function () { g.classList.remove('cel'); };
        g.ondrop = function (e) {
          e.preventDefault(); g.classList.remove('cel');
          var id = przeciagany; przeciagany = '';
          if (!id) return;
          var cel = g.dataset.grupa, cel2 = e.target.closest && e.target.closest('.k');
          // upuszczenie karteczki na luźną karteczkę = nowa grupa z obu
          if (!cel && cel2 && cel2.dataset.id !== id && !grupaWpisu(cel2.dataset.id)) {
            przenies([id, cel2.dataset.id], nowaGrupa(fokus, 'Nowa grupa'));
            edytuj = Object.keys(S.grupy).pop();
          } else przenies([id], cel);
          zapisz(); rysuj();
        };
      });
      if ($('grupuj')) {
        var zrob = function () {
          var n = $('nazwa-grupy').value.trim() || 'Grupa ' + (grupyPytania(fokus).length + 1);
          przenies(Object.keys(zazn), nowaGrupa(fokus, n)); zazn = {}; zapisz(); rysuj();
        };
        $('grupuj').onclick = zrob;
        $('nazwa-grupy').onkeydown = function (e) { if (e.key === 'Enter') zrob(); };
        $('odznacz').onclick = function () { zazn = {}; rysuj(); };
        if ($('do-grupy')) $('do-grupy').onchange = function () { if (!this.value) return; przenies(Object.keys(zazn), this.value); zazn = {}; zapisz(); rysuj(); };
      }
      wszystkieEl('[data-edytuj]').forEach(function (b) { b.onclick = function () { edytuj = b.dataset.edytuj; rysuj(); }; });
      wszystkieEl('[data-zapisz]').forEach(function (b) { b.onclick = zapiszNazwe; });
      if ($('edyt-in')) $('edyt-in').onkeydown = function (e) { if (e.key === 'Enter') zapiszNazwe(); if (e.key === 'Escape') { edytuj = ''; rysuj(); } };
      wszystkieEl('[data-rozgrupuj]').forEach(function (b) { b.onclick = function () { delete S.grupy[b.dataset.rozgrupuj]; zapisz(); rysuj(); }; });
    }
  }
  function zapiszNazwe() { var g = S.grupy[edytuj], v = $('edyt-in').value.trim(); if (g && v) g.n = v; edytuj = ''; zapisz(); rysuj(); }
  function nowaGrupa(p, n) { var id = 'g' + D.losowyId(); S.grupy[id] = { p: p, n: n, ids: [] }; return id; }
  function przenies(ids, cel) {
    ids.forEach(function (id) {
      Object.keys(S.grupy).forEach(function (g) { S.grupy[g].ids = S.grupy[g].ids.filter(function (x) { return x !== id; }); });
      if (cel && S.grupy[cel]) S.grupy[cel].ids.push(id);
    });
    sprzataj();
  }

  function rysujStopke() {
    stopka.classList.remove('ukryte');
    var usun = Object.keys(S.usuniete).filter(function (id) { return S.wpisy[id]; }).length;
    stopka.innerHTML = '<div class="g">' +
      '<button class="btn maly" id="b-ai">Przygotuj dla AI</button>' +
      '<button class="btn drugi" id="b-csv">Pobierz CSV</button>' +
      '<button class="btn drugi" id="b-txt">Pobierz .txt</button>' +
      '<button class="btn drugi" id="b-druk">Drukuj / PDF</button>' +
      '<button class="btn drugi" id="b-link">Kopiuj link dla uczestników</button></div>' +
      '<div class="g">' +
      '<button class="btn drugi' + (S.zaslon ? ' on' : '') + '" id="b-zaslon" title="Rozmywa treść karteczek, widać tylko, że przybywa wpisów">' + (S.zaslon ? '✓ Wpisy zasłonięte' : 'Zasłoń wpisy') + '</button>' +
      (S.otwarte.length < B.PYTANIA.length ? '<button class="btn drugi" id="b-wszystkie">Otwórz wszystkie pytania</button>' : '') +
      '<button class="btn drugi" id="b-zamknij">' + (S.zamknieta ? 'Otwórz tablicę' : 'Zamknij wpisy') + '</button>' +
      (usun ? '<button class="btn drugi" id="b-przywroc">Przywróć usunięte (' + usun + ')</button>' : '') +
      '<button class="btn drugi" id="b-czysc" style="' + (czyscPotw ? 'background:var(--alarm);color:#fff' : '') + '">' + (czyscPotw ? 'Na pewno? Kliknij jeszcze raz' : 'Wyczyść tablicę') + '</button>' +
      '<button class="btn drugi" id="b-dzien">Zmień dzień</button></div>';
    $('b-ai').onclick = oknoAI;
    $('b-csv').onclick = function () { pobierz('burza_mozgow_' + B.sesja(kod).krotko.replace(/\W/g, '') + '.csv', csv(), 'text/csv;charset=utf-8'); };
    $('b-txt').onclick = function () { pobierz('burza_mozgow_' + B.sesja(kod).krotko.replace(/\W/g, '') + '_dla_AI.txt', dlaAI(), 'text/plain;charset=utf-8'); };
    $('b-druk').onclick = function () { var f = fokus; fokus = 0; rysuj(); setTimeout(function () { window.print(); fokus = f; rysuj(); }, 100); };
    $('b-link').onclick = function () { kopiuj(adres(true), $('b-link'), 'Skopiowano link'); };
    $('b-zaslon').onclick = function () { S.zaslon = !S.zaslon; zapisz(); rysuj(); };
    if ($('b-wszystkie')) $('b-wszystkie').onclick = function () { S.otwarte = B.PYTANIA.map(function (p) { return p.id; }); zapisz(); wyslijStan(); rysuj(); };
    $('b-zamknij').onclick = function () { S.zamknieta = !S.zamknieta; zapisz(); wyslijStan(); rysuj(); };
    if ($('b-przywroc')) $('b-przywroc').onclick = function () {
      Object.keys(S.usuniete).forEach(function (id) { var w = S.wpisy[id]; if (w && klient && klient.connected) klient.publish(T.wpis(id), JSON.stringify({ p: w.p, t: w.t, a: w.a, czas: w.czas }), { qos: 1, retain: true }); });
      S.usuniete = {}; zapisz(); rysuj();
    };
    $('b-czysc').onclick = function () {
      if (!czyscPotw) { czyscPotw = true; rysujStopke(); setTimeout(function () { czyscPotw = false; if (S) rysujStopke(); }, 4000); return; }
      czyscPotw = false; wyczysc();
    };
    $('b-dzien').onclick = function () {
      if (klient) { try { klient.end(true); } catch (e) {} klient = null; }
      S = null; kod = ''; status('Rozłączono'); history.replaceState(null, '', location.pathname + (D.testowy ? '?broker=' + encodeURIComponent(D.testowy) : '')); startEkran();
    };
  }

  // nowa epoka: telefony czyszczą swoje listy, serwery dostają puste wiadomości w miejsce wpisów
  function wyczysc() {
    var pidy = Object.keys(autorzy());
    Object.keys(S.wpisy).forEach(function (id) { S.stare[id] = 1; if (klient && klient.connected) klient.publish(T.wpis(id), '', { qos: 1, retain: true }); });
    pidy.forEach(function (pid) { if (klient && klient.connected) klient.publish(T.ok(pid), '', { qos: 1, retain: true }); });
    S.wpisy = {}; S.usuniete = {}; S.grupy = {}; S.ep = (S.ep || 1) + 1; S.zamknieta = false;
    S.otwarte = B.PYTANIA.map(function (p) { return p.id; });
    zazn = {}; zapisz(); wyslijStan(); rysuj();
  }

  // ---------- eksport ----------
  function godz(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function csv() {
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var r = [['Dzień', 'Nr pytania', 'Pytanie', 'Grupa', 'Wpis', 'Godzina'].map(q).join(';')];
    B.PYTANIA.forEach(function (p) {
      aktywne(p.id).forEach(function (w) {
        var g = grupaWpisu(w.id);
        r.push([B.sesja(kod).nazwa, p.id, p.t, g ? S.grupy[g].n : '', w.t, godz(w.odebrano || w.czas)].map(q).join(';'));
      });
    });
    return r.join('\r\n');
  }
  function dlaAI() {
    var t = 'Jesteś doświadczonym trenerem AI dla administracji publicznej. Prowadzę jednodniowe szkolenie „Bezpieczne i odpowiedzialne wykorzystanie AI w administracji publicznej” dla pracowników Gdańskiego Centrum Usług Wspólnych (do 12 osób). ' +
      'Uczestnicy korzystają z bezpłatnych wersji różnych narzędzi AI (np. ChatGPT, Copilot, Gemini, Claude), więc w ćwiczeniach używamy wyłącznie danych fikcyjnych.\n\n' +
      'Na początku szkolenia uczestnicy anonimowo odpowiedzieli na 6 pytań (burza mózgów). Na podstawie ich odpowiedzi:\n' +
      '1) Streść w 5 punktach, czego potrzebuje ta grupa.\n' +
      '2) Zaproponuj 4–5 ćwiczeń na dzisiejsze szkolenie, które odpowiadają na te potrzeby. Dla każdego: tytuł, cel, czas (10–25 min), gotowe polecenie do skopiowania z danymi fikcyjnymi, na co uważać (RODO, weryfikacja, odpowiedzialność urzędnika).\n' +
      '3) Odpowiedz rzetelnie na obawy z pytania 4 i braki wiedzy z pytania 5 (krótko, bez straszenia i bez obiecywania).\n' +
      '4) Przy pytaniu 6 oddziel fakty od mitów. Jeśli czegoś nie da się potwierdzić, napisz to wprost i nie wymyślaj źródeł.\n' +
      'Pisz prostym językiem, w formie „Państwo”.\n\n' +
      '=== ODPOWIEDZI UCZESTNIKÓW (' + B.sesja(kod).nazwa + ', ' + wszystkieAktywne().length + ' wpisów) ===\n';
    B.PYTANIA.forEach(function (p) {
      var w = aktywne(p.id);
      t += '\n## ' + p.id + '. ' + p.t + (w.length ? '' : '\n(brak odpowiedzi)') + '\n';
      grupyPytania(p.id).forEach(function (g) {
        t += '[grupa: ' + g.n + ']\n' + g.ids.map(function (id) { return '- ' + S.wpisy[id].t; }).join('\n') + '\n';
      });
      w.filter(function (x) { return !grupaWpisu(x.id); }).forEach(function (x) { t += '- ' + x.t + '\n'; });
    });
    return t;
  }
  function pobierz(nazwa, tresc, typ) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + tresc], { type: typ }));
    a.download = nazwa; document.body.appendChild(a); a.click(); a.remove();
  }
  function kopiuj(t, btn, ok) {
    var stary = btn.textContent;
    var gotowe = function () { btn.textContent = ok; setTimeout(function () { btn.textContent = stary; }, 2000); };
    var awaryjnie = function () {
      var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); gotowe(); } catch (e) { btn.textContent = 'Zaznacz i Ctrl+C'; }
      ta.remove();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(gotowe, awaryjnie); else awaryjnie();
  }
  function oknoAI() {
    var t = dlaAI(), o = document.createElement('div');
    o.className = 'okno';
    o.innerHTML = '<div class="karta"><h2 style="margin:0">Zestawienie dla AI</h2><p class="wskazowka" style="margin:0">Proszę skopiować całość i wkleić do wybranego narzędzia AI jako jedną wiadomość. Wpisy są anonimowe, ale warto rzucić okiem, czy nikt nie wpisał nazwiska.</p>' +
      '<textarea id="ai-tekst" readonly></textarea><div class="g" style="display:flex;gap:8px;align-items:center"><button class="btn maly" id="ai-kopiuj">Kopiuj</button><button class="btn drugi" id="ai-zamknij">Zamknij</button></div></div>';
    document.body.appendChild(o);
    $('ai-tekst').value = t;
    $('ai-zamknij').onclick = function () { o.remove(); };
    o.onclick = function (e) { if (e.target === o) o.remove(); };
    $('ai-kopiuj').onclick = function () { kopiuj(t, $('ai-kopiuj'), 'Skopiowane'); };
  }

  // ---------- klawiatura ----------
  document.addEventListener('keydown', function (e) {
    if (!S || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    var n = +e.key;
    if (n >= 1 && n <= 6) { fokus = n; zazn = {}; edytuj = ''; rysuj(); window.scrollTo(0, 0); }
    else if (e.key === '0' || e.key === 'Escape') { if (document.querySelector('.okno')) document.querySelector('.okno').remove(); else { qrDuzy = false; fokus = 0; zazn = {}; edytuj = ''; rysuj(); } }
    else if (e.key === 'q' || e.key === 'Q') { qrDuzy = !qrDuzy; rysuj(); }
  });

  var k0 = (new URLSearchParams(location.search).get('k') || '').replace(/\D/g, '');
  if (B.sesja(k0)) otworz(k0); else startEkran();
})();
