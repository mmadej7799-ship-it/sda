# Kreator CV

Aplikacja w przeglądarce do tworzenia CV — bez instalacji i bez serwera. Działa na komputerze i na telefonie.

## Uruchomienie

Otwórz `index.html` w przeglądarce (albo uruchom `python3 -m http.server` i wejdź na http://localhost:8000).

## Funkcje

- Formularz z podglądem CV na żywo (format A4, skalowany do szerokości ekranu)
- Na telefonie: zakładki **Edycja / Podgląd** na dole ekranu, zwijane sekcje formularza, duże pola dotykowe
- Sekcje: dane osobowe, zdjęcie, podsumowanie, doświadczenie, wykształcenie, certyfikaty i kursy (przełącznik Certyfikat / Kurs przy każdym wpisie; nagłówek „Certyfikaty”, „Kursy” albo „Certyfikaty i kursy” zależnie od wpisów), umiejętności (z poziomem), języki, zainteresowania, klauzula RODO
- 7 szablonów (Nowoczesny, Klasyczny, Minimalny, Wyrazisty, Infografika, Elegancki, Kompaktowy) i 14 kolorów akcentu plus własny (m.in. stalowy niebieski, granatowy, burgund, malinowy, beżowy, szarobeżowy, popielaty, grafitowy, czarny — każdy czytelny z białym tekstem)
  - Infografika: ikonki przy telefonie, e-mailu, miejscowości i stronie (LinkedIn i GitHub rozpoznawane po adresie), ikonki sekcji, umiejętności jako pierścienie, języki jako kropki A1–C2
- Dodawanie, usuwanie i zmiana kolejności pozycji
- Automatyczny zapis w przeglądarce (localStorage)
- **Sprawdź CV pod ATS** (przycisk nad formularzem i menu „Plik”) — ocena 0–100 i lista poprawek (kontakt, stanowisko, podsumowanie, daty w jednym formacie, punkty z liczbami, liczba umiejętności, długość, emotikony, RODO), porównanie słów kluczowych z treścią ogłoszenia oraz podgląd „tak widzi Cię system ATS”. To sprawdzenie według reguł, nie odpowiedź prawdziwego ATS (`ats.js`)
- **Moje CV** (pasek nad formularzem) — kilka wersji CV naraz, każda z własnym listem motywacyjnym: „+ Nowe”, „Duplikuj”, „Zmień nazwę”, „Usuń” i przełączanie z listy. Otwarta wersja jest w `cv-builder:v1`, pozostałe w `cv-builder:cv:<id>`, lista nazw w `cv-builder:list`
- **Dopasuj CV do ogłoszenia** (w panelu ATS) — kliknięcie brakującego słowa kluczowego dodaje je do umiejętności, „Utwórz wersję CV pod to ogłoszenie” robi kopię nazwaną od stanowiska i firmy, a na claude.ai „Zaproponuj poprawki (AI)” podsuwa nowe stanowisko, podsumowanie, punkty doświadczenia i umiejętności (tylko z faktów w CV); każdą propozycję zatwierdza się osobno
- **Wczytaj CV z pliku** (PDF, Word .docx, ODT, TXT) — aplikacja wyciąga tekst (PDF przez pdf.js, także z układem dwukolumnowym), rozpoznaje sekcje po polsku, ukraińsku i angielsku i wstawia treść do szablonu; na claude.ai porządkuje ją Claude. Potem otwiera się sprawdzenie ATS (`import.js`)
- **Pobierz Word (DOCX)** (menu „Plik”) — edytowalny dokument Word dla CV i listu: jedna kolumna bez tabel, prawdziwe nagłówki i punktory, umiejętności jako zwykła lista, metadane (tytuł, autor, słowa kluczowe), kolor akcentu, zdjęcie przypięte z prawej; generowany w przeglądarce bez bibliotek (`docx.js`)
- **Zapisz / Wczytaj kopię danych** (menu „Plik”) — plik JSON ze wszystkimi danymi; tak przeniesiesz CV między urządzeniami albo zrobisz kopię zapasową
- **Pobierz PDF** — do wyboru:
  - **PDF do systemów ATS** (zalecany do formularzy online): prawdziwy tekst z osadzoną czcionką, jedna kolumna, daty w linii ze stanowiskiem, metadane; budowany przez jsPDF (`pdf-ats.js`) z czcionką `fonts/cvsans-*.ttf`
  - **PDF graficzny** (do maila i druku): wygląd jak w podglądzie; lokalnie przez okno drukowania, na claude.ai jako obraz strony (html2pdf.js) — taki obraz nie jest czytelny dla ATS
- **List motywacyjny** (przełącznik „CV / List” w nagłówku):
  - dane nadawcy, kolor i szablon pobierane z CV
  - oferta pracy (stanowisko, firma, treść ogłoszenia), adresat, miejscowość i data (domyślnie dzisiejsza)
  - układ polskiego listu: data w prawym górnym rogu, adresat, „Dotyczy:”, zwrot grzecznościowy, podpis, opcjonalna klauzula RODO
  - **Wstaw szkic z CV** — gotowy tekst zbudowany z doświadczenia i umiejętności, z wyborem tonu i formy gramatycznej (żeńska / męska / neutralna)
  - **Napisz z AI** (tylko w wersji na claude.ai) — Claude pisze list na podstawie CV i ogłoszenia, bez dopisywania faktów spoza CV
- **Języki: polski, ukraiński, angielski** — osobno język interfejsu (PL / UA / EN w nagłówku) i język dokumentu (CV i list); przy pierwszym wejściu wybierany według języka telefonu. Tłumaczenia są w `i18n.js`
- Umiejętności ze słupkami poziomu albo bez (przełącznik „Pokazuj poziom”) — wtedy jako etykiety
- **Wyjustuj tekst** — wyrównanie do obu krawędzi: przełącznik pod kolorami (CV) i w treści listu (domyślnie włączony); działa w podglądzie, PDF graficznym, PDF do ATS (słowo po słowie, bez rozstrzelonych linii) i Wordzie
- Tryb jasny i ciemny interfejsu
- Przy pierwszym uruchomieniu formularz jest wypełniony przykładem; „Zacznij od zera” go czyści

## Licznik (GoatCounter)

W `app.js` ustaw `GOATCOUNTER = 'nazwa'` (nazwa konta z `nazwa.goatcounter.com`). Liczone są wejścia na stronę oraz kliknięcia „Pobierz PDF” i „Pobierz Word”. Bez ciasteczek; dane z formularza nigdy nie są wysyłane. Pusta nazwa = licznik wyłączony.

## Publikacja w internecie (GitHub Pages)

1. `python3 scripts/build-artifact.py --standalone dist/strona/index.html` — jeden plik ze wszystkim w środku plus folder `dist/strona/fonts/` (potrzebny do „PDF do ATS”; wgraj go obok `index.html`). Strona na tej gałęzi działa też wprost z plików repozytorium.
2. W repozytorium na GitHubie: **Add file → Upload files**, wgraj plik do gałęzi `main`.
3. **Settings → Pages → Build and deployment**: Source „Deploy from a branch”, Branch `main`, folder `/ (root)`, **Save**.
4. Po 1–2 minutach strona działa pod `https://<użytkownik>.github.io/<repozytorium>/`.

Darmowe GitHub Pages wymaga publicznego repozytorium. Na zwykłej stronie nie ma przycisku „Napisz z AI” ani rozpoznawania CV przez AI (działają tylko na claude.ai) — CV z pliku rozpoznają wtedy reguły.

## Wersja jednoplikowa

`python3 scripts/build-artifact.py` łączy `index.html`, `styles.css` i wszystkie skrypty w jeden plik `dist/kreator-cv.html` (do publikacji jako Artifact na claude.ai).

## Struktura

- `index.html` — układ strony i szablony pozycji formularza
- `styles.css` — style edytora, szablonów CV, widoku mobilnego i wydruku
- `docx.js` — budowanie plików Word (DOCX)
- `ats.js` — sprawdzanie CV pod ATS i wspólny, jednokolumnowy układ treści
- `pdf-ats.js` — „PDF do ATS” (jsPDF, prawdziwy tekst)
- `import.js` — wczytywanie CV z PDF / Word / ODT / TXT i rozpoznawanie sekcji
- `fonts/` — CV Builder Sans (okrojony Carlito, licencja SIL OFL w `fonts/OFL.txt`) do PDF dla ATS
- `vendor/` — pdf.js 3.11.174 (Apache 2.0) i jsPDF 2.5.1 (MIT) dołączone do aplikacji; cdnjs służy tylko jako zapasowe źródło

Przy każdej zmianie plików aplikacji podnieś wersję `?v=…` w adresach plików w `index.html` — inaczej telefony mogą przez jakiś czas używać starego `app.js` z nowym `index.html`.
- `i18n.js` — tłumaczenia (interfejs, teksty dokumentów, szkice listu, przykłady)
- `app.js` — logika: stan, renderowanie podglądu, zapis, import/eksport, PDF
- `scripts/build-artifact.py` — budowanie wersji jednoplikowej
