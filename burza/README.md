# Burza mózgów GCUW (Gdańsk, 7–9.12.2026)

Interaktywna tablica na start szkolenia „Bezpieczne i odpowiedzialne wykorzystanie AI w administracji publicznej”. Uczestnicy skanują kod QR i z telefonu, bez logowania i bez konta w żadnym narzędziu AI, wpisują krótkie odpowiedzi na 6 pytań. Odpowiedzi pojawiają się na żywo na rzutniku.

- Rzutnik (prowadzący): `https://mmadej7799-ship-it.github.io/sda/burza/ekran.html`
- Telefon: `https://mmadej7799-ship-it.github.io/sda/burza/?k=KOD`

## Sesje (stałe kody, więc QR można wydrukować wcześniej)

| Dzień | Kod |
|---|---|
| 7 grudnia | 577475 |
| 8 grudnia | 153939 |
| 9 grudnia | 337420 |
| Próba | 414205 |

## Na rzutniku

- Siatka 6 pytań z karteczkami; klik w pytanie albo klawisz 1–6 = jedno pytanie na cały ekran, 0/Esc = powrót, Q = duży kod QR.
- Grupowanie (widok jednego pytania): kliknij karteczki → „Połącz w grupę” z nazwą; albo przeciągnij karteczkę na grupę lub na inną karteczkę.
- „Na telefonach tylko to pytanie”: telefony pokazują tylko bieżące pytanie (prowadzenie pytanie po pytaniu).
- „Zasłoń wpisy” rozmywa treść (żeby nikt nie sugerował się innymi), „Zamknij wpisy”, usuwanie (×) i „Przywróć usunięte”.
- Eksport: „Przygotuj dla AI” (gotowe polecenie: potrzeby grupy + 4–5 ćwiczeń na dziś), CSV, .txt, „Drukuj / PDF”.
- „Wyczyść tablicę” (dwa kliknięcia) zaczyna dzień od nowa.

## Jak działa dostarczanie

Publiczne serwery MQTT bez kont, jak quiz (`../quiz/wspolne.js`, połączenie ze wszystkimi serwerami naraz). Każdy wpis to krótka wiadomość tekstowa „retained”. Telefon trzyma wpis, dopóki rzutnik go nie potwierdzi (status „✓ na tablicy”), i ponawia wysyłkę co 8 s. Wpisy dochodzą także wtedy, gdy rzutnik jest zamknięty. Przeglądarka prowadzącego jest archiwum (osobno dla każdego dnia) i przy otwarciu odtwarza wpisy na serwerach.

Test lokalny: `?broker=ws://127.0.0.1:8888` w adresie obu stron.
