// Burza mózgów GCUW: pytania, sesje dni szkolenia i tematy MQTT (wspólne dla telefonu i rzutnika).
(function () {
  'use strict';
  // Pytania dokładnie w brzmieniu prowadzącego. Kolor = kolor karty na rzutniku.
  var PYTANIA = [
    { id: 1, t: 'Co zabiera Państwu najwięcej czasu?', k: '#12355B', ik: '⏱️' },
    { id: 2, t: 'Co piszą Państwo co tydzień od nowa?', k: '#0F7C8C', ik: '✍️' },
    { id: 3, t: 'Gdzie przydałby się asystent?', k: '#5E8A0E', ik: '🤝' },
    { id: 4, t: 'Czego Państwo się obawiają?', k: '#C62828', ik: '😬' },
    { id: 5, t: 'Czego nie wiedzą?', k: '#8A5A2B', ik: '❓' },
    { id: 6, t: 'Co słyszeli o AI w urzędach?', k: '#5A6470', ik: '🏛️' }
  ];
  // Osobna sesja na każdy dzień: stałe kody, więc kody QR można wydrukować wcześniej.
  var SESJE = [
    { kod: '577475', nazwa: '7 grudnia', krotko: '7.12' },
    { kod: '153939', nazwa: '8 grudnia', krotko: '8.12' },
    { kod: '337420', nazwa: '9 grudnia', krotko: '9.12' },
    { kod: '414205', nazwa: 'Próba', krotko: 'Próba' }
  ];
  var MAX = 200;
  function sesja(kod) { for (var i = 0; i < SESJE.length; i++) if (SESJE[i].kod === kod) return SESJE[i]; return null; }
  function pytanie(id) { for (var i = 0; i < PYTANIA.length; i++) if (PYTANIA[i].id === id) return PYTANIA[i]; return null; }
  function tematy(kod) {
    var b = 'gcuw-burza/v1/' + kod + '/';
    return {
      stan: b + 'stan',                                   // retained, wysyła rzutnik
      wpis: function (id) { return b + 'wpis/' + id; },   // retained, każdy wpis osobno
      wpisy: b + 'wpis/+',
      ok: function (pid) { return b + 'ok/' + pid; },     // retained, rzutnik potwierdza odebrane wpisy telefonu
      oki: b + 'ok/+'
    };
  }
  function tekst(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  var ID = /^[a-z0-9]{6,24}$/;
  // sprawdza wpis odebrany z sieci; null, gdy niepoprawny
  function wpis(id, m) {
    if (!ID.test(id) || !m || typeof m !== 'object') return null;
    var w = { id: id, p: +m.p, t: tekst(m.t, MAX), a: ID.test(m.a || '') ? m.a : '', czas: +m.czas || 0 };
    if (!pytanie(w.p) || w.t.length < 2) return null;
    return w;
  }
  window.BURZA = { PYTANIA: PYTANIA, SESJE: SESJE, MAX: MAX, sesja: sesja, pytanie: pytanie, tematy: tematy, wpis: wpis, ID: ID };
})();
