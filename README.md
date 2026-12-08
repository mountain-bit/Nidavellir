# Nidavellir — Interactive Fiction & Gamebook Engine

[![Electron](https://img.shields.io/badge/Electron-41.5.0-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-142%20suites%20%7C%20941%20passed-22c55e?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright_E2E-15%20suites-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20%20%3C22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-%3E%3D9%20%3C10-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

**Nidavellir** (*Silnik Gier Paragrafowych*) is a desktop Integrated Authoring Environment (IDE) built for designing, visualizing, writing, testing, and publishing non-linear gamebooks and branching interactive fiction.

It combines an interactive Cytoscape.js + Web Components story graph, a multi-tab TipTap WYSIWYG Markdown editor, configurable RPG character and rule systems (Hero & NPC Folios), an in-app Canvas 2D image processor, an interactive God-Mode playtester, and a multi-format publishing pipeline (PDF, DOCX, ZIP).

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture & Design Principles](#architecture--design-principles)
- [Tech Stack](#tech-stack)
- [Project Directory Structure](#project-directory-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running in Development Mode](#running-in-development-mode)
  - [Packaging & Building Installers](#packaging--building-installers)
- [Available Scripts](#available-scripts)
- [Quality Assurance & Testing](#quality-assurance--testing)
- [Documentation](#documentation)

---

## Key Features

### 1. Visual Story Graph Editor
- **Cytoscape.js Canvas & Custom Web Components**: Two-layer rendering combining Cytoscape edge routing with interactive `<paragraph-node>` and `<scene-node>` DOM overlays.
- **Dynamic Edge Routing & Selection**: Unbundled curved bezier and straight edges with crossing prevention, LMB/RMB panning, marquee multi-selection (`Ctrl+A`), and quick inline branch creation.
- **Scene Grouping**: Group related paragraphs (`Ctrl+G`) into resizable, color-coded `<scene-node>` containers with entry-paragraph tracking and movement locks.

### 2. Graph Diagnostics & Structural Validator
- **14 Topological & Semantic Checks**: Real-time analysis (`F7`) detecting missing or duplicate `START` nodes, missing endings, dead ends, broken links, self-loops, orphan nodes, unreachable narrative islands, escapable loops vs. deadlocked cycles, broken condition references, and invalid scene entry nodes.
- **Interactive Diagnostic Report**: Grouped error/warning/info report with one-click navigation directly to offending nodes on the canvas.

### 3. Multi-Tab TipTap Markdown Editor
- **WYSIWYG Markdown**: Multi-file tabbed prose authoring with live word/character counters, standard formatting, underline (`CustomUnderline`), and auto-formatted dialogue blocks (`DialogBlock` with `— `).
- **Entity Mentions (`@`) & Inline Choice Jumps**: Inflection-friendly `[Label](entity://type/id)` links (`EntityMention`) for characters, locations, items, traits, tags, paragraphs, scenes, and inline choice transitions (`entity://choice/...`).
- **Dynamic Transclusion (`DescriptionEmbed`)**: Embed live full descriptions or summaries of items, NPCs, or locations (`embed://type/id/variant`) across paragraphs.
- **Custom Styles & Typography**: Project-scoped custom text styles (`CustomStyleMark`) hardened against CSS/XSS injection, paired with a Google Fonts + offline font catalog (`pl`, `en`, `de` charset filtering).

### 4. RPG Mechanics & Character Folios
- **Hero & NPC Folios**: Rich character sheets (`PlayerCharacter`, `NPC`, `NPC_Template`, `CharacterClass`) featuring 10 built-in SVG fantasy portraits and custom project avatars.
- **4-Pillar RPG Rule Schema**: Global and per-character **Stats** (numeric or enumerated list), **Skills** (direct value or stat modifier), **Parameters** (direct value or dynamic mathematical formula, e.g. `Armor + Agility * 2`), and **Features** (flag, value, or list).
- **Inventory & Item Modifiers**: Multiple typed inventory containers with capacity/slot/weight tracking, item stat modifiers, paragraph item actions (`give`, `require`, `remove`), and single-item JSON/Markdown export.
- **Choices, Dice Checks & Combat**: Polymorphic choice conditions (`item`, `stat`, `tag`, `text`), multi-branch dice checks (`1k6`, `2k6`, `1k10`, `1k20`, `1k100` in range or comparison modes), upfront costs/rewards, and turn-based combat encounters bidirectionally synced with `CombatBlock` Markdown sections.

### 5. Media Asset Manager & 2D Image Editor
- **Isolated `asset://` Protocol**: Custom streaming protocol restricting media access strictly to `Assets/Images/` (`png`, `jpg`, `jpeg`, `webp`, `svg`, `gif`, up to `20 MB` per file) with path-traversal protection and instant cache revalidation.
- **Canvas 2D Processor (`ImageProcessor.ts`)**: Non-destructive cropping (`free`, `1:1`, `16:9`, `4:3`, `3:2`), resize presets, `±90°` rotation, horizontal/vertical flipping, and color filters (brightness, contrast, saturation, sepia, grayscale, hue rotation), saving either as a copy or overwriting the original.
- **Asset Usage Tracking**: Live scanning of image references across paragraphs and character sheets before rename or deletion.

### 6. Interactive Playtester (God-Mode Simulator)
- **Omniscient Walkthrough (`F5`)**: Evaluates choice preconditions and renders pass/fail badges without locking out branches, enabling rapid testing of every narrative path.
- **Dice, Combat & Step History**: Automatic dice rolling, cost/reward toast notifications, inline combat opponent cards, clickable breadcrumb rewind trail (`Backspace`), scene/location **Teleportation** drawer (`T`), and one-click jump to the active paragraph in the editor.

### 7. Book Composition & Publishing Pipeline
- **Print-Ready PDF Export**: Compiled via `GamebookCompilerService` and rasterized vectorially in an offscreen Chromium process (`printToPDF`) with `@page` CSS (`A5`, `A4`, `B5`), 1- or 2-column layouts, running headers, and page numbering.
- **Editable DOCX Export**: Structured Microsoft Word document generation (`docx`) preserving typography, separators, combat tables, and appendices.
- **4 Built-In Themes & Custom Style Editor**: *Classic Fantasy*, *Dark Grimoire*, *Modern Minimal*, and *Eco Print (B&W / E-ink)* presets, plus a live visual Style Editor for custom book templates.
- **Anti-Spoiler Shuffling & Appendices**: Automatic paragraph number randomization (respecting locked numbers) with choice target remapping, plus configurable start/end placement for Cover, Game Rules (`rules.md`), Hero Character Sheets, Locations, NPC Bestiary, Items, and Glossary.
- **ZIP Backup & Restore**: Full project archiving (`archiver`) with optional media exclusion and Zip-Slip-protected restoration (`adm-zip`).

---

## Architecture & Design Principles

```text
┌──────────────────────────────────────────────────────────────┐
│                 Renderer Process (Vue 3 + Vite)              │
│  ┌──────────────────────┐         ┌───────────────────────┐  │
│  │  Renderer (Vue SFC)  │ <=====> │    ViewModel (TS)     │  │
│  │ (Renderer/comp...)   │         │ (Reactive composables)│  │
│  └──────────┬───────────┘         └───────────┬───────────┘  │
│             │                                 │              │
│  ┌──────────▼───────────┐         ┌───────────▼───────────┐  │
│  │  Feature Modules     │         │  Domain Models &      │  │
│  │ (Graph/Editor/Image) │         │  Services (Pure TS)   │  │
│  └──────────────────────┘         └───────────┬───────────┘  │
└───────────────────────────────┬───────────────┘              │
                                │ contextBridge (preload.js)   │
                                ▼   + asset:// stream protocol │
┌──────────────────────────────────────────────────────────────┐
│                    Main Process (Node.js)                    │
│  ┌──────────────────────┐         ┌───────────────────────┐  │
│  │   IPC Routers (CJS)  │ ──────> │   Domain Services     │  │
│  │    (main/ipc/*)      │         │   (main/services/*)   │  │
│  └──────────────────────┘         └───────────┬───────────┘  │
│                                               │              │
│                                   ┌───────────▼───────────┐  │
│                                   │  File System & OS     │  │
│                                   │ (Atomic, Guarded I/O) │  │
│                                   └───────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

### 1. Service-Oriented MVVM with Vue 3
- **Model (`Model/*.ts`)**: Rich TypeScript domain model led by `Project` as the **Aggregate Root** (enforcing `START` node invariants, cascading removals/renames, global rule schema sync, and `toSavePayload()`). Completely decoupled from DOM, Vue, and Electron.
- **ViewModel (`ViewModel/*.ts`, `ViewModel/mainWindow/*`)**: Reactive Vue 3 composables (`useProjectViewModel`, `useWorkspaceViewModel`, `useStartWindowViewModel`, `useProjectActionsViewModel`, `useDrawerViewModel`, `useInspectorViewModel`, `useGraphBridgeViewModel`, `useModalCoordinator`, `useQuickSearchViewModel`, `useValidationModalViewModel`, `useContextMenuViewModel`, `useI18nViewModel`) composed over focused state managers.
- **Services (`Services/**/*.ts`)**: Stateless domain and persistence services (`ProjectManager`, `ProjectPersistenceService`, `AutoSaveService`, `GraphValidationService`, `ParagraphNumberingService`, `GamebookCompilerService`, `PlaytestEngineService`, `CombatSyncService`, `DescriptionTransclusionService`, `EntityLinkUpdateService`, `QuickSearchService`, etc.).
- **Renderer (`Renderer/`) & Modules (`Modules/`)**: Declarative Vue 3 `<script setup lang="ts">` Single-File Components paired with isolated imperative engines (`Modules/Graph/`, `Modules/Editor/`, `Modules/ImageEditor/`) kept outside deep Vue `Proxy` reactivity for 60 FPS performance.

### 2. Process Isolation & Defense-in-Depth Security
- **Sandboxed Context**: Both `StartWindow` and `MainWindow` run with `contextIsolation: true` and `nodeIntegration: false`, communicating exclusively through 30 typed methods exposed on `window.electronAPI` (`preload.js`).
- **Path Traversal & Zip-Slip Guards**: Every file read, write, asset request, and ZIP extraction is canonicalized and verified via `isPathInsideBase()` (`Utils/fs/fsSecurity.js`).
- **Transactional Atomic Persistence**: All JSON and Markdown mutations write to unique sibling `*.tmp` files before executing an atomic `fs.renameSync` (`atomicWriteJsonSync`, `atomicWriteStringSync`), preventing data corruption on sudden crashes or power loss.

---

## Tech Stack

| Layer / Subsystem | Technology / Package | Description |
| :--- | :--- | :--- |
| **Desktop Runtime** | **Electron 41.5.0** | Multi-process Chromium + Node.js runtime with strict IPC isolation |
| **Frontend Framework** | **Vue 3.5** (`<script setup lang="ts">`) | Reactive Single-File Components organized by feature domain |
| **Domain & UI Logic** | **TypeScript 6.0.0** (`strict: true`) | Rich domain aggregate, reactive ViewModels, services, and modules |
| **UI Styling** | **Tailwind CSS 4.3.3** (`@tailwindcss/cli`) | Curated dark workspace theme compiled from `Renderer/styles/main.css` |
| **Graph Visualization** | **Cytoscape.js 3.33.3** + **Web Components** | Story graph canvas with `<paragraph-node>` and `<scene-node>` overlays |
| **Rich Text Editor** | **TipTap 3.31** + `tiptap-markdown` | WYSIWYG Markdown editor with `@` mentions, transclusion, and combat blocks |
| **Book Publishing** | **docx 9.11.0** & **Chromium `printToPDF`** | Print-ready vector PDFs and structured Microsoft Word (`.docx`) books |
| **Backup & Archiving** | **archiver 8.0** & **adm-zip 0.6** | Complete `.zip` project backups and Zip-Slip-guarded restoration |
| **Image Processing** | **HTML5 Canvas 2D Engine** | `Modules/ImageEditor/ImageProcessor.ts` for cropping, transforms, and filters |
| **Localization (i18n)** | **i18next 26.3** + `useI18nViewModel` | Type-safe reactive localization across `en`, `pl`, `de` with parity tests |
| **Bundler & Typecheck** | **Vite 5.4.21** + **vue-tsc 3.3.14** | Multi-page build into `dist/Renderer/` and full Vue SFC static type checking |
| **Automated Testing** | **Vitest 1.6** + **Vue Test Utils** + **Playwright 1.64** | 142 Vitest suites (941 unit/component/perf tests) + 15 Electron E2E suites |
| **Code Quality** | **ESLint 8**, **Prettier 3**, **Husky 9** | Type-aware linting, import sorting, auto-formatting, and Git pre-commit/pre-push hooks |

---

## Project Directory Structure

```text
SilnikGierParagrafowych/
├── main.js                          # Electron main process bootstrap & asset:// scheme registration
├── preload.js                       # Secure contextBridge exposing window.electronAPI
├── package.json                     # Project manifest, scripts, engine constraints, electron-builder config
├── tsconfig.json                    # Strict TypeScript compiler configuration (ES2020, bundler)
├── vite.config.ts                   # Multi-page Vite bundler config (StartWindow & MainWindow -> dist/Renderer/)
├── vitest.config.ts                 # Vitest unit/component/coverage configuration
├── playwright.config.ts             # Playwright Electron end-to-end test configuration
│
├── main/                            # Electron Main Process backend (CommonJS)
│   ├── windowManager.js             # StartWindow & MainWindow lifecycle and close handshake
│   ├── ipc/                         # Modular IPC routers (registerAllIpc aggregator + 7 routers)
│   │   ├── index.js, appIpc.js, projectIpc.js, recentProjectsIpc.js
│   │   └── entityIpc.js, markdownIpc.js, assetIpc.js, exportIpc.js
│   └── services/                    # Node.js domain & filesystem services
│       ├── ProjectService.js        # Project lifecycle facade over project/
│       ├── project/                 # ProjectDiskReader, ProjectDiskWriter, ProjectWorkspaceStore, ProjectZipRestore
│       ├── EntityService.js         # Entity folder slugging, element.json & meta.json updates
│       ├── MarkdownService.js       # Safe read & atomic write of narrative .md files
│       ├── AssetService.js          # Media import, validation (20 MB), rename & delete in Assets/Images/
│       ├── AssetProtocolService.js  # Privileged custom asset://project/... stream handler
│       ├── ExportService.js         # Publication facade over export/
│       ├── export/                  # ExportPdfWriter, ExportDocxWriter/Sections/Styles/Parsers, ExportZipArchiver
│       └── RecentProjectsService.js # Recent project history in userData/recent-projects.json
│
├── Model/                           # Pure TypeScript domain layer (zero UI/Electron dependencies)
│   ├── Project.ts                   # Aggregate Root & invariant enforcement
│   ├── projectSerializer.ts         # Snapshot parsing, canonical reference hydration & save payload builder
│   ├── Scene.ts & Paragraph.ts      # Spatial scene containers & narrative paragraph nodes
│   ├── Choice.ts & Condition.ts     # Directed choices, dice checks, costs/rewards & polymorphic conditions
│   ├── Combat.ts                    # Turn-based combat opponents, stat overrides & outcome transitions
│   ├── BaseCharacter.ts             # Shared character base for PlayerCharacter, NPC & NPC_Template
│   ├── PlayerCharacter.ts           # Hero sheet with CharacterClass & multiple Inventory containers
│   ├── NPC.ts & NPC_Template.ts     # Non-player characters & reusable archetypes
│   ├── CharacterClass.ts & Inventory.ts # Character classes & slot/capacity inventory containers
│   ├── Item.ts & Location.ts        # Equipment items (with RPG modifiers) & world locations
│   ├── Stat.ts, Skill.ts, Parameter.ts, Feature.ts # 4-pillar RPG rule definitions
│   ├── Tag.ts & Description.ts      # Color-coded tags & JSON-to-Markdown description value object
│   ├── constants.ts                 # Domain category & palette constants
│   └── types/                       # Serialization, validation & editor metadata contracts
│
├── ViewModel/                       # Reactive Vue 3 presentation layer
│   ├── useProjectViewModel.ts       # Reactive state & mutations around Project Aggregate Root
│   ├── useWorkspaceViewModel.ts     # Layout, selection, filters & open file tabs state
│   ├── useStartWindowViewModel.ts   # Welcome launcher, recent projects & project creation flow
│   ├── useProjectActionsViewModel.ts# Save, open, restore, close & dirty confirmation workflows
│   ├── useDrawerViewModel.ts & useInspectorViewModel.ts
│   ├── useGraphBridgeViewModel.ts & useModalCoordinator.ts
│   ├── useQuickSearchViewModel.ts, useValidationModalViewModel.ts, useContextMenuViewModel.ts
│   ├── useI18nViewModel.ts          # Reactive multilingual translation composable
│   ├── MainWindowViewModel.ts       # Core workspace state coordinator
│   └── mainWindow/                  # ChoiceGraphManager, EntityFactory, EntityFilterManager,
│                                    # FileManagerState, SelectionHistoryManager, WorkspaceLayoutState
│
├── Renderer/                        # Vue 3 + Tailwind CSS v4 presentation layer
│   ├── StartWindow.html & MainWindow.html
│   ├── entries/                     # Vue application mount entrypoints (startWindow.ts, mainWindow.ts)
│   ├── styles/                      # Tailwind CSS source (main.css) & compiled output (main.generated.css)
│   ├── composables/                 # useGlobalHotkeys, usePanelResizer, useWorkspaceBootstrap, useEditorModalsState
│   └── components/                  # Modular Vue 3 SFCs (start/, layout/, drawer/, canvas/,
│                                    # inspector/, modals/, assets/, common/)
│
├── Modules/                         # Isolated imperative engines
│   ├── Graph/                       # Cytoscape.js core controllers, <paragraph-node>/<scene-node> & styles
│   ├── Editor/                      # TipTap MarkdownEditor, 7 custom extensions, EntitySync, fonts & styles
│   └── ImageEditor/                 # HTML5 Canvas 2D ImageProcessor
│
├── Services/                        # Stateless frontend domain services
│   ├── project/                     # ProjectManager, ProjectPersistenceService, AutoSaveService
│   ├── graph/                       # GraphValidationService (14 rules), ParagraphNumberingService
│   ├── character/                   # FormulaEvaluatorService, TemplateMergerService, NpcAvatarsCatalog
│   ├── combat/                      # CombatMarkdownService, CombatSyncService
│   ├── markdown/                    # DescriptionTransclusionService, EntityLinkUpdateService
│   ├── playtest/                    # PlaytestEngineService, playtestMarkdown
│   ├── search/                      # QuickSearchService, QuickSearchIndexer
│   ├── export/                      # GamebookCompilerService, ExportStyleService, ItemExportService, RulesExportService
│   └── assets/ & helpers/           # AssetHelperService, EntityAccessor, ExportUtils, MarkdownPatterns
│
├── Utils/                           # Shared cross-process utilities
│   ├── assets/                      # assetConstants.js, assetUtils.ts, assetUsageTracker.ts
│   ├── fs/                          # fsSecurity.js, pathSanitizer.ts, pathSanitizerCjs.js
│   ├── i18n/                        # i18n.js (Main) & translate.ts (Renderer)
│   ├── ui/                          # icons.ts (<app-icon> SVG registry), toast.ts, htmlTemplates.ts
│   └── common/                      # idGenerator.ts
│
├── Locales/                         # Translation dictionaries (en, pl, de)
├── types/                           # Ambient TypeScript declarations (global, ipc, vue, assets, cytoscape)
├── scripts/                         # Dependency SPDX license compliance auditor (check-licenses.js)
├── docs/                            # Technical specifications, architecture & requirements documentation
└── tests/                           # 142 Vitest suites (unit, SFC, IPC, perf/memory) + 15 Playwright E2E specs
```

---

## Getting Started

### Prerequisites

Ensure your development environment satisfies the engine constraints in `package.json`:
- **Node.js**: `>= 20.0.0 < 22.0.0`
- **pnpm**: `>= 9.0.0 < 10.0.0` (*enforced; do not use `npm` or `yarn`*)

### Installation

```bash
git clone https://github.com/mountain-bit/SilnikGierParagrafowych.git
cd SilnikGierParagrafowych
pnpm install
```

### Running in Development Mode

Build styles and renderer bundles, run static type checking, and launch Electron:

```bash
pnpm start
```

> **Note:** `pnpm start` compiles Tailwind CSS (`Renderer/styles/main.generated.css`), bundles the multi-page Vue 3 renderer via Vite (`dist/Renderer/`), runs `vue-tsc --noEmit`, and launches Electron.

For live rebuilds during active UI development, run watchers in separate terminals:

```bash
# Watch and rebuild Vue 3 + TypeScript renderer bundles via Vite
pnpm run renderer:watch

# Watch and rebuild Tailwind CSS stylesheets
pnpm run css:watch
```

### Packaging & Building Installers

Build distributables for Windows (`x64`) using Electron Builder (outputs to `release-builds/`):

```bash
# Build an unpacked application directory for quick verification
pnpm run pack

# Build the production Windows NSIS installer (.exe)
pnpm run dist
```

---

## Available Scripts

| Command | Action |
| :--- | :--- |
| `pnpm start` | Compiles Tailwind CSS, bundles renderer with Vite, runs `vue-tsc --noEmit`, and launches Electron. |
| `pnpm run build` | Full production build of CSS, Vite renderer bundles, and `vue-tsc --noEmit` type check. |
| `pnpm run typecheck` | Runs `vue-tsc --noEmit` across all TypeScript modules and Vue 3 SFC templates. |
| `pnpm run renderer:watch` | Runs `vite build --watch` for automatic renderer bundle rebuilds. |
| `pnpm run css:build` | Compiles and minifies `Renderer/styles/main.css` into `Renderer/styles/main.generated.css`. |
| `pnpm run css:watch` | Watches source files and updates `Renderer/styles/main.generated.css` in real time. |
| `pnpm test` | Starts the Vitest runner in interactive watch mode. |
| `pnpm run test:run` | Executes all Vitest suites once (`142` test files, `941` tests). |
| `pnpm run test:perf` | Runs stress & RAM footprint benchmarks (`1,000` and `10,000` paragraphs in `tests/Performance/`). |
| `pnpm run test:e2e` | Executes the `15` Playwright end-to-end Electron test suites (`tests/e2e/`). |
| `pnpm run test:coverage` | Runs Vitest with V8 code coverage reporting (`coverage/`). |
| `pnpm run license:check` | Audits all `.pnpm` dependencies against the permissive SPDX license allowlist. |
| `pnpm run lint` | Runs ESLint across all `.ts` and `.js` files. |
| `pnpm run lint:fix` | Auto-fixes ESLint issues and sorts imports via `eslint-plugin-simple-import-sort`. |
| `pnpm run format` | Formats `.ts` and `.js` files with Prettier (no semicolons, single quotes, 4-space indent). |
| `pnpm run format:check` | Verifies Prettier formatting compliance without modifying files. |
| `pnpm run pack` | Builds the project and packages an unpacked Electron app directory in `release-builds/`. |
| `pnpm run dist` | Builds the project and generates the Windows NSIS x64 installer in `release-builds/`. |

---

## Quality Assurance & Testing

- **Multi-Layer Test Coverage**:
  - **Unit, Component & IPC Integration**: `140` standard Vitest suites (`922` tests) covering domain models, reactive ViewModels, Vue 3 SFCs (`@vue/test-utils` + `happy-dom`), services, TipTap/Cytoscape/Canvas modules, and IPC handlers.
  - **Performance & Memory SLAs**: `2` dedicated benchmark suites (`StressLargeProject.test.ts` and `MemoryUsage.test.ts`, `19` tests) validating execution times, V8 heap footprint, and zero memory leaks up to `10,000` paragraphs.
  - **End-to-End Electron Automation**: `15` Playwright test suites (`tests/e2e/`) exercising real Electron windows with Page Objects.
- **Automated Git Hooks (Husky)**:
  - `pre-commit`: Runs `lint-staged` (`prettier --write` and `eslint --fix` on staged `.ts`/`.js` files).
  - `pre-push`: Enforces `pnpm run license:check` followed by `pnpm run test:run`.
- **Type-Safe Internationalization**: Translation keys and interpolation placeholders across `Locales/{en,pl,de}/translation.json` are statically typed via `TranslationKey` and verified for 100% parity in `tests/Utils/translate.test.ts`.

---

## Documentation

Detailed technical specifications, architectural diagrams, and requirements documents (in Polish) are located in the [`docs/`](docs/) directory:

- [System Architecture & IPC Specification](docs/SYSTEM_ARCHITECTURE_AND_IPC.md) — Multi-process Electron architecture, Vue 3 `MVVM + Services` layers, all IPC protocols/channels, and defense-in-depth security.
- [Domain Data Model & Disk Storage](docs/DATA_MODEL_AND_DISK_STORAGE.md) — `Project` Aggregate Root, domain classes, open JSON + Markdown disk schema, serialization/hydration flows, and PlantUML class diagrams.
- [TipTap Editor Subsystem & Extensions](docs/EDITOR_EXTENSIONS.md) — Rich Markdown editor architecture, custom TipTap nodes/marks, entity sync, style sanitization, and font catalog.
- [Functional Requirements & User Scenarios](docs/FUNCTIONAL_REQUIREMENTS.md) — User-facing functional requirements (`FR-01`–`FR-15`) and end-to-end authoring scenarios.
- [Use Cases Catalog & UML Diagrams](docs/FUNCTIONALITIES_AND_USE_CASES.md) — Formal specification of 27 use cases (`UC-01`–`UC-27`) with PlantUML and Mermaid use case diagrams.
- [Non-Functional Requirements Specification](docs/NON_FUNCTIONAL_REQUIREMENTS.md) — ISO/IEC 25010 quality requirements, 1k/10k performance & memory SLAs, security, build pipeline, and SPDX license compliance.
