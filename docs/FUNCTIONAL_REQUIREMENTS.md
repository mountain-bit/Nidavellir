# Analiza wymagań funkcjonalnych — Nidavellir (Silnik Gier Paragrafowych)

Niniejszy dokument zawiera analizę wymagań funkcjonalnych aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych**, opracowaną z perspektywy użytkownika końcowego (autora gier książkowych i nieliniowych opowieści interaktywnych).

---

## 1. Cel biznesowy i charakterystyka pracy w systemie

**Nidavellir** to zintegrowane środowisko autorskie służące do projektowania, weryfikacji, testowania i składu wydawniczego interaktywnych gier paragrafowych wzbogaconych o mechaniki RPG, rozgałęzienia warunkowe, testy kości, starcia z przeciwnikami oraz ilustracje.

Z perspektywy użytkownika praca z programem przebiega w następujący sposób:

- **Brak logowania i rejestracji konta:** po uruchomieniu aplikacji autor od razu trafia na ekran powitalny, gdzie program pobiera domyślną nazwę autora z lokalnego profilu systemu operacyjnego.
- **Praca lokalna na otwartych plikach:** wszystkie historie, postacie, przedmioty, ilustracje i reguły gry przechowywane są w wybranym przez autora folderze na dysku komputera w postaci czytelnych plików JSON i Markdown.
- **Jednolite środowisko pracy:** w jednym oknie autor buduje sieć połączeń między paragrafami na wizualnej mapie fabuły, pisze treść literacką w edytorze WYSIWYG, zarządza światem gry i systemem RPG, sprawdza spójność opowieści, testuje rozgrywkę w symulatorze oraz eksportuje gotową książkę do druku lub edycji.

---

## 2. Katalog wymagań funkcjonalnych (`FR-01` – `FR-15`)

### `FR-01` — Ekran powitalny, zarządzanie projektami i wybór języka interfejsu

- **`FR-01.1` Powitanie i wybór języka na ekranie startowym:** Po uruchomieniu programu użytkownik widzi ekran powitalny z listą dostępnych akcji projektowych oraz przełącznikiem języka interfejsu. Użytkownik może w dowolnym momencie zmienić język programu na **polski**, **angielski** lub **niemiecki**, a wszystkie etykiety, przyciski i komunikaty natychmiast zmieniają język bez konieczności restartu aplikacji.
- **`FR-01.2` Tworzenie nowego projektu:** Użytkownik może otworzyć kreator nowego projektu, wpisać nazwę gry oraz autora, a następnie wybrać w oknie systemowym docelowy folder na dysku. Po zatwierdzeniu aplikacja tworzy strukturę katalogów projektu i otwiera główne okno robocze z węzłem początkowym **START**.
- **`FR-01.3` Otwieranie istniejącego projektu i lista ostatnich projektów:** Na ekranie startowym użytkownik widzi listę ostatnio otwieranych projektów (do 10 pozycji) i może otworzyć dowolny z nich jednym kliknięciem. Może także wskazać dowolny folder projektu z dysku — zarówno z ekranu startowego, jak i z głównego paska narzędzi lub skrótem `Ctrl+O`.
- **`FR-01.4` Tworzenie i przywracanie kopii zapasowej z archiwum ZIP:** Z poziomu okna eksportu użytkownik może zapisać pełną kopię zapasową projektu (z opcją dołączenia lub pominięcia katalogu obrazów) do pliku `.zip`. Zarówno z ekranu powitalnego, jak i z górnego paska okna głównego użytkownik może wybrać akcję przywrócenia projektu z archiwum `.zip`, wskazać plik kopii oraz folder docelowy — aplikacja bezpiecznie rozpakuje projekt i otworzy go do pracy.

### `FR-02` — Główne okno robocze, układ przestrzeni, ustawienia i bezpieczeństwo sesji

- **`FR-02.1` Pasek narzędzi i główne akcje:** W górnej części głównego okna użytkownik ma stały dostęp do paska narzędzi zawierającego: wskaźnik nazwy projektu i niezapisanych zmian, przyciski zapisu (`Ctrl+S`), otwarcia projektu (`Ctrl+O`), przywrócenia z ZIP i zamknięcia projektu, szybkiego wyszukiwania (`Ctrl+P`), przełącznika widoku Graf historii (`Ctrl+1`) / Edytor tekstu (`Ctrl+2`), walidacji grafu (`F7`) z licznikiem błędów, dopasowania widoku grafu do ekranu, Zasad Gry (`F3`), symulatora rozgrywki (`F5`), chowania paneli bocznych (`Ctrl+B`, `Ctrl+Alt+B`), eksportu publikacji, menadżera zasobów graficznych, ustawień oraz okna pomocy i skrótów (`F1`).
- **`FR-02.2` Przełączanie trybów widoku i regulacja paneli bocznych:** Użytkownik może przełączać centralny obszar roboczy między **widokiem mapy fabuły** (`Ctrl+1`) a **wielokartowym edytorem tekstu** (`Ctrl+2`). Lewy panel nawigacji (`Ctrl+B`) oraz prawy panel inspektora właściwości (`Ctrl+Alt+B`) można w każdej chwili zwinąć, rozwinąć lub płynnie zmienić ich szerokość uchwytami podziału.
- **`FR-02.3` Personalizacja ustawień roboczych i pomoc:** W zakładce **Opcje** lewego panelu (otwieranej z paska ikon lub przyciskiem ustawień na pasku górnym) użytkownik może zmienić język interfejsu, dostosować suwakiem czułość przybliżania mapy fabuły, włączyć lub wyłączyć automatyczny zapis w tle (co 5 minut) oraz włączyć lub ukryć siatkę pomocniczą tła grafu. Okno pomocy (`F1`) prezentuje zestawienie skrótów klawiszowych.
- **`FR-02.4` Bezpieczne zamykanie i ochrona przed utratą zmian:** Jeśli użytkownik wprowadził niezapisane modyfikacje i próbuje zamknąć okno programu, zamknąć projekt lub otworzyć inny projekt, aplikacja wstrzymuje operację i wyświetla modal potwierdzenia z trzema opcjami: **Zapisz i kontynuuj**, **Odrzuć niezapisane zmiany** albo **Anuluj**.
- **`FR-02.5` Ochrona przed przypadkowym upuszczeniem plików:** Przypadkowe przeciągnięcie i upuszczenie pliku z systemu operacyjnego na okno poza wyznaczonymi strefami importu jest blokowane, chroniąc bieżącą sesję przed utratą widoku.

### `FR-03` — Świat gry, karta bohatera, postacie niezależne (NPC) i system reguł RPG

- **`FR-03.1` Nawigacja po kategoriach projektu w lewym panelu:** Pasek ikon lewego panelu udostępnia 9 zakładek elementów projektu z filtrowaniem i wyszukiwaniem: **Paragrafy**, **Sceny**, **Przeskoki** (globalna lista wyborów), **Postacie** (NPC oraz Szablony), **Lokacje**, **Przedmioty**, **Cechy** (reguły RPG), **Bohater** oraz **Tagi**, a także 2 zakładki narzędziowe (**Szukaj** i **Opcje**).
- **`FR-03.2` Cztery kategorie globalnych reguł RPG:** W zakładce **Cechy** oraz prawym inspektorze użytkownik może definiować kompletny schemat mechaniki gry obejmujący:
  1. **Statystyki (`Stat`):** cechy liczbowe (z zakresem `min`/`max`) lub cechy listowe (wybierane ze zdefiniowanej listy opcji, np. Ranga, Stan).
  2. **Umiejętności (`Skill`):** posiadające wartość bezpośrednią lub wartość bazującą na modyfikatorze wybranej statystyki.
  3. **Parametry (`Parameter`):** parametry witalne i pochodne ustawiane bezpośrednio albo wyliczane automatycznie z formuły matematycznej (np. `Pancerz + Zrecznosc * 2`).
  4. **Przymioty / Cechy specjalne (`Feature`):** jakościowe znaczniki postaci w trybie flagi, wartości lub wyboru z listy.
- **`FR-03.3` Karta głównego bohatera i klasy postaci:** W pełnym oknie **Karty Bohatera** (*Hero Folio*) użytkownik definiuje jeden lub wiele profili protagonisty: imię, klasę postaci, portret, opis fabularny, wartości statystyk, parametrów, umiejętności i przymiotów, własne atrybuty oraz kontenery ekwipunku o zadanej pojemności.
- **`FR-03.4` Postacie niezależne (NPC) i katalog portretów:** W oknie **Karty NPC** (*NPC Folio*) autor uzupełnia nazwę, opis, tagi, cechy RPG oraz wizerunek — wybierając jeden z **10 wbudowanych portretów wektorowych fantasy** (Wojownik, Mag, Łotrzyk, Kleryk, Łowca, Paladyn, Bard, Nekromanta, Druid, Kupiec) albo własną grafikę z biblioteki projektu.
- **`FR-03.5` Szablony NPC:** Użytkownik może tworzyć reużywalne archetypy postaci (np. *„Strażnik miejski”*) i jednym kliknięciem z menu kontekstowego szablonu powoływać na ich podstawie nowe, niezależne instancje NPC.
- **`FR-03.6` Lokacje i tagi tematyczne:** Użytkownik może tworzyć karty lokacji świata gry (z nazwą, streszczeniem, dokumentem Markdown i tagami) oraz kolorowe tagi służące do kategoryzacji i filtrowania elementów projektu.

### `FR-04` — Zarządzanie przedmiotami, modyfikatorami RPG i eksportem kart przedmiotów

- **`FR-04.1` Karta i parametry ekwipunkowe przedmiotu:** Użytkownik tworzy przedmioty z podziałem na kategorie (`broń`, `pancerz`, `przedmiot jednorazowy`, `przedmiot fabularny`, `inne`), określając nazwę, streszczenie i pełny opis w Markdown (z możliwością osadzania ilustracji), liczbę zajmowanych slotów, wagę, flagę zużywalności, obecność w ekwipunku startowym bohatera oraz tagi.
- **`FR-04.2` Modyfikatory cech i śledzenie użycia w fabule:** Na karcie przedmiotu autor może dodawać modyfikatory wpływające na statystyki/parametry bohatera (np. `+3` do Siły), a także przypisywać akcje przedmiotowe bezpośrednio w paragrafach (`podaruj`, `wymagaj`, `odbierz`) — inspektor przedmiotu automatycznie wyświetla listę wszystkich paragrafów, w których dany przedmiot występuje.
- **`FR-04.3` Eksport danych przedmiotu:** Z poziomu inspektora przedmiotu użytkownik może wyeksportować kartę przedmiotu (wraz z modyfikatorami i wykazem wystąpień w paragrafach) do pliku **JSON** lub dokumentu **Markdown** (dodatkowo warstwa serwisowa wspiera eksport tabelaryczny katalogu do **CSV** z nagłówkiem UTF-8 BOM).

### `FR-05` — Interaktywna mapa fabuły (graf połączeń) i automatyczna numeracja paragrafów

- **`FR-05.1` Wizualne projektowanie sieci paragrafów:** Na płótnie grafu fabuły użytkownik widzi interaktywne karty paragrafów (z wyróżnionym węzłem początkowym **START**, węzłami finałowymi oraz odznakami walki i tagów) połączone skierowanymi krzywymi Beziera lub liniami prostymi. Płótno obsługuje przeciąganie węzłów, panoramowanie (LPM i PPM), zaznaczanie pojedyncze, obszarowe (marquee) oraz `Ctrl+A`, szybkie tworzenie połączonych węzłów bezpośrednio z karty paragrafu oraz pasek zoomu z dopasowaniem całego grafu do okna.
- **`FR-05.2` Menu podręczne i oznaczanie zakończeń:** Kliknięcie prawym przyciskiem myszy na paragrafie lub elemencie otwiera menu kontekstowe pozwalające m.in. uruchomić symulator rozgrywki dokładnie od klikniętego paragrafu, zmienić tytuł, przypisać tag lub usunąć element. W prawym inspektorze paragrafu autor może oznaczyć węzeł jako **zakończenie przygody**.
- **`FR-05.3` Ochrona paragrafu początkowego (START):** Aplikacja chroni punkt startowy historii przed przypadkowym skasowaniem lub zmianą nazwy — zarówno przy użyciu klawiszy `Delete`/`Backspace`, jak i w menu kontekstowym.
- **`FR-05.4` Automatyczna numeracja paragrafów i blokada numerów:** System automatycznie utrzymuje unikalną numerację książkową paragrafów oraz pozwala przetasować numery losowo, zachowując nienaruszalność paragrafów, których numer został ręcznie zablokowany przez autora (np. numer `1` lub sekretny paragraf `100`).

### `FR-06` — Organizacja fabuły w sceny tematyczne

- **`FR-06.1` Grupowanie paragrafów w sceny:** Użytkownik może utworzyć scenę w lewym panelu albo zaznaczyć na mapie co najmniej dwa paragrafy i zgrupować je w wizualną ramkę **Sceny** przyciskiem paska zaznaczenia lub skrótem `Ctrl+G`, z możliwością zmiany rozmiaru, koloru oraz zablokowania przesuwania ramki.
- **`FR-06.2` Konfiguracja sceny i paragrafu wejściowego:** W inspektorze sceny autor nadaje jej nazwę, opis, przypisuje powiązane postacie, lokacje i tagi oraz wskazuje początkowy paragraf wejściowy sceny.

### `FR-07` — Redakcja treści literackiej, dialogów, wzmianek i opisów współdzielonych

- **`FR-07.1` Wielokartowy edytor WYSIWYG Markdown:** Użytkownik redaguje treść paragrafów, opisów encji oraz dokumentu Zasad Gry w edytorze z paskiem otwartych kart plików, licznikiem słów i znaków na żywo, paskiem formatowania oraz skrótami (`Ctrl+B` pogrubienie, `Ctrl+I` kursywa, `Ctrl+U` podkreślenie, `Ctrl+Shift+S` przekreślenie, `Ctrl+Z`/`Ctrl+Y` cofnij/ponów, nagłówki, listy wypunktowane, cytaty) i przyciskiem kopiowania czystego Markdown do schowka.
- **`FR-07.2` Kwestie dialogowe:** Edytor obsługuje wyodrębnione bloki dialogowe z automatyczną pauzą dialogową (`— `).
- **`FR-07.3` Wzmianki `@`, linki do encji oraz liniowe przeskoki (`↳ Przeskok`):** Wpisanie znaku `@` otwiera pod kursorem listę podpowiedzi encji projektu; ponadto przyciski `@ Encja` i `↳ Przeskok` oraz menu kontekstowe zaznaczonego tekstu pozwalają zamienić dowolny odmieniony fragment zdania w klikalną odznakę encji (dwuklik otwiera ją w inspektorze) lub liniowy odnośnik wyboru (automatycznie uzupełniany o numer paragrafu podczas eksportu książki).
- **`FR-07.4` Transkluzja opisów współdzielonych (`Wstaw opis`):** Autor może osadzić w treści paragrafu dynamiczną wstawkę pełnego opisu lub streszczenia przedmiotu, postaci bądź lokacji, rozwijaną automatycznie w podglądzie, symulatorze rozgrywki oraz podczas eksportu książki.

### `FR-08` — Własne style wyróżnień tekstu i przeglądarka czcionek

- **`FR-08.1` Tworzenie i stosowanie własnych stylów tekstowych:** Projekt pozwala definiować autorskie style wyróżnień tekstu (np. myśli bohatera, zaklęcia, inskrypcje — z własnym kolorem tekstu, tłem, czcionką i obramowaniem), zapisywane w manifeście projektu.
- **`FR-08.2` Przeglądarka i dobór czcionek:** Przycisk `Czcionki` w edytorze otwiera przeglądarkę krojów pisma (z kuratorowanym katalogiem Google Fonts, katalogiem offline oraz filtrowaniem po obsłudze znaków językowych PL/EN/DE i podglądem na żywo).

### `FR-09` — Projektowanie wyborów gracza, warunków logicznych, testów kości i konsekwencji

- **`FR-09.1` Tworzenie i edycja wyborów fabularnych:** Autor tworzy połączenia wychodzące z paragrafu przeciągnięciem na grafie, szybkim polem na karcie węzła lub w sekcji wyjść inspektora, określając treść decyzji oraz paragraf docelowy.
- **`FR-09.2` Warunki logiczne dostępu do wyboru:** Do wyboru można przypisać warunek jednego z 4 typów (z podpowiedziami autouzupełniania nazw z projektu):
  1. **Warunek przedmiotu:** wymagane posiadanie wskazanego przedmiotu w zadanej minimalnej liczbie sztuk.
  2. **Warunek statystyki:** porównanie cechy liczbowej (`>=`, `<=`, `==`, `>`, `<`, `!=`) lub listowej (`==`, `!=`) z progiem/opcją.
  3. **Warunek tagu:** wymagana obecność albo brak wskazanego znacznika fabularnego.
  4. **Warunek opisowy (tekstowy):** słowna instrukcja dla czytelnika widoczna w treści i wydruku książki.
- **`FR-09.3` Rozbudowane testy kości:** Autor może dołączyć do wyboru test losowy z wyborem kości (`1k6`, `2k6`, `1k10`, `1k20`, `1k100`), trybem formuły (same kości, cecha + kości, cecha − kości, kości przeciwko cesze), modyfikatorem liczbowym oraz dowolną liczbą rozgałęzień wynikowych (przedziałowych `min–max` lub porównawczych) kierujących do różnych paragrafów docelowych.
- **`FR-09.4` Koszty i nagrody przejścia:** Do wyboru można przypisać listę kosztów oraz nagród (przedmioty, parametry lub statystyki odejmowane bądź przyznawane bohaterowi przy przejściu daną ścieżką).

### `FR-10` — Projektowanie starć i walk w paragrafach

- **`FR-10.1` Konfiguracja starcia w inspektorze paragrafu:** Autor może włączyć w paragrafie moduł walki, dodać jednego lub wielu przeciwników (z bazy NPC/szablonów z możliwością lokalnego nadpisania statystyk), wybrać widoczne w tabeli cechy bojowe oraz zdefiniować wyniki starcia (np. zwycięstwo, porażka, ucieczka) prowadzące jako krawędzie grafu do docelowych paragrafów.
- **`FR-10.2` Dwukierunkowa synchronizacja karty walki z treścią Markdown:** Konfiguracja starcia jest automatycznie synchronizowana z blokiem karty potyczki osadzonym bezpośrednio w treści Markdown paragrafu.

### `FR-11` — Automatyczna kontrola spójności fabuły i raportowanie błędów

- **`FR-11.1` Uruchomienie analizy projektu:** Kliknięcie przycisku walidacji na górnym pasku (ze stale widoczną plakietką stanu) lub naciśnięcie klawisza `F7` uruchamia pełną analizę topologiczną i semantyczną projektu.
- **`FR-11.2` Wykrywanie 14 kategorii błędów i ostrzeżeń fabularnych:** Walidator zgłasza:
  1. Brak jakichkolwiek paragrafów w projekcie.
  2. Brak wyznaczonego paragrafu początkowego (**START**).
  3. Więcej niż jeden paragraf początkowy.
  4. Brak choćby jednego paragrafu oznaczonego jako zakończenie gry.
  5. Paragraf oznaczony jako zakończenie posiadający wychodzące wybory.
  6. Ślepy zaułek — zwykły paragraf bez żadnego wyboru prowadzącego dalej.
  7. Zerwane połączenie — wybór, gałąź testu kości lub wynik walki wskazujący na nieistniejący paragraf.
  8. Zapętlenie na ten sam paragraf (pętla własna).
  9. Osamotniony paragraf bez połączeń przychodzących z sieci.
  10. Nieosiągalna wyspa fabularna — podgraf bez ścieżki dojścia z węzła **START**.
  11. Pętla bez wyjścia — cykl zamknięty, z którego gracz nie może wydostać się dalej.
  12. Pętla fabularna z wyjściem — informacja o obiegu powrotnym w historii.
  13. Błędny warunek wyboru odwołujący się do nieistniejącego elementu świata.
  14. Błędny paragraf początkowy sceny wskazujący nieistniejący węzeł.
- **`FR-11.3` Raport wyników i skok do problemu:** Okno raportu dzieli wykryte problemy według wagi, a kliknięcie pozycji automatycznie przenosi widok mapy i inspektora prosto do wadliwego paragrafu lub sceny.

### `FR-12` — Szybka wyszukiwarka projektowa i historia nawigacji

- **`FR-12.1` Wyszukiwanie pełnotekstowe w 8 kategoriach:** Po naciśnięciu `Ctrl+P` lub ikony lupy na pasku górnym otwiera się okno **Quick Search** z licznikami trafień i filtrowaniem po 8 zakładkach: **Wszystkie**, **Paragrafy**, **Sceny**, **Postacie**, **Lokacje**, **Przedmioty**, **Zasady/Cechy** oraz **Tagi** (niezależna wyszukiwarka jest też dostępna w zakładce **Szukaj** lewego panelu).
- **`FR-12.2` Ranking trafień i nawigacja z klawiatury:** Wyniki są sortowane wielopoziomowo według dopasowania w tytule, numerze paragrafu, opisie i metadanych, a klawisze `↑`/`↓` oraz `Enter` natychmiast otwierają i centrują wybrany element.
- **`FR-12.3` Historia ostatnio oglądanych elementów:** Górny pasek prawego inspektora posiada historię odwiedzanych elementów z przyciskami nawigacji po wcześniejszych zaznaczeniach.

### `FR-13` — Biblioteka ilustracji, śledzenie referencji i wbudowany edytor obrazów 2D

- **`FR-13.1` Zarządzanie biblioteką ilustracji projektu:** W oknie **Menadżera Zasobów** użytkownik przegląda galerię grafik projektu i importuje nowe obrazy (`PNG`, `JPG`, `JPEG`, `WEBP`, `SVG`, `GIF`, do **20 MB** na plik) przez okno systemowe lub metodą *Drag & Drop*.
- **`FR-13.2` Organizacja plików i kontrola użycia zasobu:** Autor może zmieniać nazwy plików, otwierać folder w eksploratorze systemowym, usuwać nieużywane grafiki oraz sprawdzać wykaz wszystkich miejsc w projekcie (paragrafów i kart postaci), w których dana ilustracja jest aktualnie używana.
- **`FR-13.3` Wbudowany edytor obrazów 2D:** Dla wybranej grafiki autor może uruchomić edytor Canvas 2D oferujący:
  - **kadrowanie** z siatką trójpodziału i proporcjami `dowolne`, `1:1`, `16:9`, `4:3`, `3:2`,
  - **zmianę rozmiaru** według presetów (`100%`, `75%`, `50%`, `25%`, `800 px`, `400 px`) lub własnych wymiarów,
  - **transformacje geometryczne:** obrót o `±90°`, odbicie w poziomie i w pionie,
  - **korekcję barwną i filtry:** jasność, kontrast, nasycenie, przesunięcie barwy, sepię oraz skalę szarości,
  - **zapis** jako nowy plik (kopię) lub nadpisanie oryginału z natychmiastowym odświeżeniem podglądu w aplikacji.

### `FR-14` — Symulator rozgrywki (Playtest) dla autora

- **`FR-14.1` Start od początku lub z wybranego paragrafu:** Symulator uruchamiany jest klawiszem `F5` / przyciskiem na pasku górnym (od węzła **START**) albo z menu kontekstowego dowolnego paragrafu na mapie.
- **`FR-14.2` Tryb wszechwiedzącego testera (God-Mode):** W oknie symulatora autor czyta sformatowaną treść paragrafu z rozwiniętymi transkluzjami opisów, kartami przeciwników w starciach oraz klikalnymi odnośnikami w narracji. Wybory z warunkami wyświetlają plakietki spełnienia/niespełnienia warunku, lecz pozostają aktywne, pozwalając swobodnie przetestować każdą gałąź fabuły.
- **`FR-14.3` Rzuty kośćmi oraz powiadomienia o kosztach i nagrodach:** Wybór z testem kości automatycznie wykonuje rzut według zdefiniowanej formuły, dopasowuje gałąź wyniku i wyświetla powiadomienie z rezultatem rzutu oraz zdobytymi nagrodami lub poniesionymi kosztami.
- **`FR-14.4` Ścieżka kroków, teleportacja i skok do edycji:** Autor może wybierać decyzje klawiszami `1`–`9`, cofać się krok po kroku (`Backspace` / `Alt+←` lub kliknięciem dowolnego punktu na pasku *Ścieżka*), otworzyć panel **Teleportacji** (`T`) z filtrowaniem po scenie, lokacji i frazie, zrestartować test (`R`), zamknąć okno (`Esc`) albo jednym kliknięciem przycisku *Pokaż w edytorze* przejść wprost do edycji aktualnie testowanego paragrafu.

### `FR-15` — Skład książki, szablony wydawnicze, zasady gry i publikacja

- **`FR-15.1` Redakcja Zasad Gry:** Klawisz `F3` lub przycisk *Zasady gry* otwiera w edytorze Markdown dokument `rules.md`, w którym autor spisuje instrukcję rozgrywki dla czytelnika (dołączaną następnie na początku eksportowanej książki lub kopiowaną jako Markdown).
- **`FR-15.2` Publikacja książki do PDF i DOCX (oraz archiwum ZIP):** W oknie **Eksportu projektu** autor wybiera format docelowy (**PDF**, **DOCX** lub kopię **ZIP**), widzi na żywo szacowaną liczbę paragrafów, słów i stron oraz mini-podgląd składu, a także konfiguruje układ publikacji: przetasowanie numerów paragrafów (*anti-spoiler*), sposób prezentacji odnośników w tekście, okładkę, zasady gry, karty wybranych bohaterów oraz dodatkowe rozdziały (**Lokacje**, **Postacie NPC**, **Przedmioty**, **Słowniczek**) z wyborem ich umiejscowienia na początku lub na końcu książki.
- **`FR-15.3` Cztery wbudowane motywy stylistyczne książki:** Użytkownik wybiera spośród motywów: **Klasyczne Fantasy**, **Mroczny Grymuar**, **Nowoczesny Minimalizm** oraz **Druk Ekonomiczny (B&W / E-ink)** albo spośród własnych stylów.
- **`FR-15.4` Edytor Stylów książki:** Z poziomu okna eksportu autor może otworzyć **Edytor Stylów**, aby tworzyć lub duplikować szablony wydawnicze — ustawiając format strony (**A5**, **A4**, **B5**), orientację, liczbę kolumn (**1** lub **2**), marginesy, czcionki treści i nagłówków, kolorystykę, styl wyborów oraz separator między paragrafami (**ornament**, **podział strony**, **linia**, **odstęp**).

---

## 3. Rozbudowane scenariusze użycia z perspektywy użytkownika

### Scenariusz 1: Uruchomienie aplikacji, zmiana języka i utworzenie nowego projektu

**Cel użytkownika:** Przygotować środowisko pracy w języku polskim i założyć nowy projekt gry paragrafowej w wybranym folderze na dysku.

1. Użytkownik uruchamia aplikację i widzi bezramkowe okno powitalne z akcjami utworzenia nowego projektu, otwarcia projektu z dysku i przywrócenia kopii ZIP oraz listą ostatnich projektów.
2. W rozwijanym przełączniku języka wybiera **Polski (PL)** — cały interfejs natychmiast przełącza się na język polski.
3. Klika utworzenie nowego projektu, wpisuje tytuł gry (np. *„Cienie Góry Północy”*) i potwierdza autora pobranego domyślnie z nazwy konta systemowego.
4. Wskazuje folder docelowy w systemowym oknie dialogowym i zatwierdza kreator.
5. Okno powitalne zamyka się, a na ekranie otwiera się zmaksymalizowane główne okno IDE z węzłem początkowym **START** na mapie fabuły.

---

### Scenariusz 2: Konfiguracja systemu cech RPG, karty bohatera i katalogu przedmiotów

**Cel użytkownika:** Zdefiniować reguły RPG rządzące bohaterem oraz utworzyć początkowe wyposażenie z modyfikatorami statystyk.

1. W lewym pasku ikon użytkownik otwiera zakładkę **Cechy** i dodaje statystyki liczbowe (*„Zdrowie”*, *„Siła”*, *„Złote Monety”*), statystykę listową (*„Ranga”*), umiejętność zależną od cechy oraz parametr wyliczany z formuły matematycznej.
2. Przechodzi do zakładki **Bohater**, otwiera okno **Karty Bohatera**, wpisuje imię protagonisty (*„Alden”*), przypisuje portret, klasę postaci, początkowe wartości cech oraz konfiguruje pojemność plecaka.
3. W zakładce **Przedmioty** tworzy *„Rycerski Miecz”* (kategoria `broń`, 1 slot, waga 2 kg, flaga obecności w ekwipunku startowym), dopisuje jego streszczenie i opis w Markdown oraz dodaje modyfikator `+3` dla cechy *„Siła”*.
4. W sekcji eksportu w inspektorze przedmiotu zapisuje kartę *„Rycerskiego Miecza”* do pliku **Markdown** lub **JSON**, aby zachować dokumentację projektową ekwipunku.

---

### Scenariusz 3: Projektowanie obsady postaci niezależnych (NPC) z szablonów oraz lokacji

**Cel użytkownika:** Zbudować powtarzalny szablon przeciwnika, wygenerować z niego postacie niezależne oraz opisać główne lokacje gry.

1. W zakładce **Postacie** użytkownik przechodzi do sekcji **Szablony**, tworzy archetyp *„Ork Wartownik”*, uzupełnia jego statystyki bojowe i wybiera wbudowany portret *Wojownika*.
2. Klikając prawym przyciskiem myszy utworzony szablon, wybiera z menu kontekstowego *Utwórz postać z szablonu*, powołując postać *„Uruk spod Bramy”*, której przypisuje indywidualny opis oraz własny portret z biblioteki ilustracji projektu.
3. W zakładce **Lokacje** tworzy *„Zrujnowaną Strażnicę”*, uzupełnia jej opis atmosferyczny w Markdown i oznacza ją kolorowym tagiem z zakładki **Tagi**, po czym zapisuje projekt skrótem `Ctrl+S`.

---

### Scenariusz 4: Budowa nieliniowej mapy fabuły, grupowanie w sceny i numeracja książkowa

**Cel użytkownika:** Zbudować szkielet połączonych paragrafów, wydzielić z nich scenę tematyczną i nadać węzłom numerację książkową.

1. Na mapie fabuły użytkownik tworzy kolejne paragrafy i łączy je wyjściami z węzłem **START**, rozdzielając drogę na dwa alternatywne warianty, a na węźle finałowym zaznacza w prawym inspektorze flagę **Zakończenie gry**.
2. Próba usunięcia węzła **START** klawiszem `Delete` zostaje zablokowana komunikatem ostrzegawczym.
3. Zaznacza ramką (marquee) grupę paragrafów należących do wątku podziemi i naciska `Ctrl+G` (lub przycisk *Utwórz scenę* na pasku zaznaczenia), nadając utworzonej scenie nazwę *„Podziemia Korytarza”*, kolor oraz paragraf początkowy.
4. Blokuje numer sekretnego paragrafu na wartości `100` i przetasowuje numerację pozostałych węzłów, a następnie dopasowuje widok całej mapy przyciskiem dopasowania zoomu.

---

### Scenariusz 5: Pisanie treści paragrafu z dialogami, odnośnikami, transkluzją i stylizacją

**Cel użytkownika:** Zredagować treść paragrafu z użyciem bloków dialogowych, dynamicznego opisu lokacji, wzmianki `@`, liniowego przeskoku i wybranej czcionki.

1. Zaznaczając paragraf i naciskając `Ctrl+2`, użytkownik przechodzi do edytora tekstu i redaguje narrację ze skrótami `Ctrl+B`, `Ctrl+I` oraz `Ctrl+U`.
2. Klikając przycisk **Wstaw opis**, wskazuje lokację *„Zrujnowana Strażnica”* — w tekście pojawia się dynamiczna transkluzja opisu tej lokacji.
3. Wprowadza kwestię dialogową z pauzą `— `, a wpisując `@Uruk`, wybiera z listy podpowiedzi postać *„Uruk spod Bramy”*, tworząc klikalną odznakę encji.
4. Zaznacza w zdaniu słowa *„biegniesz w stronę żelaznych wrót”* i klika przycisk **↳ Przeskok**, wiążąc ten fragment tekstu bezpośrednio z wyborem wychodzącym z paragrafu.
5. W oknie **Czcionki** dobiera odpowiedni krój szeryfowy do projektu.

---

### Scenariusz 6: Konfiguracja rozgałęzień warunkowych, testów kości oraz starcia

**Cel użytkownika:** Uzależnić wybór od ekwipunku, skonfigurować wielogałęziowy test kości oraz osadzić w paragrafie potyczkę zsynchronizowaną z Markdown.

1. W widoku grafu (`Ctrl+1`) użytkownik zaznacza pierwszą krawędź wyboru, nadaje jej treść w prawym inspektorze i z listy dodawania mechanik wybiera warunek **Przedmiot** (*„Rycerski Miecz”*, ilość `1`).
2. Na drugim wyborze dodaje **Test kości**: ustawia rzut `2k6` w trybie *cecha + kości* ze statystyką *„Zręczność”*, wskazując osobny paragraf docelowy dla przedziału porażki i osobny dla sukcesu, a także dodaje koszt lub nagrodę przejścia.
3. W paragrafie starcia aktywuje moduł **Walki**, wybiera przeciwnika *„Uruk spod Bramy”*, wskazuje statystyki widoczne w tabeli oraz przypisuje paragrafy docelowe dla **Zwycięstwa**, **Porażki** i **Ucieczki** — karta potyczki automatycznie pojawia się w treści Markdown paragrafu i jako krawędzie na grafie.

---

### Scenariusz 7: Import grafik, obróbka w edytorze 2D oraz osadzanie ilustracji

**Cel użytkownika:** Zaimportować grafikę z dysku, wykadrować ją i poddać korekcji barwnej w edytorze 2D, a następnie osadzić w paragrafie.

1. Użytkownik klika ikonę zasobów graficznych na górnym pasku i przeciąga plik ilustracji (do 20 MB) na okno **Menadżera Zasobów**.
2. Uruchamia dla zaimportowanego pliku **wbudowany edytor obrazów 2D**, kadruje scenę w proporcji `16:9`, skaluje szerokość do `800 px`, koryguje kontrast i nakłada delikatny filtr sepii.
3. Wybiera **Zapisz jako kopię**, a następnie osadza przetworzoną ilustrację w treści paragrafu otwierającego rozdział.

---

### Scenariusz 8: Kontrola spójności fabuły (`F7`) i szybkie wyszukiwanie (`Ctrl+P`)

**Cel użytkownika:** Wykryć i naprawić ślepe zaułki oraz błędne powiązania w rozdziale.

1. Użytkownik naciska `F7`, otwierając raport walidacji grafu.
2. Kliknięcie komunikatu **Ślepy zaułek** natychmiast centruje mapę na wskazanym paragrafie, gdzie autor uzupełnia brakujące wyjście lub oznacza węzeł jako zakończenie.
3. Naciska `Ctrl+P`, filtruje w **Quick Search** zakładkę **Przedmioty**, odnajduje właściwą nazwę artefaktu i poprawia warunek wyboru, po czym ponawia `F7`, potwierdzając brak błędów.

---

### Scenariusz 9: Testowanie rozgrywki w symulatorze Playtest z rzutami kośćmi i teleportacją

**Cel użytkownika:** Przejść przygodę w trybie interaktywnym, sprawdzić rzuty kośćmi i przeskoczyć do finału.

1. Użytkownik naciska `F5` (lub uruchamia test z menu kontekstowego wybranego paragrafu).
2. W trybie **God-Mode** klika wybór oznaczony niespełnionym warunkiem, aby zweryfikować treść ukrytej ścieżki, po czym cofa się o krok klawiszem `Backspace` i wybiera opcję z testem `2k6`, obserwując komunikat z wynikiem rzutu i naliczonym kosztem/nagrodą.
3. Naciska `T`, filtruje paragrafy po scenie w panelu **Teleportacji**, przeskakuje do komnaty finałowej, a po zauważeniu literówki klika przycisk **Pokaż w edytorze**, trafiając bezpośrednio do edycji tego paragrafu.

---

### Scenariusz 10: Redakcja Zasad Gry, projekt własnego stylu książki i publikacja do PDF / DOCX

**Cel użytkownika:** Uzupełnić instrukcję rozgrywki, dostosować dwukolumnowy motyw A5 i opublikować gotową książkę.

1. Użytkownik naciska `F3` i redaguje w edytorze Markdown dokument **Zasad Gry** (`rules.md`).
2. Klika przycisk **Eksportuj** na górnym pasku, otwiera z okna eksportu **Edytor Stylów**, duplikuje motyw *Klasyczne Fantasy*, ustawia format **A5**, układ **2 kolumny** oraz separator **ornament** i zapisuje własny szablon.
3. W oknie eksportu włącza przetasowanie numerów paragrafów (*anti-spoiler*), okładkę, zasady gry, kartę bohatera oraz dodatki z lokacjami i bestiariuszem NPC, po czym generuje gotowy do druku plik **PDF**, edytowalny dokument **DOCX** oraz archiwum kopii zapasowej **ZIP**.

---

## 4. Podsumowanie wymagań funkcjonalnych

| ID | Obszar funkcjonalny | Priorytet biznesowy | Kluczowe możliwości z perspektywy użytkownika |
| :--- | :--- | :--- | :--- |
| **`FR-01`** | Ekran startowy, projekty i język | Wysoki (Krytyczny) | Wybór języka (PL/EN/DE), tworzenie i otwieranie projektów, lista ostatnich projektów, kopia i przywracanie ZIP. |
| **`FR-02`** | Okno robocze, ustawienia i sesja | Wysoki (Krytyczny) | Pasek akcji, przełączanie mapa/edytor (`Ctrl+1`/`Ctrl+2`), regulowane panele, opcje zoomu, siatki i autozapisu, ochrona zmian. |
| **`FR-03`** | Świat gry, Bohater, NPC i reguły RPG | Wysoki (Krytyczny) | 9 zakładek elementów, 4 typy reguł RPG (w tym formuły), Karta Bohatera, Karta NPC z 10 awatarami SVG lub własnymi grafikami, szablony NPC. |
| **`FR-04`** | Przedmioty i modyfikatory RPG | Wysoki | Kategorie i sloty ekwipunku, modyfikatory cech, śledzenie użyć w paragrafach oraz eksport karty przedmiotu do JSON i Markdown. |
| **`FR-05`** | Mapa fabuły i numeracja paragrafów | Wysoki (Krytyczny) | Graf węzłów i krzywych wyboru, zaznaczanie grupowe, menu kontekstowe, ochrona węzła START, automatyczna i losowa numeracja z blokadą. |
| **`FR-06`** | Sceny fabularne | Średni | Grupowanie zaznaczonych paragrafów (`Ctrl+G`) w ramki scen z kolorem, rozmiarem i paragrafem początkowym. |
| **`FR-07`** | Edytor treści, dialogi i odnośniki | Wysoki (Krytyczny) | Wielokartowy edytor WYSIWYG Markdown, bloki dialogowe, wzmianki `@`, liniowe przeskoki `↳ Przeskok` i transkluzja opisów. |
| **`FR-08`** | Własne style tekstu i czcionki | Średni | Projektowe style wyróżnień tekstu oraz przeglądarka czcionek Google Fonts i katalogu offline. |
| **`FR-09`** | Wybory, warunki, kości i efekty | Wysoki (Krytyczny) | 4 typy warunków wyboru, wielogałęziowe testy kości (`1k6`–`1k100`) oraz koszty i nagrody przejścia. |
| **`FR-10`** | System walk i starć | Średni | Konfiguracja przeciwników i wyników starcia z dwukierunkową synchronizacją karty walki w Markdown i na grafie. |
| **`FR-11`** | Kontrola spójności fabuły (`F7`) | Wysoki (Krytyczny) | Wykrywanie 14 rodzajów błędów i ostrzeżeń fabularnych oraz klikalny raport przenoszący prosto do wadliwego węzła. |
| **`FR-12`** | Szybka wyszukiwarka i historia | Średni | Pełnotekstowy Quick Search (`Ctrl+P`) w 8 kategoriach oraz historia nawigacji między przeglądanych encjami. |
| **`FR-13`** | Biblioteka grafik i edytor 2D | Średni | Import grafik do 20 MB, śledzenie referencji zasobów oraz edytor Canvas 2D (kadrowanie, skalowanie, obroty, odbicia, filtry). |
| **`FR-14`** | Symulator rozgrywki (`F5`) | Wysoki | Interaktywny Playtest w trybie God-Mode, rzuty kośćmi, koszty/nagrody, ścieżka kroków, teleportacja (`T`) i skok do edycji. |
| **`FR-15`** | Zasady Gry, style i publikacja | Wysoki (Krytyczny) | Redakcja Zasad Gry (`F3`), eksport książki do PDF i DOCX (oraz backup ZIP), 4 wbudowane motywy i Edytor Stylów (`A5`/`A4`/`B5`, 1–2 kolumny). |
