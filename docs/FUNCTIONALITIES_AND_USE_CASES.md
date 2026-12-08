# Specyfikacja przypadków użycia (Use Cases) oraz diagramów UML — Nidavellir

Dokument definiuje katalog **27 przypadków użycia (`UC-01` – `UC-27`)** aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych** (Electron + Vue 3 + TypeScript + Cytoscape.js + TipTap) oraz specyfikację do generowania diagramów przypadków użycia UML (wykaz aktorów, macierz relacji `<<include>>` / `<<extend>>`, kody **PlantUML** oraz diagram **Mermaid.js**).

> [!NOTE]
> - Pełny katalog wymagań funkcjonalnych z perspektywy użytkownika (`FR-01` – `FR-15`) oraz scenariusze pracy opisano w dokumencie [FUNCTIONAL_REQUIREMENTS.md](FUNCTIONAL_REQUIREMENTS.md).
> - Diagramy klas domenowych UML oraz strukturę zapisu projektu na dysku opisano w dokumencie [DATA_MODEL_AND_DISK_STORAGE.md](DATA_MODEL_AND_DISK_STORAGE.md).
> - Aplikacja działa lokalnie bez modułu kont i logowania — identyfikacja autora korzysta domyślnie z nazwy profilu systemu operacyjnego (`window.electronAPI.getSystemUsername`), a sesję inicjuje Okno Startowe (`Renderer/StartWindow.html` → `StartApp.vue`).

---

## Część I: Katalog przypadków użycia (`UC-01` – `UC-27`)

### UC-01 — Wybór języka i inicjacja sesji na ekranie startowym

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Aplikacja desktopowa została uruchomiona; wyświetlane jest Okno Startowe (`Renderer/StartWindow.html`, `StartApp.vue`, `useStartWindowViewModel.ts`).
- **Przebieg przypadku:**
  1. System pobiera z procesu głównego aktywną lokalizację językową (`getLocale`), nazwę użytkownika systemu (`getSystemUsername`) oraz listę ostatnich projektów (`getRecentProjects`).
  2. Aktor może zmienić język interfejsu (`PL` / `EN` / `DE`) za pomocą komponentu `LanguageDropdown.vue`.
  3. System utrwala wybrany kod języka w `userData/settings.json` (`setLocale`) i reaktywnie odświeża wszystkie tłumaczenia (`useI18nViewModel`).
  4. Ekran startowy prezentuje akcje utworzenia nowego projektu, otwarcia istniejącego folderu oraz przywrócenia projektu z archiwum ZIP.

### UC-02 — Utworzenie nowego projektu gry paragrafowej

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Wyświetlone jest Okno Startowe aplikacji.
- **Przebieg przypadku:**
  1. Aktor otwiera kreator nowego projektu (`CreateProjectModal.vue`) i wypełnia formularz (nazwa gry, autor).
  2. Aktor wskazuje docelowy katalog na dysku za pomocą systemowego okna dialogowego (`chooseFolder`).
  3. Proces główny (`ProjectService.createProject` → `ProjectDiskWriter.js`) tworzy strukturę folderów kategorii projektu (`NPC`, `Paragraphs`, `Items`, `Locations`, `Templates`, `CharacterClasses`, `Rules`, `PlayerCharacter` z plikami `meta.json`), katalog `Assets/Images/` oraz manifest `project.json`.
  4. System dopisuje projekt do listy ostatnich projektów i przełącza aplikację do Okna Głównego (`loadMainWindow`), inicjalizując węzeł początkowy `START` (`ensureStartParagraph`).

### UC-03 — Otwarcie istniejącego projektu

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Na dysku znajduje się folder projektu zawierający poprawny plik `project.json`.
- **Przebieg przypadku:**
  1. Aktor wybiera projekt z listy ostatnich projektów (`RecentProjectsList.vue`), wskazuje folder z dysku na Ekranie Startowym albo wywołuje otwarcie z Okna Głównego (przycisk na `TopBar.vue` lub `Ctrl+O`).
  2. Przy wywołaniu z Okna Głównego z niezapisanymi zmianami system wyświetla `UnsavedChangesModal.vue` z pytaniem o zapis przed przełączeniem projektu.
  3. Proces główny (`ProjectDiskReader.openProject`) waliduje `project.json` oraz ścieżki (`isPathInsideBase`), odczytuje pliki `meta.json`, `element.json` i towarzyszące pliki `.md` z Lokalnego Systemu Plików (OS).
  4. `ProjectPersistenceService.openProjectFromDisk` hydratuje agregat `Project.fromJSON`, zasila bufor `filesCache` i renderuje graf fabularny w Oknie Głównym.

### UC-04 — Archiwizacja i przywracanie projektu z kopii ZIP

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Dla eksportu projekt jest otwarty w Oknie Głównym; dla przywracania aktor dysponuje archiwum `.zip` projektu.
- **Przebieg przypadku:**
  1. *(Wariant A — Eksport kopii):* Aktor otwiera `ExportProjectModal.vue`, wybiera format **ZIP**, decyduje o dołączeniu zasobów graficznych i zatwierdza zapis (`exportProjectZip` → `ExportZipArchiver.js`).
  2. *(Wariant B — Przywrócenie):* Na Ekranie Startowym lub na górnym pasku `TopBar.vue` aktor uruchamia przywracanie z ZIP, wskazując plik archiwum oraz katalog docelowy.
  3. Proces główny (`ProjectZipRestore.js`) weryfikuje wpisy archiwum pod kątem *Zip Slip*, rozpakowuje projekt (`restoreProjectZip`) i automatycznie otwiera go w Oknie Głównym.

### UC-05 — Zapis projektu, autozapis i bezpieczne zamykanie

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor naciska `Ctrl+S` lub przycisk *Zapisz* na `TopBar.vue` (bądź aktywna usługa `AutoSaveService` wyzwala zapis cykliczny co 5 minut przy ustawionej fladze `isDirty`).
  2. `ProjectPersistenceService.saveProject` odpakowuje dane przez `toRaw`, buduje ładunek `project.toSavePayload(files)` i przesyła go kanałem `save-full-project`, a `ProjectDiskWriter` zapisuje wszystkie pliki atomowo (`*.tmp` → `fs.renameSync`) i czyści flagę `isDirty`.
  3. Gdy aktor próbuje zamknąć okno główne przy niezapisanych zmianach, `windowManager.js` wysyła sygnał `app-close-requested` do `useWorkspaceBootstrap.ts`, wyświetlając `UnsavedChangesModal.vue` (*Zapisz*, *Odrzuć* → `forceCloseApp`, *Anuluj*).

### UC-06 — Konfiguracja ustawień roboczych i przegląd pomocy

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Aplikacja wyświetla Okno Główne.
- **Przebieg przypadku:**
  1. Aktor otwiera zakładkę **Opcje** w lewym panelu (`DrawerSystemPanes.vue` — z paska ikon lub przyciskiem ustawień na `TopBar.vue`) albo okno skrótów klawiszowych (`F1` → `HelpShortcutsModal.vue`).
  2. W ustawieniach aktor dostosowuje język interfejsu (`PL` / `EN` / `DE`), czułość przybliżania grafu, przełącznik automatycznego zapisu oraz widoczność siatki tła grafu.
  3. System utrwala preferencje i natychmiast stosuje zmiany w aktywnym obszarze roboczym.

### UC-07 — Przełączanie trybów widoku i układu paneli

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor przełącza główny obszar roboczy (`CenterWorkspace.vue`) pomiędzy widokiem grafu fabularnego (`Ctrl+1` → `StoryGraphWorkspace.vue`) a widokiem edytora tekstu (`Ctrl+2` → `MarkdownEditorWorkspace.vue`).
  2. Aktor zwija/rozwija lewy panel (`Ctrl+B` → `LeftDrawer.vue`) i prawy panel inspektora (`Ctrl+Alt+B` → `RightInspectorSidebar.vue`) lub zmienia ich szerokość uchwytami `usePanelResizer.ts`.
  3. `WorkspaceLayoutState` aktualizuje układ i przelicza wymiary płótna grafu.

### UC-08 — Szybkie wyszukiwanie encji (Quick Search)

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor naciska `Ctrl+P` lub ikonę lupy na `TopBar.vue`, otwierając `QuickSearchModal.vue` (`useQuickSearchViewModel.ts`).
  2. Aktor wpisuje frazę i opcjonalnie zawęża filtr do jednej z 8 kategorii: `all`, `paragraphs`, `scenes`, `characters`, `locations`, `items`, `rules`, `tags`.
  3. `QuickSearchService.ts` i `QuickSearchIndexer.ts` indeksują encje i sortują wyniki według 5-poziomowego rankingu trafności.
  4. Po zatwierdzeniu wyniku (`Enter` lub kliknięcie) system zamyka modal, zaznacza wybraną encję i centruje na niej graf lub otwiera ją w inspektorze.

### UC-09 — Nawigacja po historii zaznaczeń i obsługa menu kontekstowego

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. `SelectionHistoryManager` rejestruje odwiedzane elementy na pasku `InspectorHistoryBar.vue`, umożliwiając szybki powrót do wcześniej przeglądanych encji.
  2. Kliknięcie prawym przyciskiem myszy na paragrafie lub encji otwiera menu kontekstowe (`WorkspacePopoversAndMenus.vue`, `useContextMenuViewModel.ts`) z akcjami: uruchomienia Playtestu od wybranego paragrafu, zmiany tytułu, utworzenia NPC z szablonu, przypisania tagu lub cechy oraz usunięcia elementu.

### UC-10 — Tworzenie, edycja i usuwanie paragrafów z ochroną węzła START

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor tworzy nowy paragraf z lewego panelu (`DrawerNarrativePanes.vue`) lub bezpośrednio z karty węzła na płótnie `StoryGraph`.
  2. `EntityFactory` tworzy instancję `Paragraph` w agregacie `Project`, a `StoryGraph` renderuje kartę `<paragraph-node>`.
  3. W inspektorze `ParagraphInspector.vue` autor edytuje tytuł, oznaczenie zakończenia (`isEnd`), akcje przedmiotowe oraz powiązania ze światem.
  4. Przy próbie usunięcia paragrafu (`Delete`/`Backspace` lub menu kontekstowe) system sprawdza flagę `isStart`: dla węzła `START` blokuje operację komunikatem ostrzegawczym, a dla zwykłego paragrafu usuwa węzeł wraz z krawędziami po potwierdzeniu.

### UC-11 — Tworzenie scen i grupowanie zaznaczonych paragrafów

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w widoku grafu.
- **Przebieg przypadku:**
  1. Aktor zaznacza co najmniej dwa paragrafy na płótnie grafu i naciska `Ctrl+G` (lub przycisk *Utwórz scenę* na pasku zaznaczenia w `StoryGraphWorkspace.vue`), albo tworzy scenę w zakładce **Sceny**.
  2. System powołuje encję `Scene`, otacza wybrane paragrafy ramką `<scene-node>` i pozwala dostosować jej wymiary, kolor oraz blokadę przesuwania.
  3. W inspektorze sceny (`EntityConfigInspector.vue`) aktor modyfikuje nazwę, opis, powiązane encje oraz paragraf początkowy sceny (`initialParagraphId`).

### UC-12 — Automatyczna numeracja paragrafów i nawigacja po grafie

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt zawiera sieć paragrafów na grafie.
- **Przebieg przypadku:**
  1. Aktor zarządza numeracją paragrafu (w tym blokadą numeru `isNumberLocked`) lub uruchamia przeliczenie i losowe przetasowanie numerów przez `ParagraphNumberingService.ts`.
  2. System przydziela unikalne numery paragrafów, zachowując nienaruszalność numerów zablokowanych przez autora.
  3. Aktor reguluje przybliżenie oraz dopasowuje cały graf do okna za pomocą paska zoomu na płótnie lub przycisku dopasowania na `TopBar.vue`.

### UC-13 — Definiowanie wyborów między paragrafami i konfiguracja warunków logicznych

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** W projekcie istnieje paragraf źródłowy.
- **Przebieg przypadku:**
  1. Aktor tworzy połączenie wychodzące przeciągając uchwyt na karcie `<paragraph-node>` lub dodając wyjście w `ParagraphExitsSection.vue`.
  2. `ChoiceGraphManager` tworzy instancję `Choice` i skierowaną krawędź na płótnie `StoryGraph`.
  3. Po zaznaczeniu krawędzi aktor w `ChoiceInspector.vue` edytuje treść decyzji oraz węzeł docelowy, a z menu dodawania mechanik przypisuje jeden z 4 polimorficznych warunków (`Model/Condition.ts`):
     - `ItemCondition` — wymagany przedmiot i minimalna ilość,
     - `StatCondition` — porównanie cechy liczbowej (`>=`, `<=`, `==`, `>`, `<`, `!=`) lub listowej (`==`, `!=`),
     - `TagCondition` — obecność lub brak wskazanego tagu,
     - `TextCondition` — opisowy warunek fabularny dla czytelnika.

### UC-14 — Konfiguracja testów kości oraz kosztów i nagród wyboru

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Wybór fabularny jest otwarty w `ChoiceInspector.vue`.
- **Przebieg przypadku:**
  1. Aktor włącza na wyborze mechanikę testu kości (`diceCheck`), wybierając kość (`1k6`, `2k6`, `1k10`, `1k20`, `1k100`), tryb formuły (`dice_only`, `stat_plus_dice`, `stat_minus_dice`, `dice_vs_stat`), powiązaną cechę i modyfikator.
  2. Aktor konfiguruje rozgałęzienia wynikowe (`branches` w trybie przedziałowym `range` lub porównawczym `comparison`), wskazując dla każdego wyniku docelowy paragraf — `StoryGraph` automatycznie synchronizuje krawędzie wynikowe.
  3. Opcjonalnie aktor dodaje na wyborze koszty (`costs`) oraz nagrody (`rewards`) dla przedmiotów, parametrów lub statystyk.

### UC-15 — Redakcja treści w edytorze TipTap, bloki specjalne, wzmianki i transkluzje

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Otwarto plik Markdown paragrafu, encji lub zasad gry w `MarkdownEditorWorkspace.vue`.
- **Przebieg przypadku:**
  1. Aktor redaguje treść w wielokartowym edytorze `MarkdownEditor.ts` (`Ctrl+2`), stosując formatowanie tekstu, listy, cytaty, nagłówki i bloki dialogowe (`DialogBlock`).
  2. W ramach redakcji aktor wstawia dynamiczne odniesienia (na diagramach UML wydzielone jako `UC-15a` oraz `UC-15b`):
     - **Wzmianki i linki do encji (`EntityMention`, `EntityLinkModal.vue`):** wpisuje `@` (popup `MentionSuggestionRenderer`) albo używa przycisków `@ Encja` / `↳ Przeskok` do powiązania tekstu z encją lub wyborem (`[etykieta](entity://typ/id)`), co jest synchronizowane przez `EntitySyncService.ts`.
     - **Transkluzja opisów (`DescriptionEmbed`, `DescriptionEmbedModal.vue`):** klika *Wstaw opis* i wybiera pełny opis lub streszczenie encji (`embed://type/id/variant`), rozwijane przez `DescriptionTransclusionService.ts`.
  3. Edytowana treść na bieżąco aktualizuje bufor `filesCache` oraz stan `isDirty` projektu.

### UC-16 — Zarządzanie własnymi stylami tekstu oraz wybór czcionek (Google Fonts)

- **Aktor:** Autor Gry Paragrafowej, Usługa Google Fonts API
- **Warunki wstępne:** Otwarty jest edytor tekstu w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor definiuje i stosuje niestandardowe style tekstu (`CustomStyleModal.vue`, `CustomStylesService.ts`, `CustomStyleMark.ts`), walidowane przez `styleSanitizer.ts` i zapisywane w metadanych projektu.
  2. Klikając przycisk *Czcionki*, aktor otwiera `FontBrowserModal.vue` (`CustomFontsService.ts`, `fontCatalog.ts`), przegląda katalog czcionek Google Fonts oraz katalog offline (z filtrowaniem wsparcia znaków PL/EN/DE) i ładuje wybrane kroje do projektu.

### UC-17 — Redakcja dokumentu Zasad Gry (`rules.md`)

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor naciska `F3` lub przycisk *Zasady gry* na `TopBar.vue`, otwierając kartę `rules.md` w `MarkdownEditorWorkspace.vue`.
  2. Aktor redaguje zasady rozgrywki dla czytelnika, może skopiować gotowy kod Markdown do schowka (*Kopiuj MD*) oraz zapisuje plik na dysku w ramach zapisu projektu (a także dołącza go jako rozdział wprowadzający w `UC-26`; warstwa serwisowa `RulesExportService.ts` wspiera też generowanie samodzielnego arkusza HTML/Markdown).

### UC-18 — Konfiguracja Bohatera i systemu reguł RPG

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. W zakładce **Cechy** (`DrawerWorldPanes.vue`) oraz inspektorze `RpgTraitInspector.vue` aktor definiuje globalny schemat 4 kategorii reguł RPG: `Stat` (liczbowe i listowe), `Skill` (bezpośrednie i z modyfikatorem cechy), `Parameter` (bezpośrednie i z formułą matematyczną `FormulaEvaluatorService.ts`) oraz `Feature` (flaga, wartość, lista).
  2. W zakładce **Bohater** aktor otwiera `HeroFolioModal.vue`, konfigurując profil(e) `PlayerCharacter`, klasę postaci (`CharacterClass`), portret, wartości cech oraz kontenery ekwipunku (`Inventory`).
  3. Agregat `Project` synchronizuje schemat globalnych reguł z kartami postaci (`syncGlobalRuleSchema`).

### UC-19 — Tworzenie i zarządzanie encjami świata gry (NPC, szablony, lokacje, przedmioty, tagi)

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. W zakładkach lewego panelu (`DrawerWorldPanes.vue`) aktor tworzy i edytuje elementy świata:
     - **Postacie NPC i szablony (`NpcFolioModal.vue`, `TemplateMergerService.ts`):** uzupełnia opis, tagi, cechy bojowe oraz portret z 10 wbudowanych awatarów SVG (`NpcAvatarsCatalog.ts`) lub własny obraz `asset://`, a z szablonów `NPC_Template` powołuje nowe instancje NPC.
     - **Lokacje i tagi (`EntityConfigInspector.vue`):** definiuje miejsca świata gry, opisy Markdown oraz kolorowe tagi kategoryzujące.
     - **Przedmioty (`ItemInspector.vue`):** konfiguruje kategorię, sloty, wagę, zużywalność, ekwipunek startowy, modyfikatory cech oraz podgląda wystąpienia przedmiotu w paragrafach.
  2. Opcjonalnie z poziomu `ItemInspector.vue` aktor eksportuje kartę przedmiotu (wraz z wykazem użyć w paragrafach) do pliku **JSON** lub **Markdown** przez `ItemExportService.ts` (który udostępnia również serializację katalogu do CSV z UTF-8 BOM).

### UC-20 — Konfiguracja bloku walki i synchronizacja z Markdown

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Zaznaczono paragraf fabularny.
- **Przebieg przypadku:**
  1. W inspektorze paragrafu aktor aktywuje sekcję walki (`CombatInspector.vue`), wybiera przeciwników z bazy NPC/szablonów (z opcją nadpisania statystyk), wskazuje widoczne cechy i definiuje wyniki starcia prowadzące do docelowych paragrafów.
  2. `CombatSyncService.ts` oraz `CombatMarkdownService.ts` synchronizują model `Combat` z krawędziami na grafie oraz sekcją `<!-- COMBAT_START -->` renderowaną w edytorze jako atomowy `CombatBlock`.

### UC-21 — Zarządzanie zasobami graficznymi w Menadżerze Zasobów

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor otwiera `AssetManagerModal.vue` przyciskiem zasobów graficznych na `TopBar.vue`.
  2. System pobiera listę obrazów z `Assets/Images/` (`listImages`) oraz skanuje ich użycia w projekcie (`assetUsageTracker.ts`).
  3. Aktor importuje grafikę przez okno dialogowe lub *Drag & Drop* (`importImage` / `importImageFile`), a `AssetService.js` weryfikuje rozszerzenie (`png`, `jpg`, `jpeg`, `webp`, `svg`, `gif`) i limit `20 MB`.
  4. Aktor może zmienić nazwę pliku (`renameAsset` z aktualizacją referencji), wskazać plik w eksploratorze (`openAssetInFolder`), usunąć zasób (`deleteAsset`) lub otworzyć go w edytorze 2D.

### UC-22 — Edycja obrazu we wbudowanym edytorze 2D

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** W bibliotece projektu znajduje się plik graficzny.
- **Przebieg przypadku:**
  1. Aktor otwiera `ImageEditorModal.vue` (`ImageEditorControls.vue`, `Modules/ImageEditor/ImageProcessor.ts`).
  2. Aktor wykonuje niedestrukcyjną obróbkę na płótnie HTML5 Canvas 2D: kadrowanie (`free`, `1:1`, `16:9`, `4:3`, `3:2`), zmianę rozmiaru (`100%`, `75%`, `50%`, `25%`, `800px`, `400px` lub wymiar własny), obroty `±90°`, odbicia `flipH`/`flipV` oraz filtry barwne (`brightness`, `contrast`, `saturation`, `sepia`, `grayscale`, `hueRotate`).
  3. Aktor zapisuje wynik (`saveEditedImage`) jako nową kopię lub nadpisanie oryginału w `Assets/Images/`.

### UC-23 — Osadzanie obrazów projektu w treści i profilach postaci

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** W `Assets/Images/` znajduje się zaimportowany obraz (lub aktor importuje go w oknie wyboru).
- **Przebieg przypadku:**
  1. Aktor otwiera `AssetPickerModal.vue` podczas wstawiania ilustracji do treści Markdown (`CustomImage`) albo wyboru własnego portretu w `FolioAvatarPicker.vue` (`HeroFolioModal.vue` / `NpcFolioModal.vue`).
  2. Po wyborze zasobu system zapisuje referencję względną `Assets/Images/<plik>` i renderuje obraz strumieniowo przez protokół `asset://project/...` (`AssetProtocolService.js`).

### UC-24 — Walidacja strukturalna grafu i nawigacja do wykrytych błędów

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor naciska `F7` lub przycisk *Waliduj graf* na `TopBar.vue` (`useValidationModalViewModel.ts`).
  2. `GraphValidationService.ts` weryfikuje 14 reguł topologicznych i semantycznych (`NO_PARAGRAPHS`, `NO_START`, `MULTIPLE_STARTS`, `NO_END`, `END_HAS_CHOICES`, `DEAD_END`, `BROKEN_LINK`, `SELF_LOOP`, `ORPHAN_NODE`, `UNREACHABLE_ISLAND`, `CYCLE_DEADLOCK`, `CYCLE_LOOP`, `INVALID_CONDITION_ENTITY`, `INVALID_SCENE_INITIAL`).
  3. `ValidationReportModal.vue` wyświetla pogrupowany raport błędów, ostrzeżeń i informacji, a kliknięcie pozycji centruje graf i otwiera wskazany element w inspektorze.

### UC-25 — Testowanie rozgrywki w symulatorze Playtest (God-Mode)

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** W projekcie istnieje co najmniej jeden paragraf.
- **Przebieg przypadku:**
  1. Aktor uruchamia `PlaytestSimulatorModal.vue` (`F5`, przycisk *Testuj grę* lub menu kontekstowe wybranego paragrafu).
  2. `PlaytestEngineService.ts` i `playtestMarkdown.ts` renderują paragraf z transkluzjami, kartami starcia i ewaluacją warunków w trybie **God-Mode** (plakietki spełnienia warunku bez blokowania kliknięcia wyboru).
  3. Aktor wybiera opcje myszką lub klawiszami `1`–`9` (z automatycznym rzutem kośćmi oraz powiadomieniami o kosztach i nagrodach), cofa kroki (`Backspace` / `Alt+ArrowLeft` lub pasek *Ścieżka*), korzysta z panelu **Teleportacji** (`T`), restartuje symulację (`R`) albo klika *Pokaż w edytorze*, aby przejść wprost do edycji bieżącego paragrafu.

### UC-26 — Eksport projektu gry paragrafowej do PDF lub DOCX

- **Aktor:** Autor Gry Paragrafowej, Lokalny System Plików (OS)
- **Warunki wstępne:** Projekt jest otwarty w Oknie Głównym.
- **Przebieg przypadku:**
  1. Aktor klika przycisk *Eksportuj* na `TopBar.vue`, otwierając `ExportProjectModal.vue`.
  2. Aktor wybiera format **PDF** albo **DOCX**, styl typograficzny (`BUILT_IN_STYLES` z `ExportStyleService.ts` lub styl własny), opcję przetasowania paragrafów (*anti-spoiler*), okładkę, zasady gry, karty bohaterów oraz dodatkowe sekcje (lokacje, NPC, przedmioty, słowniczek — na początku lub końcu książki).
  3. `GamebookCompilerService.ts` kompiluje dane książki i HTML druku, po czym `ExportService.js` generuje wektorowy plik **PDF** (`ExportPdfWriter.js` przez ukryte `BrowserWindow.webContents.printToPDF`) lub dokument **DOCX** (`ExportDocxWriter.js`) i zapisuje go na dysku.

### UC-27 — Tworzenie i edycja własnych stylów eksportu w Edytorze Stylów

- **Aktor:** Autor Gry Paragrafowej
- **Warunki wstępne:** Otwarty jest `ExportProjectModal.vue`.
- **Przebieg przypadku:**
  1. Aktor klika przycisk zarządzania stylami, otwierając `StyleEditorModal.vue`.
  2. Aktor tworzy lub duplikuje szablon stylu (`ExportStyleService.ts`), konfigurując format strony (`A5`, `A4`, `B5`), orientację, liczbę kolumn (`1` lub `2`), separator paragrafów (`ornament`, `page-break`, `line`, `space`), marginesy, czcionki oraz kolory z podglądem na żywo.
  3. System zapisuje styl w `localStorage` (`sgp_user_export_styles`) i udostępnia go natychmiast na liście stylów w `UC-26`.

---

## Część II: Specyfikacja diagramów przypadków użycia UML

### 1. Wykaz aktorów UML

| Nazwa aktora w UML | Typ aktora | Rola i opis interakcji z systemem |
| :--- | :--- | :--- |
| `Autor Gry Paragrafowej` | Aktor główny (człowiek) | Twórca i redaktor gry paragrafowej. Inicjuje przypadki użycia: zarządza projektami, projektuje graf fabularny, redaguje treści w TipTap, konfiguruje mechaniki RPG i walkę, obrabia zasoby graficzne, waliduje strukturę, testuje grę w Playteście i eksportuje publikacje. |
| `Lokalny System Plików (OS)` | Aktor pomocniczy (system zewnętrzny) | Warstwa systemu operacyjnego obsługiwana przez proces główny Electron i `preload.js`. Uczestniczy w zapisie/odczycie projektów, obsłudze `Assets/Images/`, archiwach ZIP oraz zapisie plików wyjściowych (PDF, DOCX, JSON, Markdown). |
| `Usługa Google Fonts API` | Aktor pomocniczy (zewnętrzne API) | Zewnętrzny katalog czcionek odpytywany opcjonalnie przez `FontBrowserModal.vue` / `CustomFontsService.ts` w celu podglądu i pobrania dodatkowych krojów pisma. |

### 2. Granice systemu i podział na pakiety UML

- **Granica systemu (*System Boundary*):** `Nidavellir — Silnik Gier Paragrafowych`
- **Pakiety tematyczne:**
  1. **P1: Zarządzanie Projektem i Przestrzenią Roboczą** (`UC-01` – `UC-09`)
  2. **P2: Graf Fabularny, Sceny i Walidacja** (`UC-10` – `UC-14`, `UC-24`)
  3. **P3: Edytor Treści, Stylizacja i Zasady** (`UC-15` – `UC-17`, z dekompozycją `UC-15a`, `UC-15b`)
  4. **P4: Świat Gry i System RPG** (`UC-18` – `UC-20`)
  5. **P5: Zasoby Graficzne i Edytor Obrazów 2D** (`UC-21` – `UC-23`)
  6. **P6: Playtest i Publikacja / Eksport** (`UC-25` – `UC-27`)

### 3. Macierz relacji UML między przypadkami użycia (`<<include>>` i `<<extend>>`)

| Przypadek rozszerzający / bazowy | Relacja | Przypadek powiązany | Uzasadnienie analityczne |
| :--- | :--- | :--- | :--- |
| `UC-02` (Nowy projekt) | `<<include>>` | `UC-01` (Inicjacja sesji i i18n) | Tworzenie projektu odbywa się w kontekście zainicjowanej sesji i lokalizacji językowej. |
| `UC-05` (Zapis / kontrola zmian) | `<<extend>>` | `UC-03` (Otwarcie projektu) | Otwarcie innego projektu przy niezapisanych zmianach wyzwala procedurę ochrony i zapisu bieżących zmian. |
| `UC-14` (Testy kości i efekty) | `<<extend>>` | `UC-13` (Wybory i warunki logiczne) | Opcjonalne dołączenie rzutu kością (`diceCheck`) lub kosztów/nagród do krawędzi wyboru. |
| `UC-15a` (Wzmianki i linki `@` / `entity://`) | `<<extend>>` | `UC-15` (Redakcja w TipTap) | Wstawienie odznaki encji lub liniowego przeskoku podczas redakcji tekstu. |
| `UC-15b` (Transkluzja `DescriptionEmbed`) | `<<extend>>` | `UC-15` (Redakcja w TipTap) | Osadzenie dynamicznego opisu innej encji w treści paragrafu. |
| `UC-16` (Własne style i Google Fonts) | `<<extend>>` | `UC-15` (Redakcja w TipTap) | Nałożenie własnego stylu tekstu lub dobór kroju pisma z przeglądarki czcionek. |
| `UC-20` (Blok walki i sync MD) | `<<extend>>` | `UC-15` (Redakcja w TipTap) | Dwukierunkowa synchronizacja sekcji `CombatBlock` (`<!-- COMBAT_START -->`) z treścią paragrafu. |
| `UC-23` (Osadzanie obrazów `asset://`) | `<<extend>>` | `UC-15` / `UC-19` | Wstawienie ilustracji do treści Markdown (`UC-15`) lub wybór własnego portretu postaci (`UC-19`). |
| `UC-22` (Edytor Obrazów 2D) | `<<extend>>` | `UC-21` (Menadżer Zasobów) | Uruchomienie obróbki Canvas 2D dla wybranego pliku graficznego. |
| `UC-25` (Playtest Simulator) | `<<include>>` | `UC-13` / `UC-14` / `UC-20` | Silnik symulatora ewaluuje warunki wyborów, rzuty kośćmi oraz karty starć zdefiniowane w projekcie. |
| `UC-27` (Edytor Stylów Eksportu) | `<<extend>>` | `UC-26` (Eksport PDF / DOCX) | Projektowanie lub modyfikacja własnego szablonu wydawniczego z poziomu okna eksportu. |
| `UC-24` (Walidacja grafu) | `<<extend>>` | `UC-26` (Eksport PDF / DOCX) | Opcjonalna weryfikacja spójności grafu przed finalną publikacją książki. |

---

### 4. Kod źródłowy PlantUML — Diagram główny przypadków użycia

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
        usecase "UC-14: Testy kości i koszty/nagrody" as UC14
        usecase "UC-24: Walidacja spójności grafu (14 reguł)" as UC24
    }

    package "P3: Edytor TipTap, Stylizacja i Zasady" {
        usecase "UC-15: Redakcja treści i bloki specjalne\n(TipTap)" as UC15
        usecase "UC-15a: Wzmianki i linki do encji (@ / entity://)" as UC15a
        usecase "UC-15b: Transkluzja opisów (DescriptionEmbed)" as UC15b
        usecase "UC-16: Własne style tekstu i Google Fonts" as UC16
        usecase "UC-17: Redakcja Zasad Gry (rules.md)" as UC17
    }

    package "P4: Świat Gry i System RPG" {
        usecase "UC-18: Karta Bohatera i reguły RPG" as UC18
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

### 5. Kod źródłowy PlantUML — Szczegółowy diagram rdzenia fabularno-wydawniczego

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

### 6. Diagram Przypadków Użycia w Mermaid.js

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
        UC08(("UC-08 Quick Search (8 kategorii)"))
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
        UC17(("UC-17 Zasady Gry rules.md"))
    end

    subgraph P4 ["P4: Świat Gry i System RPG"]
        UC18(("UC-18 Bohater i reguły RPG"))
        UC19(("UC-19 Encje świata gry"))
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
