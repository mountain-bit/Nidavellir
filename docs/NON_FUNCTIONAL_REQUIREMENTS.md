# Specyfikacja wymagań pozafunkcjonalnych (Non-Functional Requirements — NFR)

Dokument definiuje wymagania pozafunkcjonalne aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych** (`nidavellir` `v1.5.4`), opracowane na podstawie rzeczywistej architektury systemu, testów wydajnościowych i pamięciowych, mechanizmów bezpieczeństwa, konfiguracji jakościowej oraz potoku budowania i dystrybucji.

Klasyfikacja opiera się na 7 kategoriach jakościowych inspirowanych normą **ISO/IEC 25010**:

1. **Wydajność, Skalowalność i Zużycie Pamięci (`PERF`)**
2. **Bezpieczeństwo i Izolacja (`SEC`)**
3. **Niezawodność, Integralność Danych i Odporność na Błędy (`REL`)**
4. **Użyteczność, Ergonomia i Internacjonalizacja (`USA`)**
5. **Utrzymywalność, Jakość Kodu i Testowalność (`MNT`)**
6. **Przenośność, Środowisko Wykonawcze i Dystrybucja (`PRT`)**
7. **Zgodność Licencyjna (`CMP`)**

---

## 1. Wydajność, Skalowalność i Zużycie Pamięci (`PERF`)

Aplikacja musi utrzymywać wysoką responsywność interfejsu oraz przewidywalny narzut pamięciowy zarówno dla typowych projektów (do `1 000` paragrafów), jak i projektów wielkoskalowych (_Mega-Project Scale_: `10 000` paragrafów). Progi wydajnościowe i pamięciowe są automatycznie weryfikowane zestawem testów w `tests/Performance/StressLargeProject.test.ts` oraz `tests/Performance/MemoryUsage.test.ts` (uruchamianych komendą `pnpm run test:perf`).

### `NFR-PERF-01` — Czas serializacji i deserializacji projektów standardowych (1 000 paragrafów)

- **Opis:** Zapis do formatu pośredniego JSON (`toJSON()`) oraz odtworzenie pełnego modelu w pamięci (`Project.fromJSON()`) dla projektu liczącego `1 000` paragrafów, `100` NPC, `100` przedmiotów, `50` lokacji oraz `50` scen nie mogą powodować zauważalnego zacięcia aplikacji.
- **Kryterium akceptacji (SLA):**
    - Serializacja projektu i encji (`toJSON()`): **`< 1 000 ms`**.
    - Deserializacja projektu (`Project.fromJSON()`): **`< 1 200 ms`**.
- **Realizacja w kodzie:** `Model/Project.ts`, `Model/projectSerializer.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-02` — Skalowalność serializacji dla mega-projektów (10 000 paragrafów)

- **Opis:** System musi skalować się liniowo i stabilnie w projektach obejmujących `10 000` paragrafów (`100` NPC, `100` przedmiotów, `50` lokacji, `100` scen) bez wyczerpania pamięci procesu.
- **Kryterium akceptacji (SLA):**
    - Serializacja całego modelu projektu (`toJSON()`): **`< 5 000 ms`**.
    - Deserializacja modelu (`Project.fromJSON()`): **`< 7 000 ms`**.
- **Realizacja w kodzie:** `Model/Project.ts`, `Model/projectSerializer.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-03` — Wydajność walidacji grafu fabularnego i ochrona przed przepełnieniem stosu

- **Opis:** Algorytmy przeszukiwania i walidacji grafu fabularnego w `GraphValidationService.ts` muszą eliminować ryzyko błędu `Maximum call stack size exceeded` przy głębokich łańcuchach liniowych oraz sprawnie analizować gęste grafy z cyklami.
- **Kryterium akceptacji (SLA):**
    - Walidacja łańcucha liniowego o długości `1 000` węzłów (`1 -> 2 -> ... -> 1000`): **`< 500 ms`** bez przepełnienia stosu wywołań.
    - Walidacja gęstego grafu z cyklami (`500` węzłów, `1 500` krawędzi): **`< 800 ms`**.
- **Realizacja w kodzie:** `Services/graph/GraphValidationService.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-04` — Wydajność automatycznej numeracji i przetasowania paragrafów

- **Opis:** Operacje `ensureUniqueNumbers()` oraz `reshuffleAllNumbers()` muszą przydzielać unikalne numery paragrafów w czasie rzeczywistym, zachowując nienaruszalność numerów ręcznie zablokowanych przez autora (`isNumberLocked`).
- **Kryterium akceptacji (SLA):**
    - Skala `1 000` paragrafów (w tym `100` zablokowanych): **`< 250 ms`** dla `ensureUniqueNumbers()` oraz **`< 250 ms`** dla `reshuffleAllNumbers()`.
    - Skala `10 000` paragrafów (w tym `1 000` zablokowanych): **`< 1 500 ms`** dla `ensureUniqueNumbers()` oraz **`< 1 500 ms`** dla `reshuffleAllNumbers()`.
- **Realizacja w kodzie:** `Services/graph/ParagraphNumberingService.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-05` — Wydajność masowej aktualizacji referencji i transkluzji Markdown

- **Opis:** Po zmianie nazwy encji (np. postaci NPC) aktualizacja odnośników `[Nazwa](entity://...)` oraz transkluzji `[Opis: Nazwa](embed://...)` we wszystkich paragrafach musi zachodzić niemal natychmiastowo.
- **Kryterium akceptacji (SLA):**
    - Aktualizacja w `300` paragrafach (`EntityLinkUpdateService.updateEntityReferences`): **`< 350 ms`**.
    - Aktualizacja w `10 000` paragrafach: **`< 3 000 ms`**.
- **Realizacja w kodzie:** `Services/markdown/EntityLinkUpdateService.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-06` — Responsywność wyszukiwarki pełnotekstowej (`QuickSearchService`)

- **Opis:** Wyszukiwarka `Quick Search` (`Ctrl+P`) musi zapewniać interaktywne filtrowanie i rankingowanie wyników podczas wpisywania zapytania przez użytkownika.
- **Kryterium akceptacji (SLA):**
    - Baza `1 250` obiektów (`1 000` paragrafów + inne encje): średni czas pojedynczego zapytania **`< 70 ms`** (`50` zapytań łącznie **`< 3 500 ms`**).
    - Mega-projekt `10 270` obiektów (`10 000` paragrafów + inne encje): średni czas pojedynczego zapytania **`< 350 ms`** (`6` zapytań łącznie **`< 2 500 ms`**).
- **Realizacja w kodzie:** `Services/search/QuickSearchService.ts`, `Services/search/QuickSearchIndexer.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-07` — Ograniczony ślad pamięciowy (RAM) i odporność na wycieki pamięci

- **Opis:** Reprezentacja obiektowa projektu, bufor plików Markdown oraz wielokrotne cykle otwierania i zamykania projektów nie mogą prowadzić do nadmiernego wzrostu sterty V8 ani wycieków pamięci.
- **Kryterium akceptacji (SLA):**
    - Skala `1 000` paragrafów + `1 250` plików Markdown: przyrost sterty modelu **`< 150 MB`**, szczyt podczas pełnego zapisu/odczytu **`< 200 MB`**.
    - Test wycieków pamięci (`5` pełnych cykli serializacji i hydratacji projektu `1 000` paragrafów + `1 250` plików po GC): przyrost sterty **`< 40 MB`**.
    - Mega-projekt `10 000` paragrafów + `10 250` plików Markdown: przyrost sterty samego modelu **`< 350 MB`**, pełnego pakietu z plikami **`< 450 MB`**, a szczyt podczas serializacji i odtworzenia **`< 700 MB`**.
- **Realizacja w kodzie:** `tests/Performance/MemoryUsage.test.ts`.

#### Zbiorcze zestawienie progów wydajnościowych i pamięciowych (SLA)

| Obszar / Operacja | Skala testowa | Maksymalny dopuszczalny próg (SLA) |
| :--- | :--- | :--- |
| Serializacja `toJSON()` / Deserializacja `Project.fromJSON()` | `1 000` paragrafów + encje | `< 1 000 ms` / `< 1 200 ms` |
| Serializacja `toJSON()` / Deserializacja `Project.fromJSON()` | `10 000` paragrafów + encje | `< 5 000 ms` / `< 7 000 ms` |
| Walidacja grafu liniowego (bez Call Stack overflow) | `1 000` węzłów | `< 500 ms` |
| Walidacja gęstego grafu z cyklami | `500` węzłów / `1 500` krawędzi | `< 800 ms` |
| Numeracja `ensureUniqueNumbers()` / `reshuffleAllNumbers()` | `1 000` paragrafów (`100` zablokowanych) | `< 250 ms` / `< 250 ms` |
| Numeracja `ensureUniqueNumbers()` / `reshuffleAllNumbers()` | `10 000` paragrafów (`1 000` zablokowanych) | `< 1 500 ms` / `< 1 500 ms` |
| Masowa aktualizacja linków encji | `300` paragrafów / `10 000` paragrafów | `< 350 ms` / `< 3 000 ms` |
| Wyszukiwanie `QuickSearchService` (średnio na zapytanie) | `1 250` obiektów / `10 270` obiektów | `< 70 ms` / `< 350 ms` |
| Zużycie pamięci sterty V8 (model + pliki Markdown) | `1 000` paragrafów / `10 000` paragrafów | `< 150 MB` / `< 450 MB` |
| Odporność na wycieki pamięci (5 cykli ładowania po GC) | `1 000` paragrafów + `1 250` plików | `< 40 MB` wzrostu sterty |

---

## 2. Bezpieczeństwo i Izolacja (`SEC`)

### `NFR-SEC-01` — Izolacja kontekstu i brak bezpośredniego dostępu Node.js w Rendererze

- **Opis:** Warstwa interfejsu użytkownika (Renderer Process) nie może mieć bezpośredniego dostępu do API Node.js ani systemu plików. Wszelkie operacje dyskowe i systemowe przechodzą wyłącznie przez kontrolowany mostek IPC zdefiniowany w `preload.js` (`window.electronAPI`).
- **Kryterium akceptacji:** Oba okna aplikacji (`createStartWindow` oraz `createMainWindow`) mają jawnie ustawione `nodeIntegration: false` oraz `contextIsolation: true`.
- **Realizacja w kodzie:** `main/windowManager.js`, `preload.js`.

### `NFR-SEC-02` — Ochrona przed atakami typu Directory / Path Traversal oraz Zip Slip

- **Opis:** Każde żądanie odczytu, zapisu lub rozpakowania pliku w ramach projektu musi przejść weryfikację potwierdzającą, że kanoniczna ścieżka docelowa mieści się wewnątrz katalogu bazowego projektu.
- **Kryterium akceptacji:** Funkcja `isPathInsideBase(basePath, targetPath)` kanonizuje ścieżki za pomocą `path.resolve`, obsługuje normalizację wielkości liter na platformie `win32` i odrzuca próby wyjścia poza katalog bazowy (`../../`), również podczas przywracania archiwów `.zip` (*Zip Slip*).
- **Realizacja w kodzie:** `Utils/fs/fsSecurity.js`, `main/services/project/ProjectZipRestore.js`.

### `NFR-SEC-03` — Bezpieczna obsługa własnego protokołu zasobów `asset://project/...`

- **Opis:** Grafiki projektu osadzane w edytorze i kartach encji nie mogą być ładowane przez niekontrolowany protokół `file://`. Aplikacja wystawia izolowany schemat `asset://` obsługiwany w procesie głównym.
- **Kryterium akceptacji:**
    - `registerAssetScheme()` rejestruje schemat z flagami (`standard: true`, `secure: true`, `supportFetchAPI: true`, `corsEnabled: true`, `stream: true`, `bypassCSP: true`).
    - `resolveAssetRequestPath()` odrzuca zniekształcone adresy URL i nieobsługiwane hosty (`400`), wyjścia poza katalog projektu przez `isPathInsideBase` (`403`) oraz brak projektu/pliku (`404`).
    - Odpowiedzi zasobów zwracają nagłówek `Cache-Control: no-cache, must-revalidate`, zapewniając natychmiastowe odświeżenie po edycji obrazu w edytorze 2D.
- **Realizacja w kodzie:** `main.js`, `main/services/AssetProtocolService.js`.

### `NFR-SEC-04` — Sanityzacja nazw plików, HTML oraz stylów CSS użytkownika

- **Opis:** Nazwy plików i folderów generowane z nazw encji muszą być bezpieczne dla systemów Windows i POSIX, a dynamiczne treści oraz własne style tekstu użytkownika nie mogą wprowadzać podatności XSS / CSS injection.
- **Kryterium akceptacji:**
    - Usuwanie znaków z `FORBIDDEN_CHARS_REGEX`, końcowych kropek/spacji oraz blokada zarezerwowanych nazw urządzeń Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`).
    - Transliteracja polskich i niemieckich znaków diakrytycznych przy tworzeniu slugów (`slugifyEntityName`) oraz limit `MAX_SLUG_ATTEMPTS = 1000` przy rozwiązywaniu kolizji nazw.
    - Neutralizacja znaczników HTML przez `escapeHtml()` oraz walidacja identyfikatorów i właściwości CSS własnych stylów w `styleSanitizer.ts`.
- **Realizacja w kodzie:** `Utils/fs/pathSanitizer.ts`, `Utils/fs/pathSanitizerCjs.js`, `Utils/fs/pathSanitizerConfig.json`, `Utils/ui/htmlTemplates.ts`, `Modules/Editor/styles/styleSanitizer.ts`.

### `NFR-SEC-05` — Walidacja typu i rozmiaru importowanych plików graficznych

- **Opis:** Menadżer zasobów ogranicza importowane pliki do białej listy formatów obrazów oraz chroni pamięć aplikacji przed plikami o nadmiernym rozmiarze.
- **Kryterium akceptacji:**
    - Dozwolone wyłącznie rozszerzenia: `png`, `jpg`, `jpeg`, `webp`, `svg`, `gif`.
    - Maksymalny rozmiar pojedynczego zasobu graficznego: **`20 MB`** (`MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024`).
- **Realizacja w kodzie:** `Utils/assets/assetConstants.js`, `Utils/assets/assetUtils.ts`, `main/services/AssetService.js`.

### `NFR-SEC-06` — Ochrona przed przejęciem nawigacji okna przez Drag & Drop

- **Opis:** Przypadkowe upuszczenie pliku z eksploratora systemu operacyjnego poza wyznaczonymi strefami importu nie może powodować opuszczenia widoku aplikacji w oknie Electrona.
- **Kryterium akceptacji:** Globalne handlery przechwytują zdarzenia `dragover` / `drop` na obiekcie `window` i blokują domyślną nawigację przeglądarki.
- **Realizacja w kodzie:** `Renderer/composables/useGlobalHotkeys.ts`.

---

## 3. Niezawodność, Integralność Danych i Odporność na Błędy (`REL`)

### `NFR-REL-01` — Atomowy zapis plików na dysk

- **Opis:** Zapis plików konfiguracyjnych i opisowych projektu nie może dopuszczać do ich uszkodzenia lub obcięcia w razie nagłego przerwania operacji I/O.
- **Kryterium akceptacji:** Funkcje `atomicWriteStringSync` oraz `atomicWriteJsonSync` zapisują dane najpierw do unikalnego pliku tymczasowego `${targetPath}.${Date.now()}.${random}.tmp`, a następnie wykonują atomową podmianę `fs.renameSync`. W przypadku błędu plik `.tmp` jest usuwany.
- **Realizacja w kodzie:** `Utils/fs/fsSecurity.js`.

### `NFR-REL-02` — Kontrola niezapisanych zmian przed zamknięciem oraz okresowy autozapis

- **Opis:** Aplikacja chroni autora przed przypadkową utratą postępów pracy przy zamykaniu okna głównego lub przełączaniu projektu oraz umożliwia automatyczny zapis zmian w tle.
- **Kryterium akceptacji:** Zdarzenie `close` w `createMainWindow()` wywołuje `e.preventDefault()` i przesyła sygnał `app-close-requested` do renderera (o ile nie ustawiono flagi `forceClose`), otwierając modal decyzyjny `UnsavedChangesModal.vue`; dodatkowo usługa `AutoSaveService` zapisuje zmodyfikowany projekt w tle (domyślnie co `5 minut`), z możliwością przełączenia w ustawieniach.
- **Realizacja w kodzie:** `main/windowManager.js`, `preload.js`, `Renderer/composables/useWorkspaceBootstrap.ts`, `Renderer/components/modals/UnsavedChangesModal.vue`, `Services/project/AutoSaveService.ts`.

### `NFR-REL-03` — Integralność grafu fabularnego i nieusuwalność węzła `START`

- **Opis:** Projekt gry paragrafowej chroni swój punkt wejścia (`START`) przed przypadkowym skasowaniem oraz udostępnia automatyczną weryfikację spójności struktury narracyjnej.
- **Kryterium akceptacji:**
    - Próba usunięcia lub zmiany nazwy węzła `START` z klawiatury (`Delete`/`Backspace`), menu kontekstowego lub modelu agregatu zostaje zablokowana.
    - Moduł walidacji (`GraphValidationService.ts`) wykrywa i raportuje **14 typów błędów/ostrzeżeń**: `NO_PARAGRAPHS`, `NO_START`, `MULTIPLE_STARTS`, `NO_END`, `END_HAS_CHOICES`, `DEAD_END`, `BROKEN_LINK`, `SELF_LOOP`, `ORPHAN_NODE`, `UNREACHABLE_ISLAND`, `CYCLE_DEADLOCK`, `CYCLE_LOOP`, `INVALID_CONDITION_ENTITY`, `INVALID_SCENE_INITIAL`.
- **Realizacja w kodzie:** `Model/Project.ts`, `Renderer/components/layout/MainApp.vue`, `ViewModel/useContextMenuViewModel.ts`, `Services/graph/GraphValidationService.ts`.

### `NFR-REL-04` — Walidacja schematu manifestu projektu

- **Opis:** Podczas otwierania projektu system weryfikuje poprawność struktury pliku `project.json`, zanim przekaże dane do deserializacji.
- **Kryterium akceptacji:** `validateProjectData(data)` weryfikuje typ obiektu oraz obecność i typy wymaganych pól: `name` (`string`), `descriptionPaths` (`Array`) i `dataPaths` (`Array`).
- **Realizacja w kodzie:** `Utils/fs/fsSecurity.js`, `main/services/project/ProjectDiskReader.js`.

### `NFR-REL-05` — Tryb _Offline-First_ i archiwizacja kopii zapasowych ZIP

- **Opis:** Wszystkie funkcje tworzenia, edycji, walidacji, obróbki obrazów, testowania i eksportu publikacji działają w pełni lokalnie i offline (jedyną opcjonalną funkcją sieciową jest pobieranie zewnętrznych krojów pisma z Google Fonts, posiadające własny katalog offline `OFFLINE_FONTS_CATALOG`).
- **Kryterium akceptacji:** Pełny projekt wraz z zasobami można wyeksportować do archiwum `.zip` (`exportProjectZip` przy użyciu `archiver`) i odtworzyć w innym katalogu lub na innej maszynie (`restoreProjectZip` przy użyciu `adm-zip`).
- **Realizacja w kodzie:** `main/services/export/ExportZipArchiver.js`, `main/services/project/ProjectZipRestore.js`, `Modules/Editor/fonts/fontCatalog.ts`.

---

## 4. Użyteczność, Ergonomia i Internacjonalizacja (`USA`)

### `NFR-USA-01` — Pełna wielojęzyczność interfejsu (i18n) bez restartu aplikacji

- **Opis:** Interfejs użytkownika obsługuje dynamiczną, reaktywną zmianę języka bez konieczności ponownego uruchamiania aplikacji.
- **Kryterium akceptacji:** System obsługuje 3 języki: angielski (`en` — schemat kanoniczny), polski (`pl`) oraz niemiecki (`de`), bazując na bibliotece `i18next` (`^26.3.6`), `i18next-fs-backend` (`^2.6.7`), `useI18nViewModel()` oraz słownikach w `Locales/{en,pl,de}/translation.json` (z automatycznymi testami 100% zgodności kluczy i placeholderów w `tests/Utils/translate.test.ts`).
- **Realizacja w kodzie:** `Utils/i18n/i18n.js`, `Utils/i18n/translate.ts`, `ViewModel/useI18nViewModel.ts`, `Locales/`.

### `NFR-USA-02` — Ergonomia pracy z klawiaturą (system skrótów klawiszowych)

- **Opis:** Najczęstsze operacje projektowe, nawigacyjne, edycyjne i testowe są dostępne bezpośrednio z klawiatury.
- **Kryterium akceptacji:** Aplikacja zapewnia obsługę skrótów:
    - **Globalne (`useGlobalHotkeys.ts`):** `Ctrl+S` (zapis), `Ctrl+O` (otwórz projekt), `Ctrl+P` (Quick Search), `Ctrl+1` (widok grafu), `Ctrl+2` (edytor Markdown), `Ctrl+B` (lewy panel), `Ctrl+Alt+B` (prawy inspektor), `F1` (pomoc i skróty), `F3` (Zasady Gry `rules.md`), `F5` (Playtest), `F7` (walidacja grafu), `Delete` / `Backspace` (usuń zaznaczony paragraf).
    - **Płótno grafu (`GraphSelectionController.ts`):** `Ctrl+A` (zaznacz wszystkie paragrafy), `Ctrl+G` (utwórz scenę z co najmniej 2 zaznaczonych paragrafów), `Escape` (wyczyść zaznaczenie).
    - **Edytor TipTap:** `Ctrl+Z`, `Ctrl+Y`, `Ctrl+B`, `Ctrl+I`, `Ctrl+U`, `Ctrl+Shift+S`, `@` (autouzupełnianie encji).
    - **Symulator Playtest (`PlaytestSimulatorModal.vue`):** `1`–`9` (wybór opcji), `Backspace` / `Alt+ArrowLeft` (krok wstecz), `T` (panel teleportacji), `R` (restart), `Escape` (zamknięcie panelu / modalu).
- **Realizacja w kodzie:** `Renderer/composables/useGlobalHotkeys.ts`, `Modules/Graph/core/GraphSelectionController.ts`, `Renderer/components/modals/PlaytestSimulatorModal.vue`, `Renderer/components/modals/HelpShortcutsModal.vue`.

### `NFR-USA-03` — Ergonomia geometrii okien, ciemnego motywu i obszaru roboczego

- **Opis:** Aplikacja desktopowa zapewnia spójne proporcje okien oraz elastyczne zarządzanie przestrzenią roboczą dla ekranów o rozdzielczości od `800×600` wzwyż.
- **Kryterium akceptacji:**
    - Okno startowe (`StartWindow`): `1000×640` px (`minWidth: 900`, `minHeight: 600`), wyśrodkowane, bezramkowe (`frame: false`, `transparent: true`, `resizable: false`).
    - Okno główne (`MainWindow`): `1200×800` px z automatyczną maksymalizacją przy starcie (`mainWindow.maximize()`), minimalny rozmiar `800×600` px, ukryty natywny pasek menu (`autoHideMenuBar: true`, `setMenu(null)`), ciemne tło bazowe `#141517`.
    - Płynna zmiana szerokości i chowanie paneli bocznych (`usePanelResizer.ts`, `WorkspaceLayoutState.ts`) oraz konfigurowalna czułość zoomu i siatka grafu.
- **Realizacja w kodzie:** `main/windowManager.js`, `Renderer/composables/usePanelResizer.ts`, `ViewModel/mainWindow/WorkspaceLayoutState.ts`.

### `NFR-USA-04` — Ergonomia testowania autorskiego (_God-Mode_ w Playtest)

- **Opis:** Autor podczas testowania fabuły w symulatorze Playtest nie jest blokowany przez niespełnione wymagania logiczne na testowanych gałęziach historii.
- **Kryterium akceptacji:** Tryb Playtest działa w trybie _God-Mode_: warunki wyborów są ewaluowane i oznaczane plakietkami informacyjnymi, lecz wybory pozostają klikalne; autor ma do dyspozycji klikalną ścieżkę kroków (*breadcrumbs*), cofanie kroku, panel teleportacji (z filtrowaniem po scenie, lokacji i frazie) oraz przycisk natychmiastowego przejścia do edycji bieżącego paragrafu.
- **Realizacja w kodzie:** `Services/playtest/PlaytestEngineService.ts`, `Renderer/components/modals/PlaytestSimulatorModal.vue`.

---

## 5. Utrzymywalność, Jakość Kodu i Testowalność (`MNT`)

### `NFR-MNT-01` — Modularna architektura MVVM + Services w Vue 3 i separacja od Electrona

- **Opis:** Kod warstwy domenowej, serwisów i ViewModelu jest wyraźnie oddzielony od komponentów widoku Vue 3 oraz natywnych wywołań Electrona.
- **Kryterium akceptacji:** Podział katalogów na `Model/`, `ViewModel/`, `Renderer/`, `Services/`, `Modules/`, `Utils/` oraz `main/` umożliwia uruchamianie testów jednostkowych, komponentowych i wydajnościowych w środowisku `node` / `happy-dom` z wykorzystaniem lekkiej zaślepki `__mocks__/electron.js`.
- **Realizacja w kodzie:** `tsconfig.json`, `vitest.config.ts`, `__mocks__/electron.js`.

### `NFR-MNT-02` — Statyczna analiza typów (TS + Vue SFC), linting i rygor formatowania

- **Opis:** Baza kodu zachowuje jednolity styl zapisu, pełne bezpieczeństwo typów (również w szablonach `.vue`) oraz automatyczną kontrolę w hookach Git.
- **Kryterium akceptacji:**
    - **TypeScript (`^6.0.0`) + `vue-tsc` (`^3.3.14`):** włączony tryb ścisły (`strict: true`), `forceConsistentCasingInFileNames: true`, docelowy standard `ES2020`, pełna weryfikacja komendą `pnpm run typecheck` (`vue-tsc --noEmit`).
    - **ESLint (`^8.0.0`, `.eslintrc.json`):** błędy krytyczne dla naruszeń `prettier/prettier`, `simple-import-sort/imports`, `simple-import-sort/exports` i `@typescript-eslint/no-unused-vars`; kontrola typów zwracanych, `no-explicit-any`, `no-console` oraz konwencji nazewniczych (`PascalCase` dla klas, prefiks `I` dla interfejsów).
    - **Prettier (`^3.0.0`, `.prettierrc.json`):** `tabWidth: 4`, `semi: false`, `singleQuote: true`, `trailingComma: "es5"`, `printWidth: 100`, `endOfLine: "lf"`.
    - **Automatyzacja Git Hooks (`husky ^9.0.0`, `lint-staged ^15.0.0`):** `pre-commit` formatuje i lintuje modyfikowane pliki `.ts`/`.js`, natomiast `pre-push` wykonuje `pnpm run license:check && pnpm run test:run`.
- **Realizacja w kodzie:** `tsconfig.json`, `.eslintrc.json`, `.prettierrc.json`, `.husky/pre-commit`, `.husky/pre-push`, `package.json`.

### `NFR-MNT-03` — Wielopoziomowe testowanie automatyczne (Unit/Component, Performance/Memory, E2E)

- **Opis:** Każda warstwa aplikacji jest pokryta zautomatyzowanymi testami weryfikującymi poprawność logiczną, komponenty UI, wydajność, zużycie pamięci oraz pełne przepływy użytkownika w Electronie.
- **Kryterium akceptacji:**
    - **Testy jednostkowe i komponentowe (Vitest `^1.0.0` + `@vue/test-utils` + `happy-dom`):** **142 pliki testowe (`941` testów)** dla `Model/`, `ViewModel/`, `Renderer/`, `Services/`, `Modules/`, `IPC/`, `Utils/` i `scripts/`, z raportowaniem pokrycia V8 (`@vitest/coverage-v8`).
    - **Testy wydajnościowe i pamięciowe (`pnpm run test:perf`):** `tests/Performance/StressLargeProject.test.ts` oraz `tests/Performance/MemoryUsage.test.ts`.
    - **Testy End-to-End (Playwright `^1.64.1`, `pnpm run test:e2e`):** **15 zestawów specyfikacji E2E** w `tests/e2e/` z wzorcem Page Object (`tests/e2e/page-objects/`), timeoutem testu `45 000 ms`, wykonaniem sekwencyjnym (`workers: 1`) oraz zapisem artefaktów diagnostycznych (`trace`, `screenshot`, `video`) przy błędach.
- **Realizacja w kodzie:** `vitest.config.ts`, `playwright.config.ts`, `tests/`.

---

## 6. Przenośność, Środowisko Wykonawcze i Dystrybucja (`PRT`)

### `NFR-PRT-01` — Wymagania środowiska uruchomieniowego i zarządzania pakietami

- **Opis:** Środowisko budowania i uruchamiania deweloperskiego wymaga ściśle określonych wersji narzędzi gwarantujących powtarzalność kompilacji.
- **Kryterium akceptacji:**
    - Node.js: **`>=20 <22`**.
    - Menedżer pakietów: wyłącznie **`pnpm >=9 <10`** (`packageManager: "pnpm@9.15.5"`).
    - Środowisko uruchomieniowe aplikacji: **Electron `41.5.0`**.
- **Realizacja w kodzie:** `package.json`.

### `NFR-PRT-02` — Potok budowania zasobów frontendowych (Vite + `vue-tsc` + Tailwind CSS v4)

- **Opis:** Komponenty Vue 3 SFC, moduły TypeScript warstwy renderera oraz style CSS kompilują się deterministycznie z podziałem na paczki bibliotek i pełną kontrolą typów.
- **Kryterium akceptacji:**
    - **Vite (`5.4.21`, `vite.config.ts`):** buduje wielostronicową aplikację (`Renderer/StartWindow.html`, `Renderer/MainWindow.html`) do `dist/Renderer/` z relatywną bazą `./`, mapami źródeł (`sourcemap: true`), obsługą niestandardowych Web Components (`app-icon`, `paragraph-node`, `scene-node`), wtyczką `moduleRawHtmlPlugin` oraz wydzieleniem chunków `vue`, `cytoscape` i `tiptap`.
    - **Tailwind CSS (`@tailwindcss/cli ^4.3.3`):** kompiluje i minifikuje `Renderer/styles/main.css` do `Renderer/styles/main.generated.css`.
    - **Weryfikacja typów (`vue-tsc ^3.3.14`):** `pnpm run build` kończy się pełnym sprawdzeniem typów `vue-tsc --noEmit`.
- **Realizacja w kodzie:** `vite.config.ts`, `package.json`.

### `NFR-PRT-03` — Dystrybucja produkcyjna dla systemu Windows (NSIS x64)

- **Opis:** Aplikacja jest pakowana w gotowy instalator desktopowy z pominięciem plików deweloperskich i testowych.
- **Kryterium akceptacji:** Konfiguracja `electron-builder` (`^26.18.0`) w `package.json` definiuje `appId: "com.mountainbit.nidavellir"`, `productName: "Nidavellir"`, katalog wyjściowy `release-builds/`, instalator `nsis` dla architektury `x64` (`oneClick: false`, możliwość wyboru folderu docelowego, skróty na pulpicie i w menu Start) oraz wykluczenia `!**/tests/**`, `!**/*.test.*`, `!**/*.ts`, `!**/*.map`.
- **Realizacja w kodzie:** `package.json`.

### `NFR-PRT-04` — Otwarte formaty składowania i eksportu danych

- **Opis:** Dane projektu oraz publikacje wyjściowe nie zamykają twórcy w formacie własnościowym uniemożliwiającym odczyt poza aplikacją.
- **Kryterium akceptacji:** Projekty składowane są w czytelnych plikach `.json` i `.md` (`UTF-8`), główne okno publikacji eksportuje dokumenty `.pdf`, `.docx` oraz archiwa `.zip`, a wyspecjalizowane serwisy eksportu wspierają również formaty `.json`, `.md`, `.csv` (z nagłówkiem UTF-8 BOM) oraz `.html`.
- **Realizacja w kodzie:** `main/services/ProjectService.js`, `main/services/ExportService.js`, `Services/export/ItemExportService.ts`, `Services/export/RulesExportService.ts`.

---

## 7. Zgodność Licencyjna (`CMP`)

### `NFR-CMP-01` — Automatyczny audyt licencji zależności Open Source

- **Opis:** Projekt wydawany na licencji **ISC** wymaga, aby wszystkie pakiety zewnętrzne instalowane w `node_modules/.pnpm` posiadały wyłącznie kompatybilne, permisywne licencje (brak zależności typu GPL/AGPL).
- **Kryterium akceptacji:** Skrypt `scripts/check-licenses.js` (uruchamiany komendą `pnpm run license:check` oraz w hooku `pre-push`) rekurencyjnie analizuje manifesty `package.json` w wirtualnym magazynie `.pnpm`, parsuje złożone wyrażenia SPDX (`OR`, `AND`, nawiasy) i akceptuje wyłącznie licencje z jawnej listy: `MIT`, `ISC`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `0BSD`, `CC0-1.0`, `MPL-2.0`, `Python-2.0`, `Zlib`, `BlueOak-1.0.0`, `WTFPL`.
- **Realizacja w kodzie:** `scripts/check-licenses.js`, `package.json`.

---

## Podsumowanie architektury jakościowej

```mermaid
flowchart TD
    ROOT["Wymagania Pozafunkcjonalne — Nidavellir v1.5.4"]

    ROOT --> PERF["1. Wydajność i Pamięć — SLA czasu i RAM do 10 000 paragrafów"]
    ROOT --> SEC["2. Bezpieczeństwo — contextIsolation, isPathInsideBase, Zip Slip, asset://, limit 20 MB"]
    ROOT --> REL["3. Niezawodność — zapis atomowy .tmp, AutoSave, ochrona START, 14 reguł walidacji"]
    ROOT --> USA["4. Użyteczność i i18n — EN / PL / DE, skróty klawiszowe, Playtest God-Mode"]
    ROOT --> MNT["5. Utrzymywalność — Vue 3 MVVM, TS strict, vue-tsc, 142 pliki Vitest + 15 E2E Playwright"]
    ROOT --> PRT["6. Przenośność i Budowanie — Node 20–22, pnpm 9, Vite 5.4 + Tailwind CSS 4, NSIS x64"]
    ROOT --> CMP["7. Zgodność Licencyjna — check-licenses.js, 12 permisywnych licencji SPDX"]
```
