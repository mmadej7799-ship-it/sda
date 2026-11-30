// Mapa potrzeb AI na rzutniku: ta przeglądarka trzyma wpisy, telefony wysyłają je przez MQTT.
(function () {
  'use strict';
  var D = window.DASIE, P = window.POTRZEBY, esc = D.esc;
  var KLUCZ = 'dasie-potrzeby-mapa';
  var $ = function (id) { return document.getElementById(id); };
  var widok = $('widok');
  var S = D.czytaj(KLUCZ);
  var klient = null, T = null, qrDuzy = false, potwierdzKoniec = false;

  function zapisz() { if (S) D.zapisz(KLUCZ, S); }
  function kod() { return S.kodBaza + String((S.b || 0) + 1); }
  function status(t, k) { var s = $('status'); s.textContent = t; s.className = 'status ' + (k || ''); }
  function adres(zKodem) {
    var u = location.href.split('?')[0].split('#')[0].replace(/mapa\.html$/, '');
    return zKodem ? u + '?k=' + kod() + (D.testowy ? '&broker=' + encodeURIComponent(D.testowy) : '') : u;
  }
  function qr(t) { var q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }

  function nowa() {
    S = { kodBaza: String(Math.floor(10000 + Math.random() * 90000)), b: 0, wpisy: {}, plusy: {}, usuniete: {} };
    polacz(0);
  }

  // stara wersja zapisu (lista) -> słowniki
  if (S && Array.isArray(S.wpisy)) S = null;

  function lista() {
    return Object.keys(S.wpisy).filter(function (id) { return !S.usuniete[id]; }).map(function (id) {
      var w = S.wpisy[id]; w.plus = Object.keys(S.plusy[id] || {}).length; return w;
    });
  }

  function polacz(start) {
    status('Łączenie…');
    D.polaczZZapasowymi(start, function (k, i) {
      klient = k; S.b = i; T = P.tematy(kod()); zapisz();
      status('Połączono', 'ok');
      k.on('connect', function () { status('Połączono', 'ok'); sub(); odnow(); });
      k.on('offline', function () { status('Brak połączenia, ponawiam…', 'zle'); });
      k.on('message', odbierz);
      sub(); odnow(); rysuj();
    }, function () {
      status('Brak połączenia z serwerem', 'zle');
      widok.innerHTML = '<div class="start"><h1>Nie udało się połączyć</h1><p class="podtytul">Żaden z darmowych serwerów nie odpowiada. Spróbuj innej sieci (np. internet z telefonu) i odśwież stronę.</p>' +
        '<button class="przycisk" onclick="location.reload()">Spróbuj ponownie</button></div>';
    });
  }

  function sub() { klient.subscribe([T.wpisy, T.plusy], { qos: 1 }); }

  // ta przeglądarka jest archiwum: po każdym otwarciu odtwarza na serwerze wszystkie wpisy i głosy,
  // gdyby darmowy serwer coś zgubił
  var odnowiono = false;
  function odnow() {
    if (!klient || !S) return;
    klient.publish(T.stan, JSON.stringify({ usuniete: Object.keys(S.usuniete) }), { qos: 1, retain: true });
    if (odnowiono) return;
    odnowiono = true;
    setTimeout(function () {
      Object.keys(S.wpisy).forEach(function (id) {
        if (S.usuniete[id]) return;
        var w = S.wpisy[id];
        klient.publish(T.wpis(id), JSON.stringify({ g: w.g, z: w.z, zm: w.zm, cz: w.cz, t: w.t, czas: w.czas }), { qos: 1, retain: true });
        Object.keys(S.plusy[id] || {}).forEach(function (pid) { klient.publish(T.plus(id, pid), '1', { qos: 1, retain: true }); });
      });
    }, 3000);
  }

  function odbierz(temat, bufor) {
    var cz = temat.split('/'), txt = bufor.toString();
    if (cz[3] === 'wpis') {
      var id = cz[4];
      if (!txt) return;
      var m; try { m = JSON.parse(txt); } catch (e) { return; }
      var w = P.wpis(id, m);
      if (!w || S.wpisy[id]) return;
      if (Object.keys(S.wpisy).length >= 500) return;
      S.wpisy[id] = w;
    } else if (cz[3] === 'plus') {
      var wid = cz[4], pid = cz[5];
      if (!/^[a-z0-9]{6,24}$/.test(wid) || !/^[a-z0-9]{6,24}$/.test(pid) || txt !== '1') return;
      (S.plusy[wid] = S.plusy[wid] || {})[pid] = 1;
    } else return;
    zapisz(); planujRysuj();
  }
  var rt = null;
  function planujRysuj() { clearTimeout(rt); rt = setTimeout(rysuj, 150); }

  function fmtGodz(h) { return h >= 10 ? Math.round(h) : (Math.round(h * 10) / 10).toString().replace('.', ','); }

  function karteczka(w) {
    var c = P.znajdz(P.CZESTO, w.cz), t = P.znajdz(P.CZAS, w.t);
    return '<div class="karteczka">' + (w.plus ? '<b>+' + w.plus + '</b>' : '') + esc(w.z) +
      '<small>' + esc([c && c.nazwa, t && t.nazwa].filter(Boolean).join(' · ')) + '</small>' +
      '<button class="usun" data-usun="' + esc(w.id) + '" title="Usuń wpis">×</button></div>';
  }

  function wszystkie() { return lista(); }

  function galaz(g) {
    var lista = wszystkie().filter(function (w) { return w.g === g.id; }).sort(function (a, b) { return (b.plus || 0) - (a.plus || 0); });
    var h = lista.reduce(function (s, w) { return s + P.godziny(w); }, 0);
    return '<section class="galaz" data-g="' + g.id + '" style="--k:' + g.kolor + '"><h3>' + esc(g.nazwa) +
      '<small>' + lista.length + ' ' + (lista.length === 1 ? 'wpis' : (lista.length % 10 >= 2 && lista.length % 10 <= 4 && (lista.length % 100 < 10 || lista.length % 100 >= 20) ? 'wpisy' : 'wpisów')) +
      (h ? ' · ok. ' + fmtGodz(h) + ' godz./mies.' : '') + '</small></h3>' +
      (lista.length ? '<div class="karteczki">' + lista.map(karteczka).join('') + '</div>' : '<p class="pusto">' + esc(g.opis) + '</p>') + '</section>';
  }

  function rysuj() {
    if (!S || !T) return start();
    $('stopka').classList.remove('ukryte');
    $('kod-naglowek').textContent = 'kod ' + kod();
    var W = wszystkie();
    var suma = W.reduce(function (s, w) { return s + P.godziny(w); }, 0);
    var glosy = W.reduce(function (s, w) { return s + (w.plus || 0); }, 0);
    var h = '<div class="pods"><div class="liczba"><strong>' + W.length + '</strong><span>zadań na mapie</span></div>' +
      '<div class="liczba"><strong>' + glosy + '</strong><span>razy „też to mam”</span></div>' +
      '<div class="liczba" style="background:var(--karmazyn)"><strong>ok. ' + fmtGodz(suma) + ' godz.</strong><span>miesięcznie na tych zadaniach (szacunek)</span></div>' +
      '<div class="qr-maly" id="qr-maly" title="Kliknij, aby powiększyć">' + qr(adres(true)) + '<span>Dopisz swoje zadanie:<br>' + esc(adres(false).replace(/^https?:\/\//, '')) + '<br>kod <b>' + esc(kod()) + '</b></span></div></div>';
    h += '<div class="mapa" id="mapa"><svg class="linie" id="linie"></svg>' +
      '<div class="kolumna">' + P.GALEZIE.slice(0, 3).map(galaz).join('') + '</div>' +
      '<div class="srodek"><div class="rdzen" id="rdzen"><div><strong>Gdzie AI może odciążyć moją pracę?</strong><span>Zeskanuj kod i dopisz zadanie, które zabiera Ci czas</span></div></div></div>' +
      '<div class="kolumna">' + P.GALEZIE.slice(3).map(galaz).join('') + '</div></div>';
    if (qrDuzy) h += '<div class="qr-duzy" id="qr-duzy"><div class="karta">' + qr(adres(true)) + '<div class="kod-duzy">' + esc(kod()) + '</div><p>' + esc(adres(false).replace(/^https?:\/\//, '')) + '</p><p class="wskazowka">Kliknij, aby zamknąć</p></div></div>';
    widok.innerHTML = h;
    $('qr-maly').onclick = function () { qrDuzy = true; rysuj(); };
    if (qrDuzy) $('qr-duzy').onclick = function () { qrDuzy = false; rysuj(); };
    widok.querySelectorAll('[data-usun]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-usun');
        S.usuniete[id] = 1;
        klient.publish(T.wpis(id), '', { qos: 1, retain: true });
        zapisz(); odnow(); rysuj();
      };
    });
    linie();
  }

  // gałęzie mapy myśli: krzywe od środka do każdej karty
  function linie() {
    var svg = $('linie'), mapa = $('mapa'), r = $('rdzen');
    if (!svg || !r || getComputedStyle(svg).display === 'none') return;
    var m = mapa.getBoundingClientRect(), c = r.getBoundingClientRect();
    var cx = c.left + c.width / 2 - m.left, cy = c.top + c.height / 2 - m.top;
    svg.setAttribute('viewBox', '0 0 ' + m.width + ' ' + m.height);
    svg.innerHTML = Array.prototype.map.call(mapa.querySelectorAll('.galaz'), function (el) {
      var b = el.getBoundingClientRect(), lewa = b.left < c.left;
      var x = (lewa ? b.right : b.left) - m.left, y = b.top + Math.min(36, b.height / 2) - m.top;
      var sx = cx + (lewa ? -1 : 1) * c.width * 0.42;
      var g = P.znajdz(P.GALEZIE, +el.getAttribute('data-g'));
      return '<path d="M' + sx + ',' + cy + ' C' + ((sx + x) / 2) + ',' + cy + ' ' + ((sx + x) / 2) + ',' + y + ' ' + x + ',' + y + '" fill="none" stroke="' + g.kolor + '" stroke-width="5" stroke-linecap="round" opacity=".55"/>';
    }).join('');
  }
  var ro = new ResizeObserver(function () { linie(); });
  ro.observe(widok);

  function start() {
    $('stopka').classList.add('ukryte');
    widok.innerHTML = '<div class="start"><h1>Mapa potrzeb AI</h1><p class="podtytul">Pracownicy skanują kod QR i dopisują zadania, które zabierają im najwięcej czasu. ' +
      'Mapa działa także wtedy, gdy ta strona jest zamknięta: wyślij link mailem i otwieraj ją raz dziennie, żeby zapisać wpisy na tym komputerze. ' +
      'Na koniec jednym kliknięciem przygotujesz zestawienie dla AI, które zaproponuje rozwiązania.</p>' +
      (S ? '<p><button class="przycisk granat" id="wznow">Wznów mapę (' + lista().length + ' wpisów, kod ' + esc(kod()) + ')</button></p>' : '') +
      '<button class="przycisk" id="nowa">Otwórz nową mapę</button></div>';
    $('nowa').onclick = nowa;
    if (S) $('wznow').onclick = function () { polacz(S.b); };
  }

  // ---------- eksport dla AI ----------
  function wiersze() {
    return wszystkie().sort(function (a, b) { return P.godziny(b) - P.godziny(a); });
  }
  function dlaAI() {
    var t = 'Jesteś doradcą ds. wdrażania sztucznej inteligencji w organizacji pozarządowej (Polski Czerwony Krzyż, oddział okręgowy: projekty, pomoc społeczna, krwiodawstwo, szkolenia z pierwszej pomocy, wolontariat).\n' +
      'Pracownicy wskazali zadania, które zabierają im najwięcej czasu. Mają dostęp do Microsoft Copilot Chat (konto firmowe) i do Claude (konta prywatne, bezpłatne).\n\n' +
      'Dla każdego zadania zaproponuj:\n1) jak AI może pomóc (które narzędzie i która funkcja),\n2) gotowe polecenie do skopiowania,\n3) czy da się to częściowo zautomatyzować i jak (bez programowania, jeśli się da),\n' +
      '4) szacunkową oszczędność czasu,\n5) ryzyka według zasad DASIE (Dostępność danych, Autentyczność, Skutki, Integralność, Empatia), zwłaszcza dane osobowe podopiecznych.\n\n' +
      'Na koniec: TOP 5 „szybkich wygranych” do wdrożenia w miesiąc, zadania, w których AI NIE powinno pomagać, i propozycja 3 krótkich szkoleń.\n' +
      'Nie wymyślaj faktów o organizacji. Jeśli opis zadania jest za krótki, napisz, o co dopytać.\n\n' +
      '=== ZADANIA Z MAPY (' + wszystkie().length + ' wpisów; „też to mam” = ile dodatkowych osób ma to samo; godziny to szacunek) ===\n';
    P.GALEZIE.forEach(function (g) {
      var l = wiersze().filter(function (w) { return w.g === g.id; });
      if (!l.length) return;
      t += '\n## ' + g.nazwa + '\n';
      l.forEach(function (w, i) {
        var c = P.znajdz(P.CZESTO, w.cz), z = P.znajdz(P.CZAS, w.t);
        t += (i + 1) + '. ' + w.z + '\n   częstotliwość: ' + (c ? c.nazwa : 'brak') + '; czas: ' + (z ? z.nazwa : 'brak') +
          '; też to mam: ' + (w.plus || 0) + '; ok. ' + fmtGodz(P.godziny(w)) + ' godz./mies.' + (w.zm ? '\n   najbardziej żmudne: ' + w.zm : '') + '\n';
      });
    });
    return t;
  }
  function pobierz(nazwa, tresc, typ) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + tresc], { type: typ }));
    a.download = nazwa; document.body.appendChild(a); a.click(); a.remove();
  }
  function data() { return new Date().toISOString().slice(0, 10); }
  $('btn-ai').onclick = function () {
    var t = dlaAI(), o = document.createElement('div');
    o.className = 'okno';
    o.innerHTML = '<div class="karta"><h2 style="margin:0">Zestawienie dla AI</h2><p class="wskazowka" style="margin:0">Skopiuj całość i wklej do Claude albo Copilota jako jedną wiadomość.</p>' +
      '<textarea id="ai-tekst" readonly></textarea><div class="grupa"><button class="przycisk" id="ai-kopiuj">Kopiuj</button><button class="przycisk drugi" id="ai-zamknij">Zamknij</button><span id="ai-info" class="wskazowka"></span></div></div>';
    document.body.appendChild(o);
    $('ai-tekst').value = t;
    $('ai-zamknij').onclick = function () { o.remove(); };
    $('ai-kopiuj').onclick = function () {
      var ok = function () { $('ai-info').textContent = 'Skopiowane.'; };
      var stara = function () { $('ai-tekst').select(); try { document.execCommand('copy'); ok(); } catch (e) { $('ai-info').textContent = 'Zaznacz tekst i naciśnij Ctrl+C.'; } };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, stara); else stara();
    };
  };
  $('btn-link').onclick = function () {
    var u = adres(true), b = $('btn-link');
    var ok = function () { b.textContent = 'Skopiowano: wklej do maila'; setTimeout(function () { b.textContent = 'Kopiuj link dla pracowników'; }, 3000); };
    var nie = function () { b.textContent = u; };
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, nie); else nie();
  };
  $('btn-txt').onclick = function () { pobierz('mapa-potrzeb-AI-dla-AI-' + data() + '.txt', dlaAI(), 'text/plain;charset=utf-8'); };
  $('btn-csv').onclick = function () {
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var r = [['galaz', 'zadanie', 'czestotliwosc', 'czas', 'tez_to_mam', 'godz_miesiecznie', 'najbardziej_zmudne'].map(q).join(';')];
    wiersze().forEach(function (w) {
      var g = P.znajdz(P.GALEZIE, w.g), c = P.znajdz(P.CZESTO, w.cz), z = P.znajdz(P.CZAS, w.t);
      r.push([g && g.nazwa, w.z, c && c.nazwa, z && z.nazwa, w.plus || 0, fmtGodz(P.godziny(w)), w.zm].map(q).join(';'));
    });
    pobierz('mapa-potrzeb-AI-' + data() + '.csv', r.join('\r\n'), 'text/csv;charset=utf-8');
  };
  $('btn-koniec').onclick = function () {
    if (!potwierdzKoniec) { potwierdzKoniec = true; $('btn-koniec').textContent = 'Na pewno? Usunie wszystkie wpisy. Najpierw pobierz CSV. Kliknij ponownie'; setTimeout(function () { potwierdzKoniec = false; $('btn-koniec').textContent = 'Zamknij mapę'; }, 5000); return; }
    if (klient) {
      klient.publish(T.stan, JSON.stringify({ zamknieta: true }), { qos: 1, retain: true });
      Object.keys(S.wpisy).forEach(function (id) { klient.publish(T.wpis(id), '', { qos: 1, retain: true }); });
      setTimeout(function (k) { k.end(); }.bind(null, klient), 1500);
    }
    D.usun(KLUCZ); S = null; T = null; klient = null; status('Rozłączono'); start();
  };

  start();
})();
