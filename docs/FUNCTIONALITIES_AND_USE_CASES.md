# Specyfikacja funkcjonalności, przypadków użycia (Use Cases) oraz opis do generacji diagramu UML

Dokument opisuje pełny zakres funkcjonalny aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych** (zbudowanej w architekturze Electron + TypeScript/JavaScript + Cytoscape.js + TipTap), katalog **27 przypadków użycia** oraz kompletną specyfikację do generowania diagramów UML (opis tekstowy relacji, kody **PlantUML** oraz diagramy **Mermaid.js**).

> [!NOTE]
> Aplikacja działa całkowicie lokalnie jako narzędzie desktopowe operujące na plikach w wybranym folderze projektu oraz danych lokalnych (`localStorage` dla preferencji i własnych stylów eksportu). **Nie posiada modułu logowania ani kont użytkowników** — identyfikacja twórcy na potrzeby metadanych lub powitania korzysta lokalnie z nazwy konta systemu operacyjnego (`window.electronAPI.getSystemUsername`), a sesję roboczą otwiera Ekran Startowy (`View/StartWindow.html`).

---

## Część I: Lista funkcjonalności systemu z opisami

Poniżej zestawiono **15 głównych obszarów funkcjonalnych** obejmujących wszystkie warstwy aplikacji (proces główny Electron, IPC, modele domenowe, ViewModel, widok, moduły edytora i grafu, usługi walidacji i eksportu).

### 1. Ekran startowy, zarządzanie projektami i lokalizacja (i18n)

- **Ekran Startowy (`View/StartWindow.html`, `StartWindowViewModel.ts`, `StartWindowView.ts`):** punkt wejścia do aplikacji umożliwiający utworzenie nowego projektu w wybranym katalogu (`chooseFolder`, `createProject`), otwarcie istniejącego projektu z dysku (`openProject`), szybki powrót do listy ostatnio otwieranych projektów (`getRecentProjects`) oraz przywrócenie projektu z kopii zapasowej ZIP (`restoreProjectZip`).
- **Wielojęzyczność (i18n):** przełączanie języka interfejsu (polski `pl`, angielski `en`, niemiecki `de`) zarówno z Ekranu Startowego, jak i z poziomu ustawień Okna Głównego (`getTranslations`, `getLocale`, `setLocale`). Plik tłumaczeń polskich znajduje się w `Locales/pl/translation.json`.
- **Inicjalizacja projektu na dysku (`main/services/ProjectService.js`):** tworzenie struktury folderów projektu (paragrafy, sceny, postacie, lokacje, przedmioty, zasady `Rules/GameRules.md`, zasoby `Assets/Images/` oraz plik manifestu/konfiguracji projektu).

### 2. Okno główne, nawigacja, ustawienia i kontrola sesji

- **Okno główne i pasek górny (`View/MainWindow.html`, `View/MainWindow.js`, `View/ui/workspace/topBar.js`):** centralne środowisko pracy z panelem górnym (zapis `Ctrl+S`, otwarcie projektu `Ctrl+O`, eksport `Ctrl+E`, walidacja `F7`, playtest `F5`, zasady gry `F3`, pomoc `F1`, ustawienia `Ctrl+,`, menadżer zasobów `Ctrl+Shift+I`, cofnij/ponów przez `document.execCommand('undo'/'redo')`).
- **Zarządzanie układem przestrzeni roboczej (`WorkspaceLayoutState` w `ViewModel/MainWindowViewModel.ts`):** przełączanie trybów widoku (`Ctrl+1` graf fabularny / `Ctrl+2` pełnoekranowy edytor Markdown), zwijanie i rozwijanie lewego panelu (`Ctrl+B`) oraz prawego inspektora (`Ctrl+Alt+B`).
- **Ustawienia robocze (`View/ui/workspace/mainWindowSettings.js`):** zmiana języka interfejsu, suwak czułości przybliżania (zoom) na grafie, przełącznik automatycznego zapisu (auto-save) oraz przełącznik widoczności siatki na grafie.
- **Bezpieczne zamykanie aplikacji (`closeApp`, `forceCloseApp`, `onAppCloseRequested`):** przechwytywanie próby zamknięcia okna w razie istnienia niezapisanych zmian, dając autorowi możliwość zapisania lub odrzucenia zmian przed wyjściem.
- **Globalne skróty klawiszowe i ochrona przed przypadkowym upuszczeniem plików (`mainWindowHotkeys.js`):** obsługa skrótów `Ctrl+S`, `Delete`/`Backspace` (z ochroną węzła `START`) oraz blokada domyślnego otwierania plików upuszczonych na okno spoza strefy importu.

### 3. Model encji fabularnych i system RPG (Bohater, Statystyki, NPC, Szablony)

- **Zarządzanie encjami (`EntityFactory`, `EntityFilterManager`, `createEntity`, `saveEntity`):** tworzenie, edycja, filtrowanie i usuwanie pięciu głównych typów encji projektu: **Paragrafów**, **Scen**, **Postaci (NPC)**, **Lokacji** oraz **Przedmiotów**.
- **Karta Bohatera (`View/ui/modals/hero/heroModal.js`):** definiowanie bazowego profilu protagonisty gry paragrafowej (imię, opis, statystyki początkowe, ekwipunek startowy, cechy/umiejętności).
- **Konfigurator systemu RPG (`View/ui/detailsPanel/modules/rpgConfigModules.js`):** definiowanie schematu statystyk projektu w podziale na statystyki **liczbowe** (np. punkty życia, siła) oraz **listowe / enumerowane** (np. ranga, klasa, stan).
- **Postacie NPC i awatary (`View/ui/modals/npc/npcModal.js`, `View/ui/common/npcAvatars.js`):** przypisywanie portretów z **10 wbudowanych predefiniowanych awatarów SVG** (`FANTASY_AVATARS`: `warrior`, `mage`, `rogue`, `cleric`, `ranger`, `paladin`, `bard`, `necromancer`, `druid`, `merchant`) lub własnego obrazu z zasobów projektu (`asset://`).
- **Szablony NPC (`View/ui/modals/npc/npcTemplates.js`):** tworzenie reużywalnych archetypów przeciwników lub postaci niezależnych oraz szybkie tworzenie nowych instancji NPC z poziomu szablonu lub menu kontekstowego.

### 4. System przedmiotów (ekwipunek, modyfikatory RPG i eksport)

- **Definiowanie przedmiotów (`Model/Item.ts`):** określanie nazwy, opisu, wagi/wartości lub właściwości fabularnych oraz powiązania grafiki przedmiotu.
- **Modyfikatory RPG (`View/ui/detailsPanel/item/itemModifiersSection.js`, `Model/Item.ts`):** dodawanie listy modyfikatorów wpływających na bohatera podczas posiadania lub użycia przedmiotu. W modelu danych zdefiniowano typy celu `targetType`: `stat` | `parameter` | `skill` | `custom` (a formularz UI `itemModifiersSection.js` rozszerza wybór o `feature` — Cecha specjalna) oraz operatory `+`, `-`, `=`.
- **Eksport przedmiotów (`View/ui/detailsPanel/item/itemExportSection.js`, `Services/export/ItemExportService.ts`):** eksport pojedynczego przedmiotu do formatu **JSON** (kopiowanie do schowka lub pobranie pliku) oraz eksport całego katalogu przedmiotów projektu do pliku **CSV** (z nagłówkiem UTF-8 BOM) lub tabeli **Markdown**.

### 5. Interaktywny graf fabularny (Cytoscape.js) i numeracja paragrafów

- **Wizualny graf połączeń (`Modules/Graph/core/StoryGraph.ts`, `ChoiceGraphManager`):** interaktywne płótno węzłów (paragrafy, węzeł początkowy `START`, węzły końcowe `END`, sceny) i skierowanych krawędzi (wybory fabularne), obsługujące przesuwanie, zaznaczanie pojedyncze i grupowe, dopasowanie widoku (`Ctrl+0`), zmianę koloru węzła oraz menu kontekstowe (`View/ui/workspace/contextMenu.js`).
- **Ochrona węzła startowego (`START`):** blokada usunięcia lub zmiany typu/nazwy krytycznego węzła początkowego z poziomu klawiatury (`mainWindowHotkeys.js`) oraz menu kontekstowego (`contextMenu.js`).
- **Automatyczna numeracja paragrafów (`Services/graph/ParagraphNumberingService.ts`):** przydzielanie i przeliczanie numerów paragrafów w stylu klasycznych gier książkowych (z zachowaniem węzła startowego jako punktu odniesienia).

### 6. Sceny fabularne (grupowanie wątków)

- **Grupowanie paragrafów w sceny:** możliwość utworzenia pustej sceny lub zgrupowania zaznaczonych na grafie paragrafów skrótem `Ctrl+G` (`topBar.js`).
- **Paragraf początkowy sceny:** wskazanie w inspektorze lub modelu sceny początkowego paragrafu wejściowego sceny (weryfikowanego następnie przez walidator grafu kodem `INVALID_SCENE_INITIAL`).

### 7. Zaawansowany edytor tekstu (TipTap) i osadzanie treści

- **Edytor treści Markdown/Rich Text:** redakcja treści paragrafów, opisów postaci, lokacji, scen, przedmiotów oraz dokumentu zasad gry (`Rules/GameRules.md`) z typowymi skrótami formatowania (`Ctrl+B` pogrubienie, `Ctrl+I` kursywa, `Ctrl+U` podkreślenie, `Ctrl+Shift+X` przekreślenie).
- **Autorskie rozszerzenia edytora TipTap (opisane w `docs/EDITOR_EXTENSIONS.md`):**
    - `DialogBlock` — dedykowane bloki dialogowe postaci,
    - `CombatBlock` — osadzany i synchronizowany blok konfiguracji starcia,
    - `CustomImage` — osadzanie ilustracji projektu (`asset://`),
    - `CustomUnderline` i `CustomStyleMark` — niestandardowe style i wyróżnienia tekstu,
    - `EntityMention` oraz `MentionSuggestionRenderer` — szybkie wzmianki `@` z podpowiedzią listy encji projektu,
    - `DescriptionEmbed` — dynamiczna transkluzja opisu wybranej encji w treści innego paragrafu.
- **Okna wspomagające edytora (`View/ui/editor/modals/`):** wstawianie linków do encji (`entityLinkModal.js` w formacie `[etykieta](entity://typ/id)`), osadzanie opisów (`descriptionEmbedModal.js`) oraz synchronizacja referencji encji w treści przez `Modules/Editor/services/EntitySyncService.ts`.

### 8. System stylizacji tekstu i integracja z Google Fonts

- **Własne style inline/blokowe (`View/ui/editor/modals/customStyleModal.js`):** tworzenie, stosowanie i usuwanie niestandardowych oznaczeń stylistycznych w treści paragrafów (np. wskaźnik myśli bohatera, inskrypcje, komunikaty systemowe).
- **Przeglądarka czcionek (`View/ui/editor/modals/fontBrowserModal.js`):** przeglądanie, filtrowanie i wybieranie krojów pisma (w tym fontów z usługi Google Fonts API) do wykorzystania w edytorze i stylach dokumentu.

### 9. System wyborów fabularnych, warunków i testów kości

- **Zarządzanie krawędziami wyborów (`Model/Choice.ts`):** tworzenie rozgałęzień wychodzących z paragrafu do paragrafu docelowego, edycja tekstu akcji gracza, kolejności i ewentualnych efektów/nagród lub kosztów przejścia.
- **Warunki dostępu do wyboru (`View/ui/detailsPanel/choice/choiceConditionSection.js`):** definiowanie czterech typów warunków logicznych:
    1. `ItemCondition` (`item`) — wymagane posiadanie przedmiotu (nazwa i ilość),
    2. `StatCondition` (`stat`) — porównanie statystyki bohatera: operatory `>=`, `>`, `==`, `<=`, `<`, `!=` dla statystyk liczbowych oraz `==`, `!=` dla statystyk listowych,
    3. `TagCondition` (`tag`) — sprawdzenie posiadania lub braku flagi/tagu fabularnego (`has` / `not_has`),
    4. `TextCondition` (`text`) — opisowy warunek fabularny widoczny dla autora i w wydruku.
- **Testy kości (`View/ui/detailsPanel/choice/choiceDiceSection.js`):** przypisanie do wyboru rzutu kośćmi (np. `1k6`, `2k6`, `1k20`, `1k100`) z opcjonalnym modyfikatorem ze statystyki bohatera, progami trudności oraz rozgałęzieniem na wynik **sukcesu** i **porażki**.

### 10. System walki i synchronizacja bloków starć z Markdown

- **Konfigurator starcia (`View/ui/detailsPanel/combat/combatModule.js`):** definiowanie przeciwników (powiązanie z NPC/szablonem lub parametry ręczne), parametrów walki oraz ścieżek rozstrzygnięcia (wygrana, przegrana, ucieczka).
- **Dwukierunkowa synchronizacja Markdown:** osadzanie i aktualizowanie danych walki bezpośrednio w treści pliku Markdown paragrafu wewnątrz znaczników komentarza `<!-- COMBAT_START --> ...` oraz renderowanie dedykowanego widżetu `CombatBlock` w edytorze i kart starcia w trybie testowym.

### 11. Walidacja spójności grafu fabularnego

- **Diagnostyka grafu (`Services/graph/GraphValidationService.ts`):** skanowanie całej struktury gry pod przyciskiem walidacji lub skrótem `F7` i wykrywanie **14 zdefiniowanych kodów błędów/ostrzeżeń**:
    - `NO_PARAGRAPHS` — brak jakichkolwiek paragrafów w projekcie,
    - `NO_START` — brak zdefiniowanego węzła startowego,
    - `MULTIPLE_STARTS` — więcej niż jeden węzeł startowy,
    - `NO_END` — brak jakiegokolwiek węzła zakończenia,
    - `END_HAS_CHOICES` — węzeł oznaczony jako końcowy posiada wychodzące wybory,
    - `DEAD_END` — ślepy zaułek (zwykły paragraf bez wychodzących wyborów),
    - `BROKEN_LINK` — wybór lub link wskazujący na nieistniejący paragraf docelowy,
    - `SELF_LOOP` — wybór kierujący bezpośrednio z powrotem na ten sam paragraf,
    - `ORPHAN_NODE` — odizolowany węzeł bez połączeń przychodzących ani wychodzących,
    - `UNREACHABLE_ISLAND` — podgraf/wyspa nieosiągalna z węzła `START`,
    - `CYCLE_DEADLOCK` — cykl bez wyjścia prowadzący do zapętlenia bez zakończenia,
    - `CYCLE_LOOP` — wykryta pętla w przepływie fabularnym,
    - `INVALID_CONDITION_ENTITY` — warunek wyboru odwołujący się do nieistniejącego przedmiotu/encji,
    - `INVALID_SCENE_INITIAL` — scena wskazująca nieistniejący lub nieprawidłowy paragraf początkowy.
- **Raport i nawigacja do błędów (`View/MainWindow.html`):** okno wyników walidacji grupujące komunikaty z możliwością bezpośredniego przejścia do problematycznego węzła lub wyboru.

### 12. Szybkie wyszukiwanie wielokategorialne (Quick Search) i historia zaznaczeń

- **Quick Search (`View/ui/workspace/quickSearch.js`):** wywoływane skrótem `Ctrl+P` lub `Ctrl+K` okno wyszukiwania pełnotekstowego w projekcie z filtrowaniem po 7 kategoriach: `all`, `paragraphs`, `scenes`, `characters`, `locations`, `items`, `rules` oraz rankingowaniem trafień.
- **Historia nawigacji (`SelectionHistoryManager` w `ViewModel/MainWindowViewModel.ts`):** rejestrowanie kolejności zaznaczanych encji (pasek historii nawigacji wstecz/dalej między paragrafami i elementami projektu).

### 13. Menadżer zasobów graficznych (Assets) i wbudowany edytor obrazów 2D

- **Menadżer Zasobów (`View/ui/assets/manager/assetManagerModal.js`, `main/services/AssetService.js`, `Utils/assets/assetConstants.js`):** import plików graficznych poprzez okno wyboru lub przeciągnięcie pliku (`importImage`, `importImageFile`), listowanie (`listImages`), zmiana nazwy (`renameAsset`), usuwanie (`deleteAsset`) oraz otwieranie katalogu w eksploratorze systemu (`openAssetInFolder`). Obsługiwane formaty to `png`, `jpg`, `jpeg`, `webp`, `svg`, `gif`, przy maksymalnym limicie rozmiaru pliku `20 MB` (`MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024`). Pliki składowane są w `Assets/Images/` i udostępniane w widoku pod protokołem `asset://project/...`.
- **Wbudowany Edytor Obrazów 2D (`View/ui/assets/editor/imageEditorModal.js`, `imageEditorState.js`, `Modules/ImageEditor/ImageProcessor.ts`):** niedestrukcyjna obróbka grafik przed zapisem (`saveEditedImage` — nadpisanie pliku lub zapis jako kopia):
    - kadrowanie (crop) z predefiniowanymi proporcjami `free`, `1:1`, `16:9`, `4:3`, `3:2`,
    - szybka zmiana rozmiaru za pomocą presetów: `100%`, `75%`, `50%`, `25%`, `800px`, `400px` lub wymiarów własnych,
    - transformacje geometryczne: obrót o `±90°`, odbicie w poziomie (`flipH`) i w pionie (`flipV`),
    - korekcja barwna / filtry: jasność (`brightness`), kontrast (`contrast`), nasycenie (`saturation`), sepia (`sepia`), skala szarości (`grayscale`), przesunięcie barwy (`hueRotate`).

### 14. Tryb testowania rozgrywki (Playtest Simulator)

- **Symulator rozgrywki (`View/ui/modals/playtest/playtestEngine.js`, `playtestModal.js`):** uruchamiany z górnego paska (`F5`) lub bezpośrednio z wybranego paragrafu w menu kontekstowym (`openPlaytestSimulator` w `contextMenu.js`).
- **Mechanika God-Mode i ewaluacja stanów:** autor testuje ścieżki w trybie **God-Mode** — wybory z niespełnionymi warunkami otrzymują plakietki informacyjne o spełnieniu/niespełnieniu warunku, lecz pozostają klikalne w celu swobodnego testowania dowolnych gałęzi fabularnych.
- **Obsługa kości, walki, transkluzji i nawigacji testowej:**
    - wykonywanie testów kości (`1k6`, `2k6`, `1k20`, `1k100`) z uwzględnieniem premii ze statystyki bohatera,
    - prezentacja powiadomień (toastów) o kosztach i nagrodach przypisanych do wyborów,
    - renderowanie kart starcia z oznaczeniem wyniku, rozwijanie osadzonych opisów (`DescriptionEmbed`) oraz klikalnych linków wewnętrznych `[etykieta](entity://paragraph/targetId)`,
    - sterowanie klawiaturą w trakcie testu: `1`–`9` (wybór opcji), `Backspace` / `Alt+ArrowLeft` (krok wstecz w ścieżce breadcrumbs), `T` (panel teleportacji do dowolnego paragrafu), `R` (restart testu), `Esc` (zamknięcie panelu teleportacji / symulatora),
    - przejście jednym kliknięciem z testowanego paragrafu bezpośrednio do jego edycji.

### 15. Publikacja i eksport projektu (PDF, DOCX, ZIP, style książki, zasady HTML/MD)

- **Eksport gry paragrafowej (`View/ui/modals/export/exportModal.js`, `main/ipc/exportIpc.js`, `main/services/ExportService.js`):** wywoływany skrótem `Ctrl+E` modal eksportu pozwalający opublikować projekt jako:
    - **PDF (`.pdf`)** — renderowany przez Chromium `printToPDF` na podstawie wewnętrznie kompilowanego dokumentu HTML (`generatePrintHtml`),
    - **DOCX (`.docx`)** — dokument edytowalny Microsoft Word / LibreOffice Writer generowany w procesie głównym (`exportProjectDocx`),
    - **ZIP (`.zip`)** — pełne archiwum projektu gotowe do przenoszenia i ponownego odtworzenia (`exportProjectZip` / `restoreProjectZip`).
- **System stylów wydruku książki (`exportStyleService.js`, `View/ui/modals/styleEditor/styleEditorModal.js`):** 4 wbudowane szablony stylistyczne (`BUILT_IN_STYLES`: `classic-fantasy`, `dark-grimoire`, `modern-minimal`, `eco-print`) oraz Edytor Stylów pozwalający tworzyć własne szablony zapisywane w `localStorage` pod kluczem `sgp_user_export_styles` z konfiguracją formatu strony (`A5`, `A4`, `B5`), układu kolumn (`1` lub `2`), typografii, marginesów i separatorów między paragrafami (`ornament`, `page-break`, `line`, `space`).
- **Eksport Zasad Gry (`Services/export/RulesExportService.ts`, `View/ui/workspace/workspace.js`):** dedykowana funkcja eksportu dokumentu `Rules/GameRules.md` do samodzielnego pliku **HTML** (`btn-export-game-rules` wywołujący `RulesExportService.exportToHtml`) oraz obsługa formatowania **Markdown** w usłudze `RulesExportService`.

---

## Część II: Katalog przypadków użycia (Use Cases)

Poniżej znajduje się katalog **27 przypadków użycia (`UC-01` – `UC-27`)** obejmujący wszystkie opisane funkcjonalności, w strukturze wymaganej do dokumentacji analitycznej i projektowania UML.

### UC-01 — Wybór języka i inicjacja sesji na ekranie startowym

Nazwa: Wybór języka interfejsu i inicjacja sesji roboczej

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Aplikacja desktopowa została uruchomiona; wyświetlane jest Okno Startowe (`StartWindow.html`).

Przebieg przypadku:

1. System pobiera z procesu głównego domyślną lub zapisaną lokalizację językową (`getLocale`), słownik tłumaczeń (`getTranslations`), nazwę użytkownika systemu (`getSystemUsername`) oraz listę ostatnich projektów (`getRecentProjects`).
2. Aktor może zmienić język interfejsu (PL / EN / DE) za pomocą przełącznika na ekranie startowym.
3. System zapisuje wybrany kod języka (`setLocale`) i dynamicznie aktualizuje etykiety interfejsu.
4. Ekran startowy jest gotowy do utworzenia nowego projektu, otwarcia istniejącego lub przywrócenia kopii ZIP.

### UC-02 — Utworzenie nowego projektu gry paragrafowej

Nazwa: Utworzenie nowego projektu gry paragrafowej

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Wyświetlone jest Okno Startowe aplikacji.

Przebieg przypadku:

1. Aktor wybiera opcję utworzenia nowego projektu i wypełnia formularz (m.in. nazwa projektu, opcjonalny opis/autor).
2. Aktor wskazuje docelowy folder na dysku za pomocą systemowego okna dialogowego (`chooseFolder`).
3. System weryfikuje poprawność i dostępność ścieżki w Lokalnym Systemie Plików (OS) oraz tworzy strukturę katalogów projektu (`createProject` w `ProjectService.js`), w tym węzeł początkowy `START`, domyślny plik zasad `Rules/GameRules.md` oraz katalog `Assets/Images/`.
4. System dodaje nowy projekt do listy ostatnich projektów i przełącza okno do Okna Głównego (`loadMainWindow`).

### UC-03 — Otwarcie istniejącego projektu

Nazwa: Otwarcie istniejącego projektu gry paragrafowej

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Na dysku znajduje się poprawny folder projektu utworzony przez aplikację.

Przebieg przypadku:

1. Aktor wybiera projekt z listy ostatnich projektów na Ekranie Startowym lub wskazuje folder projektu przyciskiem otwierania (bądź używa skrótu `Ctrl+O` w Oknie Głównym).
2. W przypadku wywołania z Okna Głównego przy niezapisanych zmianach system pyta o zapis przed przełączeniem projektu.
3. Proces główny odczytuje pliki projektu (`openProject`) z Lokalnego Systemu Plików (OS) — paragrafy, sceny, postacie, lokacje, przedmioty, konfigurację bohatera/RPG i zasoby graficzne.
4. System ładuje dane do modelu oraz ViewModelu (`applyLoadedProject` w `mainWindowProjectActions.js`), buduje graf fabularny w Cytoscape.js i wyświetla Okno Główne.

### UC-04 — Archiwizacja i przywracanie projektu z kopii ZIP

Nazwa: Eksport kopii zapasowej ZIP i przywrócenie projektu z archiwum ZIP

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: W przypadku eksportu projekt jest otwarty w Oknie Głównym; w przypadku przywracania aktor znajduje się na Ekranie Startowym i dysponuje archiwum `.zip` projektu.

Przebieg przypadku:

1. (Wariant A — Eksport kopii): Aktor otwiera modal eksportu (`Ctrl+E`), wybiera format ZIP i potwierdza zapis archiwum.
2. System pakuje kompletny katalog projektu do pliku `.zip` (`exportProjectZip`) w wybranej lokalizacji w Lokalnym Systemie Plików (OS).
3. (Wariant B — Przywrócenie): Na Ekranie Startowym aktor wybiera akcję przywrócenia z ZIP, wskazuje plik archiwum oraz katalog docelowy.
4. System rozpakowuje archiwum do wskazanego folderu (`restoreProjectZip`) i automatycznie otwiera przywrócony projekt w Oknie Głównym.

### UC-05 — Zapis projektu, autozapis i bezpieczne zamykanie

Nazwa: Zapis projektu oraz kontrola niezapisanych zmian przy zamykaniu

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Projekt jest otwarty w Oknie Głównym; w projekcie wprowadzono co najmniej jedną zmianę lub włączono opcję autozapisu.

Przebieg przypadku:

1. Aktor naciska skrót `Ctrl+S` lub przycisk zapisu na pasku górnym (bądź aktywny timer autozapisu wyzwala zapis w tle).
2. System serializuje stan wszystkich encji, połączeń i plików Markdown oraz zapisuje je na dysku (`saveProject` / `saveFullProject`), czyszcząc flagę niezapisanych zmian.
3. Gdy aktor próbuje zamknąć okno aplikacji przy niezapisanych modyfikacjach (`onAppCloseRequested`), system wyświetla okno potwierdzenia z wyborem: zapisz i zamknij, zamknij bez zapisu (`forceCloseApp`) lub anuluj (`closeApp`).

### UC-06 — Konfiguracja ustawień roboczych i przegląd pomocy

Nazwa: Konfiguracja ustawień aplikacji i wyświetlenie pomocy

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Aplikacja wyświetla Okno Główne.

Przebieg przypadku:

1. Aktor otwiera okno ustawień (`Ctrl+,` lub przycisk na pasku górnym) albo okno skrótów/pomocy (`F1`).
2. W ustawieniach (`mainWindowSettings.js`) aktor dostosowuje: język interfejsu (PL/EN/DE), czułość przybliżania na grafie, włączenie/wyłączenie automatycznego zapisu oraz widoczność siatki tła grafu.
3. System utrwala preferencje lokalnie oraz natychmiast stosuje zmiany w aktywnym obszarze roboczym (np. przełącza siatkę grafu lub aktualizuje tłumaczenia).

### UC-07 — Przełączanie trybów widoku i układu paneli

Nazwa: Przełączanie trybów widoku (Graf / Edytor) i zarządzanie panelami

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor wybiera przycisk lub skrót zmiany głównego obszaru roboczego: `Ctrl+1` (Widok Grafu fabularnego) lub `Ctrl+2` (Pełnoekranowy Widok Edytora Markdown).
2. Aktor może dodatkowo zwijać lub rozwijać lewy panel listy encji skrótem `Ctrl+B` oraz prawy panel inspektora właściwości skrótem `Ctrl+Alt+B`.
3. `WorkspaceLayoutState` aktualizuje klasy widoczności interfejsu oraz dopasowuje obszar renderowania grafu/edytora.

### UC-08 — Szybkie wyszukiwanie encji (Quick Search)

Nazwa: Szybkie wyszukiwanie encji projektu (Quick Search)

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor naciska `Ctrl+P` lub `Ctrl+K` (albo ikonę lupy na pasku narzędzi), otwierając nakładkę Quick Search (`quickSearch.js`).
2. Aktor wpisuje frazę szukaną i opcjonalnie zawęża filtr kategorii (`all`, `paragraphs`, `scenes`, `characters`, `locations`, `items`, `rules`).
3. System przeszukuje załadowane encje projektu i prezentuje listę trafień posortowaną według dopasowania.
4. Po wybraniu wyniku z listy system zamyka wyszukiwarkę, zaznacza wybraną encję i centruje na niej widok grafu lub otwiera ją w inspektorze/edytorze.

### UC-09 — Nawigacja po historii zaznaczeń i obsługa menu kontekstowego

Nazwa: Nawigacja po historii zaznaczeń i użycie menu kontekstowego grafu

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty w widoku grafu i zaznaczono wcześniej co najmniej dwa elementy.

Przebieg przypadku:

1. `SelectionHistoryManager` rejestruje każde zaznaczenie paragrafu lub encji w historii sesji.
2. Aktor korzysta z przycisków cofania/ponowienia nawigacji w historii zaznaczeń, wracając do poprzednio przeglądanych węzłów.
3. Dodatkowo aktor klika prawym przyciskiem myszy na węźle lub pustym obszarze grafu (`contextMenu.js`), aby wywołać akcje kontekstowe (np. dodanie paragrafu, uruchomienie playtestu od wybranego węzła, zmianę koloru węzła, utworzenie NPC z szablonu lub usunięcie elementu).

### UC-10 — Tworzenie, edycja i usuwanie paragrafów z ochroną węzła START

Nazwa: Zarządzanie paragrafami fabularnymi z ochroną węzła startowego

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor tworzy nowy paragraf z lewego panelu, menu kontekstowego grafu lub przez utworzenie nowego połączenia, nadając mu tytuł/treść.
2. System powołuje nową encję paragrafu (`EntityFactory`), dodaje odpowiedni węzeł do `StoryGraph` i zapisuje powiązany plik Markdown w projekcie.
3. Aktor może zaznaczyć paragraf, zmienić jego kolor, typ (zwykły / końcowy `END`) lub właściwości w prawym inspektorze.
4. Przy próbie usunięcia paragrafu (`Delete`/`Backspace` lub menu kontekstowe) system sprawdza, czy zaznaczony węzeł jest węzłem `START`: jeśli tak — blokuje usunięcie i wyświetla ostrzeżenie; w przeciwnym razie usuwa paragraf wraz z powiązanymi krawędziami po potwierdzeniu.

### UC-11 — Tworzenie scen i grupowanie zaznaczonych paragrafów

Nazwa: Tworzenie scen fabularnych i grupowanie węzłów

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty; do zgrupowania zaznaczono na grafie co najmniej jeden paragraf (opcjonalnie tworzona jest pusta scena).

Przebieg przypadku:

1. Aktor zaznacza wybrane węzły paragrafów na grafie i naciska skrót `Ctrl+G` (lub tworzy nową scenę w panelu encji).
2. System tworzy nową encję Sceny, przypisuje wybrane paragrafy do tej sceny oraz aktualizuje reprezentację grupującą na grafie.
3. Aktor w panelu szczegółów sceny wybiera lub modyfikuje nazwę sceny, opis oraz wskazuje początkowy paragraf wejściowy sceny.

### UC-12 — Automatyczna numeracja paragrafów i nawigacja po grafie

Nazwa: Automatyczna numeracja paragrafów i dopasowanie widoku grafu

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt zawiera węzeł `START` oraz sieć powiązanych paragrafów.

Przebieg przypadku:

1. Aktor uruchamia akcję przeliczenia numeracji paragrafów (`ParagraphNumberingService.ts`).
2. System przechodzi strukturę grafu począwszy od węzła `START` i nadaje lub porządkuje numery paragrafów zgodnie z regułami książek paragrafowych.
3. Aktor może w dowolnym momencie wyśrodkować i dopasować cały graf do ekranu skrótem `Ctrl+0`.

### UC-13 — Definiowanie wyborów między paragrafami i konfiguracja ich warunków logicznych

Nazwa: Tworzenie, edycja i konfiguracja warunków logicznych wyborów fabularnych

Aktor: Autor Gry Paragrafowej

Warunki wstępne: W projekcie istnieje co najmniej jeden paragraf źródłowy.

Przebieg przypadku:

1. Aktor tworzy połączenie wychodzące z paragrafu źródłowego na grafie (przeciągając krawędź z gniazda węzła lub dodając nowy połączony paragraf) albo w sekcji wyjść w panelu szczegółów paragrafu (`exitsModule.js`).
2. System tworzy obiekt `Choice` (`Model/Choice.ts`) oraz krawędź skierowaną w `StoryGraph`.
3. Aktor zaznacza wybór i w prawym inspektorze (`choiceDetails.js`) wpisuje etykietę decyzji widoczną dla gracza oraz w razie potrzeby modyfikuje docelowy paragraf.
4. Opcjonalnie aktor wybiera z listy dodawania reguł (`choiceAddDropdown.js`) i konfiguruje w sekcji warunków (`choiceConditionSection.js`) jeden z 4 typów warunków logicznych:
    - **Przedmiot (`ItemCondition`):** wymagany przedmiot z projektu oraz minimalna ilość.
    - **Statystyka (`StatCondition`):** statystyka liczbowa z operatorem (`>=`, `>`, `==`, `<=`, `<`, `!=`) lub listowa (`==`, `!=`) oraz wartość porównywana.
    - **Tag / flaga (`TagCondition`):** nazwa flagi oraz relacja posiadania lub braku (`has` / `not_has`).
    - **Warunek tekstowy (`TextCondition`):** słowna reguła dla czytelnika i wydruku.
5. System zapisuje konfigurację w modelu `Choice`, aktualizuje widok krawędzi w `StoryGraph` i oznacza wybór jako warunkowy (aktor może również usunąć warunek lub cały wybór).

### UC-14 — Konfiguracja testów kości i efektów przejścia

Nazwa: Konfiguracja testu kości (Dice Check) oraz nagród/kosztów wyboru

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Wybór fabularny jest otwarty w prawym panelu inspektora.

Przebieg przypadku:

1. Aktor włącza sekcję testu kości (`choiceDiceSection.js`) dla wybranego połączenia.
2. Aktor określa rodzaj kości (np. `1k6`, `2k6`, `1k20`, `1k100`), opcjonalny bonus ze statystyki bohatera, próg trudności testu oraz docelowe ścieżki lub parametry dla sukcesu i porażki.
3. Opcjonalnie aktor definiuje efekty przejścia wyboru (koszty lub nagrody dla bohatera, np. modyfikacja statystyk, zmiana ekwipunku lub tagów), które zostaną zasygnalizowane podczas playtestu.

### UC-15 — Redakcja treści w edytorze TipTap, bloki specjalne, wzmianki/linki i transkluzje opisów

Nazwa: Redakcja treści narracyjnej, bloków specjalnych, linków do encji i transkluzji w edytorze TipTap

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Wybrano dowolną encję posiadającą treść tekstową (paragraf, scenę, postać, lokację, przedmiot) lub dokument zasad; przy wstawianiu odnośników lub transkluzji w projekcie istnieją encje docelowe.

Przebieg przypadku:

1. Aktor przechodzi do edytora tekstu (w panelu lub w trybie pełnoekranowym `Ctrl+2`).
2. Aktor pisze treść i stosuje formatowanie znakowe oraz blokowe skrótami klawiszowymi (`Ctrl+B`, `Ctrl+I`, `Ctrl+U`, `Ctrl+Shift+X`) lub z paska narzędzi TipTap (nagłówki, listy, cytaty).
3. W ramach redakcji aktor wstawia bloki specjalne oraz dynamiczne odwołania obsługiwane przez rozszerzenia TipTap:
    - **Bloki dialogowe i wyróżnienia:** `DialogBlock` dla wypowiedzi postaci oraz niestandardowe style `CustomStyleMark` / `CustomUnderline`.
    - **Wzmianki i linki do encji (`@wzmianki` / `entity://`):** wpisuje znak `@` wywołujący `MentionSuggestionRenderer` (`EntityMention`) albo otwiera modal linku (`entityLinkModal.js`), wybiera encję projektu i opcjonalny tekst (`[etykieta](entity://typ/id)`), a system rejestruje referencję przez `EntitySyncService.ts`.
    - **Transkluzja opisów innych encji (`DescriptionEmbed`):** wybiera z paska edytora akcję osadzenia opisu i wskazuje encję źródłową w `descriptionEmbedModal.js`, a system wstawia dynamiczny węzeł `DescriptionEmbed` pobierający aktualną treść opisu encji źródłowej w edytorze, playteście i eksporcie.
4. System na bieżąco synchronizuje edytowaną zawartość oraz referencje encji z modelem i buforem Markdown (na diagramach UML wzmianki/linki oraz transkluzje są rozdzielone jako podprzypadki rozszerzające `UC-15a` i `UC-15b`).

### UC-16 — Zarządzanie własnymi stylami tekstu oraz wybór czcionek (Google Fonts)

Nazwa: Tworzenie własnych stylów tekstu i wybór czcionek z Google Fonts

Aktor: Autor Gry Paragrafowej, Usługa Google Fonts API

Warunki wstępne: Otwarty jest edytor tekstu; do pobrania podglądu lub listy czcionek internetowych wymagane jest połączenie z Usługą Google Fonts API.

Przebieg przypadku:

1. Aktor otwiera modal własnych stylów (`customStyleModal.js`), definiuje lub wybiera zdefiniowany styl graficzny (np. kolor, wcięcie, wyróżnienie) i stosuje go do zaznaczonego fragmentu tekstu (`CustomStyleMark`).
2. W celu doboru kroju pisma aktor uruchamia przeglądarkę czcionek (`fontBrowserModal.js`).
3. Aplikacja komunikuje się z Usługą Google Fonts API (lub wykorzystuje dostępne w systemie/pamięci czcionki), prezentuje podgląd typograficzny i pozwala zastosować wybrany font w edytorze lub projekcie.

### UC-17 — Edycja zasad gry i eksport handoutu zasad (HTML / Markdown)

Nazwa: Edycja Zasad Gry (GameRules.md) i eksport dokumentu zasad

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Projekt jest otwarty i zawiera dokument `Rules/GameRules.md`.

Przebieg przypadku:

1. Aktor naciska `F3` lub przycisk zasad gry na pasku narzędzi, otwierając edytor pliku `Rules/GameRules.md`.
2. Aktor redaguje mechanikę rozgrywki, tabele i instrukcję dla gracza, a system zapisuje zmiany w Lokalnym Systemie Plików (OS) (`saveMarkdownFile`).
3. Aktor wybiera akcję eksportu zasad gry (`btn-export-game-rules` w `workspace.js`), a usługa `RulesExportService.ts` generuje i pobiera gotowy plik **HTML** (oraz wspiera formatowanie **Markdown**) gotowy do udostępnienia graczom.

### UC-18 — Konfiguracja Bohatera i systemu statystyk RPG

Nazwa: Konfiguracja karty Bohatera i systemu statystyk projektu

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor otwiera moduł konfiguracji systemu RPG (`rpgConfigModules.js`) i definiuje zmienne statystyk projektu — wybierając dla każdej typ **liczbowy** (z zakresem/wartością startową) lub **listowy** (z dozwolonymi wartościami tekstowymi).
2. Następnie aktor otwiera modal Bohatera (`heroModal.js`), aby uzupełnić imię, tło fabularne, początkowe wartości zdefiniowanych statystyk oraz ekwipunek startowy protagonisty.
3. System zapisuje konfigurację w projekcie, udostępniając zdefiniowane statystyki w warunkach wyborów (`UC-13`), modyfikatorach przedmiotów (`UC-19`) i w playteście (`UC-25`).

### UC-19 — Tworzenie i zarządzanie encjami świata gry (postacie NPC, lokacje, przedmioty i tagi)

Nazwa: Tworzenie, edycja i organizacja encji światotwórczych (NPC, szablony, lokacje, przedmioty, tagi)

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor wybiera zakładkę odpowiedniej kategorii encji świata gry w lewym panelu (*Postacie*, *Lokacje*, *Przedmioty* lub *Tagi*) i inicjuje utworzenie nowego elementu lub edycję istniejącego.
2. W zależności od typu encji aktor uzupełnia jej konfigurację:
    - **Postacie NPC i szablony (`npcModal.js`, `npcTemplates.js`):** określa nazwę, opis fabularny, tagi, statystyki/parametry bojowe oraz portret z **10 wbudowanych awatarów SVG** (`FANTASY_AVATARS`: `warrior`, `mage`, `rogue`, `cleric`, `ranger`, `paladin`, `bard`, `necromancer`, `druid`, `merchant`) albo własny obraz z zasobów projektu (`asset://`). Aktor może także tworzyć reużywalne szablony NPC i instancjonować z nich niezależne postacie.
    - **Lokacje:** uzupełnia nazwę, opis fabularny (w tym dokument Markdown) oraz przypisane tagi.
    - **Przedmioty i modyfikatory RPG (`Model/Item.ts`, `itemModifiersSection.js`):** definiuje nazwę, opis, właściwości fabularne, opcjonalną grafikę oraz modyfikatory wpływające na bohatera (typ celu: `stat`, `parameter`, `skill`, `custom` lub `feature`; operator `+`, `-`, `=`; wartość).
    - **Tagi tematyczne:** definiuje nazwę oraz kolor wyróżnienia znacznika służącego do oznaczania i filtrowania encji.
3. System zapisuje dane encji w modelu projektu i odświeża listy w panelu bocznym.
4. Opcjonalnie aktor eksportuje pojedynczy przedmiot do **JSON** (`itemExportSection.js`) albo cały katalog przedmiotów projektu w formacie **CSV** (UTF-8 z BOM) lub **Markdown** za pośrednictwem `ItemExportService.ts`, zapisując plik w Lokalnym Systemie Plików (OS).

### UC-20 — Konfiguracja bloku walki i synchronizacja z Markdown

Nazwa: Dodawanie i konfiguracja walki w paragrafie z synchronizacją Markdown

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Otwarty jest paragraf do edycji; w projekcie mogą (opcjonalnie) istnieć zdefiniowane postacie NPC jako przeciwnicy.

Przebieg przypadku:

1. Aktor aktywuje moduł walki (`combatModule.js`) w prawym inspektorze paragrafu lub wstawia blok `CombatBlock` w edytorze TipTap.
2. Aktor określa przeciwnika(ów), parametry starcia (np. wytrzymałość, siła ataku, modyfikatory) oraz konfiguruje warunki i docelowe paragrafy dla wygranej, przegranej lub ucieczki.
3. System zapisuje konfigurację starcia i dwukierunkowo synchronizuje ją z treścią pliku Markdown paragrafu w sekcji znacznika `<!-- COMBAT_START -->`.

### UC-21 — Zarządzanie zasobami graficznymi w Menadżerze Zasobów

Nazwa: Import, organizacja i usuwanie zasobów graficznych (Asset Manager)

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor otwiera Menadżer Zasobów (`assetManagerModal.js`) skrótem `Ctrl+Shift+I` lub z paska narzędzi.
2. System wyświetla listę plików pobraną z folderu `Assets/Images/` (`listImages`).
3. Aktor importuje nową grafikę przez okno dialogowe lub metodą drag-and-drop (`importImage` / `importImageFile`). System weryfikuje dozwolone rozszerzenie (`png`, `jpg`, `jpeg`, `webp`, `svg`, `gif`) oraz maksymalny rozmiar `20 MB` (`assetConstants.js`), po czym kopiuje plik do `Assets/Images/` w Lokalnym Systemie Plików (OS).
4. Z poziomu menadżera aktor może również zmienić nazwę zasobu (`renameAsset`), otworzyć folder w systemie (`openAssetInFolder`), usunąć niepotrzebny plik (`deleteAsset`) lub uruchomić edycję obrazu 2D.

### UC-22 — Edycja obrazu w wbudowanym edytorze 2D

Nazwa: Obróbka obrazu w wbudowanym edytorze 2D

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: W Menadżerze Zasobów projektu istnieje co najmniej jeden plik graficzny odpowiedni do edycji rastrowej.

Przebieg przypadku:

1. Aktor wybiera grafikę w Menadżerze Zasobów i uruchamia Edytor Obrazów (`imageEditorModal.js`).
2. `imageEditorState.js` i `ImageProcessor.ts` ładują obraz do obszaru roboczego edytora.
3. Aktor wykonuje dowolną kombinację operacji:
    - kadrowanie z wyborem proporcji (`free`, `1:1`, `16:9`, `4:3`, `3:2`),
    - zmianę rozmiaru przy użyciu szybkich presetów (`100%`, `75%`, `50%`, `25%`, `800px`, `400px`) lub własnych wymiarów,
    - obrót o `±90°` oraz odbicie w poziomie (`flipH`) i w pionie (`flipV`),
    - regulację filtrów kolorystycznych (`brightness`, `contrast`, `saturation`, `sepia`, `grayscale`, `hueRotate`).
4. Aktor zapisuje zmodyfikowany obraz (`saveEditedImage`), decydując między nadpisaniem pliku źródłowego a utworzeniem nowej kopii w `Assets/Images/` w Lokalnym Systemie Plików (OS).

### UC-23 — Osadzanie obrazów projektu w treści i profilach encji

Nazwa: Wstawianie zasobów graficznych (`asset://`) do edytora i encji

Aktor: Autor Gry Paragrafowej

Warunki wstępne: W katalogu `Assets/Images/` projektu znajduje się co najmniej jeden zaimportowany obraz.

Przebieg przypadku:

1. Aktor wybiera akcję wstawienia ilustracji w edytorze TipTap (`CustomImage`) lub w polu okładki/portretu encji (NPC, przedmiot, lokacja, strona tytułowa eksportu).
2. System prezentuje galerię zasobów projektu dostępną pod wewnętrznym adresem `asset://project/...`.
3. Aktor wskazuje wybrany obraz, a system osadza referencję `asset://project/...` w treści Markdown lub metadanych encji i renderuje podgląd obrazu.

### UC-24 — Walidacja strukturalna grafu i nawigacja do wykrytych błędów

Nazwa: Uruchomienie walidacji fabuły i analiza raportu błędów grafu

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor naciska klawisz `F7` lub przycisk walidacji na pasku narzędzi.
2. `GraphValidationService.ts` analizuje cały projekt i sprawdza 14 reguł strukturalnych oraz semantycznych (`NO_PARAGRAPHS`, `NO_START`, `MULTIPLE_STARTS`, `NO_END`, `END_HAS_CHOICES`, `DEAD_END`, `BROKEN_LINK`, `SELF_LOOP`, `ORPHAN_NODE`, `UNREACHABLE_ISLAND`, `CYCLE_DEADLOCK`, `CYCLE_LOOP`, `INVALID_CONDITION_ENTITY`, `INVALID_SCENE_INITIAL`).
3. System wyświetla modal raportu walidacji z podziałem na błędy krytyczne i ostrzeżenia.
4. Po kliknięciu wybranej pozycji raportu system automatycznie przechodzi do problematycznego paragrafu lub krawędzi na grafie, umożliwiając natychmiastową naprawę.

### UC-25 — Testowanie rozgrywki w symulatorze Playtest (God-Mode)

Nazwa: Przeprowadzenie testu interaktywnego rozgrywki w symulatorze Playtest

Aktor: Autor Gry Paragrafowej

Warunki wstępne: W projekcie istnieje co najmniej jeden paragraf (opcjonalnie zdefiniowano `START` lub wskazano dowolny paragraf startowy testu).

Przebieg przypadku:

1. Aktor uruchamia Playtest skrótem `F5` (od węzła `START`) lub wybiera opcję `openPlaytestSimulator` z menu kontekstowego wybranego paragrafu.
2. `playtestEngine.js` i `playtestModal.js` inicjalizują sesję testową w trybie **God-Mode** (wszystkie wybory pozostają klikalne do testowania gałęzi, a wybory warunkowe otrzymują plakietki informujące o spełnieniu lub niespełnieniu warunku).
3. Aktor czyta treść bieżącego paragrafu (wraz z rozwiniętymi transkluzjami `DescriptionEmbed`, kartami starcia z oznaczonym wynikiem oraz klikalnymi linkami wewnętrznymi `[etykieta](entity://paragraph/targetId)`).
4. Aktor wybiera decyzję myszką lub klawiszami numerycznymi `1`–`9`. Jeśli wybór zawiera test kości (`diceCheck`), system wykonuje rzut (`1k6`, `2k6`, `1k20`, `1k100`) z bonusem ze statystyki bohatera; przy przejściu wyświetla powiadomienia (toasty) o kosztach i nagrodach.
5. W trakcie testu aktor może cofać się po historii kroków (`Backspace` / `Alt+ArrowLeft`), otworzyć panel teleportacji do dowolnego paragrafu (`T`), zrestartować symulację (`R`), przejść jednym kliknięciem do edycji bieżącego paragrafu lub zamknąć okno (`Esc`).

### UC-26 — Eksport projektu gry paragrafowej do PDF lub DOCX

Nazwa: Publikacja i eksport gry paragrafowej do formatu PDF lub DOCX

Aktor: Autor Gry Paragrafowej, Lokalny System Plików (OS)

Warunki wstępne: Projekt jest otwarty w Oknie Głównym.

Przebieg przypadku:

1. Aktor naciska skrót `Ctrl+E` lub przycisk eksportu na pasku narzędzi, otwierając modal eksportu (`exportModal.js`).
2. Aktor wybiera format wyjściowy: **PDF** (`.pdf`) albo **DOCX** (`.docx`) oraz wskazuje jeden ze stylów książki (wbudowanych `BUILT_IN_STYLES`: `classic-fantasy`, `dark-grimoire`, `modern-minimal`, `eco-print` lub własny zapisany w `localStorage`).
3. Aktor dostosowuje opcje publikacji (np. metadane tytułowe, okładkę/ilustracje, kolejność i zakres paragrafów, uwzględnienie zasad lub spisu).
4. System kompiluje strukturę gry: dla PDF generuje tymczasowy dokument HTML (`generatePrintHtml`) renderowany w procesie głównym przez Chromium `printToPDF` (`exportProjectPdf`), a dla DOCX buduje dokument Word (`exportProjectDocx`), po czym zapisuje gotowy plik w Lokalnym Systemie Plików (OS).

### UC-27 — Tworzenie i edycja własnych stylów eksportu w Edytorze Stylów

Nazwa: Projektowanie własnych szablonów stylistycznych eksportu książki

Aktor: Autor Gry Paragrafowej

Warunki wstępne: Aktor znajduje się w modalu eksportu (`exportModal.js`).

Przebieg przypadku:

1. Aktor uruchamia Edytor Stylów (`styleEditorModal.js`) dla nowego szablonu lub w celu modyfikacji/duplikacji istniejącego stylu.
2. Aktor konfiguruje parametry układu i typografii: format strony (`A5`, `A4`, `B5`), liczbę kolumn (`1` lub `2`), typ separatora między paragrafami (`ornament`, `page-break`, `line`, `space`), marginesy, kroje czcionek oraz kolory.
3. System generuje podgląd wyglądu układu, po czym zapisuje gotowy styl użytkownika lokalnie w `localStorage` pod kluczem `sgp_user_export_styles`, czyniąc go natychmiast dostępnym podczas eksportu w `UC-26`.

---

## Część III: Specyfikacja i opis do generacji diagramu UML

Poniższa sekcja stanowi formalny wsad analityczny do wygenerowania **Diagramu Przypadków Użycia UML (Use Case Diagram)** oraz uzupełniającego **Diagramu Klas Domenowych** na podstawie zweryfikowanej architektury systemu **Nidavellir — Silnik Gier Paragrafowych**.

### 1. Wykaz aktorów UML

| Nazwa aktora w UML           | Typ aktora                           | Rola i opis interakcji z systemem                                                                                                                                                                                                                                                        |
| :--------------------------- | :----------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Autor Gry Paragrafowej`     | Aktor główny (człowiek)              | Twórca i redaktor gry paragrafowej. Inicjuje niemal wszystkie przypadki użycia: zarządza projektami, buduje graf fabularny, pisze treści w TipTap, konfiguruje system RPG/walkę, obrabia zasoby graficzne, waliduje strukturę, testuje grę w Playteście i publikuje książkę.             |
| `Lokalny System Plików (OS)` | Aktor pomocniczy (system zewnętrzny) | System operacyjny / warstwa plikowa zarządzana przez proces główny Electron i `preload.js`. Uczestniczy w zapisie/odczycie projektów, importowaniu zasobów do `Assets/Images/`, pakowaniu/rozpakowywaniu ZIP oraz zapisie wyeksportowanych plików PDF, DOCX, HTML, CSV, JSON i Markdown. |
| `Usługa Google Fonts API`    | Aktor pomocniczy (zewnętrzne API)    | Zewnętrzny dostawca krojów pisma używany przez przeglądarkę czcionek (`fontBrowserModal.js`) do pobierania listy oraz podglądu fontów wykorzystywanych w edytorze i stylach publikacji.                                                                                                  |

### 2. Granice systemu i podział na pakiety UML

- **System Boundary (Granica systemu):** `Nidavellir — Silnik Gier Paragrafowych`
- **Pakiety tematyczne grupujące przypadki użycia:**
    1. **P1: Zarządzanie Projektem i Przestrzenią Roboczą** (`UC-01` – `UC-09`, w tym kopia ZIP w `UC-04`)
    2. **P2: Graf Fabularny, Sceny i Walidacja** (`UC-10` – `UC-14`, `UC-24`)
    3. **P3: Edytor Treści, Stylizacja i Zasady** (`UC-15` – `UC-17`; na diagramach UML z dekompozycją `UC-15a`, `UC-15b`)
    4. **P4: Świat Gry i System RPG** (`UC-18` – `UC-20`)
    5. **P5: Zasoby Graficzne i Edytor Obrazów 2D** (`UC-21` – `UC-23`)
    6. **P6: Playtest i Publikacja / Eksport** (`UC-25` – `UC-27`)

### 3. Macierz relacji UML między przypadkami użycia (`<<include>>` i `<<extend>>`)

| Przypadek źródłowy                  | Typ relacji   | Przypadek docelowy                                | Uzasadnienie analityczne (warunek / punkt rozszerzenia)                                                                                                                                                                           |
| :---------------------------------- | :------------ | :------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UC-02` (Nowy projekt)              | `<<include>>` | `UC-01` (Inicjacja sesji i i18n)                  | Tworzenie projektu zawsze startuje w kontekście zainicjowanego środowiska i załadowanej lokalizacji językowej.                                                                                                                    |
| `UC-03` (Otwarcie projektu)                | `<<extend>>`  | `UC-05` (Zapis / kontrola zmian)                  | Przy otwieraniu innego projektu z Okna Głównego przy niezapisanych zmianach uruchamiana jest kontrola i ewentualny zapis bieżącej sesji.                                                                                          |
| `UC-13` (Wybory i warunki logiczne)        | `<<extend>>`  | `UC-14` (Testy kości i efekty)                    | Punkt rozszerzenia: włączenie rzutu kością (`diceCheck`) lub nagród/kosztów na krawędzi wyboru.                                                                                                                                   |
| `UC-15` (Redakcja i bloki specjalne) | `<<extend>>`  | `UC-15a` (Wzmianki i linki `@` / `entity://` — UML) | Dekompozycja UML przypadku `UC-15`: wstawienie odwołania do encji podczas redakcji tekstu.                                                                                                                                         |
| `UC-15` (Redakcja i bloki specjalne) | `<<extend>>`  | `UC-15b` (Transkluzja opisów — UML)                 | Dekompozycja UML przypadku `UC-15`: osadzenie dynamicznego bloku `DescriptionEmbed`.                                                                                                                                               |
| `UC-15` (Redakcja i bloki specjalne) | `<<extend>>`  | `UC-16` (Własne style i Google Fonts)               | Punkt rozszerzenia: nadanie własnego stylu tekstu lub dobór kroju pisma.                                                                                                                                                           |
| `UC-15` (Redakcja i bloki specjalne) | `<<extend>>`  | `UC-20` (Blok walki i sync MD)                      | Punkt rozszerzenia: osadzenie i synchronizacja sekcji `CombatBlock` (`<!-- COMBAT_START -->`).                                                                                                                                     |
| `UC-15` (Redakcja i bloki specjalne) | `<<extend>>`  | `UC-23` (Osadzanie obrazów `asset://`)              | Punkt rozszerzenia: wstawienie grafiki z zasobów projektu (`CustomImage`).                                                                                                                                                         |
| `UC-18` (Bohater i statystyki RPG)  | `<<include>>` | `UC-13` / `UC-14` (pośrednio — źródło definicji)  | _Uwaga dla diagramu:_ na diagramie użyć asocjacji zależności lub `<<extend>>`/`<<include>>` w zależności od poziomu szczegółowości; tutaj `UC-18` dostarcza schemat statystyk używany podczas ewaluacji w `UC-25`.                |
| `UC-19` (Encje świata gry)          | `<<extend>>`  | `UC-23` (Osadzanie `asset://`)                    | Przypisanie własnego portretu postaci NPC (zamiast 10 awatarów SVG) lub opcjonalnej ikony/grafiki przedmiotu z zasobów projektu.                                                                                                   |
| `UC-21` (Menadżer Zasobów)          | `<<extend>>`  | `UC-22` (Edytor Obrazów 2D)                       | Punkt rozszerzenia: uruchomienie obróbki rastrowej dla wybranego zasobu graficznego.                                                                                                                                              |
| `UC-25` (Playtest Simulator)        | `<<include>>` | `UC-13` / `UC-14` / `UC-20` (ewaluacja w silniku) | Silnik playtestu w trakcie symulacji ewaluuje warunki, rzuty kośćmi i karty starcia zdefiniowane w projekcie (można pokazać jako włączenie/zależność do pakietu mechanik lub `UC-24` jako opcjonalne rozszerzenie przed startem). |
| `UC-26` (Eksport PDF/DOCX)          | `<<extend>>`  | `UC-27` (Edytor stylów książki)                   | Punkt rozszerzenia: wywołanie Edytora Stylów w celu utworzenia lub dostosowania szablonu wydruku przed wygenerowaniem PDF/DOCX.                                                                                                   |
| `UC-26` (Eksport PDF/DOCX)          | `<<extend>>`  | `UC-24` (Walidacja grafu)                         | Opcjonalna weryfikacja spójności fabuły przed finalną publikacją książki.                                                                                                                                                         |

---

### 4. Kod źródłowy PlantUML — Diagram główny przypadków użycia

Poniższy kod można wkleić bezpośrednio do generatora **PlantUML** (np. PlantUML Web Server, rozszerzenie VS Code lub JetBrains), aby wyrenderować kompletny diagram przypadków użycia obejmujący całą aplikację:

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Autor Gry Paragrafowej" as Author
actor "Lokalny System Plików (OS)" as FS <<System>>
actor "Usługa Google Fonts API" as GFonts <<External API>>

rectangle "Nidavellir — Silnik Gier Paragrafowych" {

    package "P1: Projekty i Przestrzeń Robocza" {
        usecase "UC-01: Wybór języka i inicjacja sesji" as UC01
        usecase "UC-02: Utworzenie nowego projektu" as UC02
        usecase "UC-03: Otwarcie projektu" as UC03
        usecase "UC-04: Backup / Przywrócenie ZIP" as UC04
        usecase "UC-05: Zapis projektu i kontrola zamknięcia" as UC05
        usecase "UC-06: Ustawienia robocze i pomoc" as UC06
        usecase "UC-07: Przełączanie trybu widoku i paneli" as UC07
        usecase "UC-08: Szybkie wyszukiwanie (Quick Search)" as UC08
        usecase "UC-09: Historia zaznaczeń i menu kontekstowe" as UC09
    }

    package "P2: Graf Fabularny, Sceny i Walidacja" {
        usecase "UC-10: Zarządzanie paragrafami\n(ochrona START)" as UC10
        usecase "UC-11: Tworzenie scen i grupowanie" as UC11
        usecase "UC-12: Automatyczna numeracja i widok grafu" as UC12
        usecase "UC-13: Wybory między paragrafami\ni warunki logiczne" as UC13
        usecase "UC-14: Testy kości i efekty przejścia" as UC14
        usecase "UC-24: Walidacja spójności grafu (14 reguł)" as UC24
    }

    package "P3: Edytor TipTap, Stylizacja i Zasady" {
        usecase "UC-15: Redakcja treści i bloki specjalne\n(TipTap)" as UC15
        usecase "UC-15a: Wzmianki i linki do encji (@ / entity://)" as UC15a
        usecase "UC-15b: Transkluzja opisów (DescriptionEmbed)" as UC15b
        usecase "UC-16: Własne style tekstu i Google Fonts" as UC16
        usecase "UC-17: Edycja GameRules.md i eksport HTML/MD" as UC17
    }

    package "P4: Świat Gry i System RPG" {
        usecase "UC-18: Karta Bohatera i statystyki RPG" as UC18
        usecase "UC-19: Encje świata gry\n(NPC, szablony, lokacje, przedmioty, tagi)" as UC19
        usecase "UC-20: Konfiguracja walki i sync Markdown" as UC20
    }

    package "P5: Zasoby Graficzne i Edytor 2D" {
        usecase "UC-21: Menadżer Zasobów (Assets)" as UC21
        usecase "UC-22: Edytor Obrazów 2D" as UC22
        usecase "UC-23: Osadzanie obrazów (asset://)" as UC23
    }

    package "P6: Playtest i Publikacja" {
        usecase "UC-25: Symulator Playtest (God-Mode)" as UC25
        usecase "UC-26: Eksport książki (PDF / DOCX)" as UC26
        usecase "UC-27: Edytor Stylów Eksportu" as UC27
    }
}

' Asocjacje aktora głównego
Author --> UC01
Author --> UC02
Author --> UC03
Author --> UC04
Author --> UC05
Author --> UC06
Author --> UC07
Author --> UC08
Author --> UC09
Author --> UC10
Author --> UC11
Author --> UC12
Author --> UC13
Author --> UC15
Author --> UC17
Author --> UC18
Author --> UC19
Author --> UC21
Author --> UC24
Author --> UC25
Author --> UC26

' Asocjacje systemów zewnętrznych
UC02 --> FS
UC03 --> FS
UC04 --> FS
UC05 --> FS
UC17 --> FS
UC19 --> FS
UC21 --> FS
UC22 --> FS
UC26 --> FS
UC16 --> GFonts

' Relacje include i extend
UC02 ..> UC01 : <<include>>
UC05 ..> UC03 : <<extend>>
UC14 ..> UC13 : <<extend>>
UC15a ..> UC15 : <<extend>>
UC15b ..> UC15 : <<extend>>
UC16 ..> UC15 : <<extend>>
UC20 ..> UC15 : <<extend>>
UC23 ..> UC15 : <<extend>>
UC23 ..> UC19 : <<extend>>
UC22 ..> UC21 : <<extend>>
UC27 ..> UC26 : <<extend>>
UC24 ..> UC26 : <<extend>>
@enduml
```

---

### 5. Kod źródłowy PlantUML — Szczegółowy diagram podsystemu fabularno-wydawniczego

Aby zwiększyć czytelność relacji `<<include>>` / `<<extend>>` dla kluczowego rdzenia edycji fabuły, mechanik wyboru i publikacji, poniżej znajduje się wydzielony diagram PlantUML dla pakietów P2, P3, P5 i P6:

```plantuml
@startuml
top to bottom direction
skinparam packageStyle rectangle

actor "Autor Gry Paragrafowej" as Author
actor "Lokalny System Plików (OS)" as FS <<System>>

rectangle "Rdzeń Tworzenia Fabuły, Mechanik i Publikacji" {
    usecase "UC-10: Zarządzanie paragrafami" as UC10
    usecase "UC-13: Wybory i warunki\n(Item/Stat/Tag/Text)" as UC13
    usecase "UC-14: Test kości i koszty/nagrody" as UC14

    usecase "UC-15: Redakcja treści i bloki specjalne\n(TipTap)" as UC15
    usecase "UC-15a: Linki i wzmianki (@ / entity://)" as UC15a
    usecase "UC-15b: Transkluzja DescriptionEmbed" as UC15b
    usecase "UC-20: Blok walki (COMBAT_START)" as UC20
    usecase "UC-23: Osadzanie obrazów (asset://)" as UC23

    usecase "UC-21: Menadżer Zasobów" as UC21
    usecase "UC-22: Edytor Obrazów 2D" as UC22

    usecase "UC-24: Walidacja grafu (14 reguł)" as UC24
    usecase "UC-25: Playtest (God-Mode)" as UC25
    usecase "UC-26: Eksport PDF / DOCX" as UC26
    usecase "UC-27: Edytor Stylów (A5/A4/B5)" as UC27
}

Author -- UC10
Author -- UC13
Author -- UC15
Author -- UC21
Author -- UC24
Author -- UC25
Author -- UC26

UC14 .up.> UC13 : <<extend>>

UC15a .up.> UC15 : <<extend>>
UC15b .up.> UC15 : <<extend>>
UC20 .up.> UC15 : <<extend>>
UC23 .up.> UC15 : <<extend>>

UC22 .up.> UC21 : <<extend>>
UC27 .up.> UC26 : <<extend>>
UC24 ..> UC26 : <<extend>>

UC25 ..> UC13 : <<include>>
UC25 ..> UC14 : <<include>>
UC25 ..> UC20 : <<include>>

UC21 -- FS
UC22 -- FS
UC26 -- FS
@enduml
```

---

### 6. Diagram Przypadków Użycia w Mermaid.js (podgląd Markdown)

Ponieważ standard Mermaid nie posiada osobnej składni `usecaseDiagram`, diagram przypadków użycia odwzorowuje się czytelnie przy użyciu `flowchart LR` z podziałem na pakiety oraz etykietami `<<include>>` i `<<extend>>`:

```mermaid
flowchart LR
    Autor(["Aktor: Autor Gry Paragrafowej"])
    OS(["System: Lokalny System Plików OS"])
    GF(["Zewn. API: Google Fonts API"])

    subgraph P1 ["P1: Projekty i Przestrzeń Robocza"]
        UC01(("UC-01 Inicjacja sesji i i18n"))
        UC02(("UC-02 Nowy projekt"))
        UC03(("UC-03 Otwarcie projektu"))
        UC04(("UC-04 Kopia / Przywrócenie ZIP"))
        UC05(("UC-05 Zapis i kontrola zamknięcia"))
        UC06(("UC-06 Ustawienia i pomoc"))
        UC07(("UC-07 Widok Graf / Edytor"))
        UC08(("UC-08 Quick Search"))
        UC09(("UC-09 Historia i menu kontekstowe"))
    end

    subgraph P2 ["P2: Graf Fabularny i Walidacja"]
        UC10(("UC-10 Paragrafy i ochrona START"))
        UC11(("UC-11 Sceny i grupowanie"))
        UC12(("UC-12 Numeracja i układ grafu"))
        UC13(("UC-13 Wybory i warunki"))
        UC14(("UC-14 Testy kości i efekty"))
        UC24(("UC-24 Walidacja 14 reguł"))
    end

    subgraph P3 ["P3: Edytor TipTap i Zasady"]
        UC15(("UC-15 Redakcja i bloki specjalne"))
        UC15a(("UC-15a Linki i wzmianki"))
        UC15b(("UC-15b Transkluzja opisów"))
        UC16(("UC-16 Własne style i Fonty"))
        UC17(("UC-17 GameRules.md i HTML/MD"))
    end

    subgraph P4 ["P4: Świat Gry i System RPG"]
        UC18(("UC-18 Bohater i statystyki"))
        UC19(("UC-19 Encje świata gry (NPC, lokacje, przedmioty, tagi)"))
        UC20(("UC-20 Blok walki i sync MD"))
    end

    subgraph P5 ["P5: Zasoby i Edytor 2D"]
        UC21(("UC-21 Menadżer Zasobów"))
        UC22(("UC-22 Edytor Obrazów 2D"))
        UC23(("UC-23 Osadzanie asset://"))
    end

    subgraph P6 ["P6: Playtest i Publikacja"]
        UC25(("UC-25 Playtest God-Mode"))
        UC26(("UC-26 Eksport PDF / DOCX"))
        UC27(("UC-27 Edytor Stylów"))
    end

    Autor --> UC01
    Autor --> UC02
    Autor --> UC03
    Autor --> UC04
    Autor --> UC05
    Autor --> UC06
    Autor --> UC07
    Autor --> UC08
    Autor --> UC09
    Autor --> UC10
    Autor --> UC11
    Autor --> UC12
    Autor --> UC13
    Autor --> UC15
    Autor --> UC17
    Autor --> UC18
    Autor --> UC19
    Autor --> UC21
    Autor --> UC24
    Autor --> UC25
    Autor --> UC26

    UC02 -->|"&lt;&lt;include&gt;&gt;"| UC01
    UC05 -.->|"&lt;&lt;extend&gt;&gt;"| UC03
    UC14 -.->|"&lt;&lt;extend&gt;&gt;"| UC13
    UC15a -.->|"&lt;&lt;extend&gt;&gt;"| UC15
    UC15b -.->|"&lt;&lt;extend&gt;&gt;"| UC15
    UC16 -.->|"&lt;&lt;extend&gt;&gt;"| UC15
    UC20 -.->|"&lt;&lt;extend&gt;&gt;"| UC15
    UC23 -.->|"&lt;&lt;extend&gt;&gt;"| UC15
    UC23 -.->|"&lt;&lt;extend&gt;&gt;"| UC19
    UC22 -.->|"&lt;&lt;extend&gt;&gt;"| UC21
    UC27 -.->|"&lt;&lt;extend&gt;&gt;"| UC26
    UC24 -.->|"&lt;&lt;extend&gt;&gt;"| UC26

    UC02 --> OS
    UC03 --> OS
    UC04 --> OS
    UC05 --> OS
    UC17 --> OS
    UC19 --> OS
    UC21 --> OS
    UC22 --> OS
    UC26 --> OS
    UC16 --> GF
```

---

### 7. Diagram klas domenowych UML (Mermaid `classDiagram`)

Poniższy diagram porządkuje główne pojęcia domenowe zidentyfikowane w modelach i serwisach systemu:

```mermaid
classDiagram
    class Project {
        +GameRules.md
        +HeroConfig
        +ExportStyles
    }

    class Scene {
        +initialParagraphId
    }

    class Paragraph {
        +isStart
        +isEnd
        +number
        +markdownContent
    }

    class Choice {
        +sourceParagraphId
        +targetParagraphId
        +label
    }

    class ChoiceCondition {
        +type: item | stat | tag | text
        +operator: >= | > | == | <= | < | != | has | not_has
    }

    class DiceCheck {
        +diceFormula: 1k6 | 2k6 | 1k20 | 1k100
        +statBonus
    }

    class CombatBlock {
        +marker: COMBAT_START
    }

    class Character {
        +avatar: FANTASY_AVATARS | asset://
    }

    class NpcTemplate

    class Item {
        +name
    }

    class ItemModifier {
        +targetType: stat | parameter | skill | custom | feature
        +operator: + | - | =
    }

    class AssetImage {
        +uri: asset://project/...
        +maxSize: 20 MB
    }

    class ExportStyle {
        +pageFormat: A5 | A4 | B5
        +columns: 1 | 2
        +separator: ornament | page-break | line | space
    }

    Project "1" *-- "*" Paragraph
    Project "1" *-- "*" Scene
    Project "1" *-- "*" Character
    Project "1" *-- "*" NpcTemplate
    Project "1" *-- "*" Item
    Project "1" *-- "*" AssetImage
    Scene "1" o-- "*" Paragraph
    Paragraph "1" *-- "*" Choice : wychodzące
    Choice "1" *-- "*" ChoiceCondition
    Choice "1" *-- "0..1" DiceCheck
    Paragraph "1" o-- "0..1" CombatBlock
    NpcTemplate "1" ..> "*" Character : tworzy instancje
    Item "1" *-- "*" ItemModifier
    Project "1" ..> "*" ExportStyle : używa w PDF/DOCX
```