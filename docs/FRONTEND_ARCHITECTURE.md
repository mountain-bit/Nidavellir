# Frontend Architecture — Gamebook Engine

This document provides an in-depth guide to the presentation layer (Renderer Process) of the **Gamebook Engine** (_Silnik Gier Paragrafowych_). It details the **MVVM** pattern powered by **Vue 3** (`<script setup lang="ts">`) and **Vite**, reactive ViewModels in `ViewModel/`, decoupled services in `Services/`, the interactive story graph subsystem in `Modules/Graph/` powered by **Cytoscape.js** and **Custom Web Components**, the TipTap Rich Markdown Editor, the unified Canvas 2D Image Editor (`Modules/ImageEditor/`), and the Publication & Export subsystem.

---

## 1. Frontend Architecture Overview (Vue 3 + MVVM)

The renderer process executes inside a sandboxed Chromium instance isolated from Node.js (`contextIsolation: true`, `nodeIntegration: false`). The user interface is structured around the **Model-View-ViewModel (MVVM)** pattern with reactive Vue 3 Single-File Components organized by domain under `Renderer/components/`.

```mermaid
graph TD
    subgraph RendererLayer["Presentation Layer (Renderer/ — Vue 3 + Vite)"]
        HTML["StartWindow.html / MainWindow.html"]
        Entries["Renderer/entries/ (startWindow.ts, mainWindow.ts)"]

        subgraph VueComponents["Vue 3 SFCs (Renderer/components/)"]
            LayoutSFC["layout/ (MainApp.vue, TopBar.vue)"]
            DrawerSFC["drawer/ (LeftIconRail, LeftDrawer, Narrative/World/System panes)"]
            CanvasSFC["canvas/ (CenterWorkspace, StoryGraphWorkspace, MarkdownEditorWorkspace)"]
            InspectorSFC["inspector/ (RightInspectorSidebar, Paragraph, Choice, Combat, Item, Traits, World)"]
            ModalsSFC["modals/ (Export, Hero, NPC, Playtest, QuickSearch, Validation, Editor modals)"]
            AssetsSFC["assets/ (AssetManagerModal, AssetPickerModal, ImageEditorModal)"]
            CommonSFC["common/ (WorkspacePopoversAndMenus.vue)"]
            StartSFC["start/ (StartApp, CreateProjectModal, LanguageDropdown, RecentProjectsList)"]
        end

        subgraph FeatureModules["Engine Feature Modules (Modules/)"]
            StoryGraph["Graph/ (Cytoscape Coordinator, Web Components, Layout)"]
            MarkdownEditor["Editor/ (TipTap Markdown, Fonts, Custom Styles)"]
            ImageProcessor["ImageEditor/ (Unified Canvas 2D Processor)"]
        end
    end

    subgraph ViewModelLayer["Reactive ViewModel Layer (ViewModel/)"]
        ReactiveVMs["useProjectViewModel, useWorkspaceViewModel, useDrawerViewModel, useInspectorViewModel, useModalCoordinator, useI18nViewModel..."]
        CoreVMs["MainWindowViewModel.ts / StartWindowViewModel.ts"]
    end

    subgraph ModelLayer["Domain Model Layer (Model/)"]
        ProjectModel["Project.ts & Model/types/editorMetadata.ts"]
        SceneModel["Scene.ts, Paragraph.ts, Choice.ts, Combat.ts"]
        EntityModels["PlayerCharacter, NPC, Location, Item, Stat, Parameter, Skill, Feature, Tag"]
    end

    subgraph FrontendServices["Frontend Services & Utilities (Services/ & Utils/)"]
        ProjectMgr["Services/project/ (ProjectManager, ProjectPersistenceService, AutoSaveService)"]
        DomainSvcs["Services/ (GraphValidation, GamebookCompiler, PlaytestEngine, CombatSync, QuickSearch, ItemExport, RulesExport)"]
        UtilsPkg["Utils/ (i18n/translate.ts, ui/icons.ts, ui/toast.ts, assets/assetUsageTracker.ts)"]
    end

    HTML --> Entries
    Entries --> VueComponents
    VueComponents --> ViewModelLayer
    VueComponents --> FeatureModules
    FeatureModules --> ModelLayer
    ViewModelLayer --> ModelLayer
    ViewModelLayer --> FrontendServices
    FrontendServices --> ModelLayer
```

---

## 2. Domain Models (`Model/`)

Models located in `Model/` are strongly typed TypeScript classes that encapsulate story game entities and business invariants:

- Strict encapsulation (`private` properties with getters/setters).
- `fromJSON(data)` factory constructors to parse data from `element.json` and `project.json` (supporting Polish legacy schemas).
- `toJSON()` methods emitting clean English schemas for safe serialization to disk.

### Key Domain Relationships:

```mermaid
classDiagram
    class Project {
        +string id
        +string name
        +string author
        +string version
        +Scene[] scenes
        +Location[] locations
        +NPC[] characters
        +Item[] items
        +CharacterClass[] characterClasses
        +PlayerCharacter playerCharacter
        +Stat[] globalStats
        +Skill[] globalSkills
        +Parameter[] globalParameters
        +Feature[] globalFeatures
        +Tag[] tagList
        +fromJSON(projectData, entities)
        +toJSON()
    }

    class Scene {
        +string id
        +string name
        +string color
        +Paragraph[] paragraphs
        +fromJSON(json)
        +toJSON()
    }

    class Paragraph {
        +string id
        +string title
        +number number
        +number randomizedNumber
        +boolean isNumberLocked
        +Description description
        +Choice[] choices
        +Combat combat
        +Tag[] tags
        +fromJSON(json)
        +toJSON()
    }

    class PlayerCharacter {
        +string id
        +string name
        +Description description
        +string avatar
        +CharacterClass characterClass
        +Stat[] stats
        +Parameter[] parameters
        +Skill[] skills
        +Item[] inventory
        +Tag[] tags
        +fromJSON(json)
        +toJSON()
    }

    class NPC {
        +string id
        +string name
        +Description description
        +string avatar
        +Stat[] stats
        +Parameter[] parameters
        +Skill[] skills
        +Feature[] features
        +Item[] items
        +fromJSON(json)
        +toJSON()
    }

    class Choice {
        +string text
        +string targetParagraphId
        +Condition condition
        +fromJSON(json)
        +toJSON()
    }

    class Description {
        +string text
        +string summary
        +string filePath
        +fromJSON(json)
        +toJSON()
    }

    Project "1" *-- "many" Scene
    Project "1" *-- "1" PlayerCharacter
    Project "1" *-- "many" NPC
    Scene "1" *-- "many" Paragraph
    Paragraph "1" *-- "many" Choice
    Paragraph "1" *-- "1" Description
    PlayerCharacter "1" *-- "1" Description
    NPC "1" *-- "1" Description
```

---

## 3. ViewModel Layer (`ViewModel/`)

ViewModels isolate UI presentation state, algorithms, and event handling from direct DOM manipulation:

### 3.1. `MainWindowViewModel.ts`

Coordinates the state of the primary editor window:

- **Top Bar Toolbar & Ribbon State**:
  Tracks active views, dirty tracking status, and tool selections.
- **Navigation & Layout State**:
    - `activeLeftTab`: Selected tab in the left collapsible drawer (`paragraphs`, `scenes`, `characters`, `locations`, `stats`, `traits`, `main-character`, `tags`, `connections`, `search`, `settings`, `explorer`).
    - Drawer visibility and persisted resizable panel widths (`leftDrawerWidth`, `rightSidebarWidth`) bounded by min/max constraints.
    - Workspace view mode (`graph` for Cytoscape story canvas vs `markdown` for TipTap prose editor).
- **Faceted Search and Filtering**:
    - `searchAndFilterParagraphs(paragraphs, scenes, characters)`: Multi-attribute filtering combining full-text queries with active tag (`selectedFilterTag`), scene (`selectedFilterScene`), and character (`selectedFilterCharacter`) filters. Number-locked paragraphs are automatically sorted to the top.
    - Dedicated search and filtering methods for scenes, characters, locations, traits, and connections.
- **Selection & Breadcrumbs History**:
    - `selectedItem`: The currently inspected entity (`IHistoryItem`).
    - `history`: Breadcrumb navigation stack allowing back/forward jumps between previously inspected entities.
- **Graph Presentation Preferences**:
    - Choice line connection styles (`connectionLineStyle`: `'curved'` | `'straight'`).
    - Zoom sensitivity factor (`zoomSensitivity`).

### 3.2. `StartWindowViewModel.ts`

Manages the project launcher / welcome screen:

- Loads and formats recent projects with relative timestamps.
- Handles project creation modals, validation rules, and default templates.
- Triggers native directory picker dialogs over IPC (`window.electronAPI.chooseFolder()`).
- Coordinates reactive language switching and i18n dictionary reload.

---

## 4. Modular Vue 3 Presentation Layer (`Renderer/components/`)

> **Note:** The former vanilla JS controller tree (`View/ui/`, `MainWindow.js`, `appContext`) was fully migrated to reactive Vue 3 SFCs (`Renderer/components/`) and pure TypeScript services (`Services/`). All components consume `ViewModel/` reactive composables and `useI18nViewModel()` for instant language switching.

- **`layout/`**: `MainApp.vue` (application shell, `AutoSaveService` lifecycle, global hotkeys, panel resizers), `TopBar.vue` (project actions, validation badge, playtest & export triggers).
- **`drawer/`**: `LeftIconRail.vue`, `LeftDrawer.vue`, `DrawerNarrativePanes.vue`, `DrawerWorldPanes.vue`, `DrawerSystemPanes.vue` (faceted search, entity lists, editor settings & reactive language switcher).
- **`canvas/`**: `CenterWorkspace.vue`, `StoryGraphWorkspace.vue` (Cytoscape + Web Components host), `MarkdownEditorWorkspace.vue` (TipTap ProseMirror via `shallowRef`, entity linking, description embeds, game rules HTML export).
- **`inspector/`**: `RightInspectorSidebar.vue`, `InspectorHistoryBar.vue`, `ParagraphInspector.vue`, `ParagraphExitsSection.vue`, `ParagraphAssociationsSection.vue`, `ChoiceInspector.vue`, `CombatInspector.vue`, `ItemInspector.vue` (with `ItemExportService` MD/JSON export), `CharacterReadOnlyInspector.vue`, `RpgTraitInspector.vue`, `EntityConfigInspector.vue`.
- **`assets/`**: `AssetManagerModal.vue` (with live `findAssetUsages` reference tracking), `AssetPickerModal.vue`, `ImageEditorModal.vue`, `ImageEditorControls.vue` (powered by `Modules/ImageEditor/ImageProcessor.ts`).
- **`modals/`**: `ModalsHost.vue`, `HeroFolioModal.vue`, `NpcFolioModal.vue`, `FolioTraitsSection.vue`, `ExportProjectModal.vue` (PDF/DOCX/ZIP via `GamebookCompilerService`), `PlaytestSimulatorModal.vue` (via `PlaytestEngineService`), `QuickSearchModal.vue`, `ValidationReportModal.vue`, `UnsavedChangesModal.vue`, `HelpShortcutsModal.vue`, `CustomStyleModal.vue`, `DescriptionEmbedModal.vue`, `EntityLinkModal.vue`, `FontBrowserModal.vue`, `StyleEditorModal.vue`.
- **`start/`**: `StartApp.vue`, `CreateProjectModal.vue`, `LanguageDropdown.vue`, `RecentProjectsList.vue`.

---

## 5. Story Graph Subsystem (`Modules/Graph/`)

The visual story graph is powered by Cytoscape.js coupled with Custom Web Components, organized into focused subpackages:

- **`core/`** (`StoryGraph.ts`): Orchestrates viewport state, canvas event routing, Cytoscape pan/zoom synchronization, drag-and-drop link creation, multi-selection marquee, and typed combat outcome edges.
- **`nodes/`** (`ParagraphNode`, `SceneNode`): Custom Web Components (`<paragraph-node>`, `<scene-node>`) with HTML templates and typed DOM element factories. Fully localized via `Locales/{pl,en,de}/translation.json` (`graph.end_node_badge`, `graph.node.combat`).
- **`styles/`** (`StoryGraphStyles.ts`): Theme tokens (`GRAPH_THEME`), accessible contrast calculation (`getContrastTextColor`), unbundled bezier edge routing with dynamic fanout, and crossing prevention algorithms.
- **`types.ts` & `index.ts`**: Unified configuration interfaces and facade entry point bundled by Vite (`vite.config.ts`).

```text
┌────────────────────────────────────────────────────────┐
│ Graph Canvas Container (#story-graph-wrapper)          │
│                                                        │
│  Layer 1 (Background): Cytoscape.js Canvas             │
│  - Curved bezier & straight edge routing               │
│  - Choice direction arrows & connection anchor spacing │
│  - Physics, collision prevention, pan, and zoom        │
│                                                        │
│  Layer 2 (Foreground): DOM Overlay Web Components      │
│  - <scene-node> (grouping boundaries)                  │
│  - <paragraph-node> (interactive HTML cards)           │
│    * Quick choice creation inputs                      │
│    * Real-time drag-and-drop connection handles        │
└────────────────────────────────────────────────────────┘
```

---

## 6. Frontend Testing Strategy

The presentation layer is thoroughly covered by automated unit, component, and E2E tests using **Vitest**, **@vue/test-utils**, **happy-dom**, and **Playwright**:

- **139 Vitest test files, 900+ automated tests passing (100% pass rate), plus Playwright E2E specs.**
- **Domain Model Tests** (`tests/Model/`): Validates entity creation, mutations, choice management, and deserialization via `Project.fromJSON()`.
- **ViewModel Tests** (`tests/ViewModel/`): Validates search algorithms, drawer toggling, history navigation, and launcher validation rules without spinning up Electron windows.
- **Vue SFC & Renderer Tests** (`tests/Renderer/`): Verifies Vue 3 components, Web Component lifecycle events (`<paragraph-node>`, `<scene-node>`), and modal/inspector flows.
- **i18n Parity & Coverage Tests** (`tests/Utils/translate.test.ts`): Guarantees 100% key and placeholder parity across `en`, `pl`, `de` and verifies every Vue UI SFC uses reactive `useI18nViewModel()`.
- **Feature Module Tests** (`tests/Modules/`): Tests TipTap Markdown parsing, image processing algorithms, and custom style sanitization.
