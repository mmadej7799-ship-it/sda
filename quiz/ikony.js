// 40 zabawnych ikonek uczestników, rysowanych w SVG (bez plików graficznych).
// Każda ikonka = kształt głowy + kolor + oczy + buzia + dodatek, z własną nazwą.
(function () {
  'use strict';
  var KOLORY = ['#F2B134', '#F26B4C', '#5BB5A2', '#7C83DB', '#E86FA8', '#8DC63F', '#4FA3E0', '#C08552', '#B07CD8', '#F59E0B'];

  // kształty głowy (viewBox 0 0 100 100)
  var GLOWY = {
    kolo: function (k) { return '<circle cx="50" cy="56" r="34" fill="' + k + '"/>'; },
    kwadrat: function (k) { return '<rect x="17" y="24" width="66" height="62" rx="16" fill="' + k + '"/>'; },
    duszek: function (k) { return '<path d="M18 88V52a32 32 0 0 1 64 0v36l-10-8-11 8-11-8-11 8-10-8z" fill="' + k + '"/>'; },
    jajo: function (k) { return '<ellipse cx="50" cy="58" rx="30" ry="36" fill="' + k + '"/>'; },
    robot: function (k) { return '<rect x="20" y="28" width="60" height="56" rx="6" fill="' + k + '"/><rect x="12" y="48" width="8" height="16" rx="3" fill="#24313F"/><rect x="80" y="48" width="8" height="16" rx="3" fill="#24313F"/>'; },
    kot: function (k) { return '<path d="M20 40 24 14 42 30h16l18-16 4 26v20a30 30 0 0 1-60 0z" fill="' + k + '"/>'; },
    chmurka: function (k) { return '<path d="M26 84a18 18 0 0 1-4-35 22 22 0 0 1 40-14 18 18 0 0 1 20 26 14 14 0 0 1-6 23z" fill="' + k + '"/>'; },
    gwiazdka: function (k) { return '<path d="M50 14l10 22 24 3-18 16 5 24-21-12-21 12 5-24-18-16 24-3z" fill="' + k + '"/>'; }
  };

  var OCZY = {
    kropki: '<circle cx="40" cy="54" r="4" fill="#24313F"/><circle cx="60" cy="54" r="4" fill="#24313F"/>',
    wylupiaste: '<circle cx="39" cy="52" r="9" fill="#fff"/><circle cx="61" cy="52" r="9" fill="#fff"/><circle cx="42" cy="55" r="4" fill="#24313F"/><circle cx="58" cy="49" r="4" fill="#24313F"/>',
    zaspane: '<path d="M33 55q7 5 14 0M53 55q7 5 14 0" stroke="#24313F" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    okulary: '<rect x="29" y="47" width="18" height="12" rx="4" fill="#24313F"/><rect x="53" y="47" width="18" height="12" rx="4" fill="#24313F"/><path d="M47 52h6" stroke="#24313F" stroke-width="3"/><path d="M33 50l5 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    cyklop: '<circle cx="50" cy="52" r="11" fill="#fff"/><circle cx="52" cy="53" r="5" fill="#24313F"/>',
    gwiazdki: '<path d="M40 46l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1zM60 46l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#fff"/>',
    mrug: '<circle cx="40" cy="54" r="4" fill="#24313F"/><path d="M54 55h12" stroke="#24313F" stroke-width="3.5" stroke-linecap="round"/>',
    zdziwione: '<circle cx="40" cy="53" r="6" fill="#fff" stroke="#24313F" stroke-width="2.5"/><circle cx="60" cy="53" r="6" fill="#fff" stroke="#24313F" stroke-width="2.5"/><circle cx="40" cy="53" r="2" fill="#24313F"/><circle cx="60" cy="53" r="2" fill="#24313F"/>'
  };

  var BUZIE = {
    usmiech: '<path d="M40 68q10 9 20 0" stroke="#24313F" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    otwarta: '<path d="M39 66h22q-2 12-11 12t-11-12z" fill="#24313F"/><path d="M44 74q6-4 12 0" fill="#F26B4C"/>',
    jezyk: '<path d="M40 67q10 8 20 0" stroke="#24313F" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M52 70v6a4 4 0 0 0 8 0v-8z" fill="#E8577A"/>',
    falka: '<path d="M38 70q4-4 8 0t8 0 8 0" stroke="#24313F" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    wasy: '<path d="M50 66q-8-6-16 2q8-1 16 0q8-1 16-2q-8-8-16 0z" fill="#24313F"/>',
    o: '<ellipse cx="50" cy="70" rx="5" ry="6" fill="#24313F"/>',
    zeby: '<rect x="40" y="66" width="20" height="9" rx="3" fill="#fff" stroke="#24313F" stroke-width="2.5"/><path d="M47 66v9M53 66v9" stroke="#24313F" stroke-width="2"/>',
    krzywa: '<path d="M40 70l20-4" stroke="#24313F" stroke-width="3.5" stroke-linecap="round"/>'
  };

  var DODATKI = {
    brak: '',
    antena: '<path d="M50 24V8" stroke="#24313F" stroke-width="3"/><circle cx="50" cy="8" r="5" fill="#F26B4C"/>',
    czapka: '<path d="M36 26 50 0l14 26z" fill="#7C83DB"/><circle cx="50" cy="1" r="4" fill="#F2B134"/><circle cx="45" cy="16" r="2.5" fill="#fff"/><circle cx="54" cy="21" r="2.5" fill="#fff"/>',
    korona: '<path d="M32 26l4-16 8 9 6-12 6 12 8-9 4 16z" fill="#F2B134" stroke="#C08552" stroke-width="1.5"/>',
    sluchawki: '<path d="M18 52a32 32 0 0 1 64 0" stroke="#24313F" stroke-width="5" fill="none"/><rect x="11" y="46" width="12" height="20" rx="5" fill="#F26B4C"/><rect x="77" y="46" width="12" height="20" rx="5" fill="#F26B4C"/>',
    kokarda: '<path d="M50 24l-14-9v18zM50 24l14-9v18z" fill="#E86FA8"/><circle cx="50" cy="24" r="4" fill="#C2185B"/>',
    kapelusz: '<rect x="24" y="22" width="52" height="6" rx="3" fill="#24313F"/><rect x="34" y="4" width="32" height="20" rx="3" fill="#24313F"/><rect x="34" y="17" width="32" height="4" fill="#F26B4C"/>',
    rumience: '<circle cx="31" cy="64" r="5" fill="#fff" opacity=".45"/><circle cx="69" cy="64" r="5" fill="#fff" opacity=".45"/>',
    kask: '<path d="M22 36a28 22 0 0 1 56 0z" fill="#F2B134"/><rect x="18" y="34" width="64" height="6" rx="3" fill="#E59E0B"/>',
    listek: '<path d="M50 22c0-10 8-16 18-16-1 10-8 16-18 16z" fill="#4D7C0F"/><path d="M50 26v-6" stroke="#4D7C0F" stroke-width="3"/>'
  };

  // [głowa, kolor, oczy, buzia, dodatek, nazwa]
  var LISTA = [
    ['robot', 4, 'wylupiaste', 'zeby', 'antena', 'Zdumiony Robot'],
    ['kot', 0, 'zaspane', 'wasy', 'brak', 'Kot po obiedzie'],
    ['duszek', 6, 'zdziwione', 'o', 'brak', 'Duszek Danych'],
    ['kolo', 1, 'okulary', 'usmiech', 'korona', 'Król Excela'],
    ['jajo', 5, 'mrug', 'jezyk', 'listek', 'Jajo Optymista'],
    ['chmurka', 3, 'zaspane', 'falka', 'brak', 'Chmurka w Chmurze'],
    ['gwiazdka', 9, 'gwiazdki', 'otwarta', 'brak', 'Gwiazda Promptów'],
    ['kwadrat', 2, 'cyklop', 'krzywa', 'kask', 'Cyklop z BHP'],
    ['robot', 7, 'okulary', 'usmiech', 'sluchawki', 'DJ Algorytm'],
    ['kot', 8, 'wylupiaste', 'otwarta', 'kokarda', 'Kotka Kompatybilna'],
    ['duszek', 4, 'mrug', 'jezyk', 'czapka', 'Imprezowy Duszek'],
    ['kolo', 6, 'kropki', 'wasy', 'kapelusz', 'Pan Formalny'],
    ['jajo', 0, 'zdziwione', 'zeby', 'kask', 'Jajo na Budowie'],
    ['chmurka', 1, 'gwiazdki', 'usmiech', 'brak', 'Zachwycona Chmurka'],
    ['gwiazdka', 3, 'zaspane', 'o', 'brak', 'Gwiazda po Nocce'],
    ['kwadrat', 5, 'wylupiaste', 'falka', 'antena', 'Pudełko z Pytaniami'],
    ['robot', 1, 'cyklop', 'otwarta', 'korona', 'Robot Cesarz'],
    ['kot', 6, 'okulary', 'krzywa', 'kapelusz', 'Kot Detektyw'],
    ['duszek', 9, 'kropki', 'usmiech', 'kokarda', 'Duszek Elegancki'],
    ['kolo', 2, 'mrug', 'zeby', 'sluchawki', 'Kulka z Playlistą'],
    ['jajo', 3, 'okulary', 'wasy', 'brak', 'Profesor Jajo'],
    ['chmurka', 4, 'wylupiaste', 'jezyk', 'czapka', 'Chmurka Urodzinowa'],
    ['gwiazdka', 8, 'mrug', 'usmiech', 'brak', 'Gwiazdka Flirciara'],
    ['kwadrat', 0, 'zaspane', 'o', 'sluchawki', 'Zmęczony Serwer'],
    ['robot', 5, 'gwiazdki', 'falka', 'listek', 'Eko Robot'],
    ['kot', 2, 'cyklop', 'jezyk', 'antena', 'Kot z Kosmosu'],
    ['duszek', 1, 'okulary', 'zeby', 'kapelusz', 'Duszek Mafioso'],
    ['kolo', 7, 'zdziwione', 'o', 'brak', 'Kulka w Szoku'],
    ['jajo', 9, 'gwiazdki', 'otwarta', 'korona', 'Złote Jajo'],
    ['chmurka', 6, 'mrug', 'wasy', 'kapelusz', 'Chmurka Dżentelmen'],
    ['gwiazdka', 5, 'wylupiaste', 'zeby', 'brak', 'Spanikowana Gwiazda'],
    ['kwadrat', 8, 'kropki', 'jezyk', 'kokarda', 'Kostka Psotka'],
    ['robot', 3, 'zaspane', 'krzywa', 'brak', 'Robot w Poniedziałek'],
    ['kot', 9, 'gwiazdki', 'usmiech', 'czapka', 'Kot na Imprezie'],
    ['duszek', 7, 'wylupiaste', 'falka', 'sluchawki', 'Duszek Melomanka'],
    ['kolo', 4, 'cyklop', 'wasy', 'kask', 'Majster Oko'],
    ['jajo', 1, 'kropki', 'krzywa', 'kapelusz', 'Jajo Sceptyk'],
    ['chmurka', 9, 'okulary', 'zeby', 'korona', 'Chmura Prezes'],
    ['gwiazdka', 2, 'zdziwione', 'jezyk', 'brak', 'Gwiazdka Wariatka'],
    ['kwadrat', 6, 'mrug', 'usmiech', 'listek', 'Pozytywny Kwadrat']
  ];

  var cache = {};
  function svg(i) {
    i = ((i | 0) % LISTA.length + LISTA.length) % LISTA.length;
    if (cache[i]) return cache[i];
    var d = LISTA[i];
    cache[i] = '<svg class="ikona" viewBox="0 0 100 100" aria-hidden="true">' + GLOWY[d[0]](KOLORY[d[1]]) + OCZY[d[2]] + BUZIE[d[3]] + DODATKI[d[4]] + '</svg>';
    return cache[i];
  }

  // Buźki PCK (obrazki 3D) dla zestawów PCK; zestawy z wyglądem neutralnym zostają przy ikonkach SVG.
  var BUZKI = ["Słońce Zebrania", "Bratnie Dusze", "Inspektor Tabelka", "Pan Start", "Serduszko Wolontariatu", "Surfer Skrzynki", "Pani Odhaczona", "Burza Mózgów", "Polerowacz Slajdów", "Król Narady", "Mól Regulaminowy", "Cichy Zwycięzca", "Zakochany Nawigator", "Detektyw Faktów", "Strateg z Mapką", "Pewniak", "Pan Zespół", "Gaduła Czatu", "Łysy Kompas", "Żarówkowy Wybuch", "Skaner RODO", "Układacz Puzzli", "Pan Spokojny", "Myśliciel", "Promyk Poniedziałku", "Złoty Medalista", "Zawrót Głowy", "Tarcza Danych", "Generał Flipchartu", "Kujon Wiedzy", "Wieczny Sceptyk", "Ogrodnik Pomysłów", "Majster Klejarz", "Złota Skromność", "Halucynator", "Mistrz Promptu", "Ratownik Danych", "Zasilany Kawą", "Kopiuj‑Wklej", "Pan Anonimowy", "Ctrl+Z", "Łowca Błędów", "Szukacz Zasięgu", "Pan Deadline", "Kumpel Robota", "Ninja Skrótów", "Pieczątka Zatwierdzam", "Mistrz Przerwy", "Tłumacz z Urzędowego", "Sklerotyk Haseł"];
  var buzki = false;
  function lista() { return buzki ? BUZKI : LISTA; }
  function nr(i) { var n = lista().length; return ((i | 0) % n + n) % n; }
  function obraz(i) {
    if (!buzki) return svg(i);
    var k = nr(i), f = (k < 10 ? '0' : '') + k;
    return '<img class="ikona" src="buzki/' + f + '.webp" alt="" aria-hidden="true">';
  }

  window.IKONY = {
    get liczba() { return lista().length; },
    get buzki() { return buzki; },
    tryb: function (b) { buzki = !!b; },
    svg: obraz,
    nazwa: function (i) { return buzki ? BUZKI[nr(i)] : LISTA[nr(i)][5]; },
    losuj: function (bez) { var n = lista().length, i; do { i = Math.floor(Math.random() * n); } while (i === bez && n > 1); return i; }
  };
})();
