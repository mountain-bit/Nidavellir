# Architektura systemu oraz komunikacja międzyprocesowa (IPC) — Nidavellir

Dokument przedstawia architekturę oprogramowania systemu **Nidavellir — Silnik Gier Paragrafowych** w podejściu **od ogółu do szczegółu** (od makroarchitektury całego systemu, przez szczegółową architekturę warstw prezentacji **MVVM + Services** i procesu głównego, aż po niskopoziomowe protokoły **komunikacji międzyprocesowej (IPC)** oraz mechanizmy bezpieczeństwa).

---

## 1. Makroarchitektura systemu (Poziom ogólny)

Na najwyższym poziomie abstrakcji **Nidavellir** jest lokalną, wieloprocesową aplikacją desktopową działającą w środowisku **Electron**, w której zastosowano rygorystyczny podział odpowiedzialności pomiędzy dwa odizolowane środowiska uruchomieniowe:

1. **Warstwę Prezentacji i Edycji (Procesy Renderujące — *Renderer Processes*):**
   Odpowiada za cały interfejs użytkownika, wizualny graf fabuły, edycję tekstu literackiego, walidację logiki gry oraz symulację rozgrywki. Działa w odizolowanej piaskownicy silnika Chromium — bez bezpośredniego dostępu do systemu plików ani zasobów systemu operacyjnego.
2. **Warstwę Systemową / Backend Lokalny (Proces Główny — *Main Process*):**
   Pojedynczy proces zarządzający cyklem życia aplikacji, oknami natywnymi, dostępem do lokalnego systemu plików, archiwizacją oraz wieloformatowym eksportem publikacji.
3. **Warstwę Izolacji i Mostu Komunikacyjnego (*Preload & Custom Protocol Bridge*):**
   Wąska, kontrolowana granica między procesami, przez którą przechodzą wszystkie wywołania systemowe (IPC) oraz strumienie zasobów multimedialnych (`asset://`).
4. **Warstwę Trwałości Danych (Lokalny System Plików):**
   Otwarte repozytorium plików projektu oparte na ustrukturyzowanych dokumentach `JSON`, plikach narracyjnych `Markdown` oraz katalogu zasobów graficznych (bez zamkniętej bazy danych).

```mermaid
flowchart TB
    subgraph Presentation["Warstwa Prezentacji i Edycji (Procesy Renderujące Chromium)"]
        StartWin["Okno Startowe (Launcher projektów)"]
        MainWin["Okno Główne IDE (Edytor grafu, tekstu i mechanik RPG)"]
    end

    subgraph Boundary["Granica Izolacji Procesów (Most Komunikacyjny)"]
        IPCBridge["Most Kontekstowy IPC (window.electronAPI)"]
        AssetStream["Strumień zasobów (Protokół asset://)"]
    end

    subgraph Backend["Warstwa Systemowa / Backend (Proces Główny Node.js)"]
        Lifecycle["Zarządzanie cyklem życia i oknami"]
        DomainBackend["Serwisy operacji plikowych, zasobów i eksportu"]
        OffscreenPDF["Ukryty proces renderujący druku (Generator PDF)"]
    end

    subgraph Storage["Warstwa Trwałości Danych (Dysk lokalny)"]
        ProjectRepo["Katalog Projektu (JSON + Markdown + Obrazy)"]
        AppConfig["Konfiguracja użytkownika (Ustawienia i historia)"]
        Publications["Gotowe publikacje i kopie (PDF, DOCX, ZIP)"]
    end

    StartWin & MainWin <-->|"Komunikaty asynchroniczne IPC"| IPCBridge
    IPCBridge <--> Lifecycle & DomainBackend

    MainWin -->|"Żądania odczytu multimediów"| AssetStream
    AssetStream --> DomainBackend

    DomainBackend --> OffscreenPDF
    OffscreenPDF --> Publications
    DomainBackend <--> ProjectRepo & AppConfig
    DomainBackend --> Publications
```

### Podział na procesy w czasie wykonania

W trakcie pracy systemu na maszynie użytkownika współbieżnie funkcjonują wyspecjalizowane procesy systemowe:
- **Proces Główny (`Main Process`):** nadzoruje aplikację od startu do zamknięcia i koordynuje pozostałe procesy.
- **Proces Okna Startowego (`StartWindow`):** lekki proces powitalny obsługujący tworzenie i wybór projektu; zamykany po załadowaniu właściwego środowiska pracy.
- **Proces Okna Głównego (`MainWindow`):** główny proces roboczy autora utrzymujący w pamięci model aktywnego projektu, graf fabularny oraz edytor tekstu.
- **Tymczasowy Proces Renderujący Druku (`Offscreen Print Window`):** powoływany w tle wyłącznie na czas składu typograficznego i rasteryzacji książki do formatu PDF, po czym natychmiast niszczony.

---

## 2. Architektura procesu renderującego — rozszerzony wzorzec MVVM (`MVVM + Services`) w Vue 3

Wnętrze procesu renderującego zostało zaprojektowane w ścisłym, trójwarstwowym układzie katalogów **`Model/` ↔ `ViewModel/` ↔ `Renderer/`**, realizującym **modularny wzorzec MVVM rozszerzony o warstwę usług (*Service-Oriented MVVM*)**, budowany jednolicie przez **Vite** z użyciem komponentów **Vue 3 SFC (`<script setup lang="ts">`)** oraz wbudowanego API reaktywności Vue (`ref`, `reactive`, `computed`).

### 2.1. Uzasadnienie architektury (`Model/` ↔ `ViewModel/` ↔ `Renderer/`)

1. **Jedno źródło prawdy w modelu domeny (`Project` jako *Aggregate Root*):**
   Cały stan otwartego projektu spoczywa w pojedynczej instancji klasy `Project` zarządzanej reaktywnie przez `useProjectViewModel` (bez pośrednich, zduplikowanych słowników danych). Również ładunek zapisu na dysk generowany jest bezpośrednio z agregatu metodą `project.toSavePayload(files)` po odpakowaniu obiektów `Proxy` przez `toRaw()`.
2. **Ochrona przed antywzorcem *Bloated ViewModel* (wydzielenie warstwy `Services/`):**
   Warstwa `ViewModel/` odpowiada wyłącznie za reaktywny stan sesji, selekcję, filtry i komendy UI, natomiast złożone algorytmy domenowe (diagnostyka grafu, numeracja paragrafów, transkluzja opisów, synchronizacja bloków walki, trwałość `ProjectPersistenceService`) wydzielono do bezstanowej warstwy `Services/`.
3. **Deklaratywna warstwa widoku w czystym katalogu `Renderer/` (Vue 3 SFC):**
   Punkty wejścia `Renderer/StartWindow.html` i `Renderer/MainWindow.html` ładują modularne drzewo komponentów `.vue` (`StartApp.vue`, `MainApp.vue`, `TopBar.vue`, `LeftDrawer.vue`, `CenterWorkspace.vue`, `RightInspectorSidebar.vue` oraz odseparowane komponenty poszczególnych modali).
4. **Izolacja imperatywnych silników czasu rzeczywistego (`Modules/` za wzorcem Fasady):**
   Podsystemy wymagające bezpośredniej kontroli nad płótnem i drzewem DOM — interaktywny graf **Cytoscape.js + Web Components**, edytor tekstu **TipTap (ProseMirror)** oraz procesor obrazu **HTML5 Canvas 2D** — są odseparowane w `Modules/` poza głęboką reaktywnością Proxy Vue, gwarantując płynność 60 FPS.

---

### 2.2. Diagram architektury rozszerzonego MVVM w systemie

```mermaid
flowchart TB
    subgraph RendererLayer["1. Warstwa Widoku — Czysty katalog Renderer/ (Vue 3 SFC + Tailwind CSS + Vite)"]
        Entries["Punkty wejścia HTML i TS (StartWindow.html, MainWindow.html, entries/*)"]
        StartSFC["Komponenty Launchera (StartApp.vue, CreateProjectModal.vue, RecentProjectsList.vue)"]
        MainSFC["Komponenty Głównego IDE (MainApp.vue, TopBar.vue, LeftDrawer.vue, CenterWorkspace.vue, RightInspectorSidebar.vue)"]
        ModalSFC["Modularne Komponenty Modali (ModalsHost.vue: NpcFolio, HeroFolio, Export, Playtest, Assets...)"]
        Composables["Reaktywne composables i bootstrap (Renderer/composables/*)"]

        Entries --> StartSFC & MainSFC
        MainSFC --> ModalSFC
        MainSFC --> Composables
    end

    subgraph FeatureModules["2. Autonomiczne Moduły Wykonawcze — wzorzec Fasady (Modules/*)"]
        GraphEngine["Modules/Graph (Cytoscape.js + Web Components węzłów)"]
        EditorEngine["Modules/Editor (TipTap WYSIWYG Markdown + rozszerzenia)"]
        ImageEngine["Modules/ImageEditor (Procesor graficzny Canvas 2D)"]
    end

    subgraph ViewModelLayer["3. Warstwa ViewModel — Pośrednik reaktywny (ViewModel/*)"]
        ReactiveVMs["Reaktywne ViewModele Vue (useProjectViewModel, useWorkspaceViewModel, useStartWindowViewModel, useI18nViewModel)"]
        VMManagers["Menedżery stanu (WorkspaceLayoutState, SelectionHistoryManager, EntityFilterManager, ChoiceGraphManager, EntityFactory, FileManagerState)"]
        ReactiveVMs -->|"Kompozycja menedżerów"| VMManagers
    end

    subgraph ServicesLayer["4. Warstwa Usług Domenowych Renderera (Services/*)"]
        PersistSvc["ProjectPersistenceService i ProjectManager (Bezpieczny zapis toRaw -> IPC)"]
        GraphSvc["GraphValidationService i ParagraphNumberingService"]
        CombatSvc["CombatSyncService i CombatMarkdownService"]
        MarkdownSvc["DescriptionTransclusionService i EntityLinkUpdateService"]
    end

    subgraph ModelLayer["5. Warstwa Modelu — Bogaty Model Dziedziny (Model/*)"]
        AggregateRoot["Project (Aggregate Root — korzeń agregatu + toSavePayload)"]
        Entities["Encje domenowe (Scene, Paragraph, Choice, Condition, Combat, NPC, PlayerCharacter, Item, Location, Stat, Skill, Parameter, Feature, Tag)"]
        AggregateRoot -->|"Agreguje encje"| Entities
    end

    IPC["Most IPC (window.electronAPI)"]

    %% Powiązania międzywarstwowe
    StartSFC & MainSFC & ModalSFC & Composables <-->|"Reaktywny odczyt i komendy"| ReactiveVMs
    MainSFC & Composables <-->|"Montowanie płócien DOM"| FeatureModules

    FeatureModules -->|"Operacje na encjach"| ModelLayer
    FeatureModules -->|"Synchronizacja linków i stylów"| ServicesLayer

    ReactiveVMs -->|"Modyfikacja i odczyt agregatu"| ModelLayer
    ReactiveVMs -->|"Delegacja algorytmów i trwałości"| ServicesLayer
    ServicesLayer -->|"Analiza i serializacja"| ModelLayer
    PersistSvc <-->|"Czyste obiekty POJO"| IPC
```

---

### 2.3. Charakterystyka poszczególnych warstw procesu renderującego

1. **Warstwa Modelu (`Model/*.ts` — *Rich Domain Model*, eksportowana przez `Model/index.ts`):**
   - Czyste, silnie typowane klasy TypeScript całkowicie odcięte od DOM, Vue oraz Electrona.
   - Klasa `Project` pełni rolę **korzenia agregatu (*Aggregate Root*)** skupiającego wszystkie kolekcje encji i udostępniającego metodę `toSavePayload(files)` do bezpośredniego budowania struktury zapisu projektu. Szczegółową specyfikację modelu zawiera dokument [DATA_MODEL_AND_DISK_STORAGE.md](DATA_MODEL_AND_DISK_STORAGE.md).

2. **Warstwa ViewModel (`ViewModel/*.ts`, eksportowana przez `ViewModel/index.ts`):**
   - Położona ściśle pomiędzy `Model/` a `Renderer/`, oparta na wbudowanym API reaktywności Vue 3:
     - `useProjectViewModel.ts` — utrzymuje pojedyncze źródło prawdy wokół instancji `Project`, ścieżki projektu, flag `isDirty` / `isSaving` oraz reaktywnych właściwości `computed` dla wszystkich kolekcji encji.
     - `useWorkspaceViewModel.ts` oraz `MainWindowViewModel.ts` (`ViewModel/mainWindow/*`) — koordynują stan układu okna (`WorkspaceLayoutState`), selekcję z historią *breadcrumbs* (`SelectionHistoryManager`), filtrowanie fasetowe (`EntityFilterManager`), operacje krawędzi (`ChoiceGraphManager`), fabrykę encji (`EntityFactory`) oraz bufor otwartych zakładek `FileManagerState` (`filesCache`).
     - `useStartWindowViewModel.ts` — obsługuje logikę ekranu powitalnego, ostatnich projektów i kreatora projektu.
     - `useI18nViewModel.ts` — zapewnia reaktywne tłumaczenia `t(...)` automatycznie odświeżające komponenty Vue po zmianie języka (`pl`, `en`, `de`).
     - Wyspecjalizowane ViewModele obszarowe: `useProjectActionsViewModel.ts` (akcje zapisu/otwierania/zamykania projektu i stan `dirty`), `useDrawerViewModel.ts`, `useInspectorViewModel.ts`, `useGraphBridgeViewModel.ts`, `useModalCoordinator.ts`, `useContextMenuViewModel.ts`, `useQuickSearchViewModel.ts` oraz `useValidationModalViewModel.ts`.

3. **Warstwa Usług (`Services/*.ts`, eksportowana przez `Services/index.ts`):**
   - Przekrojowe, bezstanowe serwisy aplikacyjne i algorytmiczne:
     - `project/`: `ProjectManager` (singleton aktywnego projektu), `ProjectPersistenceService` (odczyt i zapis projektu z użyciem `toRaw()` chroniącego przed `DataCloneError` na granicy IPC), `AutoSaveService` (okresowy zapis zmian w tle).
     - `graph/`: `GraphValidationService` (diagnostyka 14 reguł topologicznych i semantycznych), `ParagraphNumberingService` (numeracja sekwencyjna i losowe przetasowanie z ochroną zablokowanych numerów).
     - `combat/` i `markdown/`: `CombatMarkdownService`, `CombatSyncService`, `DescriptionTransclusionService`, `EntityLinkUpdateService`.
     - `character/`, `playtest/`, `search/`, `assets/`, `export/`: `FormulaEvaluatorService`, `TemplateMergerService`, `NpcAvatarsCatalog`, `PlaytestEngineService`, `QuickSearchService` / `QuickSearchIndexer`, `AssetHelperService`, `GamebookCompilerService`, `ExportStyleService`, `ItemExportService` oraz `RulesExportService`.

4. **Warstwa Widoku (`Renderer/` — Vue 3 SFC + Vite):**
   - Szablony wejściowe `Renderer/StartWindow.html` i `Renderer/MainWindow.html` montowane przez `Renderer/entries/{startWindow,mainWindow}.ts` i budowane do `dist/Renderer/`, arkusz stylów `Renderer/styles/main.css` kompilowany przez `@tailwindcss/cli` do `main.generated.css`, drzewo komponentów `.vue` w `Renderer/components/` (`start/`, `layout/`, `drawer/`, `canvas/`, `inspector/`, `modals/`, `assets/`, `common/`) oraz współdzielone composables w `Renderer/composables/` (`useGlobalHotkeys.ts`, `usePanelResizer.ts`, `useWorkspaceBootstrap.ts`, `useEditorModalsState.ts`).

5. **Autonomiczne Moduły Wykonawcze (`Modules/*`):**
   - `Modules/Graph/` — dwuwarstwowy silnik wizualizacji fabuły: warstwa tła **Cytoscape.js** (`core/StoryGraph.ts` i kontrolery krawędzi, zaznaczenia, panoramowania LMB/RMB i viewportu oraz krzywe Beziera z zapobieganiem przecięciom w `styles/StoryGraphStyles.ts`) połączona z warstwą nakładek DOM **Web Components** (`nodes/ParagraphNode.ts` `<paragraph-node>` oraz `nodes/SceneNode.ts` `<scene-node>`).
   - `Modules/Editor/` — edytor **TipTap** (`core/MarkdownEditor.ts`) z autorskimi rozszerzeniami, synchronizacją wzmianek (`services/EntitySyncService.ts`), walidacją stylów użytkownika (`styles/`) i katalogiem czcionek (`fonts/`). Szczegółowy opis rozszerzeń znajduje się w [EDITOR_EXTENSIONS.md](EDITOR_EXTENSIONS.md).
   - `Modules/ImageEditor/` — bezstanowy procesor graficzny `ImageProcessor.ts` operujący na HTML5 Canvas 2D (kadrowanie, skalowanie, obroty, odbicia i filtry barwne).

---

## 3. Architektura procesu głównego (Backendu) i warstwy trwałości

### 3.1. Trójwarstwowa budowa procesu głównego (`main.js` oraz `main/`)

Po stronie środowiska Node.js zastosowano klasyczną **architekturę warstwową**, oddzielającą mechanizmy transportowe Electrona od właściwej logiki operacji dyskowych:

```mermaid
flowchart TB
    Entry["Punkt startowy (main.js) — Inicjalizacja aplikacji, asset://, i18n i IPC"]
    WinMgr["Menedżer okien (main/windowManager.js) — StartWindow, MainWindow i kontrola zamknięcia"]

    subgraph RouterLayer["1. Warstwa Routerów IPC (main/ipc/)"]
        Aggregator["index.js (registerAllIpc)"]
        Routers["appIpc | projectIpc | recentProjectsIpc | entityIpc | markdownIpc | assetIpc | exportIpc"]
        Aggregator --> Routers
    end

    subgraph ServiceLayer["2. Warstwa Bezstanowych Serwisów Domenowych (main/services/)"]
        ProjSvc["ProjectService (Fasada nad main/services/project/* — tworzenie, odczyt, zapis, ZIP)"]
        EntSvc["EntityService (Tworzenie folderów encji, zapis element.json i meta.json)"]
        MdSvc["MarkdownService (Bezpieczny odczyt i zapis plików narracyjnych .md)"]
        AssetSvc["AssetService i AssetProtocolService (Zarządzanie grafikami i serwer asset://)"]
        ExpSvc["ExportService (Fasada nad main/services/export/* — PDF, DOCX, ZIP)"]
        RecentSvc["RecentProjectsService (Historia ostatnich projektów w userData)"]
    end

    subgraph InfraLayer["3. Warstwa Bezpieczeństwa i Infrastruktury Plikowej (Utils/)"]
        FsSec["Utils/fs/fsSecurity.js (Ochrona Path Traversal i zapisy atomowe)"]
        PathSan["Utils/fs/pathSanitizerCjs.js (Generowanie bezpiecznych slugów bez kolizji)"]
        I18nBackend["Utils/i18n/i18n.js (Backend tłumaczeń i18next)"]
    end

    Entry --> WinMgr & Aggregator & AssetSvc & I18nBackend
    Routers -->|"Delegacja wywołań"| ProjSvc & EntSvc & MdSvc & AssetSvc & ExpSvc & RecentSvc
    Routers --> WinMgr & I18nBackend
    ProjSvc & EntSvc & MdSvc & AssetSvc & ExpSvc --> FsSec
    EntSvc --> PathSan
```

1. **Warstwa cyklu życia i okien (`main.js`, `main/windowManager.js`):**
   Rejestruje schemat `asset://` przed gotowością aplikacji, uruchamia tłumaczenia i routery IPC, tworzy okna `BrowserWindow` z wymuszoną izolacją kontekstu oraz nadzoruje bezpieczne zamykanie okien.
2. **Warstwa routerów IPC (`main/ipc/`):**
   Cienka warstwa adaptacyjna obsługująca natywne okna dialogowe wyboru folderu/pliku (`dialog.showOpenDialog`, `dialog.showSaveDialog`) i przekazująca zwalidowane parametry do serwisów.
3. **Warstwa serwisów (`main/services/`) i infrastruktury bezpieczeństwa (`Utils/fs/`):**
   Czyste moduły Node.js niezwiązane z obiektami zdarzeń IPC, co pozwala na ich bezpośrednie testowanie jednostkowe. Wszystkie operacje dyskowe przechodzą przez centralny moduł `fsSecurity.js`.

---

### 3.2. Warstwa składowania projektu na dysku

Projekt gry paragrafowej zapisywany jest jako otwarte, hierarchiczne repozytorium plików `JSON` (`project.json`, indeksy `meta.json` oraz rekordy encji `element.json`), towarzyszących dokumentów narracyjnych `Markdown` (`Description_*.md`) oraz katalogu multimediów `Assets/Images/`, co zapewnia brak uzależnienia od binarnych formatów (*zero vendor lock-in*) i czytelne różnice w systemie Git. Pełny schemat plików i przepływ serializacji opisano w dokumencie [DATA_MODEL_AND_DISK_STORAGE.md](DATA_MODEL_AND_DISK_STORAGE.md).

---

## 4. Komunikacja międzyprocesowa (IPC)

Ze względu na separację pamięci i uprawnień pomiędzy procesem głównym Node.js a procesami renderującymi Chromium (`contextIsolation: true`, `nodeIntegration: false`), żadna warstwa UI nie może samodzielnie wykonywać operacji wejścia/wyjścia. Współpraca pomiędzy równolegle działającymi procesami systemu realizowana jest za pomocą **czterech wyspecjalizowanych mechanizmów komunikacji międzyprocesowej (IPC)**.

### 4.1. Most kontekstowy (`preload.js` — `contextBridge`)

Skrypt `preload.js` stanowi jedyny kontrolowany pomost na granicy procesów. Za pomocą mechanizmu `contextBridge.exposeInMainWorld('electronAPI', { ... })` udostępnia on procesowi renderującemu ściśle zdefiniowany kontrakt metod (opisany interfejsami TypeScript w `types/global.d.ts` oraz `types/ipc.d.ts`).

- Surowy obiekt `ipcRenderer` pozostaje całkowicie ukryty przed kodem okna — proces renderujący nie ma możliwości wysyłania ani podsłuchiwania dowolnych kanałów systemowych.
- Dodatkowo `preload.js` udostępnia synchroniczną metodę pomocniczą `getPathForFile(file)`, która wewnątrz izolowanego kontekstu korzysta z `electron.webUtils.getPathForFile(file)` do bezpiecznego odczytania ścieżki pliku przeciągniętego metodą *Drag & Drop* z eksploratora systemowego, bez ujawniania API Node.js.

---

### 4.2. Mechanizm 1: Asynchroniczne wywołania Żądanie–Odpowiedź (`invoke` ↔ `handle`)

Podstawowy wzorzec komunikacji obejmujący 28 kanałów żądanie–odpowiedź (uzupełnionych o 1 kanał powiadomień `Main ⇒ Renderer` oraz 1 metodę pomocniczą `webUtils.getPathForFile` — łącznie 30 metod w kontrakcie `window.electronAPI`). Proces renderujący wywołuje metodę z `window.electronAPI`, która pod spodem wysyła nieblokujące żądanie `ipcRenderer.invoke(kanał, dane)` zwracające obiekt `Promise`. Dane przekraczające granicę procesów są bezpiecznie kopiowane algorytmem **Structured Clone**, a wynik z `ipcMain.handle(...)` wraca asynchronicznie do wywołującego serwisu.

```mermaid
sequenceDiagram
    autonumber
    actor Autor as Autor
    participant UI as ProjectPersistenceService / AutoSave (Renderer)
    participant Bridge as preload.js (Context Bridge)
    participant Router as projectIpc.js (Main Process)
    participant Service as ProjectService / ProjectDiskWriter (Main Process)
    participant Security as fsSecurity.js (Main Process)
    participant Disk as System Plików

    Autor->>UI: Zapis projektu (Ctrl+S lub wyzwalacz AutoSave)
    UI->>UI: Serializacja agregatu (toRaw + project.toSavePayload(files))
    UI->>Bridge: window.electronAPI.saveFullProject(projectPath, data)
    Bridge->>Router: ipcRenderer.invoke('save-full-project', { projectPath, data })
    Router->>Service: saveFullProject(projectPath, data)
    Service->>Security: resolveProjectDir() + isPathInsideBase()
    alt Katalog projektu nie istnieje lub ścieżka jest nieprawidłowa
        Security-->>Service: null
        Service-->>Router: { success: false, error: 'Project folder not found.' }
    else Katalog projektu prawidłowy (ścieżki poza katalogiem są pomijane przez isPathInsideBase)
        Service->>Security: atomicWriteJsonSync() / atomicWriteStringSync()
        Security->>Disk: Zapis do pliku tymczasowego (*.tmp)
        Security->>Disk: Atomowa podmiana fs.renameSync(*.tmp -> plik docelowy)
        Disk-->>Security: Potwierdzenie zapisu
        Service-->>Router: { success: true, path }
    end
    Router-->>Bridge: Rozwiązanie Promise (Structured Clone)
    Bridge-->>UI: Wynik operacji (SaveFullProjectResult)
    UI->>Autor: Oznaczenie projektu jako zapisanego i komunikat Toast
```

---

### 4.3. Mechanizm 2: Powiadomienia jednokierunkowe `Main ⇒ Renderer` i uzgadnianie zamknięcia okna

W sytuacjach inicjowanych przez system operacyjny — takich jak kliknięcie systemowego przycisku zamknięcia okna `[X]` lub skrót `Alt+F4` — to proces główny musi zainicjować kontakt z procesem renderującym, ponieważ tylko `Renderer` posiada wiedzę o niezapisanych zmianach w edytorze:

1. `windowManager.js` przechwytuje zdarzenie `close` okna głównego. Gdy flaga `mainWindow.forceClose` nie jest aktywna, anuluje zamknięcie (`e.preventDefault()`) i wysyła komunikat *push* `mainWindow.webContents.send('app-close-requested')`.
2. Proces renderujący odbiera sygnał w `useWorkspaceBootstrap.ts` poprzez subskrypcję `window.electronAPI.onAppCloseRequested(callback)` i weryfikuje stan zmian w `useProjectActionsViewModel` (`isProjectDirty`).
3. Jeśli istnieją niezapisane zmiany, wyświetla okno decyzyjne (*Zapisz i wyjdź*, *Odrzuć zmiany*, *Anuluj*). Po ewentualnym zapisie (lub gdy zmian nie było) proces renderujący odsyła żądanie `window.electronAPI.forceCloseApp()`.
4. Handler `force-close-app` w `appIpc.js` ustawia `win.forceClose = true` i ponawia `win.close()`, bezpiecznie kończąc pracę okna.

```mermaid
sequenceDiagram
    autonumber
    actor User as Użytkownik
    participant OS as System Operacyjny
    participant Win as MainWindow (Main Process)
    participant AppIPC as appIpc.js (Main Process)
    participant ProjIPC as projectIpc.js (Main Process)
    participant Bridge as preload.js
    participant UI as useWorkspaceBootstrap.ts (Renderer)

    User->>OS: Zamknięcie okna [X] / Alt+F4
    OS->>Win: Zdarzenie 'close' (forceClose == undefined)
    Win->>Win: e.preventDefault() — blokada zamknięcia
    Win--)Bridge: webContents.send('app-close-requested')
    Bridge--)UI: Wywołanie subskrybenta onAppCloseRequested()
    UI->>UI: Weryfikacja flagi niezapisanych zmian (isProjectDirty)
    alt Istnieją niezapisane zmiany
        UI->>User: Modal potwierdzenia (Zapisz / Odrzuć / Anuluj)
        opt Wybrano "Zapisz i wyjdź"
            UI->>Bridge: saveFullProjectAction() -> saveFullProject(...)
            Bridge->>ProjIPC: invoke('save-full-project', ...)
            ProjIPC-->>Bridge: { success: true }
            Bridge-->>UI: { success: true }
        end
    end
    opt Potwierdzono wyjście lub brak niezapisanych zmian
        UI->>Bridge: window.electronAPI.forceCloseApp()
        Bridge->>AppIPC: ipcRenderer.invoke('force-close-app')
        AppIPC->>Win: win.forceClose = true; win.close()
        Win->>OS: Zamknięcie okna i zwolnienie procesu
    end
```

W identyczny, bezpieczny sposób koordynowane jest przełączanie procesów okien przy otwarciu projektu (`load-main-window` tworzy `MainWindow` i zamyka `StartWindow`) oraz przy powrocie do ekranu startowego (`load-start-window`).

---

### 4.4. Mechanizm 3: Strumieniowy protokół zasobów `asset://`

Przesyłanie plików graficznych w postaci zakodowanych ciągów Base64 przez kanały JSON IPC powodowałoby nadmierne zużycie pamięci RAM i opóźnienia serializacji, natomiast bezpośredni dostęp `file://` w przeglądarce jest zablokowany ze względów bezpieczeństwa.

System rozwiązuje to poprzez rejestrację własnego, uprzywilejowanego protokołu międzyprocesowego **`asset://`** w `AssetProtocolService.js`:
- Przed startem aplikacji schemat `asset` otrzymuje uprawnienia strumieniowe oraz wsparcie `fetch` (`registerAssetScheme()`).
- Elementy `<img>` w edytorze, awatary postaci oraz płótno edytora graficznego odwołują się bezpośrednio do adresów `asset://project/Assets/Images/<plik>`.
- Proces główny przechwytuje te żądania w `protocol.handle('asset', ...)`, weryfikuje ścieżkę funkcją `isPathInsideBase()` względem katalogu otwartego projektu (zwracając `403 Forbidden` przy próbie wyjścia poza projekt) i strumieniuje plik z dysku przez `net.fetch` z nagłówkiem `Cache-Control: no-cache, must-revalidate`, zapewniając natychmiastowe odświeżenie grafiki po jej edycji.

---

### 4.5. Mechanizm 4: Trójprocesowy potok eksportu publikacji PDF

Podczas eksportu gry paragrafowej do gotowego do druku pliku PDF współpracują ze sobą trzy procesy:
1. **Proces Renderujący (`MainWindow`):** Kompilator `GamebookCompilerService.ts` (`Services/export/`) porządkuje paragrafy (opcjonalnie przetasowując ich numerację i przeliczając odwołania w wyborach), rozwija transkluzje i buduje kompletny dokument HTML z arkuszem stylów druku `@page` (A4/B5/A5), po czym przekazuje go wywołaniem `exportProjectPdf`.
2. **Proces Główny (`ExportService.js`):** Po wskazaniu ścieżki docelowej przez użytkownika w natywnym oknie zapisu powołuje odizolowany, niewidoczny proces `BrowserWindow` (`show: false`).
3. **Ukryty Proces Renderujący (`printWin`):** Renderuje przekazany dokument HTML wraz z czcionkami i wykonuje natywną rasteryzację wektorową `webContents.printToPDF(...)`. Zwrócony bufor binarny jest zapisywany przez proces główny na dysku, a proces pomocniczy zostaje natychmiast zniszczony w bloku `finally`.

---

### 4.6. Zestawienie wszystkich kanałów IPC systemu

#### Cykl życia aplikacji, okna i lokalizacja (`appIpc.js`, `windowManager.js`)

| Metoda `window.electronAPI` | Kanał IPC | Kierunek | Przeznaczenie |
| :--- | :--- | :--- | :--- |
| `getTranslations()` | `get-translations` | Renderer ⇒ Main | Pobranie słownika tłumaczeń z backendu `i18next` |
| `getLocale()` | `get-locale` | Renderer ⇒ Main | Odczyt aktywnego kodu języka (`pl`, `en`, `de`) |
| `setLocale(locale)` | `set-locale` | Renderer ⇒ Main | Zmiana języka i trwały zapis w `userData/settings.json` |
| `getSystemUsername()` | `get-system-username` | Renderer ⇒ Main | Odczyt nazwy użytkownika systemu operacyjnego (`os.userInfo()`) |
| `closeApp()` | `close-app` | Renderer ⇒ Main | Standardowa prośba o zamknięcie aktywnego okna |
| `forceCloseApp()` | `force-close-app` | Renderer ⇒ Main | Wymuszone zamknięcie okna po weryfikacji stanu zapisu |
| `onAppCloseRequested(cb)` | `app-close-requested` | **Main ⇒ Renderer** | Sygnał przechwycenia zamknięcia okna głównego |
| `loadMainWindow()` | `load-main-window` | Renderer ⇒ Main | Utworzenie `MainWindow` i zamknięcie `StartWindow` |
| `loadStartWindow()` | `load-start-window` | Renderer ⇒ Main | Utworzenie `StartWindow` i zamknięcie `MainWindow` |

#### Zarządzanie projektami i historią (`projectIpc.js`, `recentProjectsIpc.js`)

| Metoda `window.electronAPI` | Kanał IPC | Kierunek | Przeznaczenie |
| :--- | :--- | :--- | :--- |
| `chooseFolder()` | `choose-folder` | Renderer ⇒ Main | Natywne okno wyboru lub utworzenia folderu na dysku |
| `getCurrentProject()` | `get-current-project` | Renderer ⇒ Main | Pobranie ścieżki katalogu aktualnie otwartego projektu |
| `createProject(details)` | `create-project` | Renderer ⇒ Main | Utworzenie struktury katalogów nowego projektu i plików indeksów |
| `openProject(path?)` | `open-project` | Renderer ⇒ Main | Wczytanie i walidacja pełnej struktury projektu z dysku |
| `saveProject(path, data)` | `save-project` | Renderer ⇒ Main | Atomowy zapis pliku manifestu `project.json` |
| `saveFullProject(path, data)` | `save-full-project` | Renderer ⇒ Main | Kompleksowy, transakcyjny zapis wszystkich encji i plików projektu |
| `restoreProjectZip(payload)` | `restore-project-zip` | Renderer ⇒ Main | Przywrócenie projektu z archiwum kopii zapasowej `.zip` |
| `getRecentProjects()` | `get-recent-projects` | Renderer ⇒ Main | Odczyt listy ostatnio otwieranych projektów z `userData` |

#### Encje domenowe i pliki Markdown (`entityIpc.js`, `markdownIpc.js`)

| Metoda `window.electronAPI` | Kanał IPC | Kierunek | Przeznaczenie |
| :--- | :--- | :--- | :--- |
| `createEntity(options)` | `create-entity` | Renderer ⇒ Main | Utworzenie katalogu encji, przypisanie ścieżki opisu `.md`, zapis `element.json` i wpisu w `meta.json` |
| `saveEntity(path, cat, dir, data)` | `save-entity` | Renderer ⇒ Main | Atomowa aktualizacja pliku `element.json` pojedynczej encji |
| `readMarkdownFile(path, relPath)` | `read-markdown-file` | Renderer ⇒ Main | Bezpieczny odczyt treści pliku narracyjnego `.md` |
| `saveMarkdownFile(path, relPath, md)` | `save-markdown-file` | Renderer ⇒ Main | Atomowy zapis treści literackiej `.md` wewnątrz projektu |

#### Zasoby multimedialne i eksport publikacji (`assetIpc.js`, `exportIpc.js`)

| Metoda `window.electronAPI` | Kanał IPC | Kierunek | Przeznaczenie |
| :--- | :--- | :--- | :--- |
| `importImage(projectPath, prefix)` | `asset-import-image` | Renderer ⇒ Main | Wybór pliku graficznego w oknie systemowym i kopia do `Assets/Images/` |
| `importImageFile(path, file, pfx)` | `asset-import-file` | Renderer ⇒ Main | Bezpośredni import obrazu ze ścieżki (m.in. obsługa *Drag & Drop*) |
| `listImages(projectPath)` | `asset-list-images` | Renderer ⇒ Main | Pobranie listy grafik projektu wraz z metadanymi i adresami `asset://` |
| `saveEditedImage(payload)` | `asset-save-edited-image` | Renderer ⇒ Main | Zapis przetworzonego w Canvas 2D obrazu (jako kopia lub nadpisanie) |
| `deleteAsset(relPath, projectPath)` | `asset-delete` | Renderer ⇒ Main | Usunięcie pliku zasobu z katalogu projektu |
| `renameAsset(oldRel, newName, path)` | `asset-rename` | Renderer ⇒ Main | Zmiana nazwy pliku graficznego z zachowaniem walidacji znaków |
| `openAssetInFolder(relPath, path)` | `asset-open-folder` | Renderer ⇒ Main | Wskazanie pliku zasobu w natywnym eksploratorze systemu operacyjnego |
| `exportProjectZip(payload)` | `export-project-zip` | Renderer ⇒ Main | Kompresja projektu do archiwum kopii zapasowej `.zip` |
| `exportProjectDocx(payload)` | `export-project-docx` | Renderer ⇒ Main | Wygenerowanie sformatowanego dokumentu Microsoft Word (`.docx`) |
| `exportProjectPdf(payload)` | `export-project-pdf` | Renderer ⇒ Main | Złożenie i wygenerowanie pliku `.pdf` za pomocą ukrytego procesu druku |

---

## 5. Bezpieczeństwo granic procesów i integralność danych

Architektura systemu chroni dane użytkownika oraz system operacyjny na czterech uzupełniających się poziomach (*Defense in Depth*):

1. **Izolacja kontekstów wykonawczych (`contextIsolation: true`, `nodeIntegration: false`):**
   Kod wykonywany w procesie renderującym (w tym parsowane treści Markdown i zewnętrzne biblioteki wizualne) jest odcięty od API Node.js i powłoki systemowej.
2. **Ochrona przed *Path Traversal* (`Utils/fs/fsSecurity.js`):**
   Żaden serwis procesu głównego ani handler protokołu `asset://` nie ufa ścieżkom przekazanym z procesu renderującego. Każda ścieżka względna jest rozwiązywana względem katalogu projektu (`resolveProjectDir`) i weryfikowana funkcją `isPathInsideBase(basePath, targetPath)` (z uwzględnieniem specyfiki wielkości liter ścieżek Windows). Próba odwołania poza obręb projektu (np. `..\..\Windows\System32`) jest natychmiast blokowana.
3. **Sanityzacja nazw, znaczników HTML i własnych stylów CSS:**
   Nazwy katalogów i plików są normalizowane przez `pathSanitizerCjs.js` (w procesie głównym) oraz `pathSanitizer.ts` (w Rendererze — usuwanie znaków niebezpiecznych i diakrytyków z obsługą kolizji nazw), dane tekstowe w szablonach DOM są filtrowane przez `escapeHtml()`, a identyfikatory stylów użytkownika w edytorze tekstu podlegają walidacji w `styleSanitizer.ts`.
4. **Transakcyjny, atomowy zapis plików (`atomicWriteStringSync`, `atomicWriteJsonSync`):**
   Zapisy i aktualizacje plików `JSON` oraz `Markdown` (m.in. `saveProject`, `saveFullProject`, `EntityService`, `MarkdownService`, `RecentProjectsService`, `i18n.js`) przebiegają dwuetapowo: pełna zawartość jest najpierw zapisywana do unikalnego pliku tymczasowego obok oryginału (`<nazwa>.<timestamp>.<id>.tmp`), a następnie wykonywana jest atomowa operacja systemowa `fs.renameSync(tempPath, targetPath)`. Eliminuje to ryzyko uszkodzenia lub wyzerowania plików projektu w przypadku awarii zasilania lub niespodziewanego przerwania procesu w trakcie zapisu.
