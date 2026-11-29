// Dane gry „Sztafeta Claude” wspólne dla tablicy (rzutnik) i ekranu grupy (telefon).
(function () {
  'use strict';
  var TEMATY = ['Wniosek grantowy „Bezpieczny Senior 2027”', 'Oferta turnusu w Mszanie Dolnej', 'Akcja honorowego krwiodawstwa'];
  var ETAPY = [
    { nr: 1, rola: 'Analityk', funkcja: 'Projekt, pliki, zdjęcie', dasie: 'D', kap: 'biały', kolor: '#F3F3F3', tekst: '#091F2C' },
    { nr: 2, rola: 'Badacz', funkcja: 'Sieć, diagram, infografika', dasie: 'I', kap: 'zielony', kolor: '#2E7D32', tekst: '#fff' },
    { nr: 3, rola: 'Autor', funkcja: 'Strona www i publikacja', dasie: 'A', kap: 'czerwony', kolor: '#E41F13', tekst: '#fff' },
    { nr: 4, rola: 'Liczący', funkcja: 'Excel, błędy, wykres', dasie: 'S', kap: 'czarny', kolor: '#1A1A1A', tekst: '#fff' },
    { nr: 5, rola: 'Prezenter', funkcja: 'PowerPoint PCK', dasie: 'E', kap: 'żółty', kolor: '#F2C200', tekst: '#091F2C' }
  ];
  function temat(g) { return TEMATY[Math.floor((g - 1) / 2)]; }
  function tematy(kod) {
    var baza = 'dasie-pck-sztafeta/v1/' + kod + '/';
    return { stan: baza + 'stan', zdarzenie: baza + 'zdarzenie', ok: function (pid) { return baza + 'ok/' + pid; } };
  }
  // tylko adresy http(s); reszta odrzucona
  function czystyLink(u) {
    u = String(u || '').trim().slice(0, 400);
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { var x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : ''; } catch (e) { return ''; }
  }
  function mmss(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  window.SZTAFETA = { TEMATY: TEMATY, ETAPY: ETAPY, temat: temat, tematy: tematy, czystyLink: czystyLink, mmss: mmss };
})();
