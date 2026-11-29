# Sztafeta Claude: tablica postępu na żywo

Tablica do gry szkoleniowej „Sztafeta Claude” (szkolenie DASIE, warsztat 2). 6 grup po 5 osób przechodzi 5 etapów; każda grupa zgłasza ukończenie etapu telefonem, a rzutnik pokazuje postęp, zegar etapu i galerię linków do wyników.

- Tablica (rzutnik): `https://mmadej7799-ship-it.github.io/sda/sztafeta/tablica.html`
- Ekran grupy (telefon): `https://mmadej7799-ship-it.github.io/sda/sztafeta/` (QR na tablicy prowadzi tu sam, z kodem)

## Na sali

1. Otwórz tablicę na komputerze z rzutnikiem i kliknij „Otwórz nową tablicę”.
2. Kliknij mały kod QR, żeby go powiększyć. Osoba w niebieskim kapeluszu skanuje go i wybiera numer grupy.
3. „Start etapu (25 min)” uruchamia grę i zegar (spacja: pauza). Przed kolejnym etapem: „Nowy etap: zeruj zegar”, potem start.
4. Grupa po etapie: wkleja link do wyniku (np. opublikowany artefakt Claude) i paczkę dla następnej osoby, klika „Etap N gotowy”. Następna osoba widzi paczkę na swoim telefonie i może ją skopiować.
5. Po etapie 3 kliknij „Zwrot akcji!”: komunikat pojawia się na rzutniku i na telefonach.
6. „Pobierz wyniki (CSV)” zapisuje czasy i linki.

Odświeżenie strony nie kasuje gry (stan zapisany w przeglądarce prowadzącego).

## Technicznie

Statyczne strony, ten sam mechanizm co quiz (`../quiz/wspolne.js`, publiczne serwery MQTT bez kont). Paczki i linki widzi każdy, kto zna kod tablicy: wpisujemy tylko dane fikcyjne, nigdy dane osobowe.
