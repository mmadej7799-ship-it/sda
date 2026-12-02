(function () {
  'use strict';
  var D = window.DASIE, esc = D.esc, ZESP = D.ZESPOLY;
  var $ = function (id) { return document.getElementById(id); };
  var KLUCZ = D.KLUCZ_TABLICY;

  // szybkie przyciski: punkty za pracę z AI w ćwiczeniach (zasady sztafety)
  var REGULY = [
    { pkt: 2, za: 'Mina rozbrojona' },
    { pkt: 2, za: 'Polecenie bez danych osobowych' },
    { pkt: -3, za: 'Mina w podpisanym piśmie' },
    { pkt: 1, za: 'Dobre użycie AI' },
    { pkt: -1, za: 'Kara' }
  ];

  function stan() {
    var s = D.czytaj(KLUCZ) || {};
    if (!(s.ile >= 3 && s.ile <= 6)) s.ile = 3;
    s.wpisy = s.wpisy || [];
    return s;
  }
  function zapisz(s) { D.zapisz(KLUCZ, s); }

  function sumy(s) {
    var w = [];
    for (var i = 0; i < s.ile; i++) w.push({ i: i, suma: 0, quiz: 0, cw: 0 });
    s.wpisy.forEach(function (x) {
      if (!w[x.z]) return;
      w[x.z].suma += x.pkt;
      if (x.zrodlo === 'quiz') w[x.z].quiz += x.pkt; else w[x.z].cw += x.pkt;
    });
    var kol = w.slice().sort(function (a, b) { return b.suma - a.suma; });
    var poprz = null, m = 0;
    kol.forEach(function (x, k) { if (x.suma !== poprz) { m = k + 1; poprz = x.suma; } x.miejsce = m; });
    return w;
  }

  function dodaj(z, pkt, za) {
    var s = stan();
    s.wpisy.push({ z: z, pkt: pkt, za: za, czas: Date.now(), zrodlo: 'reczne' });
    zapisz(s); rysuj();
  }

  function okno(z) {
    $('okno').innerHTML = '<div class="okno"><div class="karta"><h2 style="margin-top:0">Zespół ' + esc(ZESP[z].nazwa) + '</h2>' +
      '<label>Punkty (np. 3 albo -2)<input id="o-pkt" inputmode="numeric" value="1"></label>' +
      '<label style="display:block;margin-top:10px">Za co<input id="o-za" maxlength="60" placeholder="np. najlepsze polecenie w rozgrzewce"></label>' +
      '<div class="rzad-btn"><button class="przycisk" id="o-ok">Dopisz</button><button class="przycisk drugi" id="o-anuluj">Anuluj</button></div></div></div>';
    $('o-pkt').focus(); $('o-pkt').select();
    $('o-anuluj').onclick = function () { $('okno').innerHTML = ''; };
    $('o-ok').onclick = function () {
      var p = parseInt(String($('o-pkt').value).replace(/[^\d-]/g, ''), 10);
      if (!p) return;
      $('okno').innerHTML = '';
      dodaj(z, p, $('o-za').value.trim() || 'Punkty od prowadzącego');
    };
  }

  function rysuj() {
    var s = stan(), w = sumy(s);
    $('ile').innerHTML = [3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (n === s.ile ? ' selected' : '') + '>' + n + '</option>'; }).join('');
    $('karty').innerHTML = w.map(function (x) {
      var z = ZESP[x.i];
      return '<div class="tab-karta"><div class="tab-gora" style="background:' + z.kolor + '"><span>Zespół ' + esc(z.nazwa) + '</span><span class="tab-miejsce">' + x.miejsce + '. miejsce</span></div>' +
        '<div class="tab-suma">' + x.suma + '</div><div class="tab-podpis">punktów</div>' +
        '<div class="tab-sklad"><span>quizy: ' + x.quiz + '</span><span>ćwiczenia: ' + x.cw + '</span></div>' +
        '<div class="tab-przyciski">' + REGULY.map(function (r, k) {
          return '<button class="' + (r.pkt > 0 ? 'plus' : 'minus') + '" data-z="' + x.i + '" data-r="' + k + '">' + (r.pkt > 0 ? '+' : '') + r.pkt + ' ' + esc(r.za) + '</button>';
        }).join('') + '<button class="wlasne" data-z="' + x.i + '" data-r="inne">Inne punkty…</button></div></div>';
    }).join('');
    $('karty').querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        var z = +b.getAttribute('data-z'), r = b.getAttribute('data-r');
        if (r === 'inne') return okno(z);
        dodaj(z, REGULY[+r].pkt, REGULY[+r].za);
      };
    });
    var wpisy = s.wpisy.map(function (x, k) { x.k = k; return x; }).reverse();
    $('historia').innerHTML = wpisy.length ? wpisy.map(function (x) {
      var z = ZESP[x.z] || { nazwa: '?', kolor: '#999' };
      var godz = new Date(x.czas).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
      return '<tr><td style="width:60px;color:var(--szary)">' + godz + '</td><td><span class="plakietka" style="background:' + z.kolor + ';font-size:13px;padding:3px 10px">' + esc(z.nazwa) + '</span></td>' +
        '<td>' + esc(x.za) + '</td><td class="pk">' + (x.pkt > 0 ? '+' : '') + x.pkt + '</td>' +
        '<td style="width:36px"><button title="Usuń ten wpis" data-k="' + x.k + '">×</button></td></tr>';
    }).join('') : '<tr><td style="color:var(--szary)">Na razie brak punktów.</td></tr>';
    $('historia').querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        var s2 = stan(); s2.wpisy.splice(+b.getAttribute('data-k'), 1); zapisz(s2); rysuj();
      };
    });
  }

  $('ile').onchange = function () { var s = stan(); s.ile = parseInt(this.value, 10); zapisz(s); rysuj(); };
  var potw = false;
  $('zeruj').onclick = function () {
    if (!potw) { potw = true; this.textContent = 'Na pewno? Kliknij jeszcze raz'; var b = this; setTimeout(function () { potw = false; b.textContent = 'Wyzeruj tablicę'; }, 4000); return; }
    potw = false; this.textContent = 'Wyzeruj tablicę';
    var s = stan(); s.wpisy = []; zapisz(s); rysuj();
  };
  $('pelny').onclick = function () {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    else document.exitFullscreen && document.exitFullscreen();
  };
  // odświeżenie, gdy quiz w innej karcie przeniesie punkty
  window.addEventListener('storage', function (e) { if (e.key === KLUCZ) rysuj(); });
  rysuj();
})();
