# Specyfikacja wymagań pozafunkcjonalnych (Non-Functional Requirements — NFR)

Dokument definiuje wymagania pozafunkcjonalne aplikacji desktopowej **Nidavellir — Silnik Gier Paragrafowych** (`nidavelir` `v1.3.25`), opracowane na podstawie rzeczywistej architektury systemu, testów wydajnościowych, mechanizmów bezpieczeństwa, konfiguracji jakościowej i potoku dystrybucji.

Klasyfikacja opiera się na 7 głównych kategoriach jakościowych inspirowanych normą **ISO/IEC 25010**:

1. **Wydajność i Skalowalność (`PERF`)**
2. **Bezpieczeństwo i Izolacja (`SEC`)**
3. **Niezawodność i Integralność Danych (`REL`)**
4. **Użyteczność, Ergonomia i Internacjonalizacja (`USA`)**
5. **Utrzymywalność, Jakość Kodu i Testowalność (`MNT`)**
6. **Przenośność, Środowisko Wykonawcze i Dystrybucja (`PRT`)**
7. **Zgodność Licencyjna (`CMP`)**

---

## 1. Wydajność i Skalowalność (`PERF`)

Aplikacja musi utrzymywać wysoką responsywność interfejsu zarówno dla typowych projektów (do `1 000` paragrafów), jak i projektów wielkoskalowych (_Mega-Project Scale_: `10 000` paragrafów). Progi wydajnościowe są automatycznie weryfikowane zestawem testów obciążeniowych w `tests/Performance/StressLargeProject.test.ts` (uruchamianych komendą `pnpm run test:perf`).

### `NFR-PERF-01` — Czas serializacji i deserializacji projektów standardowych (1 000 paragrafów)

- **Opis:** Zapis do formatu pośredniego JSON (`toJSON()`) oraz odtworzenie pełnego modelu w pamięci (`Project.fromJSON()`) dla projektu liczącego `1 000` paragrafów, `100` NPC, `100` przedmiotów, `50` lokacji oraz `50` scen nie mogą powodować zauważalnego zacięcia aplikacji.
- **Kryterium akceptacji (SLA):**
    - Serializacja projektu i encji (`toJSON()`): **< 1 000 ms**.
    - Deserializacja projektu (`Project.fromJSON()`): **< 1 200 ms**.
- **Realizacja w kodzie:** `Model/Project.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-02` — Skalowalność serializacji dla mega-projektów (10 000 paragrafów)

- **Opis:** System musi skalować się liniowo/stabilnie w projektach obejmujących `10 000` paragrafów (`100` NPC, `100` przedmiotów, `50` lokacji, `100` scen) bez wyczerpania pamięci procesu.
- **Kryterium akceptacji (SLA):**
    - Serializacja całego modelu projektu (`toJSON()`): **< 5 000 ms**.
    - Deserializacja modelu (`Project.fromJSON()`): **< 7 000 ms**.
- **Realizacja w kodzie:** `Model/Project.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-03` — Wydajność walidacji grafu fabularnego i ochrona przed przepełnieniem stosu

- **Opis:** Algorytmy przeszukiwania i walidacji grafu fabularnego w `GraphValidationService.ts` muszą wykorzystywać bezpieczną iterację (odporność na głębokość grafu), eliminując ryzyko błędu `Maximum call stack size exceeded` przy głębokich łańcuchach liniowych oraz sprawnie analizować gęste grafy z cyklami.
- **Kryterium akceptacji (SLA):**
    - Walidacja łańcucha liniowego o długości `1 000` węzłów (`1 -> 2 -> ... -> 1000`): **< 500 ms** bez przepełnienia stosu wywołań.
    - Walidacja gęstego grafu z cyklami (`500` węzłów, `1 500` krawędzi): **< 800 ms**.
- **Realizacja w kodzie:** `Services/graph/GraphValidationService.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-04` — Wydajność automatycznej numeracji i przetasowania paragrafów

- **Opis:** Operacje `ensureUniqueNumbers()` oraz `reshuffleAllNumbers()` muszą przydzielać unikalne numery paragrafów w czasie rzeczywistym, zachowując nienaruszalność numerów ręcznie zablokowanych przez autora (`isNumberLocked`).
- **Kryterium akceptacji (SLA):**
    - Skala `1 000` paragrafów (w tym `100` zablokowanych): **< 250 ms** dla `ensureUniqueNumbers()` oraz **< 250 ms** dla `reshuffleAllNumbers()`.
    - Skala `10 000` paragrafów (w tym `1 000` zablokowanych): **< 1 500 ms** dla `ensureUniqueNumbers()` oraz **< 1 500 ms** dla `reshuffleAllNumbers()`.
- **Realizacja w kodzie:** `Services/graph/ParagraphNumberingService.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-05` — Wydajność masowej aktualizacji referencji i transkluzji Markdown

- **Opis:** Po zmianie nazwy encji (np. postaci NPC) aktualizacja odnośników `[Nazwa](entity://...)` oraz transkluzji `[Opis: Nazwa](embed://...)` we wszystkich paragrafach musi zachodzić niemal natychmiastowo.
- **Kryterium akceptacji (SLA):**
    - Aktualizacja w `300` paragrafach (`EntityLinkUpdateService.updateEntityReferences`): **< 350 ms**.
    - Aktualizacja w `10 000` paragrafach: **< 3 000 ms**.
- **Realizacja w kodzie:** `Services/markdown/EntityLinkUpdateService.ts`, `tests/Performance/StressLargeProject.test.ts`.

### `NFR-PERF-06` — Responsywność wyszukiwarki pełnotekstowej (`QuickSearchEngine`)

- **Opis:** Wyszukiwarka `Quick Search` (`Ctrl+P` / `Ctrl+K`) musi zapewniać interaktywne filtrowanie i rankingowanie wyników podczas wpisywania zapytania przez użytkownika.
- **Kryterium akceptacji (SLA):**
    - Baza `1 250` obiektów (`1 000` paragrafów + inne encje): średni czas pojedynczego zapytania **< 70 ms** (`50` zapytań łącznie **< 3 500 ms**).
    - Mega-projekt `10 270` obiektów (`10 000` paragrafów + inne encje): średni czas pojedynczego zapytania **< 350 ms** (`6` zapytań łącznie **< 2 500 ms**).
- **Realizacja w kodzie:** `View/ui/workspace/quickSearchEngine.js`, `tests/Performance/StressLargeProject.test.ts`.

#### Zbiorcze zestawienie progów wydajnościowych (SLA)

| Obszar / Operacja                                           | Skala testowa                               | Maksymalny dopuszczalny czas (SLA) |
| :---------------------------------------------------------- | :------------------------------------------ | :--------------------------------- |
| Serializacja `toJSON()`                                     | `1 000` paragrafów + encje                  | `< 1 000 ms`                       |
| Deserializacja `Project.fromJSON()`                         | `1 000` paragrafów + encje                  | `< 1 200 ms`                       |
| Serializacja `toJSON()`                                     | `10 000` paragrafów + encje                 | `< 5 000 ms`                       |
| Deserializacja `Project.fromJSON()`                         | `10 000` paragrafów + encje                 | `< 7 000 ms`                       |
| Walidacja grafu liniowego (bez Call Stack overflow)         | `1 000` węzłów                              | `< 500 ms`                         |
| Walidacja gęstego grafu z cyklami                           | `500` węzłów / `1 500` krawędzi             | `< 800 ms`                         |
| Numeracja `ensureUniqueNumbers()` / `reshuffleAllNumbers()` | `1 000` paragrafów (`100` zablokowanych)    | `< 250 ms` / `< 250 ms`            |
| Numeracja `ensureUniqueNumbers()` / `reshuffleAllNumbers()` | `10 000` paragrafów (`1 000` zablokowanych) | `< 1 500 ms` / `< 1 500 ms`        |
| Masowa aktualizacja linków encji                            | `300` paragrafów / `10 000` paragrafów      | `< 350 ms` / `< 3 000 ms`          |
| Wyszukiwanie `QuickSearchEngine` (średnio na zapytanie)     | `1 250` obiektów / `10 270` obiektów        | `< 70 ms` / `< 350 ms`             |

---

## 2. Bezpieczeństwo i Izolacja (`SEC`)

### `NFR-SEC-01` — Izolacja kontekstu i brak bezpośredniego dostępu Node.js w Rendererze

- **Opis:** Warstwa interfejsu użytkownika (Renderer Process) nie może mieć bezpośredniego dostępu do API Node.js ani systemu plików. Wszelkie operacje dyskowe i systemowe muszą przechodzić wyłącznie przez kontrolowane mostki IPC zdefiniowane w `preload.js` (`window.electronAPI`).
- **Kryterium akceptacji:** Oba okna aplikacji (`createStartWindow` oraz `createMainWindow`) muszą mieć jawnie ustawione `nodeIntegration: false` oraz `contextIsolation: true`.
- **Realizacja w kodzie:** `main/windowManager.js`, `preload.js`.

### `NFR-SEC-02` — Ochrona przed atakami typu Directory / Path Traversal

- **Opis:** Każde żądanie odczytu lub zapisu pliku w ramach projektu lub zasobów musi przejść weryfikację potwierdzającą, że kanoniczna ścieżka docelowa mieści się wewnątrz katalogu bazowego projektu.
- **Kryterium akceptacji:** Funkcja `isPathInsideBase(basePath, targetPath)` kanonizuje ścieżki za pomocą `path.resolve`, obsługuje normalizację wielkości liter na platformie `win32` i odrzuca próby wyjścia poza katalog bazowy (np. `../../`).
- **Realizacja w kodzie:** `Utils/fs/fsSecurity.js`.

### `NFR-SEC-03` — Bezpieczna obsługa własnego protokołu zasobów `asset://project/...`

- **Opis:** Grafiki projektu osadzane w edytorze i kartach encji nie mogą być ładowane z dowolnych ścieżek dyskowych za pomocą niekontrolowanego `file://`. Aplikacja musi wystawiać izolowany schemat `asset://` obsługiwany w procesie głównym.
- **Kryterium akceptacji:**
    - `registerAssetScheme()` rejestruje schemat z flagami (`standard: true`, `secure: true`, `supportFetchAPI: true`, `corsEnabled: true`, `stream: true`, `bypassCSP: true`).
    - `resolveAssetRequestPath()` odrzuca zniekształcone URL-e i nieobsługiwane hosty (`400`), wyjścia poza katalog projektu przez `isPathInsideBase` (`403`) oraz brak projektu/pliku (`404`).
    - Odpowiedzi zasobów zwracają nagłówek `Cache-Control: no-cache, must-revalidate`, zapewniając natychmiastowe odświeżenie po edycji obrazu w edytorze 2D.
- **Realizacja w kodzie:** `main.js`, `main/services/AssetProtocolService.js`.

### `NFR-SEC-04` — Sanityzacja nazw plików i identyfikatorów międzyplatformowych

- **Opis:** Tworzone na podstawie nazw encji nazwy plików i folderów muszą być bezpieczne dla systemów Windows oraz POSIX (brak znaków specjalnych, spacji/kropek na końcu oraz konfliktów z nazwami urządzeń systemowych).
- **Kryterium akceptacji:**
    - Usuwanie/zastępowanie znaków z `FORBIDDEN_CHARS_REGEX = /[<>:"/\\|?*\x00-\x1F]/g` oraz końcowych kropek i spacji.
    - Ochrona przed zarezerwowanymi nazwami urządzeń Windows (`RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i`).
    - Transliteracja polskich i niemieckich znaków diakrytycznych (`DIACRITICS_MAP`) przy tworzeniu slugów (`slugifyEntityName`) oraz limit `MAX_SLUG_ATTEMPTS = 1000` przy rozwiązywaniu kolizji nazw.
- **Realizacja w kodzie:** `Utils/fs/pathSanitizer.ts`, `Utils/fs/pathSanitizer.js`.

### `NFR-SEC-05` — Walidacja typu i rozmiaru importowanych plików graficznych

- **Opis:** Menadżer zasobów musi ograniczać importowane pliki do bezpiecznej białej listy formatów obrazów oraz chronić pamięć aplikacji przed plikami o nadmiernym rozmiarze.
- **Kryterium akceptacji:**
    - Dozwolone wyłącznie rozszerzenia: `png`, `jpg`, `jpeg`, `webp`, `svg`, `gif`.
    - Maksymalny rozmiar pojedynczego zasobu graficznego: **`20 MB`** (`MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024`).
- **Realizacja w kodzie:** `Utils/assets/assetConstants.js`, `main/services/AssetService.js`.

### `NFR-SEC-06` — Ochrona przed przejęciem nawigacji okna przez Drag & Drop

- **Opis:** Przypadkowe upuszczenie pliku z eksploratora systemu operacyjnego poza wyznaczone strefy importu nie może powodować opuszczenia widoku aplikacji ani wykonania niepożądanej zawartości w oknie Electrona.
- **Kryterium akceptacji:** Globalne handlery w warstwie widoku przechwytują zdarzenia `dragover` / `drop` poza strefami importu i blokują domyślną nawigację przeglądarki.
- **Realizacja w kodzie:** `View/ui/workspace/mainWindowHotkeys.js`.

---

## 3. Niezawodność, Integralność Danych i Odporność na Błędy (`REL`)

### `NFR-REL-01` — Atomowy zapis plików na dysk

- **Opis:** Zapis plików konfiguracyjnych i opisowych projektu nie może dopuszczać do ich uszkodzenia lub obcięcia w razie nagłego przerwania operacji I/O.
- **Kryterium akceptacji:** Funkcje `atomicWriteStringSync` oraz `atomicWriteJsonSync` zapisują dane najpierw do unikalnego pliku tymczasowego `${targetPath}.${Date.now()}.${random}.tmp`, a następnie wykonują atomową podmianę `fs.renameSync`. W przypadku błędu plik `.tmp` jest automatycznie usuwany.
- **Realizacja w kodzie:** `Utils/fs/fsSecurity.js`.

### `NFR-REL-02` — Kontrola niezapisanych zmian przed zamknięciem aplikacji

- **Opis:** Aplikacja musi chronić autora przed przypadkową utratą postępów pracy przy zamykaniu głównego okna systemu operacyjnego.
- **Kryterium akceptacji:** Zdarzenie `close` w `createMainWindow()` wywołuje `e.preventDefault()` i przesyła sygnał `app-close-requested` do renderera (o ile nie ustawiono flagi `forceClose`), wymuszając potwierdzenie lub zapis przed zamknięciem procesu; ponadto dostępny jest przełącznik automatycznego zapisu w ustawieniach.
- **Realizacja w kodzie:** `main/windowManager.js`, `preload.js`, `View/ui/workspace/mainWindowSettings.js`.

### `NFR-REL-03` — Integralność grafu fabularnego i nieusuwalność węzła `START`

- **Opis:** Projekt gry paragrafowej musi chronić swój punkt wejścia (`START`) przed przypadkowym skasowaniem oraz udostępniać automatyczną weryfikację spójności struktury narracyjnej.
- **Kryterium akceptacji:**
    - Próba usunięcia lub zmiany nazwy węzła `START` skrótem (`Delete`/`Backspace`) albo z menu kontekstowego zostaje zablokowana.
    - Moduł walidacji (`GraphValidationService.ts`) wykrywa i raportuje dokładnie **14 typów błędów/ostrzeżeń**: `NO_PARAGRAPHS`, `NO_START`, `MULTIPLE_STARTS`, `NO_END`, `END_HAS_CHOICES`, `DEAD_END`, `BROKEN_LINK`, `SELF_LOOP`, `ORPHAN_NODE`, `UNREACHABLE_ISLAND`, `CYCLE_DEADLOCK`, `CYCLE_LOOP`, `INVALID_CONDITION_ENTITY`, `INVALID_SCENE_INITIAL`.
- **Realizacja w kodzie:** `View/ui/workspace/mainWindowHotkeys.js`, `View/ui/workspace/contextMenu.js`, `Services/graph/GraphValidationService.ts`.

### `NFR-REL-04` — Walidacja schematu manifestu projektu

- **Opis:** Podczas otwierania projektu system musi weryfikować poprawność struktury pliku `project.json`, zanim przekaże dane do ViewModelu i grafu.
- **Kryterium akceptacji:** `validateProjectData(data)` weryfikuje typ obiektu oraz obecność i typy wymaganych pól: `name` (`string`), `descriptionPaths` (`Array`) i `dataPaths` (`Array`).
- **Realizacja w kodzie:** `Utils/fs/fsSecurity.js`, `main/services/ProjectService.js`.

### `NFR-REL-05` — Tryb _Offline-First_ i archiwizacja kopii zapasowych ZIP

- **Opis:** Wszystkie kluczowe funkcje tworzenia, edycji, walidacji, testowania i eksportu (PDF/DOCX/ZIP/HTML/CSV/MD/JSON) muszą działać w pełni offline na lokalnym dysku (jedyną opcjonalną funkcją sieciową jest pobieranie listy/podglądu czcionek z Google Fonts API w przeglądarce czcionek).
- **Kryterium akceptacji:** Pełny projekt wraz z zasobami można wyeksportować do archiwum `.zip` (`exportProjectZip` przy użyciu `archiver`) i odtworzyć w innym katalogu lub na innej maszynie (`restoreProjectZip` przy użyciu `adm-zip`).
- **Realizacja w kodzie:** `main/services/ExportService.js`, `View/ui/editor/modals/fontBrowserModal.js`, `package.json`.

---

## 4. Użyteczność, Ergonomia i Internacjonalizacja (`USA`)

### `NFR-USA-01` — Pełna wielojęzyczność interfejsu (i18n) bez restartu aplikacji

- **Opis:** Interfejs użytkownika musi obsługiwać dynamiczną zmianę języka bez konieczności ponownego uruchamiania aplikacji.
- **Kryterium akceptacji:** System obsługuje 3 języki: polski (`pl`), angielski (`en`) oraz niemiecki (`de`), bazując na bibliotece `i18next` (`^26.3.6`), backendzie plikowym `i18next-fs-backend` (`^2.6.7`) oraz słownikach w `Locales/` (np. `Locales/pl/translation.json`). Zmiana języka z Ekranu Startowego lub Ustawień (`setLocale`) odświeża widoki natychmiastowo.
- **Realizacja w kodzie:** `Utils/i18n/i18n.js`, `Utils/i18n/translate.ts`, `Locales/pl/translation.json`, `View/ui/workspace/mainWindowSettings.js`.

### `NFR-USA-02` — Ergonomia pracy z klawiaturą (kompletny system skrótów)

- **Opis:** Najczęstsze operacje redakcyjne, nawigacyjne i testowe muszą być dostępne bezpośrednio z klawiatury.
- **Kryterium akceptacji:** Aplikacja zapewnia obsługę skrótów:
    - **Globalne:** `Ctrl+S` (zapis), `Ctrl+O` (otwórz), `Ctrl+E` (eksport), `Ctrl+P` / `Ctrl+K` (Quick Search), `Ctrl+,` (ustawienia), `Ctrl+Shift+I` (menadżer zasobów), `Ctrl+0` (dopasuj graf), `Ctrl+1` (widok grafu), `Ctrl+2` (pełny edytor Markdown), `Ctrl+B` (lewy panel), `Ctrl+Alt+B` (prawy inspektor), `Ctrl+G` (grupuj w scenę), `Delete`/`Backspace` (usuń zaznaczony paragraf), `F1` (pomoc), `F3` (zasady gry), `F5` (Playtest), `F7` (walidacja grafu).
    - **Edytor TipTap:** `Ctrl+B`, `Ctrl+I`, `Ctrl+U`, `Ctrl+Shift+X`.
    - **Symulator Playtest:** `1`–`9` (wybór opcji), `Backspace` / `Alt+ArrowLeft` (krok wstecz), `T` (teleportacja), `R` (restart), `Esc` (zamknięcie panelu / modalu).
- **Realizacja w kodzie:** `View/ui/workspace/topBar.js`, `View/ui/workspace/mainWindowHotkeys.js`, `View/ui/modals/playtest/playtestModal.js`.

### `NFR-USA-03` — Ergonomia geometrii okien, ciemnego motywu i obszaru roboczego

- **Opis:** Aplikacja desktopowa musi zapewniać spójne proporcje okien oraz elastyczne zarządzanie przestrzenią roboczą dla ekranów o różnej rozdzielczości (od `800×600` wzwyż).
- **Kryterium akceptacji:**
    - Okno startowe (`StartWindow`): `1000×640` px (`minWidth: 900`, `minHeight: 600`), wyśrodkowane, bezramkowe (`frame: false`, `transparent: true`).
    - Okno główne (`MainWindow`): `1200×800` px z automatyczną maksymalizacją przy starcie (`mainWindow.maximize()`), minimalny rozmiar `800×600` px, ukryty natywny pasek menu (`autoHideMenuBar: true`, `setMenu(null)`), ciemne tło bazowe `#141517`.
    - Konfigurowalna czułość przybliżania i siatka grafu w ustawieniach oraz chowane panele boczne (`WorkspaceLayoutState`).
- **Realizacja w kodzie:** `main/windowManager.js`, `View/ui/workspace/mainWindowSettings.js`, `ViewModel/MainWindowViewModel.ts`.

### `NFR-USA-04` — Ergonomia testowania autorskiego (_God-Mode_ w Playtest)

- **Opis:** Autor podczas testowania fabuły w symulatorze Playtest nie może być blokowany przez niespełnione wymagania logiczne na późniejszych gałęziach historii.
- **Kryterium akceptacji:** Tryb Playtest działa w trybie _God-Mode_: warunki wyborów są ewaluowane i oznaczane czytelnymi plakietkami informacyjnymi, lecz wybory pozostają klikalne; autor ma do dyspozycji historię kroków (breadcrumbs), cofanie kroku, panel teleportacji do dowolnego paragrafu i przycisk natychmiastowego przejścia do edycji bieżącego paragrafu.
- **Realizacja w kodzie:** `View/ui/modals/playtest/playtestEngine.js`, `View/ui/modals/playtest/playtestModal.js`.

---

## 5. Utrzymywalność, Jakość Kodu i Testowalność (`MNT`)

### `NFR-MNT-01` — Modularna architektura MVVM i separacja od Electrona

- **Opis:** Kod warstwy domenowej, serwisów i ViewModelu musi być wyraźnie oddzielony od warstwy widoku DOM oraz natywnych wywołań Electrona.
- **Kryterium akceptacji:** Podział katalogów na `Model/`, `ViewModel/`, `View/ui/`, `Services/`, `Modules/`, `Utils/` oraz `main/` umożliwia uruchamianie testów jednostkowych i wydajnościowych serwisów (np. grafu, numeracji, eksportu, sanityzacji) w czystym środowisku `node` z wykorzystaniem lekkiej zaślepki `__mocks__/electron.js`.
- **Realizacja w kodzie:** `tsconfig.json`, `vitest.config.ts`, `__mocks__/electron.js`.

### `NFR-MNT-02` — Statyczna analiza typów, linting i rygor formatowania

- **Opis:** Baza kodu musi zachowywać jednolity styl zapisu, bezpieczeństwo typów i automatyczną kontrolę przed zatwierdzeniem zmian w repozytorium.
- **Kryterium akceptacji:**
    - **TypeScript (`^6.0.0`, `tsconfig.json`):** włączony tryb ścisły (`strict: true`), `forceConsistentCasingInFileNames: true`, docelowy standard `ES2020`, weryfikacja przez `tsc --noEmit`.
    - **ESLint (`^8.0.0`, `.eslintrc.json`):** błędy krytyczne dla naruszeń `prettier/prettier`, `simple-import-sort/imports`, `simple-import-sort/exports` i `@typescript-eslint/no-unused-vars`; ostrzeżenia dla brakujących typów zwracanych, użycia `any`, `no-console` (poza `warn`/`error`) oraz konwencji nazewniczych (`PascalCase` dla klas, prefiks `I` dla interfejsów).
    - **Prettier (`^3.0.0`, `.prettierrc.json`):** `tabWidth: 4`, `semi: false`, `singleQuote: true`, `trailingComma: "es5"`, `printWidth: 100`, `endOfLine: "lf"`.
    - **Automatyzacja Git Hooks:** `husky` (`^9.0.0`) oraz `lint-staged` (`^15.0.0`) uruchamiające `prettier --write` i `eslint --fix` dla modyfikowanych plików `.ts` i `.js`.
- **Realizacja w kodzie:** `tsconfig.json`, `.eslintrc.json`, `.prettierrc.json`, `package.json`.

### `NFR-MNT-03` — Wielopoziomowe testowanie automatyczne (Unit, Performance, E2E)

- **Opis:** Każda warstwa aplikacji musi być pokryta zautomatyzowanymi testami weryfikującymi poprawność logiczną, wydajność i przepływy użytkownika.
- **Kryterium akceptacji:**
    - **Testy jednostkowe i integracyjne (Vitest `^1.0.0`):** `tests/**/*.{test,spec}.ts` (z wyłączeniem `tests/e2e/**`), raportowanie pokrycia za pomocą `@vitest/coverage-v8` w formatach `text`, `lcov` i `html` dla `Model/`, `ViewModel/`, `Services/`, `Utils/` oraz `Modules/`.
    - **Testy wydajnościowe:** dedykowany skrypt `pnpm run test:perf` (`tests/Performance/StressLargeProject.test.ts`).
    - **Testy End-to-End (Playwright `^1.64.1`):** konfiguracja `playwright.config.ts` dla katalogu `./tests/e2e`, timeout pojedynczego testu `45 000 ms`, timeout asercji `10 000 ms`, wykonanie sekwencyjne (`workers: 1`), czyszczenie zmiennej `ELECTRON_RUN_AS_NODE` oraz zapis artefaktów diagnostycznych (`trace`, `screenshot`, `video`) w razie niepowodzenia.
- **Realizacja w kodzie:** `vitest.config.ts`, `playwright.config.ts`, `package.json`.

---

## 6. Przenośność, Środowisko Wykonawcze i Dystrybucja (`PRT`)

### `NFR-PRT-01` — Wymagania środowiska uruchomieniowego i zarządzania pakietami

- **Opis:** Środowisko budowania i uruchamiania deweloperskiego wymaga ściśle określonych wersji narzędzi, gwarantujących powtarzalność kompilacji.
- **Kryterium akceptacji:**
    - Node.js: **`>=20 <22`**.
    - Menedżer pakietów: wyłącznie **`pnpm >=9 <10`** (`packageManager: "pnpm@9.15.5"`).
    - Środowisko uruchomieniowe aplikacji: **Electron `41.5.0`**.
- **Realizacja w kodzie:** `package.json`.

### `NFR-PRT-02` — Potok budowania zasobów frontendowych (`esbuild` + Tailwind CSS)

- **Opis:** Moduły TypeScript warstwy renderera oraz style CSS muszą kompilować się deterministycznie z kontrolą kompletności punktów wejściowych.
- **Kryterium akceptacji:**
    - Skrypt `scripts/build-renderer.js` przy użyciu `esbuild` (`^0.28.2`) waliduje istnienie wszystkich `19` punktów wejściowych (`validateEntryPoints`) i bundluje je do `dist/` w formacie `esm`, `platform: 'browser'`, `target: 'es2020'`, z mapami źródeł (`sourcemap: true`).
    - Style kompilowane i minifikowane przez `@tailwindcss/cli` (`^4.3.3`) do `View/MainWindow.generated.css`.
- **Realizacja w kodzie:** `scripts/build-renderer.js`, `package.json`.

### `NFR-PRT-03` — Dystrybucja produkcyjna dla systemu Windows (NSIS x64)

- **Opis:** Aplikacja musi być pakowana w gotowy instalator desktopowy z pominięciem plików deweloperskich i testowych.
- **Kryterium akceptacji:** Konfiguracja `electron-builder` (`^26.18.0`) w `package.json` definiuje `appId: "com.mountainbit.nidavelir"`, `productName: "Nidavellir"`, katalog wyjściowy `release-builds/`, instalator `nsis` dla architektury `x64` (`oneClick: false`, możliwość wyboru folderu docelowego, skróty na pulpicie i w menu Start) oraz wykluczenia `!**/tests/**`, `!**/*.test.*`, `!**/*.ts`, `!**/*.map`.
- **Realizacja w kodzie:** `package.json`.

### `NFR-PRT-04` — Otwarte formaty składowania i eksportu danych

- **Opis:** Dane projektu oraz publikacje wyjściowe nie mogą zamykać twórcy w formacie własnościowym uniemożliwiającym odczyt poza aplikacją.
- **Kryterium akceptacji:** Projekty składowane są w czytelnych plikach `.json` i `.md` (`UTF-8`), natomiast moduły eksportu wytwarzają standardowe pliki `.pdf`, `.docx`, `.zip`, `.html`, `.csv` (z nagłówkiem UTF-8 BOM dla poprawnego odczytu polskich znaków w arkuszach kalkulacyjnych), `.json` oraz `.md`.
- **Realizacja w kodzie:** `main/services/ProjectService.js`, `main/services/ExportService.js`, `Services/export/ItemExportService.ts`, `Services/export/RulesExportService.ts`.

---

## 7. Zgodność Licencyjna (`CMP`)

### `NFR-CMP-01` — Automatyczny audyt licencji zależności Open Source

- **Opis:** Własność projektu objęta licencją **ISC** wymaga, aby wszystkie pakiety zewnętrzne instalowane w `node_modules/.pnpm` posiadały wyłącznie kompatybilne, permisywne licencje (brak zależności o restrykcyjnych licencjach typu GPL/AGPL).
- **Kryterium akceptacji:** Skrypt `scripts/check-licenses.js` (uruchamiany komendą `pnpm run license:check`) rekurencyjnie analizuje manifesty `package.json` w wirtualnym magazynie `.pnpm`, parsuje złożone wyrażenia SPDX (`OR`, `AND`, nawiasy) i akceptuje wyłącznie licencje z jawnej listy: `MIT`, `ISC`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `0BSD`, `CC0-1.0`, `MPL-2.0`, `Python-2.0`, `Zlib`, `BlueOak-1.0.0`, `WTFPL`.
- **Realizacja w kodzie:** `scripts/check-licenses.js`, `package.json`.

---

## Podsumowanie architektury jakościowej (Mermaid)

```mermaid
flowchart TD
    ROOT["Wymagania Pozafunkcjonalne — Nidavellir v1.3.25"]

    ROOT --> PERF["1. Wydajność i Skalowalność — SLA do 10 000 paragrafów"]
    ROOT --> SEC["2. Bezpieczeństwo i Izolacja — contextIsolation, isPathInsideBase, asset://, limit 20 MB"]
    ROOT --> REL["3. Niezawodność i Dane — zapis atomowy .tmp, ochrona START, 14 reguł walidacji"]
    ROOT --> USA["4. Użyteczność i i18n — PL / EN / DE, skróty klawiszowe, Playtest God-Mode"]
    ROOT --> MNT["5. Utrzymywalność i Testy — MVVM, TS strict, ESLint, Prettier, Vitest + Playwright E2E"]
    ROOT --> PRT["6. Przenośność i Budowanie — Node 20–22, pnpm 9, esbuild ESM, NSIS x64"]
    ROOT --> CMP["7. Zgodność Licencyjna — check-licenses.js, 12 permisywnych licencji"]
```