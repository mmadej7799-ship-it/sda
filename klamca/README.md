# Gra w kłamcę (warsztat GCUW, po obiedzie)

AI pisze 5 zdań o ochronie danych, jedno fałszywe. Drużyny wklejają zdania telefonem, rzutnik pokazuje je po kolei, pozostałe drużyny wskazują fałsz. Bez kont i logowania, działa z dowolnym narzędziem AI.

- Ekran prowadzącego: `https://mmadej7799-ship-it.github.io/sda/klamca/prowadzacy.html`
- Telefony: `https://mmadej7799-ship-it.github.io/sda/klamca/` (QR z kodem gry na ekranie)

## Przebieg

1. Prowadzący wybiera liczbę drużyn (3–6), czas na zgadywanie (30/60/90 s) i źródło zdań: „Z AI drużyn” albo „Gotowe zestawy” (6 zestawów o RODO z wyjaśnieniem).
2. Jeden telefon na drużynę skanuje QR, wybiera drużynę, kopiuje polecenie do swojego AI, wkleja odpowiedź, „Podziel na zdania”, „Wyślij na ekran”.
3. „Zaczynamy zgadywanie”: runda na drużynę. Autorzy wpisują do AI „ROZWIĄZANIE” i zaznaczają fałsz w telefonie, reszta głosuje.
4. „Odkryj kłamstwo”: pieczątka KŁAMSTWO, kto co wskazał. Kliknięcie zdania zmienia rozstrzygnięcie (gdy AI pomyliło własną zagadkę: rozstrzygają materiały, nie AI).
5. Wyniki końcowe: „Detektywi dnia”, „Mistrzowie kamiennej twarzy”, zestawienie drużyn, morał.

Gra jest bez punktów (decyzja prowadzącego, 6.12): tylko dla zabawy, nic nie trafia na tablicę drużyn.

Odświeżenie ekranu prowadzącego nie kasuje gry („Wznów przerwaną grę”). Synchronizacja jak w quizie: `../quiz/wspolne.js` (publiczne serwery MQTT naraz). Maskotki drużyn w `img/` jak na tablicy drużyn Gdańsk.
