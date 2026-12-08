# Model danych i struktura zapisu projektu na dysku — Nidavellir

Dokument przedstawia architekturę domenowego modelu danych systemu **Nidavellir — Silnik Gier Paragrafowych** oraz fizyczną organizację plików projektu na dysku, mechanizmy serializacji, przepływ zapisu i odczytu, a także zabezpieczenia integralności danych.

---

## 1. Model danych (warstwa `Model/`)

System wykorzystuje bogaty, obiektowy model dziedziny w TypeScript, w którym centralną rolę pełni klasa **`Project`** jako pełnoprawny **korzeń agregatu (*Aggregate Root*)** (`Model/Project.ts`). Stanowi ona jedyne źródło prawdy (*Single Source of Truth*) dla całego otwartego projektu:
* **Enkapsulacja kolekcji**: gettery kolekcji w `Project` zwracają płytkie kopie tablic, uniemożliwiając mutacje (`.push()`, `.splice()`) z pominięciem metod agregatu.
* **Niezmienniki i kaskady wewnątrz agregatu**: `Project` gwarantuje unikalność i nieusuwalność węzła `START` (`ensureStartParagraph()`), kaskadowo czyści powiązania przy usuwaniu encji (`removeParagraph`, `removeCharacter`, `removeLocation`, `removeItem`, `removeTag`, `removeCharacterClass`, `removeGlobalStat/...` — pozostawiając warunki fabularne do jawnej diagnostyki w walidatorze grafu), propaguje zmiany nazw przez `renameTag`, `renameItem` i `renameGlobalRule`, a także synchronizuje zmiany schematu globalnych reguł RPG z kartami postaci przez `syncGlobalRuleSchema()`.
* **Spójność instancji i treści Markdown**: `ProjectManager`, `useProjectViewModel` (przez subskrypcję `ProjectManager.subscribe()`) oraz `MainWindowViewModel.project` współdzielą ten sam obiekt `Project`, a edycja w buforze zakładek (`useWorkspaceViewModel.setFileContent`) natychmiast aktualizuje `Description.text` w modelu przez `project.syncMarkdownByFilePath()`.

### 1.1. Diagram relacji encji domenowych

```mermaid
classDiagram
    class Project {
        +string id
        +string name
        +string author
        +string version
        +Description description
        +ICustomTextStyle[] customStyles
        +IFontDefinition[] customFonts
    }

    class Scene {
        +string id
        +string name
        +string initialParagraphId
        +Point position
        +number width
        +number height
        +string color
        +boolean isMovementLocked
    }

    class Paragraph {
        +string id
        +string title
        +number number
        +number randomizedNumber
        +boolean isNumberLocked
        +Point position
        +boolean isStart
        +boolean isEnd
        +boolean hasCombat
        +IParagraphItemAction[] itemActions
    }

    class Choice {
        +string id
        +string name
        +string fromParagraphId
        +string toParagraphId
        +ChoiceModifier[] costs
        +ChoiceModifier[] rewards
        +ChoiceDiceCheck diceCheck
        +boolean isCombatOutcome
    }

    class Condition {
        <<abstract>>
        +string id
        +string name
        +ConditionType type
        +getSummary() string
    }

    class Combat {
        +string id
        +string name
        +ICombatOpponent[] combatOpponents
        +ICombatOutcome[] outcomes
        +string[] visibleStatIds
    }

    class Description {
        +string text
        +string summary
        +string filePath
    }

    class BaseCharacter {
        <<abstract>>
        +string id
        +string name
        +string avatar
        +CustomAttribute[] customAttributes
    }

    class NPC

    class NPC_Template

    class PlayerCharacter {
        +Inventory[] inventories
        +CharacterClass characterClass
    }

    class Inventory {
        +string id
        +string name
        +number capacity
    }

    class CharacterClass {
        +string id
        +string name
    }

    class Item {
        +string id
        +string name
        +IItemModifier[] modifiers
        +IItemInventoryConfig inventoryConfig
    }

    class Location {
        +string id
        +string name
    }

    class Tag {
        +string id
        +string name
        +string color
    }

    class Rules["Reguły RPG: Stat / Skill / Parameter / Feature"]

    Project "1" *-- "*" Scene : scenes
    Project "1" *-- "*" Paragraph : paragraphs
    Project "1" *-- "*" Location : locations
    Project "1" *-- "*" NPC : characters
    Project "1" *-- "*" NPC_Template : templates
    Project "1" *-- "*" CharacterClass : characterClasses
    Project "1" *-- "*" Item : items
    Project "1" *-- "*" Tag : tagList
    Project "1" *-- "*" PlayerCharacter : playerCharacters
    Project "1" *-- "*" Rules : globalStats / Skills / Parameters / Features

    Scene "1" o-- "*" Paragraph : grupuje przestrzennie
    Paragraph "1" *-- "1" Description : content
    Paragraph "1" *-- "*" Choice : choices
    Paragraph "1" *-- "0..1" Combat : combat
    Choice "1" *-- "0..1" Condition : condition
    BaseCharacter <|-- NPC
    BaseCharacter <|-- NPC_Template
    BaseCharacter <|-- PlayerCharacter
    PlayerCharacter "1" *-- "*" Inventory : inventories
    PlayerCharacter "0..*" o-- "0..1" CharacterClass : characterClass
    Inventory "1" o-- "*" Item : items
    BaseCharacter "1" *-- "*" Rules : lokalne statystyki
```

---

### 1.2. Podział logiczny encji modelu

#### A. Warstwa narracyjno-grafowa

* **`Project`** (`Model/Project.ts`) — korzeń agregatu przechowujący metadane publikacji (`id`, `name`, `author`, `version`, `description`), wszystkie kolekcje encji oraz konfigurację edytora (`customStyles: ICustomTextStyle[]`, `customFonts: Array<string | IFontDefinition>` z `Model/types/editorMetadata.ts`).
* **`Paragraph`** (`Model/Paragraph.ts`) — podstawowy węzeł grafu fabularnego. Zawiera:
  * identyfikację i numerację: `id`, `title`, `number`, `randomizedNumber`, `isNumberLocked` (efektywny numer prezentacyjny wyznaczany metodą `getDisplayNumber()`),
  * treść narracyjną w obiekcie `content: Description`,
  * topologię i flagi grafu: `position: { x, y } | null`, `isStart`, `isEnd`, `choices: Choice[]`,
  * powiązania z bazą świata: `tags: Tag[]`, `characters: NPC[]`, `locations: Location[]`,
  * operacje na ekwipunku: `itemActions: IParagraphItemAction[]` (`give` | `require` | `remove`),
  * opcjonalny moduł walki: `hasCombat`, `combat: Combat`.
* **`Scene`** (`Model/Scene.ts`) — przestrzenny kontener (ramka AABB na płótnie grafu: `position`, `width` min. 160 / dom. 400, `height` min. 110 / dom. 280, `color`, `isMovementLocked`) grupujący powiązane fabularnie paragrafy oraz metadane sceny (`initialParagraphId`, `characters`, `locations`, `tags`). Przynależność paragrafów i relacje między scenami obsługują metody geometryczne (`intersectsParagraph`, `intersectsScene`, `containsScene`).
* **`Choice`** (`Model/Choice.ts`) — skierowana krawędź grafu (`fromParagraphId` → `toParagraphId`) reprezentująca decyzję gracza. Obsługuje:
  * opcjonalny warunek dostępności (`condition: Condition | null`),
  * koszty i nagrody (`costs`, `rewards` typu `item` | `stat` | `parameter` | `custom`),
  * testy losowe (`diceCheck: ChoiceDiceCheck`) z zapisem kości (np. `1k6`, `2k6`, `1k10`, `1k20`, `1k100`), trybem formuły (`dice_only`, `stat_plus_dice`, `stat_minus_dice`, `dice_vs_stat`) oraz rozgałęzieniami `branches: IDiceBranch[]` (przedziałowymi `range` lub porównawczymi `comparison`),
  * oznaczenie krawędzi wynikającej z potyczki (`isCombatOutcome`).
* **`Condition`** (`Model/Condition.ts`) — abstrakcyjna hierarchia polimorficzna deserializowana przez fabrykę `Condition.fromJSON()`:
  * `TextCondition` — warunek opisowy (`text`), zachowujący podtyp `'text' | 'custom' | 'variable'`,
  * `ItemCondition` — wymóg posiadania przedmiotu (`itemName`, `quantity`),
  * `StatCondition` — porównanie cechy/umiejętności/parametru (`statName`, `operator` z `>= | <= | == | > | < | !=`, `value`), zachowujący podtyp `'stat' | 'skill' | 'parameter'`,
  * `TagCondition` — obecność lub brak tagu (`tagName`, `negated`).
* **`Combat`** (`Model/Combat.ts`) — opisuje starcie osadzone w paragrafie: przeciwników (`combatOpponents: ICombatOpponent[]` z nadpisywanymi statystykami `overriddenStats` oraz pole legacy `@deprecated opponents: NPC[]`), możliwe wyniki prowadzące do docelowych paragrafów (`outcomes: ICombatOutcome[]`), opisy zwycięstwa/porażki/remisu (`victoryDescription`, `defeatDescription`, `drawDescription`) oraz listę widocznych statystyk (`visibleStatIds`).

#### B. Warstwa świata gry (Worldbuilding) i mechanik RPG

* **`BaseCharacter`** (`Model/BaseCharacter.ts`), **`NPC`** (`Model/NPC.ts`) i **`NPC_Template`** (`Model/NPC_Template.ts`) — wspólna abstrakcyjna baza karty postaci oraz dziedziczące po niej postacie niezależne i ich szablony (archetypy), posiadające awatar, opis, zestaw statystyk (`stats`, `skills`, `parameters`, `features`), tagi oraz dowolne atrybuty niestandardowe (`customAttributes`). Dostęp do obiektu cechy zapewnia `getStatObject()`, a do wartości — `getStatValue()` / `getStat()`.
* **`PlayerCharacter`** (`Model/PlayerCharacter.ts`) — karta postaci gracza dziedzicząca po `BaseCharacter` (projekt przechowuje profile w `playerCharacters`, gdzie `getPlayerCharacter()` stanowi fasadę dla aktywnego bohatera), rozszerzona o kontenery ekwipunku (`inventories: Inventory[]` z pojemnością `capacity` — jedyne źródło prawdy dla posiadanych przedmiotów) oraz klasę postaci (`characterClass: CharacterClass | null`).
* **`Item`** (`Model/Item.ts`) — przedmiot wyposażenia z konfiguracją ekwipunku (`inventoryConfig`: `category`, `slotSize`, `weight`, `isConsumable`, `inStartingInventory`, `targetInventoryId`) oraz modyfikatorami mechaniki (`modifiers: IItemModifier[]` z operatorami `+`, `-`, `=`).
* **`Location`** (`Model/Location.ts`), **`CharacterClass`** (`Model/CharacterClass.ts`), **`Tag`** (`Model/Tag.ts`) — encje wspierające kategoryzację świata i kart postaci.
* **System reguł RPG** — cztery typy definicji przechowywane globalnie w projekcie i instancjonowane na postaciach, ze zunifikowaną walidacją opartą o kody błędów (`IRuleValidationResult` w `Model/types/validation.ts`):
  * **`Stat`** (`Model/Stat.ts`) — cecha główna (`statKind: 'numeric' | 'list'`, zakres `min`/`max`, `options`),
  * **`Skill`** (`Model/Skill.ts`) — umiejętność (`mode: 'direct' | 'stat_mod'`, powiązana cecha `statName`, `modifier`, `min`/`max`),
  * **`Parameter`** (`Model/Parameter.ts`) — parametr pochodny/witalny (`mode: 'direct' | 'formula'`, wyrażenie `formula`, `calculatedValue`, `min`/`max`),
  * **`Feature`** (`Model/Feature.ts`) — cecha jakościowa/przymiot (`featureKind: 'flag' | 'value' | 'list'`, `value`, `options`).

#### C. Obiekt wartości `Description` (most między JSON a Markdown)

Klasa **`Description`** (`Model/Description.ts`) pełni rolę obiektu wartości (*Value Object*) łączącego model w pamięci z zewnętrznymi plikami tekstowymi na dysku. Przechowuje pełną treść (`text`), streszczenie (`summary`) oraz względną ścieżkę do pliku Markdown (`filePath`, wraz z aliasem wstecznej kompatybilności `textPath`).

---

## 2. Struktura zapisu projektu na dysku

Zamiast zamkniętej, binarnej bazy danych, Nidavellir stosuje **otwarte, hierarchiczne repozytorium plikowe** oparte na ustrukturyzowanych plikach **`JSON`** (metadane, topologia, mechanika) oraz dokumentach **`Markdown`** (treści narracyjne i opisy). Takie rozwiązanie zapewnia czytelność dla człowieka, prostą archiwizację i pełną zgodność z systemami kontroli wersji (np. Git).

### 2.1. Drzewo katalogów projektu

Domyślny zestaw katalogów kategorii definiuje stała `DEFAULT_PROJECT_FOLDERS` w `main/services/project/ProjectWorkspaceStore.js`:

```text
<KatalogProjektu>/
├── project.json                              # Główny manifest projektu, konfiguracja edytora i sceny grafu
├── Assets/                                   # Katalog zasobów multimedialnych (bez meta.json)
│   └── Images/                               # Zaimportowane obrazy (png, jpg, jpeg, webp, svg, gif; limit 20 MB)
│       └── img_mapa_karczmy.png
├── Paragraphs/                               # Węzły fabularne (paragrafy)
│   ├── meta.json                             # Indeks kategorii (lista ścieżek do element.json)
│   └── <slug_paragrafu>/
│       ├── element.json                      # Zserializowany obiekt Paragraph (wybory, walka, pozycja, tagi)
│       └── Description_Paragraph_<Nazwa>.md  # Treść literacka paragrafu w Markdown
├── NPC/                                      # Postacie niezależne
│   ├── meta.json
│   └── <slug_npc>/
│       ├── element.json
│       └── Description_NPC_<Nazwa>.md
├── Templates/                                # Szablony NPC (archetypy)
│   ├── meta.json
│   └── <slug_szablonu>/
│       ├── element.json
│       └── Description_Template_<Nazwa>.md
├── Locations/                                # Lokacje świata gry
│   ├── meta.json
│   └── <slug_lokacji>/
│       ├── element.json
│       └── Description_Location_<Nazwa>.md
├── Items/                                    # Przedmioty i ekwipunek
│   ├── meta.json
│   └── <slug_przedmiotu>/
│       ├── element.json
│       └── Description_Item_<Nazwa>.md
├── CharacterClasses/                         # Klasy postaci
│   ├── meta.json
│   └── <slug_klasy>/
│       ├── element.json
│       └── Description_CharacterClass_<Nazwa>.md
├── PlayerCharacter/                          # Profile postaci gracza
│   ├── meta.json
│   └── <slug_bohatera>/
│       ├── element.json
│       └── Description_PlayerCharacter_<Nazwa>.md
└── Rules/                                    # Globalne reguły RPG (Stat, Skill, Parameter, Feature)
    ├── meta.json
    └── <slug_reguly>/
        ├── element.json                      # Zawiera dyskryminator "type": "stat" | "skill" | "parameter" | "feature"
        └── Description_Rule_<Nazwa>.md
```

### 2.2. Rola poszczególnych plików

1. **Manifest główny `project.json`** (`main/services/project/ProjectDiskWriter.js`):
   Przechowuje metadane projektu (wraz z `description` i globalną listą `tags`), rejestr katalogów danych (`dataPaths`), konfigurację stylów i czcionek edytora (`editor`) oraz znormalizowane definicje scen grafu (`graph.scenes` z referencjami `paragraphIds` zamiast duplikowania pełnych obiektów paragrafów; podczas odczytu `Model/projectSerializer.ts` hydratuje je do kanonicznych instancji w pamięci oraz zachowuje pełną kompatybilność ze starszym formatem osadzonym):

   ```json
   {
     "id": "proj_01",
     "name": "Cienie Nidavelliru",
     "author": "Autor",
     "version": "1.0.0",
     "description": {
       "text": "Krótki opis kampanii.",
       "summary": "",
       "filePath": ""
     },
     "tags": [
       { "id": "tag_1", "name": "Walka", "color": "#ef4444" }
     ],
     "descriptionPaths": [],
     "dataPaths": [
       "./NPC/meta.json",
       "./Paragraphs/meta.json",
       "./Items/meta.json",
       "./Locations/meta.json",
       "./Templates/meta.json",
       "./CharacterClasses/meta.json",
       "./Rules/meta.json",
       "./PlayerCharacter/meta.json"
     ],
     "editor": {
       "customStyles": [],
       "customFonts": []
     },
     "graph": {
       "scenes": [
         {
           "id": "scene_1",
           "name": "Akt I — Karczma",
           "initialParagraphId": "p_start",
           "paragraphIds": ["p_start", "p_karczma"],
           "position": { "x": 100, "y": 100 },
           "width": 600,
           "height": 400
         }
       ]
     }
   }
   ```

2. **Indeks kategorii `meta.json`**:
   Każdy katalog domenowy posiada własny manifest indeksujący podkatalogi encji. Podczas odczytu (`main/services/project/ProjectDiskReader.js`) silnik iteruje po liście `elements`, wczytując wskazane pliki `element.json`:

   ```json
   {
     "description": "Folder for Paragraphs",
     "path": "./Paragraphs",
     "descriptionPaths": [],
     "imagePaths": [],
     "elements": [
       "./p_start/element.json",
       "./p_karczma/element.json"
     ]
   }
   ```

3. **Plik encji `element.json` oraz towarzyszący plik `.md`**:
   * `element.json` zawiera kompletny stan obiektu (zgodny z kontraktami w `Model/types/serialization.ts`), w tym pole `description.filePath` (oraz `textPath`) wskazujące na względną ścieżkę pliku Markdown. W przypadku klasy `Paragraph` w modelu domenowym jest to pole `content`, które `ProjectDiskWriter.js` podczas zapisu wyrównuje z polem `description` na dysku.
   * Zewnętrzny plik `Description_<TypPojedynczy>_<Nazwa>.md` zapisywany jest obok `element.json` (formatowany funkcją `formatDescriptionFileName` na podstawie mapy z `Utils/fs/pathSanitizerConfig.json`), co pozwala na wygodną edycję długich opisów i przejrzyste różnice w kontroli wersji.
   * Wszystkie cztery typy reguł RPG (`Stat`, `Skill`, `Parameter`, `Feature`) zapisywane są we wspólnym katalogu `Rules/`, a rozróżniane przy odczycie za pomocą jawnego dyskryminatora `type` (oraz heurystyk pól dla starszych plików w `Model/projectSerializer.ts`).

4. **Katalog zasobów `Assets/`** (`Utils/assets/assetConstants.js`, `main/services/AssetService.js`):
   Obrazy są kopiowane do `Assets/Images/` pod unikalną, zsanityzowaną nazwą (`<prefix>_<slug>.<ext>`) i udostępniane procesowi renderującemu wyłącznie przez bezpieczny protokół niestandardowy `asset://project/Assets/Images/<plik>`.

5. **Pliki pomocnicze w katalogu użytkownika (`userData`)**:
   Poza samym katalogiem projektu aplikacja utrzymuje w `app.getPath('userData')`:
   * `settings.json` — trwałe ustawienie wybranego języka interfejsu (`Utils/i18n/i18n.js`),
   * `recent-projects.json` — historię do 10 ostatnio otwieranych projektów (`main/services/RecentProjectsService.js`),
   * `DefaultProject/` — domyślną przestrzeń roboczą inicjalizowaną przy pierwszym uruchomieniu (`main/services/project/ProjectWorkspaceStore.js`).

---

## 3. Przepływ serializacji, bezpieczeństwo i integralność danych

### 3.1. Cykl zapisu i odczytu

#### Zapis projektu

```mermaid
sequenceDiagram
    participant VM as useProjectViewModel (Renderer)
    participant PS as ProjectPersistenceService
    participant SER as projectSerializer
    participant IPC as Electron IPC
    participant DW as ProjectDiskWriter (Main)
    participant FS as System plików

    VM->>PS: saveProject() / AutoSave (co 5 min)
    PS->>VM: buildSavePayload(toRaw(filesCache))
    VM->>SER: serializeProjectToSavePayload(project, files)
    SER-->>PS: IProjectSavePayloadJSON (czysty JSON)
    PS->>IPC: window.electronAPI.saveFullProject(path, payload)
    IPC->>DW: saveFullProject()
    DW->>FS: atomicWriteStringSync (.md) + atomicWriteJsonSync (element.json, meta.json)
    DW->>FS: atomicWriteJsonSync (project.json)
    DW-->>PS: { success: true } -> projectVm.markClean()
```

#### Odczyt i hydratacja projektu

```mermaid
sequenceDiagram
    participant PS as ProjectPersistenceService (Renderer)
    participant VM as useProjectViewModel / ProjectManager
    participant IPC as Electron IPC
    participant DR as ProjectDiskReader (Main)
    participant SER as projectSerializer
    participant FS as System plików

    PS->>IPC: window.electronAPI.openProject(path)
    IPC->>DR: openProject()
    DR->>FS: odczyt project.json, meta.json, element.json
    DR->>FS: odczyt towarzyszących plików .md do słownika files
    DR-->>PS: { project, entities, files }
    PS->>VM: loadFromSerialized(project, entities, projectDir)
    VM->>SER: Project.fromJSON() -> parseProjectSnapshot()
    SER-->>VM: Project (hydratacja scen, Item w Inventory, CharacterClass, ensureStartParagraph)
    PS->>VM: workspaceVm.resetSession(files)
```

* **Reaktywność i serializacja (`shallowRef` + `toRaw`)**: `ViewModel/useProjectViewModel.ts` przechowuje instancję `Project` w płytkim `shallowRef<Project>` (subskrybując zmiany w `ProjectManager.subscribe()`), natomiast bufor otwartych plików (`filesCache`) jest reaktywnym obiektem Vue (`reactive`). Przed wysłaniem przez IPC `Services/project/ProjectPersistenceService.ts` buduje czysty ładunek JSON (`projectVm.buildSavePayload(toRaw(workspaceVm.filesCache))` → `serializeProjectToSavePayload`), unikając błędów klonowania obiektów `Proxy` (`DataCloneError`).
* **Autorytatywność plików `.md` przy odczycie**: `main/services/project/ProjectDiskReader.js` podczas wczytywania encji odczytuje z dysku towarzyszące pliki Markdown wskazane przez `description.filePath` / `content.filePath` do zwracanej mapy `files` (usuwając z obiektu JSON pole `text`, a do starszego pola inline `text` sięgając wyłącznie awaryjnie, gdy plik `.md` nie istnieje na dysku). Dzięki temu zewnętrzne edycje plików `.md` (np. w zewnętrznym edytorze lub po `git pull`) mają pierwszeństwo i trafiają prosto do `workspaceVm.filesCache`.
* **Kanoniczna hydratacja referencji**: `Model/projectSerializer.ts` podczas deserializacji wiąże referencje scen (`paragraphIds`) z kanonicznymi instancjami `Paragraph`, a na `PlayerCharacter` podmienia przedmioty w `Inventory` oraz `characterClass` na kanoniczne instancje z `Project.items` i `Project.characterClasses`.
* **Auto-zapis**: `Services/project/AutoSaveService.ts` uruchamia okresowy zapis domyślnie co **5 minut** (`DEFAULT_AUTOSAVE_INTERVAL_MS`), wykonując go wyłącznie wtedy, gdy projekt ma flagę `isDirty` oraz wybraną ścieżkę na dysku.

### 3.2. Mechanizmy ochrony integralności i bezpieczeństwa

1. **Zapis atomowy (*Atomic Write*)** (`Utils/fs/fsSecurity.js`):
   Każdy zapis pliku JSON i Markdown (`atomicWriteJsonSync`, `atomicWriteStringSync`) odbywa się dwuetapowo: najpierw dane trafiają do pliku tymczasowego `<cel>.<timestamp>.<losowy_sufiks>.tmp`, a następnie wykonywana jest atomowa operacja `fs.renameSync`. W przypadku błędu plik `.tmp` jest usuwany — chroni to projekt przed uszkodzeniem przy nagłym zaniku zasilania lub awarii aplikacji.
2. **Ochrona przed *Directory Traversal* i *Zip Slip***:
   * Wszystkie ścieżki rozwiązywane przy odczycie, zapisie i imporcie zasobów są weryfikowane funkcją `isPathInsideBase(projectDir, targetPath)` (`Utils/fs/fsSecurity.js`).
   * Przy przywracaniu kopii zapasowej z archiwum `.zip` (`main/services/project/ProjectZipRestore.js`) każdy wpis archiwum jest przed rozpakowaniem sprawdzany pod kątem ścieżek względnych wychodzących poza katalog docelowy (*Zip Slip*).
3. **Sanityzacja nazw plików i deterministyczne slugi** (`Utils/fs/pathSanitizerCjs.js`, `Utils/fs/pathSanitizerConfig.json`):
   * Usuwanie polskich i niemieckich znaków diakrytycznych (`ą→a`, `ł→l`, `ä→ae` itd.) oraz znaków niedozwolonych w systemach plików.
   * Ochrona przed nazwami zastrzeżonymi w systemie Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`).
   * Automatyczne rozwiązywanie kolizji nazw katalogów i plików (`generateUniqueSlug`, do 1000 prób z przyrostkiem `_1`, `_2`, ..., z awaryjnym znacznikiem czasu).
   * Sprzątanie przestarzałych podkatalogów po zmianie sluga encji, zapobiegające powstawaniu duplikatów na dysku.
4. **Odporność odczytu i kompatybilność wsteczna**:
   * `main/services/project/ProjectDiskReader.js` waliduje strukturę `project.json` (`validateProjectData`), automatycznie wykrywa standardowe katalogi z `meta.json` nawet jeśli nie zostały jawnie wymienione w `dataPaths`, oraz deduplikuje rekordy po `id`.
   * `Model/projectSerializer.ts` zachowuje zgodność ze starszymi wersjami projektów (obsługa historycznych polskich nazw kluczy, takich jak `Lokacje`, `Postacie`, `Paragrafy`, `Zasady`, oraz migracja dawnych scen zapisywanych w `Paragraphs/`).

---

## 4. Diagramy klas modelu domeny (PlantUML)

Aby zachować pełną zgodność z kodem w `Model/` oraz wysoką czytelność wizualną, model dziedziny został podzielony na **trzy małe, ukierunkowane diagramy klas PlantUML** (bez atrybutów i metod):
1. **Korzeń projektu (`Project`)** — widok z lotu ptaka na wszystkie kolekcje utrzymywane przez agregat.
2. **Paragrafy i sceny** — struktura grafu fabularnego, wybory, walka, warunki oraz powiązane opisy, postacie (`NPC`), lokacje i tagi.
3. **Postacie, ekwipunek i reguły RPG** — budowa postaci gracza, NPC, szablonów, klas postaci, ekwipunku oraz ich lokalnych statystyk i tagów.

### 4.1. Diagram klas — korzeń projektu (`Project`)

```plantuml
@startuml Nidavellir_Project_Root
left to right direction
skinparam packageStyle rectangle
skinparam shadowing false
skinparam nodesep 25
skinparam ranksep 65
hide empty members

class Project <<AggregateRoot>>

package "Fabuła" {
    class Scene
    class Paragraph
}

package "Świat i postacie" {
    class PlayerCharacter
    class NPC
    class NPC_Template
    class CharacterClass
    class Location
    class Item
    class Tag
    class Description <<ValueObject>>
}

package "Reguły RPG (globalne)" {
    class Stat
    class Skill
    class Parameter
    class Feature
}

Project "1" *-- "*" Scene : scenes
Project "1" *-- "*" Paragraph : paragraphs

Project "1" *-- "*" PlayerCharacter : playerCharacters
Project "1" *-- "*" NPC : characters
Project "1" *-- "*" NPC_Template : templates
Project "1" *-- "*" CharacterClass : characterClasses
Project "1" *-- "*" Location : locations
Project "1" *-- "*" Item : items
Project "1" *-- "*" Tag : tagList
Project "1" *-- "1" Description : description

Project "1" *-- "*" Stat : globalStats
Project "1" *-- "*" Skill : globalSkills
Project "1" *-- "*" Parameter : globalParameters
Project "1" *-- "*" Feature : globalFeatures
@enduml
```

### 4.2. Diagram klas — paragrafy i sceny (struktura fabuły)

```plantuml
@startuml Nidavellir_Paragraphs_Model
top to bottom direction
skinparam packageStyle rectangle
skinparam shadowing false
skinparam nodesep 45
skinparam ranksep 45
hide empty members

class Scene
class Paragraph
class Choice
class Combat
abstract class Condition
class Description <<ValueObject>>
class NPC
class Location
class Tag

Scene "1" o-- "*" Paragraph : grupuje
Scene "1" o-- "*" NPC : characters
Scene "1" o-- "*" Location : locations
Scene "1" o-- "*" Tag : tags

Paragraph "1" *-- "1" Description : content
Paragraph "1" *-- "*" Choice : choices
Paragraph "1" *-- "0..1" Combat : combat
Paragraph "1" o-- "*" NPC : characters
Paragraph "1" o-- "*" Location : locations
Paragraph "1" o-- "*" Tag : tags

Choice "0..*" --> "0..1" Paragraph : toParagraphId / diceCheck
Choice "1" *-- "0..1" Condition : condition
Combat "0..*" --> "*" Paragraph : outcomes
@enduml
```

### 4.3. Diagram klas — postacie, ekwipunek i reguły RPG

```plantuml
@startuml Nidavellir_Characters_And_RPG_Model
left to right direction
skinparam packageStyle rectangle
skinparam shadowing false
skinparam nodesep 30
skinparam ranksep 65
hide empty members

package "Postacie" {
    abstract class BaseCharacter
    class PlayerCharacter
    class NPC
    class NPC_Template
    class CharacterClass
}

package "Ekwipunek i tagi" {
    class Inventory
    class Item
    class Tag
}

package "Reguły RPG" {
    class Stat
    class Skill
    class Parameter
    class Feature
}

BaseCharacter <|-- PlayerCharacter
BaseCharacter <|-- NPC
BaseCharacter <|-- NPC_Template

PlayerCharacter "1" *-- "*" Inventory : inventories
PlayerCharacter "0..*" o-- "0..1" CharacterClass : characterClass
Inventory "1" o-- "*" Item : items

BaseCharacter "1" o-- "*" Tag : tags
Item "1" o-- "*" Tag : tags

BaseCharacter "1" *-- "*" Stat
BaseCharacter "1" *-- "*" Skill
BaseCharacter "1" *-- "*" Parameter
BaseCharacter "1" *-- "*" Feature

CharacterClass "1" *-- "*" Stat
CharacterClass "1" *-- "*" Skill
CharacterClass "1" *-- "*" Feature
@enduml
```
