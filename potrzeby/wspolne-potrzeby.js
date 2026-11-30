// Mapa potrzeb AI: wspólne dane (gałęzie mapy, skale czasu) i tematy MQTT.
(function () {
  'use strict';
  var GALEZIE = [
    { id: 1, nazwa: 'Pisma i maile', opis: 'odpowiedzi, zaproszenia, podziękowania', kolor: '#E41F13' },
    { id: 2, nazwa: 'Wnioski i sprawozdania', opis: 'projekty, regulaminy, raporty', kolor: '#091F2C' },
    { id: 3, nazwa: 'Liczby i Excel', opis: 'budżety, zestawienia, listy', kolor: '#B8170E' },
    { id: 4, nazwa: 'Komunikacja i promocja', opis: 'posty, plakaty, ulotki, strony', kolor: '#2B4A5E' },
    { id: 5, nazwa: 'Organizacja pracy', opis: 'spotkania, notatki, grafiki, akcje', kolor: '#E4566B' },
    { id: 6, nazwa: 'Inne', opis: 'wszystko, co nie pasuje wyżej', kolor: '#55626B' }
  ];
  // h = szacowana liczba powtórzeń w miesiącu; godz = środek przedziału w godzinach
  var CZESTO = [
    { id: 'd', nazwa: 'codziennie', h: 20 }, { id: 'kt', nazwa: 'kilka razy w tygodniu', h: 10 },
    { id: 't', nazwa: 'co tydzień', h: 4 }, { id: 'm', nazwa: 'co miesiąc', h: 1 }, { id: 'r', nazwa: 'kilka razy w roku', h: 0.25 }
  ];
  var CZAS = [
    { id: 'a', nazwa: 'do 15 min', godz: 0.25 }, { id: 'b', nazwa: '15–30 min', godz: 0.4 }, { id: 'c', nazwa: '30–60 min', godz: 0.75 },
    { id: 'e', nazwa: '1–2 godz.', godz: 1.5 }, { id: 'f', nazwa: 'pół dnia', godz: 4 }, { id: 'g', nazwa: 'dzień i więcej', godz: 8 }
  ];
  function znajdz(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }
  // szacunek godzin w miesiącu dla jednego wpisu (razem z osobami, które kliknęły „też to mam”)
  function godziny(w) {
    var c = znajdz(CZESTO, w.cz), t = znajdz(CZAS, w.t);
    if (!c || !t) return 0;
    return c.h * t.godz * (1 + (w.plus || 0));
  }
  function tematy(kod) {
    var baza = 'dasie-pck-potrzeby/v1/' + kod + '/';
    // każdy wpis i każdy głos to osobna wiadomość „retained”: mapa działa także wtedy, gdy rzutnik jest wyłączony
    return { stan: baza + 'stan', wpis: function (id) { return baza + 'wpis/' + id; }, wpisy: baza + 'wpis/+',
             plus: function (wid, pid) { return baza + 'plus/' + wid + '/' + pid; }, plusy: baza + 'plus/+/+' };
  }
  function tekst(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  // sprawdza i porządkuje wpis odebrany z sieci; zwraca null, gdy wpis jest niepoprawny
  function wpis(id, m) {
    if (!m || typeof m !== 'object' || !/^[a-z0-9]{6,24}$/.test(id)) return null;
    var w = { id: id, g: +m.g, z: tekst(m.z, 220), zm: tekst(m.zm, 220), cz: tekst(m.cz, 3), t: tekst(m.t, 3), czas: +m.czas || 0 };
    if (!znajdz(GALEZIE, w.g) || w.z.length < 3) return null;
    return w;
  }
  window.POTRZEBY = { wpis: wpis, GALEZIE: GALEZIE, CZESTO: CZESTO, CZAS: CZAS, znajdz: znajdz, godziny: godziny, tematy: tematy };
})();
