# Analiza wymagań funkcjonalnych — Nidavellir (Silnik Gier Paragrafowych)

Niniejszy dokument zawiera analizę wymagań funkcjonalnych aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych**, opracowaną wyłącznie z perspektywy użytkownika końcowego (autora gier książkowych i nieliniowych opowieści interaktywnych). Wszystkie wymagania oraz scenariusze opisują wyłącznie to, co użytkownik widzi na ekranie, jakie operacje wykonuje w interfejsie oraz jakie rezultaty otrzymuje w odpowiedzi na swoje działania.

---

## 1. Cel biznesowy i charakterystyka pracy w systemie

**Nidavellir** to zintegrowane środowisko pisarsko-projektowe służące do tworzenia, sprawdzania, testowania i wydawania interaktywnych gier paragrafowych (tzw. gier książkowych) wzbogaconych o mechaniki RPG, rozgałęzienia warunkowe, testy kości, starcia z przeciwnikami oraz ilustracje.

Z perspektywy użytkownika praca z programem przebiega w następujący sposób:

- **Brak logowania i rejestracji konta:** użytkownik uruchamia aplikację i od razu przechodzi do ekranu powitalnego, gdzie program wita go nazwą jego lokalnego profilu użytkownika systemu operacyjnego.
- **Praca lokalna na projektach:** wszystkie tworzone historie, postacie, przedmioty, ilustracje i reguły gry przechowywane są w wybranym przez autora folderze na dysku komputera.
- **Jednolite środowisko pracy:** w jednym oknie autor projektuje strukturę połączeń między paragrafami na wizualnej mapie fabuły, pisze treść literacką, zarządza światem gry, kontroluje spójność opowieści, testuje rozgrywkę jak gracz oraz składa gotową książkę do druku lub publikacji elektronicznej.

---

## 2. Katalog wymagań funkcjonalnych (`FR-01` – `FR-15`)

### `FR-01` — Ekran powitalny, zarządzanie projektami i wybór języka interfejsu

- **`FR-01.1` Powitanie i wybór języka na ekranie startowym:** Po uruchomieniu programu użytkownik widzi ekran powitalny z powitaniem, listą dostępnych akcji projektowych oraz przełącznikiem języka interfejsu. Użytkownik może w dowolnym momencie zmienić język programu na **polski**, **angielski** lub **niemiecki**, a wszystkie etykiety, przyciski i komunikaty natychmiast zmieniają język bez konieczności ponownego uruchamiania aplikacji.
- **`FR-01.2` Tworzenie nowego projektu:** Użytkownik może kliknąć przycisk utworzenia nowego projektu, wpisać nazwę gry oraz opcjonalny opis i autora, a następnie wybrać w oknie systemowym docelowy folder na dysku. Po zatwierdzeniu aplikacja przygotowuje gotową strukturę nowego projektu (wraz z początkowym paragrafem startowym i domyślnym dokumentem zasad gry) i otwiera główne okno robocze.
- **`FR-01.3` Otwieranie istniejącego projektu i lista ostatnich projektów:** Na ekranie startowym użytkownik widzi listę ostatnio otwieranych projektów i może otworzyć dowolny z nich jednym kliknięciem. Ponadto użytkownik może wskazać dowolny folder projektu z dysku (zarówno z ekranu startowego, jak i z poziomu otwartego projektu za pomocą przycisku na pasku lub skrótu `Ctrl+O`).
- **`FR-01.4` Tworzenie i przywracanie kopii zapasowej z archiwum ZIP:** Z poziomu okna eksportu użytkownik może zapisać pełną kopię zapasową projektu w jednym pliku archiwum `.zip`. Z kolei na ekranie powitalnym użytkownik może wybrać opcję przywrócenia projektu z archiwum `.zip`, wskazać plik kopii oraz folder docelowy — aplikacja rozpakuje projekt i automatycznie go otworzy.

### `FR-02` — Główne okno robocze, układ przestrzeni, ustawienia i bezpieczeństwo sesji

- **`FR-02.1` Pasek narzędzi i główne akcje:** W górnej części głównego okna użytkownik ma stały dostęp do paska narzędzi z przyciskami: zapisu (`Ctrl+S`), otwarcia innego projektu (`Ctrl+O`), eksportu (`Ctrl+E`), kontroli spójności fabuły (`F7`), uruchomienia symulatora rozgrywki (`F5`), otwarcia Zasad Gry (`F3`), okna pomocy i skrótów (`F1`), ustawień (`Ctrl+,`), biblioteki ilustracji (`Ctrl+Shift+I`) oraz przycisków cofania i ponawiania ostatnich zmian w treści.
- **`FR-02.2` Przełączanie trybów widoku i chowanie paneli bocznych:** Użytkownik może przełączać główny obszar roboczy między **widokiem mapy fabuły** (`Ctrl+1`) a **pełnoekranowym edytorem tekstu** (`Ctrl+2`). Dodatkowo użytkownik może zwijać i rozwijać lewy panel z listą elementów świata (`Ctrl+B`) oraz prawy panel szczegółów wybranego elementu (`Ctrl+Alt+B`), dopasowując ilość wolnego miejsca do bieżącej pracy.
- **`FR-02.3` Personalizacja ustawień roboczych i pomoc:** Po otwarciu okna ustawień (`Ctrl+,`) użytkownik może zmienić język interfejsu, ustawić suwakiem czułość przybliżania i oddalania mapy fabuły, włączyć lub wyłączyć funkcję automatycznego zapisu w trakcie pracy oraz włączyć lub ukryć siatkę pomocniczą w tle mapy. Okno pomocy (`F1`) prezentuje użytkownikowi zestawienie dostępnych skrótów klawiszowych.
- **`FR-02.4` Bezpieczne zamykanie i ochrona przed utratą zmian:** Jeśli użytkownik wprowadził modyfikacje i nie zapisał jeszcze projektu, a próbuje zamknąć okno programu lub otworzyć inny projekt, aplikacja zatrzymuje operację i wyświetla okno ostrzegawcze z trzema przyciskami do wyboru: **Zapisz i kontynuuj/zamknij**, **Odrzuć niezapisane zmiany** albo **Anuluj**.
- **`FR-02.5` Ochrona przed przypadkowym upuszczeniem plików:** Przypadkowe przeciągnięcie i upuszczenie pliku z pulpitu lub folderu systemowego na główny obszar okna (poza wyznaczonymi strefami importu ilustracji) jest ignorowane, dzięki czemu użytkownik nie utraci bieżącego widoku pracy.

### `FR-03` — Tworzenie świata gry, karta bohatera, postacie niezależne (NPC) i system RPG

- **`FR-03.1` Zarządzanie pięcioma rodzajami elementów świata gry:** W lewym panelu użytkownik może tworzyć, przeglądać, filtrować po nazwie lub kategorii, edytować oraz usuwać pięć głównych typów elementów swojego projektu:
  1. **Paragrafy**,
  2. **Sceny**,
  3. **Postacie niezależne (NPC)**,
  4. **Lokacje**,
  5. **Przedmioty**.
- **`FR-03.2` Konfiguracja schematu cech i statystyk RPG:** W module ustawień systemu RPG użytkownik może zdefiniować własny zestaw statystyk obowiązujących w tworzonej grze, dzieląc je na:
  - **statystyki liczbowe** (np. Punkty Życia, Siła, Zręczność, Złoto),
  - **cechy listowe / wybierane z listy** (np. Ranga, Profesja, Stan zdrowia).
- **`FR-03.3` Karta głównego bohatera:** Użytkownik może otworzyć Kartę Bohatera i zdefiniować profil protagonisty, z którym gracz rozpocznie przygodę: wpisać jego imię, opis fabularny, wartości startowe zdefiniowanych statystyk, początkowy ekwipunek oraz cechy i umiejętności specjalne.
- **`FR-03.4` Tworzenie postaci niezależnych (NPC) i wybór portretu:** Podczas tworzenia lub edycji postaci niezależnej użytkownik może uzupełnić jej nazwę, opis, znaczniki fabularne oraz parametry bojowe. W sekcji wizerunku użytkownik może wybrać jeden z **10 gotowych portretów fantasy** (Wojownik, Mag, Łotrzyk, Kleryk, Łowca, Paladyn, Bard, Nekromanta, Druid, Kupiec) albo przypisać własny portret wybrany z biblioteki ilustracji projektu.
- **`FR-03.5` Szablony postaci i szybkie powielanie NPC:** Użytkownik może zapisać powtarzalny wzorzec postaci (np. „Strażnik miejski” lub „Szkielet”) jako **szablon NPC** wraz z opisem, awatarem i statystykami. Podczas dalszego budowania fabuły użytkownik może jednym kliknięciem z panelu lub menu podręcznego na mapie utworzyć nową postać na podstawie wybranego szablonu, a następnie dowolnie zmodyfikować ją bez wpływu na pierwowzór.
- **`FR-03.6` Zarządzanie lokacjami:** Użytkownik może definiować karty miejsc i krain świata gry, nadając im nazwę, opis, znaczniki oraz opcjonalną grafikę, aby następnie przywoływać je bezpośrednio w treści paragrafów.

### `FR-04` — Zarządzanie przedmiotami, modyfikatorami RPG i zestawieniami ekwipunku

- **`FR-04.1` Karta przedmiotu:** Użytkownik może utworzyć nowy przedmiot, podać jego nazwę, opis fabularny, właściwości (takie jak waga czy wartość) oraz przypisać mu wybraną ilustrację z biblioteki projektu.
- **`FR-04.2` Modyfikatory cech bohatera:** Na karcie przedmiotu użytkownik może dodać listę efektów (modyfikatorów), które wpływają na bohatera podczas posiadania lub użycia przedmiotu. Dla każdego modyfikatora użytkownik wybiera z listy rodzaj celu (**statystyka**, **parametr**, **umiejętność**, **cecha specjalna** lub **pole własne**), wpisuje nazwę docelowej cechy, wybiera operator działania (**dodaj `+`**, **odejmij `-`** lub **ustaw wartość `=`**) oraz podaje wartość modyfikacji.
- **`FR-04.3` Eksport pojedynczego przedmiotu i całego katalogu:** Użytkownik może skopiować dane pojedynczego przedmiotu do schowka lub zapisać je jako osobny plik na dysku. Może również wyeksportować cały spis przedmiotów projektu w formie tabeli gotowej do otwarcia w arkuszu kalkulacyjnym (plik CSV) lub w formie uporządkowanej tabeli tekstowej.

### `FR-05` — Interaktywna mapa fabuły (graf połączeń) i automatyczna numeracja paragrafów

- **`FR-05.1` Wizualne projektowanie sieci paragrafów:** Na głównym płótnie mapy fabuły użytkownik widzi węzły reprezentujące poszczególne paragrafy (z wyróżnionym węzłem początkowym **START** oraz węzłami zakończeń) połączone skierowanymi strzałkami wyborów. Użytkownik może swobodnie przesuwać węzły myszką, przybliżać i oddalać widok, dopasować całą mapę do ekranu jednym skrótem (`Ctrl+0`) oraz zaznaczać pojedyncze węzły lub całe grupy węzłów.
- **`FR-05.2` Kolorowanie, typy węzłów i menu podręczne:** Klikając prawym przyciskiem myszy na węźle lub pustym obszarze mapy, użytkownik otwiera menu podręczne pozwalające szybko dodać nowy paragraf, uruchomić test rozgrywki dokładnie od klikniętego miejsca, zmienić kolor wyróżnienia węzła, utworzyć nową postać z szablonu albo usunąć element. W prawym panelu szczegółów autor może oznaczyć wybrany paragraf jako **zakończenie przygody**.
- **`FR-05.3` Ochrona paragrafu początkowego (START):** Aplikacja chroni punkt startowy historii przed przypadkowym skasowaniem — próba usunięcia węzła **START** klawiszem `Delete`/`Backspace` lub z menu podręcznego albo próba zmiany jego roli zostaje zablokowana i kończy się wyświetleniem komunikatu ostrzegawczego.
- **`FR-05.4` Automatyczna numeracja paragrafów i blokada numerów:** Użytkownik może uruchomić automatyczne przeliczenie i przetasowanie numerów paragrafów w stylu klasycznych gier książkowych, zachowując punkt startowy jako odniesienie. Jeśli autor chce zachować konkretny numer dla wybranego paragrafu (np. numer `1` lub numer sekretny), może zablokować jego numer przed zmianą podczas automatycznego przetasowania.

### `FR-06` — Organizacja fabuły w sceny tematyczne

- **`FR-06.1` Grupowanie paragrafów w sceny:** Użytkownik może utworzyć pustą scenę z lewego panelu albo zaznaczyć na mapie grupę powiązanych paragrafów i jednym skrótem (`Ctrl+G`) połączyć je w nową **Scenę** (np. „Rozdział I: Karczma”), co pozwala wizualnie porządkować rozbudowane wątki na mapie.
- **`FR-06.2` Wskazywanie paragrafu wejściowego sceny:** W panelu szczegółów sceny użytkownik może nadać jej nazwę, opis oraz wybrać ze wskazanej grupy paragraf, który pełni rolę punktu początkowego (wejścia) tej sceny.

### `FR-07` — Redakcja treści literackiej, dialogów, wzmianek i opisów współdzielonych

- **`FR-07.1` Formatowanie treści narracyjnej:** Po wybraniu paragrafu, sceny, postaci, lokacji, przedmiotu lub zasad gry użytkownik może pisać i redagować tekst w edytorze wyposażonym w pasek narzędzi oraz skróty klawiszowe: **pogrubienie** (`Ctrl+B`), **kursywa** (`Ctrl+I`), **podkreślenie** (`Ctrl+U`), **przekreślenie** (`Ctrl+Shift+X`), a także nagłówki, listy wypunktowane/numerowane i cytaty.
- **`FR-07.2` Wstawianie wyodrębnionych bloków dialogowych:** W trakcie pisania treści paragrafu użytkownik może wstawić specjalny blok dialogowy wyróżniający wypowiedzi postaci niezależnych od głównej narracji.
- **`FR-07.3` Szybkie wzmianki `@` i klikalne odnośniki do elementów świata:** Wpisując w treści znak `@`, użytkownik wywołuje listę podpowiedzi pasujących elementów projektu (paragrafów, postaci, lokacji, przedmiotów, scen) i po kliknięciu wstawia odwołanie w tekst. Użytkownik może także otworzyć okno wstawiania odnośnika, wybrać docelowy element oraz wpisać własną etykietę linku widoczną w tekście.
- **`FR-07.4` Osadzanie dynamicznych opisów współdzielonych:** Z paska narzędzi edytora użytkownik może wybrać opcję osadzenia opisu innego elementu świata (np. opisu miecza, komnaty lub postaci) bezpośrednio w treści paragrafu. Gdy autor zaktualizuje później opis źródłowej postaci, lokacji lub przedmiotu, treść widoczna w każdym paragrafie zawierającym ten osadzony blok zaktualizuje się automatycznie.

### `FR-08` — Własne style wyróżnień tekstu i przeglądarka czcionek

- **`FR-08.1` Tworzenie i stosowanie własnych stylów tekstowych:** Użytkownik może otworzyć okno własnych stylów, zdefiniować autorski wariant wizualny (np. wyróżnienie dla myśli bohatera, starożytnych inskrypcji lub komunikatów dla gracza — określając m.in. kolor, wcięcie czy ramkę), a następnie jednym kliknięciem nałożyć go na zaznaczony fragment tekstu lub usunąć go z tekstu.
- **`FR-08.2` Przeglądarka i dobór czcionek:** Użytkownik może uruchomić przeglądarkę krojów pisma, wyszukiwać i filtrować czcionki (zarówno zainstalowane lokalnie, jak i pobierane z internetowej kolekcji czcionek), oglądać na żywo podgląd pisma i zastosować wybrany krój w edytorze lub w wyglądzie dokumentu.

### `FR-09` — Projektowanie wyborów gracza, warunków logicznych, testów kości i konsekwencji

- **`FR-09.1` Tworzenie i porządkowanie wyborów fabularnych:** Z dowolnego paragrafu użytkownik może poprowadzić jedno lub wiele rozgałęzień do innych istniejących paragrafów albo utworzyć w locie nowy paragraf docelowy. W panelu szczegółów wyborów autor wpisuje treść decyzji widoczną dla gracza, ustala kolejność wyświetlania opcji na liście oraz może dodać notatkę lub opis efektu.
- **`FR-09.2` Definiowanie warunków dostępu do wyboru:** Do każdego wyboru użytkownik może dodać jeden lub więcej warunków logicznych, wybierając spośród 4 typów:
  1. **Warunek przedmiotu:** wybór wymaga posiadania przez bohatera wskazanego przedmiotu w określonej minimalnej liczbie sztuk.
  2. **Warunek statystyki:** wybór sprawdza cechę bohatera — dla statystyk liczbowych za pomocą porównań (większe lub równe, większe, równe, mniejsze lub równe, mniejsze, różne), a dla cech z listy za pomocą sprawdzenia równości lub różności ze wskazaną wartością.
  3. **Warunek znacznika fabularnego (tagu):** wybór sprawdza, czy bohater posiada albo nie posiada określonej flagi fabularnej (np. „znaleziono_klucz”).
  4. **Warunek opisowy (tekstowy):** autor wpisuje słowną instrukcję dla czytelnika (np. „Jeśli znasz hasło strażnika…”), widoczną w treści i wydruku książki.
- **`FR-09.3` Konfiguracja testów rzutu kośćmi:** Użytkownik może włączyć przy wyborze mechanikę testu kości, wskazując rodzaj rzutu (`1k6`, `2k6`, `1k20` lub `1k100`), opcjonalną premię pochodzącą ze wskazanej statystyki bohatera, wymagany próg trudności oraz oddzielne rezultaty dla **sukcesu** i **porażki**.
- **`FR-09.4` Nagrody i koszty przejścia:** Użytkownik może przypisać do wyboru konsekwencje wykonywane po jego kliknięciu przez gracza (np. odjęcie punktów życia, dodanie złota, wręczenie lub zabranie przedmiotu, nadanie znacznika fabularnego).

### `FR-10` — Projektowanie starć i walk w paragrafach

- **`FR-10.1` Dodawanie i konfiguracja starcia:** W prawym panelu szczegółów paragrafu lub bezpośrednio z poziomu edytora tekstu użytkownik może dodać blok potyczki. Autor wskazuje jednego lub wielu przeciwników (wybierając wcześniej zdefiniowaną postać niezależną lub wpisując jej parametry ręcznie), określa parametry walki (np. wytrzymałość i siłę ataku wroga) oraz przypisuje paragrafy docelowe osobno dla **zwycięstwa**, **porażki** i ewentualnej **ucieczki**.
- **`FR-10.2` Spójny podgląd karty starcia w treści paragrafu:** Skonfigurowane starcie wyświetla się bezpośrednio w treści redagowanego paragrafu jako czytelny blok karty walki; zmiany parametrów wprowadzone w panelu szczegółów lub w treści są ze sobą na bieżąco uzgadniane.

### `FR-11` — Automatyczna kontrola spójności fabuły i raportowanie błędów

- **`FR-11.1` Uruchomienie analizy projektu:** W dowolnym momencie autor może kliknąć przycisk kontroli spójności na pasku górnym lub nacisnąć klawisz `F7`, aby program sprawdził całą strukturę połączeń i zależności fabularnych projektu.
- **`FR-11.2` Wykrywanie 14 kategorii błędów i ostrzeżeń fabularnych:** Aplikacja automatycznie wykrywa i zgłasza użytkownikowi następujące sytuacje:
  1. Brak jakichkolwiek paragrafów w projekcie.
  2. Brak wyznaczonego paragrafu początkowego (punktu startu przygody).
  3. Wyznaczenie więcej niż jednego paragrafu początkowego.
  4. Brak choćby jednego paragrafu oznaczonego jako zakończenie gry.
  5. Paragraf oznaczony jako zakończenie nadal posiada wychodzące wybory dalszej drogi.
  6. Ślepy zaułek — zwykły paragraf (niebędący zakończeniem) nie posiada żadnego wyboru prowadzącego dalej.
  7. Zerwane połączenie — wybór lub odnośnik w treści wskazuje na usunięty bądź nieistniejący paragraf.
  8. Zapętlenie na ten sam paragraf — wybór odsyła gracza z powrotem dokładnie do tego samego paragrafu.
  9. Osamotniony paragraf — węzeł całkowicie odizolowany od fabuły, bez połączeń przychodzących ani wychodzących.
  10. Nieosiągalna wyspa fabularna — grupa paragrafów, do której gracz nie ma żadnej drogi dojścia z punktu startowego.
  11. Pętla bez wyjścia — zamknięty krąg powiązanych paragrafów, z którego gracz nie może wydostać się do żadnego zakończenia.
  12. Pętla fabularna — wykrycie ścieżki powrotnej w historii (ostrzeżenie ułatwiające autorowi kontrolę nad zapętleniami).
  13. Błędny warunek wyboru — warunek odwołuje się do przedmiotu lub elementu świata, który nie istnieje w projekcie.
  14. Błędny paragraf wejściowy sceny — scena wskazuje jako swoje wejście paragraf nieistniejący lub nienależący do niej.
- **`FR-11.3` Raport wyników i skok do problemu:** Po zakończeniu analizy użytkownik widzi okno raportu z podziałem na błędy krytyczne i ostrzeżenia. Kliknięcie dowolnego komunikatu na liście automatycznie przenosi widok mapy fabuły prosto do wskazanego paragrafu lub wyboru, aby autor mógł od razu go poprawić.

### `FR-12` — Szybka wyszukiwarka projektowa i historia nawigacji

- **`FR-12.1` Szybkie wyszukiwanie pełnotekstowe:** Po naciśnięciu skrótu `Ctrl+P`, `Ctrl+K` lub kliknięciu ikony lupy otwiera się okno szybkiej wyszukiwarki. Użytkownik wpisuje szukaną frazę i opcjonalnie zawęża zakres do jednej z 7 zakładek: **Wszystkie**, **Paragrafy**, **Sceny**, **Postacie**, **Lokacje**, **Przedmioty** lub **Zasady gry**.
- **`FR-12.2` Ranking trafień i natychmiastowe otwarcie wyniku:** Lista trafień aktualizuje się na bieżąco wraz z pisaniem, ustawiając najlepiej dopasowane wyniki na górze. Kliknięcie wyniku zamyka wyszukiwarkę, zaznacza wskazany element, centruje na nim mapę fabuły i otwiera go do edycji.
- **`FR-12.3` Historia ostatnio oglądanych elementów:** Podczas przechodzenia między paragrafami i elementami projektu użytkownik ma do dyspozycji przyciski **Wstecz** i **Dalej**, pozwalające błyskawicznie wracać do wcześniej przeglądanych miejsc pracy.

### `FR-13` — Biblioteka ilustracji i wbudowany edytor obrazów

- **`FR-13.1` Zarządzanie biblioteką ilustracji projektu:** Po otwarciu Menadżera Zasobów (`Ctrl+Shift+I` lub przyciskiem z paska narzędzi) użytkownik widzi galerię wszystkich obrazów dodanych do projektu. Może importować nowe pliki graficzne (obsługiwane formaty: `PNG`, `JPG`, `JPEG`, `WEBP`, `SVG`, `GIF`, o rozmiarze do **20 MB** na plik) poprzez okno wyboru pliku albo przeciągnięcie i upuszczenie myszką z dysku.
- **`FR-13.2` Organizacja plików graficznych:** Z poziomu galerii użytkownik może zmienić nazwę wybranej ilustracji, usunąć niepotrzebny obraz, otworzyć bezpośrednio folder z plikami w eksploratorze systemu operacyjnego oraz wstawiać obrazy do treści paragrafów, okładki książki lub kart postaci, lokacji i przedmiotów.
- **`FR-13.3` Wbudowany edytor obrazów:** Użytkownik może kliknąć wybraną ilustrację i uruchomić wbudowany edytor graficzny oferujący:
  - **kadrowanie** z dowolnymi proporcjami albo gotowymi proporcjami `1:1`, `16:9`, `4:3`, `3:2`,
  - **zmianę rozmiaru** przy pomocy gotowych skrótów (`100%`, `75%`, `50%`, `25%`, szerokość `800 px`, `400 px`) lub własnych wymiarów w pikselach,
  - **przekształcenia geometryczne:** obrót o `90°` w lewo lub w prawo, odbicie w poziomie oraz odbicie w pionie,
  - **korekcję barwną i filtry:** regulację jasności, kontrastu, nasycenia, przesunięcia barw, a także nałożenie efektu sepii lub skali szarości.
- **`FR-13.4` Zapis po edycji obrazu:** Po zakończeniu poprawek użytkownik decyduje, czy chce zapisać zmodyfikowaną grafikę jako **nowy plik (kopię)**, czy **nadpisać istniejącą ilustrację** w projekcie.

### `FR-14` — Symulator rozgrywki (Playtest) dla autora

- **`FR-14.1` Uruchomienie testu z początku lub z dowolnego paragrafu:** Autor może uruchomić interaktywny symulator rozgrywki naciskając `F5` (start od węzła początkowego) albo klikając prawym przyciskiem myszy dowolny paragraf na mapie i wybierając testowanie dokładnie od tego miejsca.
- **`FR-14.2` Tryb wszechwiedzącego testera (podgląd warunków bez blokowania drogi):** Podczas testu użytkownik widzi treść paragrafu, rozwinięte osadzone opisy innych elementów, karty starcia wraz z rozstrzygnięciem oraz klikalne odnośniki wewnętrzne. Przy wyborach warunkowych widoczne są czytelne plakietki informujące, czy warunek został spełniony, czy nie — przy czym autor może mimo niespełnionego warunku kliknąć każdy wybór, aby swobodnie przetestować wszystkie gałęzie opowieści.
- **`FR-14.3` Symulacja rzutów kośćmi i powiadomienia o efektach:** Wybranie opcji z testem kości uruchamia w oknie symulatora rzut kością (z automatycznym doliczeniem premii ze statystyki bohatera) i prezentuje wynik testu. Po przejściu do kolejnego paragrafu na ekranie pojawiają się komunikaty informujące o zdobytych nagrodach lub poniesionych kosztach (np. zmianie statystyk czy ekwipunku).
- **`FR-14.4` Nawigacja testowa, skróty klawiszowe i powrót do edycji:** W oknie symulatora autor może wybierać opcje dialogowe kliknięciem lub klawiszami numerycznymi `1`–`9`, cofać się krok po kroku w ścieżce dotychczasowych wyborów (`Backspace` lub `Alt+Strzałka w lewo`), otworzyć panel szybkiego przeskoku (**teleportacji**) do dowolnie wybranego paragrafu (`T`), zrestartować test od nowa (`R`), zamknąć okno (`Esc`) albo jednym kliknięciem przejść z aktualnie czytanego paragrafu bezpośrednio do jego edycji w programie.

### `FR-15` — Skład książki, szablony wydawnicze, zasady gry i publikacja

- **`FR-15.1` Edycja i eksport Zasad Gry:** Naciskając klawisz `F3` lub przycisk na pasku górnym, użytkownik otwiera dedykowany edytor dokumentu **Zasad Gry**, w którym opisuje reguły mechaniki dla czytelnika (np. opis statystyk, rzutów kośćmi i walki). Jednym kliknięciem autor może wyeksportować te zasady do gotowego, samodzielnego pliku do rozdania graczom.
- **`FR-15.2` Publikacja książki do druku lub edycji (PDF i DOCX):** Naciskając `Ctrl+E` lub przycisk eksportu, użytkownik otwiera okno publikacji, w którym może wygenerować gotową książkę w formacie **PDF** (do druku i czytania elektronicznego) albo **DOCX** (do dalszej obróbki w edytorach tekstu). Przed wygenerowaniem autor może dostosować tytułowe metadane, okładkę/ilustracje, kolejność i zakres paragrafów oraz dołączenie spisu lub zasad gry.
- **`FR-15.3` Wybór motywu graficznego książki:** W oknie eksportu użytkownik wybiera wygląd publikacji spośród **4 wbudowanych motywów stylistycznych**:
  - **Klasyczne fantasy**,
  - **Mroczny grymuar**,
  - **Nowoczesny minimalizm**,
  - **Druk ekonomiczny**,
  albo spośród własnych szablonów utworzonych wcześniej w Edytorze Stylów.
- **`FR-15.4` Projektowanie własnych szablonów w Edytorze Stylów:** Z poziomu okna eksportu użytkownik może otworzyć **Edytor Stylów**, aby zaprojektować nowy wygląd książki lub skopiować i zmodyfikować istniejący motyw. Autor ustawia tam rozmiar arkusza (**A5**, **A4** lub **B5**), układ strony (**1 lub 2 kolumny**), szerokość marginesów, kroje czcionek, kolorystykę oraz typ separatora między paragrafami (**ozdobny ornament**, **przejście na nową stronę**, **linia pozioma** lub **pusty odstęp**), obserwując zmiany na podglądzie na żywo i zapisując gotowy styl na przyszłość.

---

## 3. Rozbudowane scenariusze użycia z perspektywy użytkownika

Poniższe scenariusze prezentują typowe, kompleksowe przepływy pracy autora gry paragrafowej — od pierwszego uruchomienia programu aż po publikację gotowej książki.

---

### Scenariusz 1: Uruchomienie aplikacji, zmiana języka i utworzenie nowego projektu

**Cel użytkownika:** Przygotować środowisko pracy w języku polskim i założyć nowy projekt gry paragrafowej w wybranym folderze na dysku.

**Warunki początkowe:** Program Nidavellir został zainstalowany na komputerze autora.

**Przebieg krok po kroku:**

1. Użytkownik uruchamia aplikację. Na ekranie pojawia się okno powitalne wyświetlające spersonalizowane powitanie z nazwą jego konta w systemie operacyjnym oraz trzy główne możliwości działania: utworzenie nowego projektu, otwarcie projektu z dysku lub przywrócenie projektu z archiwum ZIP, a także listę ostatnio otwieranych projektów.
2. Jeśli interfejs wyświetla się w języku obcym (np. angielskim), użytkownik klika przełącznik języka w rogu okna startowego i wybiera opcję **Polski (PL)**. Cały ekran natychmiast tłumaczy się na język polski.
3. Użytkownik klika przycisk utworzenia nowego projektu. Na ekranie otwiera się formularz kreatora projektu.
4. Użytkownik wpisuje tytuł gry (np. *„Cienie Góry Północy”*), opcjonalnie uzupełnia pole autora i krótki opis fabuły.
5. Użytkownik klika przycisk wyboru lokalizacji, co otwiera standardowe okno wyboru folderu. Wskazuje pusty katalog na dysku i potwierdza wybór.
6. Użytkownik klika przycisk zatwierdzający utworzenie projektu. Okno startowe znika, a w jego miejsce otwiera się zmaksymalizowane główne okno robocze programu.
7. Na środku ekranu użytkownik widzi płótno mapy fabuły z pierwszym, wyróżnionym węzłem **START**, po lewej stronie panel z pięcioma zakładkami elementów świata, a po prawej panel szczegółów zaznaczonego elementu.

**Wariant alternatywny (Otwarcie projektu lub przywrócenie z kopii zapasowej):**
- Jeśli użytkownik posiada już rozpoczętą grę, może na ekranie powitalnym kliknąć jej tytuł na liście ostatnich projektów albo kliknąć przycisk wczytania kopii ZIP, wskazać plik archiwum i pusty folder docelowy — aplikacja rozpakuje projekt i otworzy mapę fabuły dokładnie w takim stanie, w jakim została ostatnio zapisana.

---

### Scenariusz 2: Konfiguracja systemu cech RPG, karty bohatera i katalogu przedmiotów

**Cel użytkownika:** Określić reguły liczbowe i listowe rządzące bohaterem oraz utworzyć początkowe wyposażenie z modyfikatorami statystyk.

**Warunki początkowe:** Otwarty jest projekt gry paragrafowej w głównym oknie roboczym.

**Przebieg krok po kroku:**

1. Użytkownik otwiera moduł konfiguracji systemu RPG. Na ekranie widzi listy do definiowania cech obowiązujących w całej grze.
2. W sekcji statystyk liczbowych użytkownik dodaje kolejno pola: *„Zdrowie”*, *„Siła”* oraz *„Złote Monety”*, nadając im wartości początkowe i opis.
3. W sekcji cech wybieranych z listy użytkownik dodaje pozycję *„Klasa postaci”* i wpisuje dozwolone warianty: *„Najemnik”*, *„Zwiadowca”*, *„Alchemik”*.
4. Następnie użytkownik otwiera okno **Karty Bohatera**, wpisuje imię protagonisty (np. *„Alden”*), redaguje jego krótkie tło fabularne, przypisuje mu początkowe wartości utworzonych wcześniej statystyk oraz dodaje cechy specjalne.
5. Użytkownik przełącza zakładkę w lewym panelu na **Przedmioty** i klika przycisk dodania nowego przedmiotu.
6. W prawym panelu wpisuje nazwę przedmiotu *„Rycerski Miecz”*, dopisuje jego opis fabularny oraz wagę/wartość, a z galerii przypisuje mu ikonę ostrza.
7. W sekcji modyfikatorów przedmiotu użytkownik klika przycisk dodania nowego efektu: z listy rodzaju celu wybiera **Statystyka**, wskazuje *„Siła”*, ustawia operator dodawania (`+`) i wpisuje wartość `3`.
8. Tworzy drugi przedmiot — *„Eliksir Leczenia”*, przypisując mu modyfikator dodający `+5` do statystyki *„Zdrowie”*.
9. Wracając do Karty Bohatera, użytkownik wskazuje *„Rycerski Miecz”* jako wyposażenie początkowe protagonisty.
10. Opcjonalnie użytkownik klika przycisk eksportu całego katalogu przedmiotów i zapisuje zestawienie do pliku arkusza kalkulacyjnego (CSV), aby łatwo przejrzeć balans całego ekwipunku w zewnętrznym programie.

**Wariant alternatywny (Szybka zmiana wartości lub kopiowanie przedmiotu):**
- Gdy autor chce przekazać pojedynczy opis przedmiotu współpracownikowi lub przenieść go w inne miejsce, może kliknąć przycisk kopiowania danych pojedynczego przedmiotu do schowka albo zapisać ten jeden przedmiot jako osobny plik.

---

### Scenariusz 3: Projektowanie obsady postaci niezależnych (NPC) z szablonów i lokacji

**Cel użytkownika:** Zbudować powtarzalny wzorzec przeciwnika, wygenerować na jego podstawie kilka postaci niezależnych oraz opisać główne lokacje gry.

**Warunki początkowe:** Projekt jest otwarty, a system statystyk został skonfigurowany.

**Przebieg krok po kroku:**

1. Użytkownik otwiera zakładkę **Postacie (NPC)** w lewym panelu, a następnie przechodzi do sekcji **Szablonów NPC**.
2. Klika utworzenie nowego szablonu i nadaje mu nazwę *„Ork Wartownik”*. Wpisuje ogólny opis wyglądu, uzupełnia domyślne parametry bojowe oraz wybiera z kolekcji 10 wbudowanych portretów wizerunek *Wojownika*. Zapisuje szablon.
3. Przechodząc do widoku mapy fabuły lub listy postaci, użytkownik wywołuje opcję utworzenia nowej postaci na podstawie szablonu i wskazuje *„Ork Wartownik”*.
4. System tworzy nową postać z wypełnionym opisem, awatarem i statystykami. Użytkownik zmienia jej nazwę na *„Uruk spod Bramy”*, dopisuje unikalny dialog i przypisuje jej inny portret z własnej biblioteki ilustracji projektu.
5. Użytkownik powtarza akcję tworzenia z szablonu, powołując drugą postać *„Wartownik z Wieży”*, zmieniając jedynie poziom jej wytrzymałości.
6. Następnie użytkownik wybiera w lewym panelu zakładkę **Lokacje**, tworzy nową lokację *„Zrujnowana Strażnica”*, wpisuje szczegółowy opis atmosfery miejsca i oznacza ją odpowiednimi znacznikami fabularnymi.
7. Na koniec zapisuje stan projektu skrótem `Ctrl+S`.

**Wariant alternatywny (Ręczne tworzenie unikalnego NPC bez szablonu):**
- Dla ważnych postaci fabularnych (np. głównego zleceniodawcy czy kupca) użytkownik tworzy postać bezpośrednio z poziomu karty postaci, od razu dobierając jeden z 10 wbudowanych portretów (np. *Kupiec*, *Mag*, *Bard*) bez wcześniejszego zakładania szablonu.

---

### Scenariusz 4: Budowa nieliniowej mapy fabuły, grupowanie w sceny i automatyczna numeracja

**Cel użytkownika:** Zbudować szkielet kilkunastu połączonych paragrafów, wydzielić z nich rozdział tematyczny (scenę) i nadać paragrafom logiczną numerację książkową.

**Warunki początkowe:** Na mapie fabuły widoczny jest węzeł **START**.

**Przebieg krok po kroku:**

1. Użytkownik klika prawym przyciskiem myszy na pustym obszarze mapy i wybiera z menu podręcznego dodanie nowego paragrafu. Węzeł pojawia się na płótnie. Powtarza tę czynność kilkukrotnie, tworząc zarys pierwszych rozgałęzień przygody.
2. Łączy węzeł **START** z pierwszym paragrafem, a z niego wyprowadza dwie strzałki do dwóch kolejnych węzłów (np. „Droga przez las” i „Droga przez jaskinię”).
3. Na jednym z dalszych węzłów użytkownik w prawym panelu szczegółów zaznacza opcję **Zakończenie gry** — węzeł wizualnie zmienia swoje oznaczenie na mapie jako punkt finałowy.
4. Próbując przetestować ochronę startu, użytkownik zaznacza węzeł **START** i naciska klawisz `Delete`. Program blokuje operację i wyświetla komunikat wyjaśniający, że węzła początkowego nie wolno usunąć.
5. Użytkownik przytrzymuje zaznaczenie grupowe na mapie i zaznacza cztery paragrafy należące do wątku jaskini, po czym naciska skrót `Ctrl+G`.
6. Aplikacja natychmiast grupuje zaznaczone węzły w nową **Scenę**. W panelu szczegółów sceny użytkownik wpisuje jej nazwę *„Podziemia Korytarza”*, krótki opis i wskazuje na liście, który z czterech paragrafów jest punktem wejściowym (początkowym) tej sceny.
7. Aby nadać węzłom porządek książkowy, użytkownik zmienia kolory węzłów należących do sekretnego wątku na fioletowy, blokuje ręcznie numer wybranego paragrafu (np. numer `100` dla sekretnego pokoju), a następnie uruchamia **automatyczną numerację paragrafów**.
8. Program automatycznie przelicza i nadaje kolejne numery paragrafom wychodzącym z węzła **START**, pomijając zablokowany numer `100`.
9. Po rozsunięciu węzłów na dużej powierzchni mapy użytkownik naciska `Ctrl+0`, a cały graf automatycznie centruje się i skaluje, aby zmieścić się w oknie ekranu.

**Wariant alternatywny (Praca bez rozpraszających paneli bocznych):**
- Gdy mapa robi się bardzo rozległa, użytkownik naciska `Ctrl+B` oraz `Ctrl+Alt+B`, aby schować lewy i prawy panel, uzyskując niemal pełnoekranowe płótno do układania węzłów.

---

### Scenariusz 5: Pisanie treści paragrafu z dialogami, odnośnikami, transkluzją i własną stylizacją

**Cel użytkownika:** Zredagować bogatą literacko treść paragrafu z użyciem skrótów formatowania, bloku dialogowego, dynamicznego opisu lokacji, szybkiej wzmianki oraz autorskiego stylu myśli bohatera.

**Warunki początkowe:** Istnieją co najmniej jeden paragraf, lokacja *„Zrujnowana Strażnica”*, postać *„Uruk spod Bramy”* oraz przedmiot *„Rycerski Miecz”*.

**Przebieg krok po kroku:**

1. Użytkownik zaznacza wybrany paragraf i naciska skrót `Ctrl+2`, aby przełączyć okno w tryb pełnoekranowego edytora tekstu i skupić się wyłącznie na pisaniu.
2. Wpisuje wstępny akapit fabularny, używając skrótów `Ctrl+B` do pogrubienia nazwy krainy oraz `Ctrl+I` do wyróżnienia obcojęzycznego słowa kursywą.
3. Aby nie przepisywać ponownie długiego opisu strażnicy, użytkownik klika na pasku edytora przycisk **Osadź opis elementu**, wskazuje w oknie dialogowym lokację *„Zrujnowana Strażnica”* i zatwierdza. W treści paragrafu pojawia się osadzony opis lokacji.
4. Poniżej użytkownik wstawia **blok dialogowy** z paska narzędzi edytora i wpisuje kwestię wypowiadaną przez strażnika.
5. W trakcie kolejnego zdania użytkownik wpisuje znak `@` i pierwsze litery imienia postaci — pod kursorem otwiera się lista podpowiedzi z elementami projektu. Autor klika *„Uruk spod Bramy”*, wstawiając w tekst bezpośrednie odwołanie do tej postaci.
6. Następnie autor zaznacza ostatnie zdanie będące wewnętrznym monologiem protagonisty, otwiera okno **Własnych stylów tekstu**, tworzy nowy styl o nazwie *„Myśl bohatera”* (z subtelnym kolorem i wyróżnieniem kursywą) i nakłada go na zaznaczony fragment.
7. Chcąc dopasować krój czcionki dla nagłówków w tekście, użytkownik otwiera **Przeglądarkę czcionek**, wyszukuje po nazwie odpowiedni krój szeryfowy, sprawdza podgląd przykładowego zdania i wybiera czcionkę.
8. W razie późniejszej zmiany opisu lokacji *„Zrujnowana Strażnica”* na jej karcie, po powrocie do tego paragrafu użytkownik od razu widzi zaktualizowaną treść wewnątrz osadzonego bloku opisu.

**Wariant alternatywny (Ręczne wstawienie klikalnego odnośnika z własną etykietą):**
- Zamiast wpisywania `@`, użytkownik klika przycisk wstawiania linku do elementu, wybiera docelowy paragraf i wpisuje własny tekst linku (np. *„zajrzyj do poprzednich zapisków”*), tworząc klikalne odniesienie wewnątrz narracji.

---

### Scenariusz 6: Konfiguracja rozgałęzień warunkowych, testów kości oraz sekcji starcia

**Cel użytkownika:** Uzależnić jedną z decyzji gracza od posiadania miecza i poziomu siły, dodać do innej ścieżki rzut kośćmi oraz zaprojektować starcie z przeciwnikiem wraz z obsługą wygranej, porażki i ucieczki.

**Warunki początkowe:** Istnieją paragrafy źródłowy i docelowe, bohater ma statystykę *„Siła”*, a w projekcie istnieje *„Rycerski Miecz”* oraz postać *„Uruk spod Bramy”*.

**Przebieg krok po kroku:**

1. Użytkownik wraca do widoku mapy (`Ctrl+1`) i zaznacza strzałkę wyboru prowadzącą do podjęcia walki wręcz.
2. W prawym panelu szczegółów wpisuje etykietę wyboru widoczną dla gracza: *„Wyjmij miecz i utoruj sobie przejście siłą”*.
3. Rozwija sekcję **Warunków wyboru** i dodaje pierwszy warunek typu **Przedmiot**: wskazuje z listy *„Rycerski Miecz”* i wpisuje wymaganą ilość `1`.
4. Dodaje drugi warunek typu **Statystyka**: wybiera *„Siła”*, operator *„większe lub równe (>=)”* i wartość `12`. Wybór zostaje oznaczony jako warunkowy.
5. Następnie użytkownik zaznacza drugi wybór prowadzący do próby przekradnięcia się obok wartownika. W sekcji **Testu kości** włącza rzut kością `2k6`, wybiera dodanie premii ze statystyki *„Zręczność”*, ustawia próg trudności `10` i wskazuje dwa różne paragrafy docelowe: osobny dla **sukcesu** testu i osobny dla **porażki**.
6. Dla tego samego wyboru dodaje **efekt przejścia**: w razie powodzenia gracz zyskuje znacznik fabularny *„niezauwazony”*, a w wariancie przekupstwa traci `10` ze statystyki *„Złote Monety”*.
7. Użytkownik zaznacza następnie paragraf docelowy dla sceny walki i w prawym panelu aktywuje **moduł walki** (lub wstawia blok walki bezpośrednio w edytorze tekstu).
8. Wybiera przeciwnika *„Uruk spod Bramy”* z listy postaci projektu, weryfikuje jego parametry ataku i wytrzymałości oraz przypisuje paragrafy docelowe dla trzech rozstrzygnięć: **Zwycięstwo**, **Porażka** oraz **Ucieczka**.
9. W edytorze tekstu paragrafu od razu pojawia się sformatowana karta potyczki z podsumowaniem danych wroga i ścieżek wyjścia.

**Wariant alternatywny (Warunek opisowy dla wersji książkowej):**
- Jeśli autor projektuje zagadkę wymagającą od gracza pamiętania słowa kluczowego na papierze bez automatycznego sprawdzania flagi, dodaje **warunek opisowy (tekstowy)** z komunikatem np. *„Jeśli na karcie postaci zanotowałeś hasło kruka, wybierz tę drogę”*.

---

### Scenariusz 7: Import grafik, kadrowanie i korekcja obrazu w edytorze 2D oraz osadzanie ilustracji

**Cel użytkownika:** Dodać do projektu ilustrację z dysku, wykadrować ją do formatu panoramicznego, przyciemnić w stylu mrocznego fantasy i osadzić w treści paragrafu.

**Warunki początkowe:** Użytkownik posiada na dysku plik graficzny w jednym z dopuszczalnych formatów (np. PNG lub JPG) o rozmiarze poniżej 20 MB.

**Przebieg krok po kroku:**

1. Użytkownik naciska skrót `Ctrl+Shift+I` lub klika ikonę galerii obrazów na górnym pasku, otwierając **Menadżera Zasobów**.
2. Przeciąga plik graficzny bezpośrednio z folderu na komputerze na obszar okna galerii (albo klika przycisk importu i wskazuje plik z dysku).
3. Program sprawdza format i limit rozmiaru (do 20 MB), po czym kopiuje obraz do biblioteki projektu i wyświetla jego miniaturę na liście.
4. Użytkownik klika miniaturę i uruchamia **wbudowany edytor obrazów 2D**.
5. W oknie edytora wybiera narzędzie kadrowania, klika gotową proporcję `16:9` i wycina najciekawszy fragment sceny.
6. Następnie wybiera preset zmniejszania rozmiaru do szerokości `800 px`, obraca obraz o `90°` lub odbija go w poziomie dla lepszej kompozycji, a suwakami filtrów lekko zmniejsza nasycenie i dodaje subtelny efekt **sepii**.
7. Po sprawdzeniu podglądu klika przycisk zapisu i wybiera opcję **Zapisz jako kopię**, podając nową nazwę pliku (np. `straznica_sepia`), aby zachować też wersję oryginalną.
8. Wracając do edytora tekstu paragrafu otwierającego rozdział, klika ikonę wstawienia obrazu, wybiera z galerii projektu przetworzoną grafikę `straznica_sepia` i widzi ją od razu wyrenderowaną między akapitami tekstu.

**Wariant alternatywny (Odrzucenie zbyt dużego pliku lub zmiana nazwy w galerii):**
- Jeśli użytkownik spróbuje zaimportować grafikę przekraczającą 20 MB lub w nieobsługiwanym formacie, program odrzuci plik i wyświetli czytelny komunikat informujący o dopuszczalnych wymaganiach. Z kolei dla poprawnych plików autor może w galerii zmienić ich nazwę, usunąć nieużywane obrazki albo otworzyć jednym kliknięciem folder biblioteki w systemowym menadżerze plików.

---

### Scenariusz 8: Kontrola spójności fabuły, nawigacja do błędów i szybkie wyszukiwanie

**Cel użytkownika:** Zweryfikować gotowy rozdział gry pod kątem błędów logicznych (ślepych zaułków, zerwanych połączeń i nieosiągalnych wątków) i szybko poprawić wykryte problemy.

**Warunki początkowe:** Projekt zawiera kilkanaście paragrafów, z których część może mieć braki w połączeniach lub błędne odniesienia.

**Przebieg krok po kroku:**

1. Użytkownik naciska klawisz `F7` lub klika przycisk kontroli spójności na górnym pasku.
2. System skanuje całą sieć paragrafów, scen, warunków oraz odnośników w treści i wyświetla okno raportu podzielone na błędy krytyczne oraz ostrzeżenia.
3. Na liście wyników autor zauważa trzy komunikaty: **Ślepy zaułek** przy jednym ze zwykłych paragrafów, **Nieosiągalna wyspa fabularna** dla dwóch ukrytych komnat oraz **Błędny warunek wyboru** odwołujący się do usuniętego wcześniej przedmiotu.
4. Użytkownik klika pierwszy wpis raportu (*Ślepy zaułek*). Okno mapy natychmiast centruje widok na problematycznym paragrafie i zaznacza go w panelu szczegółów.
5. Autor oznacza paragraf jako **Zakończenie gry** (jeśli tam miała kończyć się zła ścieżka) albo dodaje z niego wyjście powrotne do głównego traktu.
6. Następnie użytkownik naciska skrót `Ctrl+P`, aby otworzyć **Szybką Wyszukiwarkę**, wybiera filtr kategorii **Przedmioty** i wpisuje nazwę zastępczego artefaktu, sprawdzając jego dokładną nazwę. Wraca do błędnego warunku wyboru i podmienia brakujący przedmiot na istniejący.
7. Ponownie naciska `F7`, upewniając się, że lista błędów krytycznych jest pusta.

**Wariant alternatywny (Powrót do poprzednio edytowanego paragrafu):**
- Podczas przeskakiwania między raportem błędów a wyszukiwarką użytkownik może w dowolnej chwili kliknąć przycisk cofania w historii nawigacji, aby jednym ruchem wrócić do dokładnie tego paragrafu, nad którym pracował przed rozpoczęciem diagnostyki.

---

### Scenariusz 9: Testowanie rozgrywki w symulatorze Playtest z rzutami kośćmi i teleportacją

**Cel użytkownika:** Przejść fragment opowieści oczami czytelnika, przetestować wybór wymagający przedmiotu, którego bohater chwilowo nie posiada, sprawdzić rzut kośćmi oraz przeskoczyć do odległego rozdziału.

**Warunki początkowe:** Projekt posiada węzeł **START**, zdefiniowane wybory warunkowe, testy kości i co najmniej jedno starcie.

**Przebieg krok po kroku:**

1. Użytkownik naciska `F5`, aby uruchomić **symulator rozgrywki** od paragrafu **START** (lub klika prawym przyciskiem wybrany paragraf na mapie i wybiera start testu od tego węzła).
2. W oknie symulatora pojawia się czytelny interfejs gry: treść paragrafu, rozwinięty dynamiczny opis lokacji, karta bohatera z aktualnymi statystykami oraz lista ponumerowanych decyzji do kliknięcia.
3. Użytkownik widzi wybór wymagający klucza, którego w tej ścieżce nie podniósł — obok opcji wyświetla się plakietka informująca o niespełnionym warunku. Dzięki **trybowi wszechwiedzącego testera** opcja pozostaje jednak aktywna; autor klika ją (lub naciska cyfrę na klawiaturze), aby mimo braku klucza sprawdzić poprawność dalszego tekstu.
4. Następnie klika klawisz `Backspace`, aby cofnąć się o jeden krok na ścieżce przebytych decyzji, i tym razem wybiera opcję z testem kości `2k6`.
5. Symulator wykonuje rzut, dolicza premię z cechy bohatera, prezentuje wynik i przenosi testera do paragrafu porażki, jednocześnie wyświetlając na ekranie dymek powiadomienia o utracie `3` punktów zdrowia.
6. Aby szybko sprawdzić finał historii bez przeklikiwania całego rozdziału, autor naciska klawisz `T`, otwiera panel **teleportacji** i z listy paragrafów wybiera ostatnią komnatę bossa.
7. Zauważa drobną literówkę w tekście finałowego paragrafu — klika widoczny w oknie testowym przycisk bezpośredniego przejścia do edycji tego paragrafu. Symulator zamyka się lub przełącza, a kursor otwiera od razu wskazany paragraf w edytorze.

**Wariant alternatywny (Restart sesji testowej):**
- Po poprawieniu literówki lub sprawdzeniu alternatywnych ścieżek użytkownik może nacisnąć klawisz `R` w oknie symulatora, aby błyskawicznie zresetować stan bohatera, ekwipunek i statystyki do wartości startowych i rozpocząć test od nowa.

---

### Scenariusz 10: Redakcja Zasad Gry, stworzenie własnego stylu książki i publikacja do PDF / DOCX

**Cel użytkownika:** Napisać instrukcję rozgrywki dla graczy, zaprojektować własny dwukolumnowy szablon książki w formacie A5 oraz wyeksportować gotową grę do druku i dokumentu edycyjnego.

**Warunki początkowe:** Fabuła przeszła pozytywnie kontrolę spójności (`F7`), a projekt zawiera pełną treść paragrafów.

**Przebieg krok po kroku:**

1. Użytkownik naciska klawisz `F3`, otwierając edytor **Zasad Gry**. Redaguje sekcję tłumaczącą graczowi sposób korzystania z karty bohatera, testów kości i walki.
2. Klika przycisk eksportu Zasad Gry i zapisuje na dysku gotowy, samodzielny dokument instrukcji do przekazania testerom lub dołączenia do pudełka z grą.
3. Następnie autor naciska `Ctrl+E`, otwierając główne **Okno Eksportu**.
4. W liście motywów stylistycznych przegląda 4 wbudowane szablony (*Klasyczne fantasy*, *Mroczny grymuar*, *Nowoczesny minimalizm*, *Druk ekonomiczny*), po czym klika przycisk otwarcia **Edytora Stylów**.
5. W Edytorze Stylów duplikuje styl *Klasyczne fantasy*, nadaje mu nazwę *„Wydanie Kieszonkowe A5”*, zmienia format strony na **A5**, układ na **2 kolumny**, wybiera własną czcionkę dla numerów paragrafów oraz ustawia **ozdobny ornament** jako separator rozdzielający kolejne paragrafy. Zapisuje nowy styl — od tej chwili jest on dostępny na liście stylów w oknie eksportu.
6. W oknie eksportu autor wybiera format **PDF**, zaznacza utworzony styl *„Wydanie Kieszonkowe A5”*, włącza dołączenie strony tytułowej z wybraną okładką z biblioteki grafik oraz Zasad Gry na początku publikacji.
7. Klika przycisk generowania i wskazuje lokalizację zapisu. Program kompiluje całą grę do gotowego pliku PDF przeznaczonego do druku lub dystrybucji cyfrowej.
8. Na koniec powtarza eksport z wyborem formatu **DOCX**, aby przekazać edytowalny tekst do zewnętrznej korekty redakcyjnej, oraz wykonuje pełne archiwum **ZIP** jako bezpieczną kopię zapasową ukończonego projektu.

**Wariant alternatywny (Wydruk próbny z podziałem stron między paragrafami):**
- Jeśli autor chce stworzyć grę w formie talii kart lub osobnych stron dla każdego paragrafu, w Edytorze Stylów wybiera jako separator opcję **przejścia na nową stronę** i generuje plik PDF w formacie **A4** lub **B5**.

---

## 4. Podsumowanie wymagań funkcjonalnych

| ID | Obszar funkcjonalny | Priorytet biznesowy | Kluczowe możliwości z perspektywy użytkownika |
| :--- | :--- | :--- | :--- |
| **`FR-01`** | Ekran startowy, projekty i język | Wysoki (Krytyczny) | Wybór języka (PL/EN/DE), zakładanie, otwieranie, lista ostatnich projektów, kopia i odtwarzanie z archiwum ZIP. |
| **`FR-02`** | Okno robocze, ustawienia i sesja | Wysoki (Krytyczny) | Pasek akcji, przełączanie mapa/edytor, chowanie paneli, ustawienia przybliżania, siatki i autozapisu, ochrona przed utratą zmian. |
| **`FR-03`** | Świat gry, Bohater, NPC, Lokacje | Wysoki (Krytyczny) | 5 rodzajów elementów świata, konfiguracja statystyk liczbowych i listowych, Karta Bohatera, 10 portretów lub własne grafiki, szablony NPC. |
| **`FR-04`** | Przedmioty i modyfikatory RPG | Wysoki | Karty przedmiotów, modyfikatory cech (`+`, `-`, `=`), zapis pojedynczego przedmiotu oraz eksport całego katalogu do arkusza lub tabeli. |
| **`FR-05`** | Mapa fabuły i numeracja paragrafów | Wysoki (Krytyczny) | Wizualna sieć węzłów i strzałek, kolorowanie, zakończenia, menu podręczne, ochrona węzła START, automatyczna numeracja z blokadą numerów. |
| **`FR-06`** | Sceny fabularne | Średni | Grupowanie zaznaczonych paragrafów (`Ctrl+G`) w sceny tematyczne i wyznaczanie paragrafu wejściowego sceny. |
| **`FR-07`** | Edytor treści, dialogi i odnośniki | Wysoki (Krytyczny) | Formatowanie tekstu, bloki dialogowe, szybkie przywoływanie `@`, linki między elementami, dynamiczne osadzanie współdzielonych opisów. |
| **`FR-08`** | Własne style tekstu i czcionki | Średni | Tworzenie i stosowanie własnych stylów wyróżnień w tekście oraz przeglądarka czcionek z podglądem na żywo. |
| **`FR-09`** | Wybory, warunki, kości i efekty | Wysoki (Krytyczny) | Etykiety i kolejność wyborów, 4 typy warunków logicznych, testy kości (`1k6`–`1k100`) z progiem trudności oraz nagrody i koszty przejścia. |
| **`FR-10`** | System walk i starć | Średni | Konfiguracja przeciwników i parametrów starcia, ścieżki wygranej, porażki i ucieczki, spójna karta potyczki w treści paragrafu. |
| **`FR-11`** | Kontrola spójności fabuły (`F7`) | Wysoki (Krytyczny) | Wykrywanie 14 rodzajów błędów i ostrzeżeń fabularnych oraz klikalny raport przenoszący prosto do wadliwego miejsca. |
| **`FR-12`** | Szybka wyszukiwarka i historia | Średni | Przeszukiwanie całego projektu w 7 kategoriach (`Ctrl+P` / `Ctrl+K`) oraz przyciski cofania i ponawiania historii odwiedzonych elementów. |
| **`FR-13`** | Biblioteka grafik i edytor 2D | Średni | Import grafik do 20 MB, kadrowanie (`1:1`, `16:9`, `4:3`, `3:2`), zmiana rozmiaru, obroty, odbicia, filtry barwne i zapis kopii lub nadpisanie. |
| **`FR-14`** | Symulator rozgrywki (`F5`) | Wysoki | Interaktywny test gry z podglądem warunków bez blokowania dróg, rzuty kośćmi, powiadomienia o efektach, cofanie kroków, teleportacja i skok do edycji. |
| **`FR-15`** | Zasady Gry, style i publikacja | Wysoki (Krytyczny) | Edycja i eksport Zasad Gry, publikacja książki do PDF i DOCX, 4 wbudowane motywy i Edytor Stylów (`A5`/`A4`/`B5`, 1–2 kolumny, separatory). |
