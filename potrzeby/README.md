# Mapa potrzeb AI (PCK, szkolenie DASIE)

Tablica online w formie mapy myśli. Pracownicy dopisują zadania, które zabierają im dużo czasu, a na koniec prowadzący jednym kliknięciem przygotowuje zestawienie dla AI, które zaproponuje rozwiązania.

- `mapa.html`: widok prowadzącego (rzutnik). Tworzy mapę, pokazuje kod QR, link dla pracowników, eksport dla AI (.txt), CSV, moderację wpisów.
- `index.html?k=KOD`: formularz dla pracownika (telefon lub komputer), bez logowania.

Działa na darmowych serwerach MQTT (jak quiz i Sztafeta). Każdy wpis i głos to osobna wiadomość „retained”, więc pracownicy mogą wpisywać także wtedy, gdy mapa prowadzącego jest zamknięta. Przeglądarka prowadzącego jest archiwum: przy każdym otwarciu zapisuje nowe wpisy i odtwarza na serwerze wszystkie zapisane, gdyby darmowy serwer coś zgubił. Dlatego prowadzący otwiera mapę raz dziennie i co jakiś czas pobiera CSV.

Test lokalny: `?broker=ws://127.0.0.1:8888` w adresie obu stron.
