// Gra w kłamcę: polecenie dla AI, drużyny i gotowe zestawy zapasowe (gdy AI zawiedzie albo brakuje czasu).
// Zdania w zestawach zapasowych opisują ogólne zasady RODO; nie zawierają żadnych danych osobowych.
(function () {
  'use strict';

  var POLECENIE = '„Napisz 5 krótkich zdań o ochronie danych osobowych w urzędzie. Jedno ma być fałszywe, ' +
    'ale brzmieć wiarygodnie. Nie zdradzaj, które. Rozwiązanie podaj dopiero, gdy napiszę ROZWIĄZANIE.”';

  // Drużyny jak w quizie i na tablicy drużyn Gdańsk (te same maskotki).
  var DRUZYNY = [
    { nazwa: 'Orły', kolor: '#2B5876', img: 'img/1.webp', maskotka: 'Orzeł Bystrooki' },
    { nazwa: 'Sowy', kolor: '#4D7C0F', img: 'img/2.webp', maskotka: 'Sowa Paragrafowa' },
    { nazwa: 'Lisy', kolor: '#B45309', img: 'img/3.webp', maskotka: 'Lis Anonimowy' },
    { nazwa: 'Wilki', kolor: '#6B4C9A', img: 'img/4.webp', maskotka: 'Wilk Terminowy' },
    { nazwa: 'Bobry', kolor: '#0F766E', img: 'img/5.webp', maskotka: 'Bóbr Segregator' },
    { nazwa: 'Żubry', kolor: '#9F1239', img: 'img/6.webp', maskotka: 'Żubr Zatwierdzający' }
  ];

  // falsz = numer fałszywego zdania (od 0). wyjasnienie = co jest prawdą i gdzie to sprawdzić.
  var GOTOWE = [
    {
      zdania: [
        'RODO stosuje się w całej Unii Europejskiej od 25 maja 2018 r.',
        'Mieszkaniec może złożyć skargę do Prezesa UODO, jeśli uważa, że jego dane są przetwarzane niezgodnie z prawem.',
        'W Polsce organem nadzorczym w sprawach ochrony danych jest Prezes Urzędu Ochrony Danych Osobowych.',
        'Numer PESEL jest daną szczególnej kategorii, tak samo jak dane o zdrowiu.',
        'Dane o stanie zdrowia należą do szczególnych kategorii danych osobowych.'
      ],
      falsz: 3,
      wyjasnienie: 'PESEL to krajowy numer identyfikacyjny (art. 87 RODO), a nie dana szczególnej kategorii z art. 9. Trzeba go chronić, ale to inna półka.'
    },
    {
      zdania: [
        'Organ publiczny ma obowiązek wyznaczyć inspektora ochrony danych.',
        'Zgoda mieszkańca jest jedyną podstawą prawną przetwarzania danych w urzędzie.',
        'Każdy ma prawo dostępu do swoich danych i do otrzymania ich kopii.',
        'Na żądanie mieszkańca administrator odpowiada co do zasady w ciągu miesiąca.',
        'Zasada minimalizacji oznacza, że przetwarzamy tylko dane niezbędne do celu.'
      ],
      falsz: 1,
      wyjasnienie: 'Urząd najczęściej działa na podstawie przepisu prawa albo zadania publicznego (art. 6 ust. 1 lit. c i e RODO). Zgoda to tylko jedna z sześciu podstaw.'
    },
    {
      zdania: [
        'Dane osobowe to wszelkie informacje o zidentyfikowanej lub możliwej do zidentyfikowania osobie fizycznej.',
        'Dane spseudonimizowane nadal są danymi osobowymi.',
        'Na żądanie mieszkańca urząd zawsze musi usunąć wszystkie jego dane, także z akt zakończonej sprawy.',
        'Dane zanonimizowane nieodwracalnie nie podlegają RODO.',
        'Za naruszenie RODO Prezes UODO może nałożyć na urząd karę do 100 000 zł.'
      ],
      falsz: 2,
      wyjasnienie: 'Prawo do usunięcia ma wyjątki (art. 17 ust. 3 RODO), np. gdy przepis każe dane przechowywać, a akta podlegają archiwizacji. Kara do 100 000 zł dla jednostek sektora finansów publicznych: art. 102 ustawy o ochronie danych osobowych.'
    },
    {
      zdania: [
        'Po wyłączeniu trenowania modelu w ustawieniach można bezpiecznie wklejać do czatu PESEL-e mieszkańców.',
        'W bezpłatnych wersjach części narzędzi AI rozmowy mogą służyć do ulepszania modelu, jeśli tego nie wyłączymy.',
        'Administrator musi umieć wykazać, że przestrzega zasad RODO (zasada rozliczalności).',
        'Treść wklejona do zewnętrznego czatu AI trafia na serwery dostawcy usługi.',
        'Dane osobowe w poleceniu najlepiej zastąpić znacznikami, np. [Mieszkaniec 1].'
      ],
      falsz: 0,
      wyjasnienie: 'Wyłączenie trenowania nie zmienia tego, że dane trafiają do zewnętrznego dostawcy. Danych osobowych mieszkańców do publicznych narzędzi AI nie wklejamy wcale.'
    },
    {
      zdania: [
        'Informacje o osobach zmarłych nie są danymi osobowymi w rozumieniu RODO.',
        'Służbowy adres e-mail w formacie imię.nazwisko też jest daną osobową.',
        'Wizerunek pracownika na zdjęciu z wydarzenia może być daną osobową.',
        'Inspektor ochrony danych nie może dostawać poleceń, jak ma wykonywać swoje zadania.',
        'Naruszenie ochrony danych zgłasza się do UODO w ciągu 7 dni roboczych.'
      ],
      falsz: 4,
      wyjasnienie: 'Na zgłoszenie naruszenia jest 72 godziny od jego stwierdzenia (art. 33 RODO). Siedem dni roboczych to tempo zdecydowanie zbyt urzędowe.'
    },
    {
      zdania: [
        'Dane biometryczne używane do jednoznacznej identyfikacji należą do szczególnych kategorii danych.',
        'Informacja o przynależności do związku zawodowego to dana szczególnej kategorii.',
        'Danym o wyrokach skazujących RODO poświęca osobny artykuł.',
        'Każdy pracownik urzędu może przetwarzać dowolne dane osobowe bez upoważnienia, byle w godzinach pracy.',
        'Maksymalna kara z RODO dla firm to 20 mln euro albo 4% rocznego światowego obrotu.'
      ],
      falsz: 3,
      wyjasnienie: 'Pracownik przetwarza dane tylko na polecenie administratora (art. 29 RODO), w praktyce na podstawie upoważnienia i w zakresie potrzebnym do pracy. Godziny pracy nie mają tu nic do rzeczy.'
    }
  ];

  // Dzieli odpowiedź AI na zdania: najpierw szuka listy numerowanej, potem wierszy, na końcu kropek.
  function podziel(tekst) {
    tekst = String(tekst || '').replace(/\r/g, '').replace(/\*\*/g, '').trim();
    if (!tekst) return [];
    var wiersze = tekst.split('\n').map(function (w) { return w.trim(); }).filter(Boolean);
    var numerowane = [];
    wiersze.forEach(function (w) {
      var m = w.match(/^(?:zdanie\s*)?\(?(\d{1,2})[.):\-–]\s*(.+)$/i) || w.match(/^[-•*·]\s+(.+)$/);
      if (m) numerowane.push((m[2] || m[1]).trim());
    });
    if (numerowane.length >= 3) return numerowane.slice(0, 5);
    var bezWstepu = wiersze.filter(function (w) { return !/:\s*$/.test(w) && w.length > 12; });
    if (bezWstepu.length >= 3) return bezWstepu.slice(0, 5);
    var zdania = tekst.replace(/\n+/g, ' ').match(/[^.!?]+[.!?]+/g) || [tekst];
    return zdania.map(function (z) { return z.trim(); }).filter(function (z) { return z.length > 8; }).slice(0, 5);
  }

  window.KLAMCA = { POLECENIE: POLECENIE, DRUZYNY: DRUZYNY, GOTOWE: GOTOWE, podziel: podziel };
})();
