# Quiz na żywo DASIE (jak Mentimeter)

Prosty quiz A/B/C/D dla sali szkoleniowej. Prowadzący pokazuje pytania na rzutniku, uczestnicy głosują telefonem po zeskanowaniu kodu QR. Bez kont, bez logowania, bez instalowania aplikacji.

- Ekran prowadzącego: `https://mmadej7799-ship-it.github.io/sda/quiz/prowadzacy.html`
- Strona uczestnika: `https://mmadej7799-ship-it.github.io/sda/quiz/` (QR prowadzi tu sam, z kodem)

## Na sali

1. Otwórz ekran prowadzącego na komputerze podłączonym do rzutnika.
2. Wybierz zestaw (Warsztat 1 Copilot albo Warsztat 2 Claude) i czas na odpowiedź, kliknij „Otwórz pokój quizu”.
3. Uczestnicy skanują kod QR, wpisują pseudonim. Na ekranie widać, kto dołączył.
4. „Zacznij quiz”, a potem klawisz spacji: pytanie z wykresem na żywo → poprawna odpowiedź z wyjaśnieniem → ranking → następne pytanie.
5. Na końcu podium i tabela „jak poszło w pytaniach”. Przycisk „Pobierz wyniki (CSV)” zapisuje wyniki do Excela.

Odświeżenie strony nie kasuje quizu: na ekranie startowym pojawi się „Wznów ten quiz”. Telefon uczestnika po odświeżeniu też wraca do gry.

Punkty: 500 za dobrą odpowiedź plus do 500 za szybkość.

## Zestawy

- `w1`, `w2`, `w3`: szkolenia PCK (wygląd PCK).
- `g1` (quiz na start) i `g2` (quiz na koniec): warsztat „AI w administracji publicznej” (wygląd neutralny, 3 zespoły domyślnie).
- `s1` (Sztafeta Claude · test końcowy): 10 pytań po sztafecie PCK; 6 zespołów „Grupa 1–6” w kolorach tablicy PCK, na końcu lista punktów za podium (20/15/10, pozostałe po 5) do dopisania na tablicy grup. Zestaw może mieć własne `zespoly` i `pktPodium`.
- Zestawy PCK (bez wyglądu neutralnego) losują buźki 3D PCK z `buzki/` (50 obrazków); zestawy neutralne (g1, g2) zostają przy ikonkach SVG.
- Zestawy PCK mają 6 grup `GRUPY_PCK` (pytania.js) ze stałymi buźkami jak na tablicy grup PCK (45, 8, 28, 16, 19, 23). Gdy na tablicy zmieni się maskotka, popraw `ik` w GRUPY_PCK. Zestaw w1 domyślnie gra w 6 grupach.
- Link prosto do zestawu: `prowadzacy.html?zestaw=g1`.

## Zespoły i tablica drużyn

- Na ekranie startowym „Podział na zespoły”: bez podziału albo 3–6 zespołów (Orły, Sowy, Lisy, Wilki, Bobry, Żubry). Uczestnik wybiera zespół na telefonie; telefon pamięta wybór do końca dnia.
- Punkty zespołu = średnia punktów osób + premia +200 za każde pytanie, na które co najmniej 3/4 zespołu odpowie dobrze.
- Na końcu quizu „Przenieś do tablicy drużyn” dopisuje punkty za miejsca (10, 7, 5, 3, 2, 1) do `tablica.html`. Tam prowadzący dopisuje punkty za pracę z AI w ćwiczeniach. Tablica zapisuje się w przeglądarce komputera prowadzącego.

## Ikonki

Każdy uczestnik dostaje losową ikonkę z 40 (rysowane w SVG w `ikony.js`) i może wylosować inną.

## Zmiana pytań

Pytania są w pliku `pytania.js`. Każde ma treść, cztery odpowiedzi, numer poprawnej (0 = A, 1 = B, 2 = C, 3 = D) i wyjaśnienie wyświetlane po odsłonięciu.

## Jak to działa technicznie

Strony są statyczne (GitHub Pages). Głosy i stan quizu płyną na żywo przez darmowy, publiczny serwer MQTT (EMQX, a gdy nie odpowiada: HiveMQ, potem Mosquitto). Ostatnia cyfra kodu quizu mówi telefonom, którego serwera użył prowadzący. Wysyłane są tylko pseudonimy i litery odpowiedzi; nie wpisuj tam danych osobowych.

Jeśli sieć w budynku blokuje połączenie, uczestnicy mogą przełączyć telefon na dane komórkowe, a prowadzący udostępnić internet z telefonu.

Biblioteki w `lib/`: mqtt.js 5.10.1 (MIT), qrcode-generator 1.4.4 (MIT).
