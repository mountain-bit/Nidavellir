# Agent.md — Gamebook Engine (Silnik Gier Paragrafowych)

This document is the **single source of truth** for AI agents operating in this repository. Follow it precisely — deviations cause regressions.

---

## 1. Project Overview

A desktop application for **creating, editing, and managing gamebook (paragraph) games**.
Built on **Electron** with **TypeScript** domain logic, **Vue 3** (`<script setup lang="ts">`) single-file components bundled by **Vite**, and **Tailwind CSS 4** styling. Features include: interactive branching storylines, scenes, paragraphs, choices, combat mechanics, NPC databases, player character sheets, items, traits (stats, skills, parameters, features), in-app image processing, interactive playtesting, multi-format export (PDF, DOCX, HTML, ZIP), and a Cytoscape.js-powered story graph editor.

---

## 2. Tech Stack (Exact Versions)

| Layer                 | Technology                           | Details                                                                                   |
| --------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------- |
| Desktop framework     | **Electron 41.5**                    | Multi-process (Chromium + Node.js). `contextIsolation: true`, `nodeIntegration: false`    |
| Runtime               | **Node.js ≥20 <22, pnpm ≥9 <10**     | Enforced via `engines` in `package.json`. **Always use `pnpm`**, never `npm`              |
| Domain & UI language  | **TypeScript 6+** (`strict`)         | Pure domain models, MVVM ViewModels, Services, Modules, and Vue 3 SFCs                    |
| Frontend framework    | **Vue 3.5+** (`<script setup>`)      | Reactive Single-File Components in `Renderer/components/`                                 |
| Main process          | **Plain JavaScript (CommonJS)**      | `main.js`, `main/**/*.js` — CommonJS `require()`                                          |
| Bundler & Typecheck   | **Vite 5.4 + vue-tsc 3.3**           | Multi-page renderer build (`vite.config.ts`) + full SFC type-checking (`pnpm run typecheck`) |
| UI & Styling          | **HTML5 + Tailwind CSS 4.3+**        | `@tailwindcss/cli`, source `Renderer/styles/main.css` → `Renderer/styles/main.generated.css` |
| Graph visualization   | **Cytoscape.js 3.33+**               | Node-graph renderer with custom Web Components (`<paragraph-node>`, `<scene-node>`)       |
| Rich text editor      | **TipTap 3.x**                       | Headings, dialog blocks, `@` entity mentions, custom text styles, Google Fonts catalog    |
| Export & Publishing   | **docx 9.x + printToPDF**            | Structured DOCX documents, print-ready PDF via Chromium, standalone HTML                  |
| Backup & Archive      | **archiver 8 + adm-zip 0.6**         | Self-contained project zip export and instant restore                                     |
| Image processing      | **HTML5 Canvas 2D**                  | Unified `Modules/ImageEditor/ImageProcessor.ts`: crop, scale, rotate, flip, color filters |
| Testing               | **Vitest 1.x + happy-dom 20+ + Vue Test Utils** | Fast unit/integration tests (139 test files, 900+ tests) + Playwright E2E (`tests/e2e/`) |
| Linting               | **ESLint 8 + @typescript-eslint 7**  | Type-aware rules for `.ts` (`no-explicit-any: error`), standard `espree` for `.js`        |
| Formatting            | **Prettier 3**                       | No semicolons, single quotes, trailing commas `es5`, 100 char width, 4-space indent       |
| Import ordering       | **eslint-plugin-simple-import-sort** | Auto-sorted imports and exports in all `.ts` / `.js` files                                |
| Git hooks             | **Husky 9 + lint-staged 15**         | `pre-commit`: Prettier + ESLint fix. `pre-push`: license check + test suite               |
| Localization (i18n)   | **i18next 26 + useI18nViewModel**    | Reactive localization across `en` (canonical default), `pl`, `de` with automated parity tests |
| License compliance    | **`scripts/check-licenses.js`**      | Allowlist: MIT, ISC, Apache-2.0, BSD-2/3, 0BSD, CC0-1.0, MPL-2.0, Python-2.0              |

---

## 3. Core Architecture & Design Patterns

### 3.1. MVVM (Model–View–ViewModel) with Vue 3

```
Model (pure TS)  ←→  ViewModel (Vue reactive composables + Core VMs)  ←→  Renderer (Vue 3 SFCs)
                           ↑
                      Services (pure TS, decoupled ports)
```

- **Model (`Model/*.ts`)** — Pure domain classes. Private fields, public getters/setters. Each class has `toJSON()` and `static fromJSON()`. **Zero UI, zero Electron, zero `Modules/` imports** (shared metadata types live in `Model/types/editorMetadata.ts`).
- **ViewModel (`ViewModel/*.ts`, `ViewModel/mainWindow/*`)** — Presentation logic and reactive Vue 3 singletons (`useProjectViewModel`, `useWorkspaceViewModel`, `useDrawerViewModel`, `useInspectorViewModel`, `useModalCoordinator`, `useI18nViewModel`, `useProjectActionsViewModel`, `useQuickSearchViewModel`, `useValidationModalViewModel`, `useContextMenuViewModel`, `useGraphBridgeViewModel`).
- **Renderer (`Renderer/`)** — HTML entries (`StartWindow.html`, `MainWindow.html`), Vue 3 mount points (`Renderer/entries/`), composables (`Renderer/composables/`), Tailwind styles (`Renderer/styles/`), and modular Vue 3 SFCs (`Renderer/components/`).
- **Services (`Services/*.ts`)** — Pure TypeScript application services (`ProjectManager`, `ProjectPersistenceService`, `AutoSaveService`, `GraphValidationService`, `GamebookCompilerService`, `PlaytestEngineService`, `CombatSyncService`, `ItemExportService`, `RulesExportService`, `QuickSearchService`, `AssetHelperService`, `TemplateMergerService`, etc.). **Zero `ViewModel/` or `Renderer/` imports** — persistence contracts are injected via `Services/project/types.ts`.

### 3.2. Modular Vue 3 Presentation Layer (`Renderer/components/`)

| Subdirectory | Key Components & Responsibilities |
| ------------ | --------------------------------- |
| `start/`     | `StartApp.vue`, `CreateProjectModal.vue`, `LanguageDropdown.vue`, `RecentProjectsList.vue` — launcher window |
| `layout/`    | `MainApp.vue`, `TopBar.vue` — main IDE shell, autosave lifecycle, global hotkeys, top toolbar |
| `drawer/`    | `LeftIconRail.vue`, `LeftDrawer.vue`, `DrawerNarrativePanes.vue`, `DrawerWorldPanes.vue`, `DrawerSystemPanes.vue` — entity lists, search, filters, settings |
| `canvas/`    | `CenterWorkspace.vue`, `StoryGraphWorkspace.vue`, `MarkdownEditorWorkspace.vue` — Cytoscape story graph & TipTap Markdown workspace |
| `inspector/` | `RightInspectorSidebar.vue`, `InspectorHistoryBar.vue`, `paragraph/`, `choice/`, `combat/`, `item/`, `character/`, `traits/`, `world/` — entity property inspectors |
| `assets/`    | `AssetManagerModal.vue`, `AssetPickerModal.vue`, `ImageEditorModal.vue`, `ImageEditorControls.vue` — media library, usage tracking, Canvas 2D editor |
| `modals/`    | `ModalsHost.vue`, `HeroFolioModal.vue`, `NpcFolioModal.vue`, `ExportProjectModal.vue`, `PlaytestSimulatorModal.vue`, `QuickSearchModal.vue`, `ValidationReportModal.vue`, `UnsavedChangesModal.vue`, `HelpShortcutsModal.vue`, `CustomStyleModal.vue`, `DescriptionEmbedModal.vue`, `EntityLinkModal.vue`, `FontBrowserModal.vue`, `StyleEditorModal.vue` |
| `common/`    | `WorkspacePopoversAndMenus.vue` — context menus & color picker popover |

**Rule**: Never create legacy global `appContext` or imperative DOM view controllers. Use reactive ViewModel composables from `ViewModel/` and reactive `useI18nViewModel()` for all UI text.

### 3.3. Modular Main Process Architecture

```
main.js (bootstrap)
├── main/windowManager.js        — BrowserWindow creation
├── main/ipc/index.js            — registerAllIpc() aggregator
│   ├── projectIpc.js            — Project create/open/save handlers
│   ├── entityIpc.js             — Entity CRUD handlers
│   ├── markdownIpc.js           — Markdown file read/write
│   ├── assetIpc.js              — Media import and browsing
│   ├── exportIpc.js             — Gamebook export (HTML, PDF, DOCX, ZIP) and restore
│   ├── recentProjectsIpc.js     — Recent projects
│   └── appIpc.js                — App lifecycle, i18n, system info
└── main/services/               — Pure Node.js business logic
    ├── ProjectService.js        — Project creation, entity loading, save
    ├── EntityService.js         — Entity folder scaffolding, element.json
    ├── MarkdownService.js       — Safe read + atomic write of .md files
    ├── AssetService.js          — Media asset management in Assets/Images/
    ├── AssetProtocolService.js  — Secure custom asset:// protocol handler
    ├── ExportService.js         — Export generation (PDF, DOCX, HTML, ZIP)
    └── RecentProjectsService.js — Recent projects persistence
```

### 3.4. Electron Security Model

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- **IPC via `preload.js`**: exposes `window.electronAPI` using `contextBridge.exposeInMainWorld()`.
- All file paths validated through `Utils/fs/fsSecurity.js` (path traversal protection) and `Utils/fs/pathSanitizerCjs.js` (CommonJS slug bridge for main process; `Utils/fs/pathSanitizer.ts` is the ESM counterpart for renderer).
- Atomic writes via `atomicWriteJsonSync()` / `atomicWriteStringSync()` — write to temp file, then rename.
- **Rule**: Never import `electron`, `fs`, `path`, or `child_process` in renderer-side code. Use only `window.electronAPI`.

### 3.5. Singleton & Aggregate Roots

- **`ProjectManager`** (`Services/project/ProjectManager.ts`) — Singleton (`getInstance()`) managing the current project in the renderer.
- **`Project`** (`Model/Project.ts`) — Aggregate root containing all entities (scenes, paragraphs, NPCs, items, etc.).

### 3.6. Story Graph Subsystem (`Modules/Graph/`)

The Graph subsystem is structured into modular subpackages:

- **`core/`** (`StoryGraph.ts`): Cytoscape.js coordinator — layout, zooming, pan (LMB + RMB pan), multi-selection & marquee selection, drag-and-drop connections, edge routing, and combat outcome transitions.
- **`nodes/`** (`ParagraphNode.ts/html/Template.ts`, `SceneNode.ts/html/Template.ts`): Custom Web Components `<paragraph-node>` and `<scene-node>` with extracted DOM templates, badges, pills, and full localization support (`graph.end_node_badge`, `graph.node.combat`).
- **`styles/`** (`StoryGraphStyles.ts`): Unbundled bezier curve control distances, dynamic fanout, high-contrast text calculation (`getContrastTextColor`), and edge crossing prevention (`preventChoiceLineCrossings`).
- **`types.ts`**: `IStoryGraphOptions` and drag state interfaces.
- **`index.ts`**: Module facade re-exporting core, nodes, styles, and types for bundling.

The graph subsystem is bundled by Vite and mounted via `Renderer/components/canvas/StoryGraphWorkspace.vue`.

### 3.7. Centralized SVG Icon System (`Utils/ui/icons.ts`)

All UI icons are defined as inline SVG strings in `Utils/ui/icons.ts` with typed `IconName` keys. **Never add ad-hoc SVG icons in HTML** — always add new icons to this module and reference via `getIconSvg()` or `<app-icon name="...">`.

### 3.8. Toast Notification System (`Utils/ui/toast.ts`)

Programmatic toast notifications with four severity levels: `success`, `warning`, `error`, `info`. Toast uses Tailwind classes and auto-creates a DOM container. Use `toast.success(...)`, `toast.warning(...)`, `toast.error(...)`, or `toast.info(...)`.

### 3.9. Rich Markdown Editor Subsystem (`Modules/Editor/` & `Renderer/components/canvas/MarkdownEditorWorkspace.vue`)

The application features a TipTap-powered Rich WYSIWYG Markdown Editor that seamlessly synchronizes with standard Markdown files and Gamebook Engine project metadata:

- **`core/MarkdownEditor.ts`**: Core TipTap wrapper handling word/char stats, entity autocomplete via `@`, typography formatting, dialog blocks, and custom styled spans (always stored in `shallowRef` inside Vue components to preserve ProseMirror state identity).
- **`services/EntitySyncService.ts`**: Scans document AST or markdown syntax `[Name](entity://type/id)` to auto-sync mentioned locations, characters, and tags with the active scene/paragraph/NPC.
- **`styles/` (`CustomStylesService.ts` & `styleSanitizer.ts`)**: Pure services managing project-specific text styling rules (thoughts, spells, whisper) with CSS injection and validation against CSS injection/XSS.
- **`fonts/` (`CustomFontsService.ts`, `fontCatalog.ts`, `fontStacks.ts`)**: Manages curated fantasy Google Fonts and offline fallback catalogs, dynamic `<link>` injection, and CSS font-stack fallbacks.
- **Vue UI (`Renderer/components/`)**: `MarkdownEditorWorkspace.vue`, `CustomStyleModal.vue`, `FontBrowserModal.vue`, `EntityLinkModal.vue`, and `DescriptionEmbedModal.vue` — all using centralized SVG icons (`Utils/ui/icons.ts`) and reactive multilingual localization (`useI18nViewModel()`).

---

## 4. Directory Structure

```text
SilnikGierParagrafowych/
├── main.js                        # Electron main process entry (CommonJS)
├── preload.js                     # ContextBridge API (CommonJS)
├── package.json                   # pnpm project config
├── tsconfig.json                  # TypeScript strict config (target ES2020, bundler resolution)
├── vitest.config.ts               # Vitest config (node env, rawHtmlPlugin, electron mock alias)
├── .eslintrc.json                 # ESLint config (type-aware TS, espree JS)
├── .prettierrc.json               # Prettier config (no semi, singleQuote, tabWidth 4)
│
├── main/                          # Main process modules (CommonJS)
│   ├── windowManager.js
│   ├── ipc/                       # IPC handlers
│   │   ├── index.js               # registerAllIpc() aggregator
│   │   ├── projectIpc.js          # Project lifecycle and save
│   │   ├── entityIpc.js           # Entity CRUD
│   │   ├── markdownIpc.js         # Safe reading and writing of .md files
│   │   ├── assetIpc.js            # Image import and asset management
│   │   ├── exportIpc.js           # PDF, DOCX, HTML, ZIP exports & restore
│   │   ├── recentProjectsIpc.js   # Recent projects
│   │   └── appIpc.js              # Lifecycle, i18n, window controls
│   └── services/                  # Node.js filesystem services
│       ├── ProjectService.js      # Project scaffolding, save, JSON data loading
│       ├── EntityService.js       # Entity directory slugging, element.json updates
│       ├── MarkdownService.js     # Safe transactional atomic read/write of Markdown
│       ├── AssetService.js        # Assets/Images/ file storage & imports
│       ├── AssetProtocolService.js# Privileged asset:// custom protocol
│       ├── ExportService.js       # Multi-format publication compiler (PDF, DOCX, HTML, ZIP)
│       └── RecentProjectsService.js# Persisting recent project history
│
├── Model/                         # Pure domain classes (TypeScript)
│   ├── constants.ts               # ENTITY_CATEGORIES, PRESET_ENTITY_COLORS, DEFAULT_*_COLOR
│   ├── Project.ts                 # Aggregate root
│   ├── Scene.ts                   # Scene container
│   ├── Paragraph.ts               # Narrative paragraph
│   ├── Choice.ts                  # Choice / jump between paragraphs
│   ├── Condition.ts               # Logical condition for choices
│   ├── TextCondition.ts           # Re-export barrel for Condition
│   ├── NPC.ts                     # Non-player character
│   ├── NPC_Template.ts            # NPC archetype template
│   ├── PlayerCharacter.ts         # Player character sheet
│   ├── CharacterClass.ts          # Character class
│   ├── Item.ts                    # Item / equipment
│   ├── Location.ts                # World location
│   ├── Description.ts             # Description model (single markdown file + summary)
│   ├── Tag.ts                     # Color-coded categorization tag
│   ├── Stat.ts                    # Character stat / attribute
│   ├── Skill.ts                   # Character skill (direct value or stat modifier)
│   ├── Parameter.ts               # Character parameter / vital (direct value or formula)
│   ├── Feature.ts                 # Character feature / special trait
│   └── Combat.ts                  # Turn-based combat parameters & enemy config
│
├── ViewModel/                     # Presentation logic (TypeScript)
│   ├── MainWindowViewModel.ts     # Main editor ViewModel (selection, undo, search, state)
│   └── StartWindowViewModel.ts    # Start window ViewModel (create/open/recent)
│
├── Services/                      # Cross-cutting services (TypeScript)
│   ├── index.ts                   # Barrel re-exporting all services
│   ├── project/
│   │   └── ProjectManager.ts      # Singleton — active project in renderer
│   ├── graph/
│   │   ├── GraphValidationService.ts   # Story graph diagnostics & loop detection
│   │   └── ParagraphNumberingService.ts# Sequential & shuffled paragraph numbering
│   ├── combat/
│   │   ├── CombatMarkdownService.ts    # Combat markdown block generation/parsing
│   │   └── CombatSyncService.ts        # Synchronizing combat blocks with model
│   ├── markdown/
│   │   ├── DescriptionTransclusionService.ts # Transclusion & embed expansion
│   │   └── EntityLinkUpdateService.ts        # Updating entity mentions on rename/delete
│   ├── export/
│   │   ├── ItemExportService.ts        # Item JSON export/import validation
│   │   └── RulesExportService.ts       # RPG rules JSON export/import validation
│   └── helpers/
│       ├── MarkdownPatterns.ts         # Shared Markdown regex patterns
│       ├── ExportValidationHelpers.ts  # Shared export validation helpers
│       └── ParagraphLookup.ts          # Paragraph lookup utilities
│
├── Modules/                       # Feature modules (TypeScript)
│   ├── Graph/                     # Story graph subsystem (Cytoscape.js + Web Components)
│   │   ├── core/StoryGraph.ts
│   │   ├── nodes/ParagraphNode.ts/html
│   │   ├── nodes/SceneNode.ts/html
│   │   ├── nodes/ParagraphNodeTemplate.ts
│   │   ├── nodes/SceneNodeTemplate.ts
│   │   ├── styles/StoryGraphStyles.ts
│   │   ├── types.ts
│   │   └── index.ts
│   ├── Editor/                    # Rich Markdown Editor subsystem (TipTap + i18n + Fonts)
│   │   ├── core/                  # Core TipTap Markdown Editor implementation (MarkdownEditor.ts)
│   │   ├── services/              # Document mention scanning & scene/NPC auto-sync (EntitySyncService.ts)
│   │   ├── fonts/                 # Google Fonts loader, cache, offline catalog & CSS font stacks
│   │   ├── styles/                # Custom text styles service, stylesheet injection & sanitizers
│   │   ├── extensions/            # TipTap custom extensions (CustomStyleMark, DialogBlock, etc.)
│   │   ├── ui/                    # Editor UI components (MentionSuggestionRenderer)
│   │   ├── types.ts               # Interfaces for formatting, styles, fonts, entities
│   │   └── index.ts               # Module barrel export (facade)
│   └── ImageEditor/               # In-app image processing (HTML5 Canvas 2D)
│       └── ImageProcessor.ts      # Crop, scale, rotate, flip, and color adjustment filters
│
├── Renderer/                      # Vue 3 + Vite presentation layer
│   ├── StartWindow.html           # Start screen HTML entry
│   ├── MainWindow.html            # Main editor HTML entry
│   ├── entries/                   # Vue app mount entrypoints (startWindow.ts, mainWindow.ts)
│   ├── styles/                    # main.css (Tailwind source) & main.generated.css (compiled)
│   ├── composables/               # Shared Vue composables (hotkeys, panel resizer, bootstrap)
│   └── components/                # Modular Vue 3 SFCs (assets/, canvas/, common/, drawer/, inspector/, layout/, modals/, start/)
│
├── Utils/                         # Shared utilities organized by function
│   ├── index.ts                   # Barrel re-exporting TypeScript utilities
│   ├── assets/
│   │   ├── assetConstants.js      # Shared asset protocol & directory constants (CommonJS)
│   │   ├── assetUtils.ts          # Renderer asset path/URL helpers & constants mirror
│   │   └── assetUsageTracker.ts   # Scanning & refactoring asset references across project
│   ├── fs/
│   │   ├── fsSecurity.js          # Path traversal protection & atomic writes
│   │   ├── pathSanitizerCjs.js    # Slug generation (CommonJS bridge for main process)
│   │   └── pathSanitizer.ts       # Slug generation (TypeScript ESM for renderer)
│   ├── i18n/
│   │   ├── i18n.js                # Backend i18n (initI18n(), Node.js)
│   │   └── translate.ts           # Frontend i18n (t(), setLanguage(), getLanguage())
│   ├── ui/
│   │   ├── icons.ts               # Centralized SVG icon registry & <app-icon> component
│   │   └── toast.ts               # Toast notification system
│   └── common/
│       └── idGenerator.ts         # ID generator (timestamp + random suffix)
│
├── types/                         # Ambient TypeScript declarations
│   ├── global.d.ts                # Window.electronAPI, IRecentProject
│   ├── ipc.d.ts                   # IPC request/response interfaces
│   ├── vue.d.ts                   # *.vue module declaration
│   ├── assets.d.ts                # *.css, *.html module declarations
│   └── cytoscape.d.ts             # Cytoscape ESM shim
│
├── Locales/                       # i18n translation JSON files
│   ├── en/translation.json        # English (canonical schema & default)
│   ├── pl/translation.json        # Polish
│   └── de/translation.json        # German
│
├── vite.config.ts                 # Vite multi-page bundler config (dist/renderer/)
├── scripts/                       # Build & CI scripts
│   └── check-licenses.js          # Dependency license compliance check
│
├── __mocks__/                     # Test mocks
│   └── electron.js                # Electron app mock for Vitest (aliased in vitest.config.ts)
│
├── docs/                          # Detailed architecture documentation
│   ├── ARCHITECTURE.md
│   ├── FRONTEND_ARCHITECTURE.md
│   └── MAIN_PROCESS_ARCHITECTURE.md
│
└── tests/                         # Test suites (Vitest — 139 files, 900+ tests + Playwright E2E)
    ├── Model/                     # Domain model tests
    ├── ViewModel/                 # ViewModel tests
    ├── Renderer/                  # Vue 3 SFC & renderer integration tests
    ├── IPC/                       # IPC handler & service integration tests
    ├── Modules/                   # Feature modules tests (Editor, Graph, ImageProcessor)
    ├── Services/                  # Application services tests
    ├── Utils/                     # Utility & i18n parity/coverage tests
    ├── helpers/                   # Test factories (mockProjectFactory.ts)
    └── e2e/                       # Playwright E2E specs & Page Objects
```

---

## 5. Coding Standards — MUST FOLLOW

### 5.1. TypeScript Rules

- **`strict: true`** is enabled — no implicit `any`, strict null checks, etc.
- **Target**: ES2020. **Module**: ES2020, **Module resolution**: `bundler`.
- **Naming conventions** (enforced by ESLint):
    - Classes: `PascalCase` (e.g. `NPC`, `Paragraph`, `StoryGraph`)
    - Interfaces: `PascalCase` with `I` prefix (e.g. `IStoryGraphOptions`, `IToastOptions`)
    - Type aliases: `PascalCase` without prefix (e.g. `ToastType`, `SkillMode`)
- **Explicit return types**: All functions should declare return types (`@typescript-eslint/explicit-function-return-type: warn`).
- **No `any`**: Prefer typed alternatives (`@typescript-eslint/no-explicit-any: warn`). Legacy `fromJSON(json: any)` exists but avoid adding new `any`.
- **Unused vars**: Error, except args prefixed with `_` (e.g. `_event`).
- **Import sorting**: All imports auto-sorted by `eslint-plugin-simple-import-sort`. Don't manually reorder.

### 5.2. Prettier Formatting (Auto-applied on Save / Pre-commit)

```json
{
    "semi": false,
    "singleQuote": true,
    "trailingComma": "es5",
    "printWidth": 100,
    "tabWidth": 4,
    "useTabs": false,
    "bracketSpacing": true,
    "arrowParens": "avoid",
    "endOfLine": "lf"
}
```

**Key**: No semicolons, single quotes, 4-space indent, max 100 chars, trailing commas in objects/arrays (ES5 compatible).

### 5.3. JavaScript Rules

- **Main process**: CommonJS (`require()` / `module.exports`). Parser: `espree`, sourceType: `commonjs`.
- **View JS**: ESM (`import` / `export`). Parser: `espree`, sourceType: `module`.
- **No console.log**: Only `console.warn` and `console.error` allowed (`no-console: warn`).

### 5.4. Model Class Pattern

Every domain model class in `Model/` **must** follow this exact structure:

```typescript
export class EntityName {
    // 1. Private fields with defaults
    private id: string = ''
    private name: string = ''
    private description: Description = new Description()

    // 2. Constructor with all-optional params
    constructor(id: string = '', name: string = '', description: Description = new Description()) {
        this.id = id
        this.name = name
        this.description = description
    }

    // 3. Public getters/setters (getId, setId, hasId, getName, setName, etc.)
    public getId(): string {
        return this.id
    }
    public setId(id: string): void {
        this.id = id
    }
    public hasId(): boolean {
        return this.id !== ''
    }

    // 4. Collection methods (add/remove/has) with dedup by id OR name
    public addTag(tag: Tag): void {
        if (!this.tags.some(t => t.getId() === tag.getId() || t.getName() === tag.getName())) {
            this.tags.push(tag)
        }
    }

    // 5. Static fromJSON — handles legacy keys, null safety
    public static fromJSON(json: any): EntityName {
        if (!json) return new EntityName('')
        // ... parse with fallback: json.newKey ?? json.legacyKey ?? default
    }

    // 6. toJSON — plain object, English keys only
    public toJSON(): any {
        return { id: this.id, name: this.name, description: this.description }
    }
}
```

**Critical rules**:

- `fromJSON()` must handle `null`/`undefined` input gracefully.
- `fromJSON()` must support legacy Polish JSON keys for backward compatibility.
- `toJSON()` must always emit **English keys only**.
- Collection `add*()` methods must deduplicate by **both** id and name.
- All field names and method names in **English**.

### 5.5. ID Generation

Use `defaultIdGenerator(prefix?)` from `Utils/common/idGenerator.ts`. Format: `{prefix}_{timestamp}_{random7}`.
For ViewModels that need testability, accept `IdGenerator` as a constructor dependency.

### 5.6. Vue 3 Component & Reactivity Rules

- Always use `<script setup lang="ts">` with explicit return types on functions.
- Always use `useI18nViewModel()` for reactive UI translations inside `.vue` SFCs (never hardcode UI strings or use legacy `data-i18n`).
- Never wrap arrays of domain class instances with private fields inside Vue `reactive()` — use `shallowReactive()` or `shallowRef()` (e.g., TipTap `MarkdownEditor` instances and `ITraitDraft`).

---

## 6. Build Pipeline

### 6.1. Start / Development

```bash
pnpm start   # 1) tailwindcss build  2) vite build  3) vue-tsc --noEmit  4) electron .
```

### 6.2. Separate Dev Watchers (parallel terminals)

```bash
pnpm run css:watch        # Tailwind CSS watcher
pnpm run renderer:watch   # Vite build --watch for Renderer Vue + TS
pnpm run typecheck        # vue-tsc --noEmit across TS and Vue SFCs
```

### 6.3. Vite Configuration (`vite.config.ts`)

- **Entry points**: `Renderer/StartWindow.html`, `Renderer/MainWindow.html`
- **Output**: `dist/renderer/` directory (relative base `./`, ES2020 target)
- **Plugins**: `@vitejs/plugin-vue` with `<app-icon>`, `<paragraph-node>`, `<scene-node>` configured as custom elements.

---

## 7. Storage & Project File Structure

When a project is created, the engine scaffolds this directory structure on disk:

```text
<ProjectFolder>/
├── project.json                # Project metadata
├── NPC/                        # Non-player characters
│   ├── meta.json
│   └── <npc_slug>/
│       ├── element.json
│       └── Description_NPC_<name>.md
├── Paragraphs/
│   ├── meta.json
│   └── <paragraph_slug>/
│       ├── element.json
│       └── Description_Paragraph_<title>.md
├── Items/
│   ├── meta.json
│   └── <item_slug>/
│       ├── element.json
│       └── Description_Item_<name>.md
├── Locations/
│   ├── meta.json
│   └── <location_slug>/
│       ├── element.json
│       └── Description_Location_<name>.md
├── Templates/
│   └── meta.json
├── CharacterClasses/
│   └── meta.json
├── Rules/
│   └── meta.json
└── PlayerCharacter/
    └── meta.json
```

### 7.1. JSON Schemas

#### `project.json`

```json
{
    "id": "my_game",
    "name": "My Epic Adventure",
    "author": "Jane Doe",
    "version": "1.0.0",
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
    ]
}
```

#### `meta.json`

```json
{
    "description": "Folder for Locations",
    "path": "./Locations",
    "descriptionPaths": [],
    "imagePaths": [],
    "elements": ["./dark_forest/element.json"]
}
```

#### `element.json` (Example for Location)

```json
{
    "id": "loc_dark_forest",
    "name": "Dark Forest",
    "description": {
        "text": "An ancient, misty forest.",
        "summary": "Misty woods",
        "filePath": "./Locations/dark_forest/Description_Location_Dark_Forest.md"
    },
    "tags": ["wilderness", "danger"]
}
```

### 7.2. Backward Compatibility

All `fromJSON()` methods in `Model/` and filesystem loaders in `ProjectService.js` / `EntityService.js` automatically support legacy Polish keys (`nazwa`, `autor`, `wersja`, `sciezkiOpisow`, `sciezkiDanych`, `opis: { tekst, streszczenie, tekstDlaAutora, sciezkaTekst }`, etc.) and legacy folder names (`Paragrafy`, `Przedmioty`, `Lokacje`, `KlasyPostaci`, `Zasady`, `PostacGracza`).

---

## 8. Localization (i18n)

- **Default Language**: English (`en`) at startup and for new projects.
- **Canonical Schema**: `Locales/en/translation.json` defines all keys and the `Translations` type.
- **Supported**: `en` (English, default), `pl` (Polish), `de` (German).

### Frontend Usage (`Utils/i18n/translate.ts`)

```typescript
import { t, setLanguage, getLanguage } from '../Utils/i18n/translate'

const title = t('app.title')
await setLanguage('en')
```

### Backend Usage (`Utils/i18n/i18n.js`)

```javascript
const { initI18n, t, setLocale } = require('./Utils/i18n/i18n')
await initI18n()
const label = t('entity.npc')
```

**Rule**: When adding new UI text, first add the English key to `Locales/en/translation.json`, then add corresponding translations to `pl` and `de`.

---

## 9. Type Declarations (`types/`)

| File             | Purpose                                                                        |
| ---------------- | ------------------------------------------------------------------------------ |
| `global.d.ts`    | Augments `Window` with `electronAPI` and defines `IRecentProject`              |
| `ipc.d.ts`       | IPC request/response interfaces (`IProjectData`, `ICreateEntityOptions`, etc.) |
| `vue.d.ts`       | Module declaration for `*.vue` Single-File Components                          |
| `assets.d.ts`    | Module declarations for `*.css` and `*.html` static asset imports              |
| `cytoscape.d.ts` | ESM module declaration for `cytoscape/dist/cytoscape.esm.mjs`                  |

---

## 10. Testing & Quality Standards

### 10.1. Running Tests

```bash
pnpm test               # Vitest in watch mode
pnpm run test:run        # Single run
pnpm run test:coverage   # With V8 coverage report
```

### 10.2. Vitest Configuration

- **Environment**: `node` (with `happy-dom` available for DOM tests)
- **Globals**: `true` (describe, it, expect available without import)
- **Electron mock**: `__mocks__/electron.js` aliased to `electron` via resolve.alias
- **HTML plugin**: Custom `rawHtmlPlugin` enables importing `.html` files as strings
- **Coverage includes**: `Model/`, `ViewModel/`, `Services/`, `Utils/`

### 10.3. Test Organization

| Directory          | What to test                                       | Example                                        |
| ------------------ | -------------------------------------------------- | ---------------------------------------------- |
| `tests/Model/`     | Domain model serialization, logic, backward compat | `NPC.test.ts`, `Scene.test.ts`                 |
| `tests/ViewModel/` | ViewModel state, selection, undo, search           | `MainWindowViewModel.test.ts`                  |
| `tests/View/`      | View controller rendering, UI interactions         | `NpcModal.test.ts`, `StoryGraphScenes.test.ts` |
| `tests/IPC/`       | IPC handler behavior, service integration          | `ipcHandlers.test.ts`                          |
| `tests/Utils/`     | Utility functions, i18n, icons, toast              | `translate.test.ts`, `icons.test.ts`           |

## 11. Checklists — What to Do When...

### Adding a New Domain Model

1. Create `Model/YourEntity.ts` following the pattern in §5.4.
2. Add `fromJSON()` with legacy Polish key support.
3. Add `toJSON()` with English-only keys.
4. Register in `Project.ts` if it's a top-level entity.
5. Add to `ENTITY_CATEGORIES` in `constants.ts` if applicable.
6. Add unit tests in `tests/Model/YourEntity.test.ts`.
7. Export from ViewModel if used in the View layer.

### Adding a New Vue 3 Component

1. Create a `.vue` SFC with `<script setup lang="ts">` inside the matching domain folder in `Renderer/components/`.
2. Consume reactive state from `ViewModel/` composables and reactive translations via `useI18nViewModel()`.
3. Preserve stable `#id` / `data-*` selectors expected by Playwright Page Objects in `tests/e2e/page-objects/`.
4. Add unit/component tests in `tests/Renderer/` using `@vue/test-utils`.
5. Run `pnpm run typecheck` (`vue-tsc --noEmit`) and `pnpm run test:run`.

### Adding a New TypeScript Service or Module

1. Create the module in `Modules/`, `Utils/`, or `Services/` (keep `Model/` and `Services/` decoupled from `ViewModel/` and `Renderer/`).
2. Re-export public APIs from `Services/index.ts`, `Modules/*/index.ts`, or `Utils/index.ts`.
3. Add unit tests in `tests/Services/`, `tests/Modules/`, or `tests/Utils/`.

### Adding a New IPC Channel

1. Add handler in `main/ipc/` or extend existing file.
2. Register in `main/ipc/index.js`.
3. Expose in `preload.js` via `contextBridge`.
4. Add types to `types/ipc.d.ts`.
5. Update `types/global.d.ts` `electronAPI` interface.
6. Add IPC handler tests in `tests/IPC/`.

### Adding a New SVG Icon

1. Add to `Utils/ui/icons.ts` — define the SVG string in the `ICON_REGISTRY` map.
2. Add the icon name to the `IconName` union type.
3. Reference via `getIconSvg('your-icon-name')` in TypeScript or `<app-icon name="your-icon-name">`.

### Adding a New Translation Key

1. Add the key + English text to `Locales/en/translation.json`.
2. Add Polish translation to `Locales/pl/translation.json`.
3. Add German translation to `Locales/de/translation.json`.
4. Use `t('your.key')` in code.

---

## 12. Common Pitfalls — AVOID

| Pitfall                                       | Correct Approach                                               |
| --------------------------------------------- | -------------------------------------------------------------- |
| Importing `electron` or `fs` in renderer code | Use `window.electronAPI` exclusively                           |
| Using `npm` instead of `pnpm`                 | Always `pnpm install`, `pnpm run`, `pnpm test`                 |
| Adding icons as inline SVG in HTML            | Add to `Utils/ui/icons.ts`, use `getIconSvg()` or `<app-icon>` |
| Creating global variables in Renderer         | Use reactive ViewModel composables in `ViewModel/`             |
| Editing `Renderer/styles/main.generated.css`  | Edit `Renderer/styles/main.css` instead, then `pnpm run css:build` |
| Using `console.log` in production code        | Use `console.warn` or `console.error` only                     |
| Forgetting Polish key backward compat         | Add fallback reads in `fromJSON()`: `json.name ?? json.nazwa`  |
| Adding semicolons                             | Prettier removes them; project convention is no-semicolon      |
| Using `npm install` for dependencies          | Use `pnpm add <package>` or `pnpm add -D <package>`            |
| Hardcoding UI strings in Vue templates        | Use `useI18nViewModel()` and add keys to `en`, `pl`, and `de`  |
