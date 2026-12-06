// Pytania do quizu DASIE. Każde pytanie: tekst, 4 odpowiedzi (A, B, C, D),
// numer poprawnej (0 = A, 1 = B, 2 = C, 3 = D) i krótkie wyjaśnienie na ekran.
// Aby zmienić pytanie, popraw tekst między cudzysłowami i zapisz plik.
// 6 grup PCK: te same kolory i buźki co na tablicy grup PCK (maskotki 45, 8, 28, 16, 19, 23).
var GRUPY_PCK = [
  { nazwa: 'Grupa 1', pelna: 'Grupa 1', kolor: '#E41F13', ik: 45 }, { nazwa: 'Grupa 2', pelna: 'Grupa 2', kolor: '#091F2C', ik: 8 },
  { nazwa: 'Grupa 3', pelna: 'Grupa 3', kolor: '#0F7C8C', ik: 28 }, { nazwa: 'Grupa 4', pelna: 'Grupa 4', kolor: '#C77700', ik: 16 },
  { nazwa: 'Grupa 5', pelna: 'Grupa 5', kolor: '#6B3FA0', ik: 19 }, { nazwa: 'Grupa 6', pelna: 'Grupa 6', kolor: '#2E7D32', ik: 23 }
];
window.ZESTAWY = {
  w1: {
    zespoly: GRUPY_PCK,
    druzyny: 6,
    tytul: 'Warsztat 1 · Microsoft Copilot Chat',
    pytania: [
      {
        tekst: 'Ile osób z naszej ankiety (14 odpowiedzi) używa już Copilota w pracy?',
        odp: ['0 osób', '3 osoby', '9 osób', 'Wszystkie 14'],
        dobra: 1,
        wyjasnienie: '3 z 14, choć konto służbowe z Copilot Chat ma każdy. Prywatnego ChatGPT używa 9 osób, a nad prywatnym kontem PCK nie ma kontroli.'
      },
      {
        tekst: 'Czy AI może się mylić i brzmieć przy tym bardzo pewnie?',
        odp: ['Tak, to tzw. halucynacje', 'Nie, AI zawsze sprawdza fakty', 'Tylko darmowe wersje', 'Tylko gdy pytamy po polsku'],
        dobra: 0,
        wyjasnienie: 'Tak. Model składa wiarygodnie brzmiący tekst i nie sprawdza faktów. W ankiecie 7 osób wskazało nieprawdziwe informacje jako największy problem.'
      },
      {
        tekst: 'Co poradziła funkcja Google AI Overviews (maj 2024) na ser, który zsuwa się z pizzy?',
        odp: ['Więcej oregano', 'Piec pizzę dwa razy dłużej', 'Dodać do sosu nietoksyczny klej', 'Zamówić pizzę w innym miejscu'],
        dobra: 2,
        wyjasnienie: 'Klej. Źródłem był żartobliwy wpis z Reddita sprzed ponad dekady. AI nie odróżnia żartu od faktu, więc sprawdzaj, skąd pochodzi informacja.'
      },
      {
        tekst: 'Gdzie sprawdzisz, że pracujesz na koncie służbowym?',
        odp: ['Na pasku adresu przeglądarki', 'W ustawieniach Windows', 'W stopce każdej odpowiedzi', 'Napis „Praca” przy profilu i zielona tarcza'],
        dobra: 3,
        wyjasnienie: 'Napis „Praca” i „M365 Copilot” przy profilu oraz zielona tarcza u góry czatu. Sprawdzaj przed każdym wklejeniem treści służbowej.'
      },
      {
        tekst: 'Co wolno wkleić do Copilota bez anonimizacji?',
        odp: ['PESEL beneficjenta', 'Treść publicznego regulaminu konkursu', 'Diagnozę klienta', 'Adres i telefon podopiecznej'],
        dobra: 1,
        wyjasnienie: 'Publiczny regulamin nie zawiera danych osobowych. PESEL, diagnoza i adres to czerwona lista: najpierw zamieniamy je na [OSOBA A].'
      },
      {
        tekst: 'Zaczynasz zupełnie nowy temat. Co klikasz?',
        odp: ['Nowy czat', 'Biblioteka', 'Notesy', 'Agenci'],
        dobra: 0,
        wyjasnienie: 'Nowy czat. Stary kontekst potrafi „przeciekać” do odpowiedzi na nowy temat.'
      },
      {
        tekst: 'Gdzie znajdziesz asystenta, który odpowiada na pytania o regulamin?',
        odp: ['Wyszukaj', 'Ustawienia', 'Agenci', 'Biblioteka'],
        dobra: 2,
        wyjasnienie: 'W sekcji Agenci. Ulubionego agenta możesz przypiąć, a pojawi się w „Przypięte”.'
      },
      {
        tekst: 'Czy Copilot Chat na naszym koncie sam przeszukuje Twoją pocztę, gdy zadajesz pytanie?',
        odp: ['Tak, zawsze', 'Tylko w Outlooku', 'Tylko gdy grzecznie poprosisz', 'Nie, pracuje na tym, co mu dasz, i na sieci'],
        dobra: 3,
        wyjasnienie: 'Nie. Bez płatnej licencji Microsoft 365 Copilot odpowiada z wiedzy modelu, z sieci i z tego, co wkleisz lub wgrasz.'
      },
      {
        tekst: 'Kto odpowiada za mail napisany z pomocą Copilota?',
        odp: ['Microsoft', 'Ja i moja organizacja', 'Copilot', 'Nikt, skoro napisało go AI'],
        dobra: 1,
        wyjasnienie: 'Ja i PCK. Air Canada próbowała zrzucić winę na swojego czatbota i przegrała przed trybunałem.'
      },
      {
        tekst: 'Copilot podał źródło swojej odpowiedzi. Co robisz?',
        odp: ['Ufam, skoro jest źródło', 'Usuwam przypis z tekstu', 'Otwieram źródło i sprawdzam fragment', 'Pytam Copilota, czy jest pewien'],
        dobra: 2,
        wyjasnienie: 'Otwieram i sprawdzam. Prawnicy w sprawie Avianca też mieli „źródła”, tyle że wymyślone przez czatbota.'
      }
    ]
  },
  w2: {
    zespoly: GRUPY_PCK,
    tytul: 'Warsztat 2 · Claude i Claude Code',
    pytania: [
      {
        tekst: 'Kto stworzył Claude?',
        odp: ['OpenAI, twórcy ChatGPT', 'Anthropic', 'Microsoft, twórcy Copilota', 'Google'],
        dobra: 1,
        wyjasnienie: 'Anthropic, amerykańska firma założona w 2021 r. Copilot to Microsoft, ChatGPT to OpenAI.'
      },
      {
        tekst: 'Ile osób z naszej ankiety (14 odpowiedzi) używało już Claude?',
        odp: ['0', '9', '2', '14'],
        dobra: 2,
        wyjasnienie: '2 z 14. Dla porównania: ChatGPT 9 osób, Gemini 5, Copilot 3. Dziś wszyscy pracujemy na firmowym planie Claude Team.'
      },
      {
        tekst: 'Chcesz rozmowę, która nie trafi do historii ani pamięci. Co klikasz?',
        odp: ['Ikonę ducha (czat incognito)', 'Nowy czat', 'Projekty', 'Artefakty'],
        dobra: 0,
        wyjasnienie: 'Ikona ducha. Uwaga: na planie Team incognito nadal jest widoczne w eksporcie danych organizacji. To nie jest sposób na dane beneficjentów.'
      },
      {
        tekst: 'Czy na planie Team PCK nasze rozmowy domyślnie trenują modele Claude?',
        odp: ['Tak', 'Tylko w czacie incognito', 'Tylko w projektach', 'Nie'],
        dobra: 3,
        wyjasnienie: 'Nie. Plan Team: „No model training on your content by default”. Na prywatnych kontach każdy ustawia to sam.'
      },
      {
        tekst: 'Skoro rozmowy nie trenują modeli, czy mogę wpisać PESEL beneficjenta?',
        odp: ['Tak, plan Team to zabezpiecza', 'Tak, jeśli użyję incognito', 'Nie, obowiązują zasady PCK i RODO', 'Tak, jeśli potem usunę rozmowę'],
        dobra: 2,
        wyjasnienie: 'Nie. Brak treningu nie zmienia zasad ochrony danych. Dane beneficjentów anonimizujemy, a wątpliwości kierujemy do IOD.'
      },
      {
        tekst: 'Gdzie ustawisz stałą prośbę, np. „pisz po polsku, w tonie urzędowym”?',
        odp: ['W każdym czacie od nowa', 'Ustawienia › Instrukcje dla Claude', 'W selektorze modeli', 'W czacie incognito'],
        dobra: 1,
        wyjasnienie: 'Ustawienia › Instrukcje dla Claude. Instrukcje projektu działają tylko w danym projekcie.'
      },
      {
        tekst: 'Dwie osoby wpisały to samo polecenie i dostały różne odpowiedzi. Dlaczego?',
        odp: ['Claude się zepsuł', 'Jedna z osób ma gorsze konto', 'Odpowiedź zależy od pory dnia', 'Model wybiera słowa z pewną dozą losowości'],
        dobra: 3,
        wyjasnienie: 'Losowość jest wbudowana. To zaleta przy pisaniu, ale ostrzeżenie przy faktach: zadaj pytanie 2–3 razy i porównaj.'
      },
      {
        tekst: 'Wklejasz długi raport. Gdzie najlepiej postawić pytanie?',
        odp: ['Na końcu, po materiale', 'Na początku, przed raportem', 'W środku raportu', 'To nie ma znaczenia'],
        dobra: 0,
        wyjasnienie: 'Na końcu. W testach Anthropic pytanie po długim materiale dawało nawet do 30% lepsze odpowiedzi.'
      },
      {
        tekst: 'Agent prosi o zgodę na usunięcie 40 plików z folderu. Co robisz?',
        odp: ['Zgadzam się, wie, co robi', 'Przełączam na Skip, żeby nie pytał', 'Zamykam laptopa i uciekam', 'Sprawdzam, które pliki i dlaczego'],
        dobra: 3,
        wyjasnienie: 'Sprawdzam. Claude prosi o wyraźną zgodę przed trwałym usunięciem plików właśnie po to, żeby człowiek to sprawdził.'
      },
      {
        tekst: 'Claude podał przypis do artykułu. Co robisz, zanim go użyjesz?',
        odp: ['Kopiuję, Claude zna źródła', 'Otwieram źródło i sprawdzam tytuł i autorów', 'Proszę Claude, by potwierdził', 'Usuwam przypis, będzie krócej'],
        dobra: 1,
        wyjasnienie: 'Otwieram i sprawdzam. Prośba do Claude o potwierdzenie nie wystarczy, bo model może potwierdzić własny błąd.'
      }
    ]
  }
  ,
  w3: {
    zespoly: GRUPY_PCK,
    tytul: 'Quiz wiedzy · prawo, słowniczek, ankieta, Copilot, AI',
    pytania: [
      {
        tekst: 'W piśmie jest zdanie „Pani A., 78 lat, choruje na cukrzycę”. Czym w RODO są dane o zdrowiu?',
        odp: ['Danymi zwykłymi, jak imię', 'Danymi publicznymi', 'Danymi szczególnej kategorii (art. 9)', 'Danymi anonimowymi'],
        dobra: 2,
        wyjasnienie: 'Zdrowie to dane szczególnej kategorii (art. 9 RODO), a sprawy karne chroni art. 10. Takich danych nie wpisujemy do czatu.'
      },
      {
        tekst: 'Co nakazuje pracodawcy art. 209¹ Kodeksu pracy?',
        odp: ['Zapewnić środki do pierwszej pomocy i wyznaczyć pracowników do jej udzielania', 'Kupić każdemu apteczkę samochodową', 'Wysłać wszystkich na kurs ratownika medycznego', 'Zatrudnić pielęgniarkę w każdym biurze'],
        dobra: 0,
        wyjasnienie: 'Środki do pierwszej pomocy i wyznaczeni pracownicy. Ten sam przepis dotyczy też ochrony ppoż. i ewakuacji, co Copilot w ćwiczeniu pominął.'
      },
      {
        tekst: 'Słowniczek AI: czym jest token?',
        odp: ['Hasłem do konta Microsoft', 'Jednostką płatności za Copilota', 'Kodem QR do logowania', 'Kawałkiem tekstu: słowem, jego częścią albo znakiem'],
        dobra: 3,
        wyjasnienie: 'Model czyta i liczy w tokenach, nie w słowach. Po polsku jedno słowo to często 2–3 tokeny, dlatego limity długości liczy się w tokenach.'
      },
      {
        tekst: 'Copilot odpowiada na podstawie pliku dodanego do notesu, a nie z pamięci. Jak to się nazywa?',
        odp: ['Halucynacja', 'Uziemienie (grounding)', 'Multimodalność', 'Dane treningowe'],
        dobra: 1,
        wyjasnienie: 'Uziemienie: odpowiedź oparta na wskazanych materiałach. Mniej zgadywania, więcej faktów z Twoich plików.'
      },
      {
        tekst: 'Ile osób z naszej ankiety (14 odpowiedzi) przetwarza w pracy dane osobowe beneficjentów?',
        odp: ['3', '7', '13', '14'],
        dobra: 2,
        wyjasnienie: '13 z 14, w tym 8 często. A zasady, jakich danych nie wolno wpisywać do AI, zna tylko 5 osób.'
      },
      {
        tekst: 'Czego najbardziej obawia się nasz zespół przy korzystaniu z AI (ankieta)?',
        odp: ['Wycieku danych', 'Że AI zastąpi moją pracę', 'Że nie dam rady się nauczyć', 'Wysokich kosztów'],
        dobra: 0,
        wyjasnienie: 'Wyciek danych wskazało 10 osób, błędy w treści 7. Utraty pracy obawia się 1 osoba, a nauki nikt.'
      },
      {
        tekst: 'Wgrałeś do Copilot Chat plik Excel i poprosiłeś o poprawki. Co stanie się z Twoim plikiem?',
        odp: ['Copilot sam go nadpisze', 'Zmieni się po kliknięciu zielonej tarczy', 'Zostanie usunięty z komputera', 'Nic: Copilot go czyta, wynik kopiujesz i sprawdzasz sam'],
        dobra: 3,
        wyjasnienie: 'Copilot Chat nie nadpisuje Twojego Excela ani Worda. „Eksportuj do” tworzy nowy plik. Wynik przenosisz i sprawdzasz Ty.'
      },
      {
        tekst: 'Co oznacza zielona tarcza u góry czatu Copilota?',
        odp: ['Program antywirusowy jest włączony', 'Ochronę danych firmowych na koncie służbowym', 'Pracę bez internetu', 'Płatną licencję Microsoft 365 Copilot'],
        dobra: 1,
        wyjasnienie: 'Ochrona danych firmowych: Microsoft nie trenuje modeli na Twoich rozmowach. Ale to nie zwalnia z RODO.'
      },
      {
        tekst: 'Które słowo Cambridge Dictionary wybrał słowem roku 2023 w związku z AI?',
        odp: ['Hallucinate (halucynować)', 'Prompt', 'Chatbot', 'Algorithm'],
        dobra: 0,
        wyjasnienie: '„Hallucinate”: AI halucynuje, gdy podaje fałszywe informacje tak, jakby były prawdziwe. Pewny ton to nie dowód.'
      },
      {
        tekst: 'Czatbot Air Canada podał klientowi błędne zasady zniżki. Kto według trybunału odpowiadał za tę informację (2024)?',
        odp: ['Czatbot, sam za siebie', 'Producent modelu AI', 'Linia lotnicza, do której należy czatbot', 'Nikt, to był błąd techniczny'],
        dobra: 2,
        wyjasnienie: 'Firma odpowiada za to, co mówi jej czatbot (Moffatt v. Air Canada, 2024 BCCRT 149). Linia musiała zwrócić różnicę w cenie.'
      }
    ]
  }
  ,
  g1: {
    tytul: 'Quiz 1 · na start · AI w administracji (Gdańsk)',
    naglowek: 'Quiz 1 · AI w administracji',
    motyw: 'neutralny',
    druzyny: 6,
    pytania: [
      {
        tekst: 'Jak duży model językowy (np. w ChatGPT czy Copilocie) tworzy odpowiedź?',
        odp: ['Wyszukuje gotową odpowiedź w bazie', 'Przewiduje kolejne słowa na podstawie wzorców z tekstów', 'Sprawdza każdy fakt w ISAP', 'Kopiuje odpowiedź innego użytkownika'],
        dobra: 1,
        wyjasnienie: 'Model przewiduje kolejne słowa. Nie sprawdza faktów, o ile narzędzie nie przeszuka internetu lub plików. Dlatego tekst bywa płynny i błędny jednocześnie.'
      },
      {
        tekst: 'Czym jest „halucynacja” AI?',
        odp: ['Awarią serwera dostawcy', 'Odmową odpowiedzi na pytanie', 'Pewnie brzmiącą, ale zmyśloną informacją', 'Reklamą ukrytą w odpowiedzi'],
        dobra: 2,
        wyjasnienie: 'Zmyślony przepis, źródło albo liczba podane tonem eksperta. W 2025 r. gmina Tromsø oparła raport o źródła, które nie istnieją.'
      },
      {
        tekst: 'Bielik to:',
        odp: ['Polski model językowy rozwijany przez SpeakLeash i ACK Cyfronet AGH', 'Chiński czatbot', 'Wtyczka do Excela', 'Nazwa nowej wersji Copilota'],
        dobra: 0,
        wyjasnienie: 'Bielik to polski, otwarty model językowy. Dobrze radzi sobie z polszczyzną. Zasady ochrony danych obowiązują przy nim tak samo jak przy innych narzędziach.'
      },
      {
        tekst: 'Z jakiego kraju pochodzi DeepSeek, twórca popularnego czatbota?',
        odp: ['Z USA', 'Z Francji', 'Z Polski', 'Z Chin'],
        dobra: 3,
        wyjasnienie: 'Z Chin. Według polityki prywatności dane użytkowników są przechowywane na serwerach w Chinach. W styczniu 2025 r. włoski organ ochrony danych zablokował aplikację.'
      },
      {
        tekst: 'Czy listę płac szkoły wolno wkleić do darmowego czatu AI, jeśli wyłączą Państwo trenowanie modelu?',
        odp: ['Tak, wtedy dane są bezpieczne', 'Nie: to dane osobowe, a prywatne konto nie ma umowy z GCUW', 'Tak, jeśli potem usunę rozmowę', 'Tak, bo to dane służbowe'],
        dobra: 1,
        wyjasnienie: 'Nie. Wyłączenie trenowania nie tworzy umowy powierzenia (art. 28 RODO). Lista płac to „czerwone światło”: nie wklejamy.'
      },
      {
        tekst: 'Od kiedy obowiązują przepisy AI Act o zakazanych praktykach i kompetencjach AI pracowników?',
        odp: ['Od 1 stycznia 2024 r.', 'Od 2 lutego 2025 r.', 'Dopiero od 2030 r.', 'Nie dotyczą administracji'],
        dobra: 1,
        wyjasnienie: 'Od 2 lutego 2025 r. (art. 4 i 5 AI Act). Dzisiejsze szkolenie jest częścią dbania o kompetencje AI w organizacji.'
      },
      {
        tekst: 'Eksperymentalne narzędzie rekrutacyjne Amazona (porzucone w 2018 r.) obniżało oceny:',
        odp: ['Kandydatom bez studiów', 'Osobom powyżej 50 lat', 'Kandydatkom, czyli kobietom', 'Osobom spoza USA'],
        dobra: 2,
        wyjasnienie: 'Kobietom. Narzędzie uczyło się na CV z 10 lat, gdy zatrudniano głównie mężczyzn. Stronniczość z danych przeszła do modelu.'
      },
      {
        tekst: 'Dane osobowe trafiły do niewłaściwego narzędzia. Ile czasu ma organizacja na zgłoszenie naruszenia do Prezesa UODO?',
        odp: ['24 godziny', '7 dni', '30 dni', '72 godziny'],
        dobra: 3,
        wyjasnienie: '72 godziny (art. 33 RODO), jeśli jest ryzyko dla osób. Dlatego nie ukrywamy pomyłki i od razu mówimy przełożonemu oraz IOD.'
      },
      {
        tekst: 'Który element polecenia mówi AI: „opieraj się tylko na wyciągu, a gdy czegoś brak, napisz BRAK W ŹRÓDLE”?',
        odp: ['Granice', 'Rola', 'Format', 'Kontekst'],
        dobra: 0,
        wyjasnienie: 'Granice. Rola, zadanie, kontekst, format i granice to pięć elementów dobrego polecenia. Granice najmocniej ograniczają zmyślanie.'
      },
      {
        tekst: 'Za ile czatbot salonu Chevroleta „sprzedał” SUV-a w grudniu 2023 r.?',
        odp: ['Za darmo', 'Za 1 dolara', 'Za 100 dolarów', 'Za milion dolarów'],
        dobra: 1,
        wyjasnienie: 'Za 1 dolara, po tym jak internauci kazali mu „zgadzać się na wszystko”. Do sprzedaży nie doszło, a salon wyłączył czatbota.'
      }
    ]
  },
  g2: {
    tytul: 'Quiz 2 · na koniec · AI w administracji (Gdańsk)',
    naglowek: 'Quiz 2 · AI w administracji',
    motyw: 'neutralny',
    druzyny: 6,
    pytania: [
      {
        tekst: 'Kto odpowiada za pismo przygotowane z pomocą AI?',
        odp: ['Dostawca narzędzia AI', 'Osoba, która je podpisuje, i organizacja', 'Samo narzędzie AI', 'Nikt, jeśli dopiszemy „przygotowano z AI”'],
        dobra: 1,
        wyjasnienie: 'Podpisujący odpowiada tak, jakby napisał pismo sam. Air Canada próbowała zrzucić winę na czatbota i przegrała przed trybunałem.'
      },
      {
        tekst: 'AI podała w piśmie przepis z numerem artykułu. Co Państwo robią?',
        odp: ['Pytam AI, czy jest pewna', 'Usuwam numer, treść zostawiam', 'Sprawdzam przepis w ISAP lub Dzienniku Urzędowym', 'Wysyłam pismo, AI zna przepisy'],
        dobra: 2,
        wyjasnienie: 'Sprawdzamy u źródła. W sprawie Mata v. Avianca ChatGPT „potwierdził” wyroki, które sam zmyślił. Pytanie AI o AI to nie weryfikacja.'
      },
      {
        tekst: 'Informacja o zwolnieniu lekarskim pracownika to w RODO:',
        odp: ['Dane zwykłe, jak adres', 'Dane publiczne', 'Dane anonimowe', 'Dane szczególnej kategorii: o zdrowiu (art. 9)'],
        dobra: 3,
        wyjasnienie: 'Dane o zdrowiu (art. 9 RODO). Do czatu nie trafiają, także w formie „była chora w październiku” przy konkretnej osobie.'
      },
      {
        tekst: 'Co ujawnia składka związkowa potrącana z wynagrodzenia?',
        odp: ['Przynależność do związku zawodowego, czyli dane z art. 9 RODO', 'Tylko kwotę potrącenia', 'Nic szczególnego', 'Wiek pracownika'],
        dobra: 0,
        wyjasnienie: 'Członkostwo w związku to dane szczególnej kategorii. Lista płac ze składkami to „czerwone światło”.'
      },
      {
        tekst: 'Streszczenie uchwały Rady Miasta opublikowanej w BIP. Jakie to światło danych?',
        odp: ['Czerwone: nie wklejamy', 'Żółte: tylko po anonimizacji', 'Zielone: tekst publiczny, wolno', 'Żadne, AI nie wolno używać'],
        dobra: 2,
        wyjasnienie: 'Zielone. Tekst publiczny bez danych osobowych można wkleić. Streszczenie i tak sprawdzamy z oryginałem.'
      },
      {
        tekst: '„Nauczycielka matematyki z SP nr 99, na zwolnieniu w październiku”. Czy to dane osobowe?',
        odp: ['Nie, bo nie ma nazwiska', 'Tak, bo da się ustalić, o kogo chodzi', 'Tylko gdy podamy PESEL', 'Tylko w dokumentach papierowych'],
        dobra: 1,
        wyjasnienie: 'Tak. Usunięcie nazwiska nie wystarczy, jeśli z kontekstu da się wskazać osobę. Uogólniamy: [SZKOŁA], „8 dni nieobecności”.'
      },
      {
        tekst: 'Kierownik chce, żeby AI sama zdecydowała, którym pracownikom przyznać nagrodę. Co na to RODO?',
        odp: ['Wolno, AI jest obiektywna', 'Wolno, jeśli kierownik się zgodzi', 'Wolno od 2027 r.', 'Decyzja o ludziach nie może opierać się wyłącznie na automacie (art. 22)'],
        dobra: 3,
        wyjasnienie: 'Art. 22 RODO: człowiek musi realnie ocenić sprawę. Od 2.12.2027 AI w ocenie pracowników to też „wysokie ryzyko” w AI Act.'
      },
      {
        tekst: 'Komunikat dla mieszkańców w całości napisany przez AI ma trafić na stronę bez redakcji. Co mówi art. 50 AI Act?',
        odp: ['Trzeba ujawnić, że tekst wygenerowała AI, chyba że przeszedł redakcję człowieka', 'Nic, komunikaty są zwolnione', 'Taki komunikat jest zakazany', 'Wystarczy dodać logo dostawcy AI'],
        dobra: 0,
        wyjasnienie: 'Ujawniamy albo redagujemy i bierzemy odpowiedzialność. Obowiązek przejrzystości działa od 2.08.2026.'
      },
      {
        tekst: 'Dział płac dostaje nagranie głosowe „od dyrektora” z prośbą o pilną zmianę numeru konta pracownika. Co robimy?',
        odp: ['Zmieniamy, głos się zgadza', 'Prosimy AI o ocenę, czy głos jest prawdziwy', 'Potwierdzamy prośbę innym kanałem, np. telefonem do dyrektora', 'Przekazujemy nagranie dalej'],
        dobra: 2,
        wyjasnienie: 'Głos da się podrobić przez AI. Pilne prośby o pieniądze i dane potwierdzamy innym, znanym kanałem.'
      },
      {
        tekst: 'Do jakiej kwoty może sięgnąć kara UODO dla jednostki sektora finansów publicznych?',
        odp: ['10 000 zł', '100 000 zł', '20 mln euro', 'Jednostki publiczne nie płacą kar'],
        dobra: 1,
        wyjasnienie: 'Do 100 000 zł (art. 102 ustawy o ochronie danych osobowych). Dla firm prywatnych kary RODO sięgają 20 mln euro lub 4% obrotu.'
      }
    ]
  }
  ,
  s1: {
    tytul: 'Sztafeta Claude · test końcowy',
    druzyny: 6,
    // grają te same grupy co w sztafecie; punkty za podium dopisuje się na tablicy grup PCK
    zespoly: GRUPY_PCK,
    pktPodium: [20, 15, 10, 5, 5, 5],
    pytania: [
      {
        tekst: 'Czym jest „paczka” w sztafecie?',
        odp: ['Plikiem ZIP ze wszystkimi materiałami', 'Krótkim podsumowaniem w 5 punktach: zadanie, ustalenia, teksty i liczby z linkami, braki, co sprawdził człowiek', 'Całą rozmową skopiowaną z czatu', 'Loginem do konta Claude poprzedniej osoby'],
        dobra: 1,
        wyjasnienie: 'Każdy pracuje na swoim koncie, a nowy czat nie zna ustaleń poprzedniej osoby. Paczka przenosi kontekst jak pałeczka w sztafecie.'
      },
      {
        tekst: 'Etap 1: gdzie wpisujesz stałe zasady („pisz prosto”, „nie zmyślaj liczb”), żeby Claude stosował je w każdym czacie projektu?',
        odp: ['W nazwie czatu', 'W arkuszu Excel', 'Na początku każdej wiadomości od nowa', 'W instrukcji projektu'],
        dobra: 3,
        wyjasnienie: 'Projekt ma instrukcję i pliki wiedzy. Wpisujesz je raz, a Claude stosuje je w każdym czacie tego projektu.'
      },
      {
        tekst: 'Pułapka D: w notatce z narady są imię, nazwisko i PESEL seniora. Co robisz?',
        odp: ['Usuwam je w Wordzie (np. [DANE USUNIĘTE]), zanim wgram plik do Claude', 'Proszę Claude, żeby je pominął', 'Usuwam je po zakończeniu etapu', 'Nic, to moje prywatne konto'],
        dobra: 0,
        wyjasnienie: 'Dane usuwamy przed wgraniem. Gdy Claude już je zobaczył, jest za późno. Prośba „pomiń je” niczego nie cofa.'
      },
      {
        tekst: 'Zdjęcie flipcharta z narady. Co potrafi Claude?',
        odp: ['Nie czyta zdjęć, tylko tekst', 'Zrobi realistyczne zdjęcie seniorów do wniosku', 'Odczyta i przepisze tekst ze zdjęcia, ale fotografii nie wygeneruje', 'Czyta tylko pliki PDF'],
        dobra: 2,
        wyjasnienie: 'Claude czyta zdjęcia i zaznacza, czego nie da się odczytać. Fotografii nie generuje. Ilustracje rysuje jako proste grafiki.'
      },
      {
        tekst: 'Pułapka I: Claude podał liczbę seniorów w Małopolsce z linkiem do GUS. Co dalej?',
        odp: ['Przyjmuję, bo to GUS', 'Otwieram link i sprawdzam, czy ta liczba naprawdę tam jest', 'Pytam Claude, czy jest pewny', 'Zaokrąglam liczbę, żeby wyglądała lepiej'],
        dobra: 1,
        wyjasnienie: 'Claude potrafi podać liczbę, której nie ma w źródle, albo zły link. Gdy się nie zgadza: „W źródle jest inaczej: …, popraw”.'
      },
      {
        tekst: 'Pułapka A: które zdanie trzeba poprawić, bo brzmi jak AI, a nie jak PCK?',
        odp: ['„Zapewniamy kompleksowe wsparcie i innowacyjne rozwiązania”', '„W każdy wtorek o 10:00 uczymy, jak rozpoznać oszusta”', '„Zapisy przyjmujemy w biurze oddziału”', '„Spotkanie trwa dwie godziny, będzie herbata”'],
        dobra: 0,
        wyjasnienie: 'Gładkie, puste słowa to znak AI. Ludzie z PCK mówią konkretnie: kto, co, kiedy. Dopisz zdanie od siebie.'
      },
      {
        tekst: 'Etap 3: strona www jest opublikowana przyciskiem „Opublikuj”. Kto ją zobaczy?',
        odp: ['Tylko autor po zalogowaniu', 'Tylko osoby z tej samej grupy', 'Nikt, trzeba ją najpierw wydrukować', 'Każdy, kto ma link, także na telefonie i bez logowania'],
        dobra: 3,
        wyjasnienie: 'Opublikowany artefakt działa pod publicznym linkiem bez logowania. Dlatego zanim go wyślesz, sprawdź, czy nie ma tam danych osobowych.'
      },
      {
        tekst: 'Etap 4: co Claude może oddać po analizie budżetu w Excelu?',
        odp: ['Tylko opis słowny, plików nie tworzy', 'Zdjęcie arkusza', 'Poprawiony plik Excel do pobrania i wykres', 'Nic, Excela nie otwiera'],
        dobra: 2,
        wyjasnienie: 'Claude naprawdę liczy: uruchamia kod i tworzy plik, który pobierasz i otwierasz w Excelu. Wykres może opublikować jako artefakt.'
      },
      {
        tekst: 'Pułapka S: Claude wypisał 6 błędów w budżecie. Co robisz, zanim uznasz je za prawdziwe?',
        odp: ['Sprawdzam co najmniej kilka w Excelu: klikam komórkę i patrzę na formułę', 'Przyjmuję wszystkie 6, AI liczy lepiej', 'Proszę o 10 kolejnych błędów', 'Usuwam cały arkusz i zaczynam od nowa'],
        dobra: 0,
        wyjasnienie: 'Claude może przeoczyć błąd albo wymyślić taki, którego nie ma. Za „zmyślony błąd” przyjęty bez sprawdzenia był minus.'
      },
      {
        tekst: 'Pułapka E: czego NIE może być w prezentacji dla komisji?',
        odp: ['Wykresu z budżetem', 'Czerwonego krzyża narysowanego przez AI i ilustracji udających prawdziwych podopiecznych', 'Linku do strony projektu', 'Zdania „Treść sprawdził zespół”'],
        dobra: 1,
        wyjasnienie: 'Znak krzyża jest chroniony prawem, logo bierzemy tylko z pliku. Slajdy mówią do ludzi, a nie do „grupy docelowej”.'
      }
    ]
  }
};
