<script setup lang="ts">
import { computed } from 'vue'

import {
    useGraphBridgeViewModel,
    useI18nViewModel,
    useModalCoordinator,
    useProjectActionsViewModel,
    useProjectViewModel,
    useQuickSearchViewModel,
    useValidationModalViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const projectActions = useProjectActionsViewModel()
const modalCoordinator = useModalCoordinator()
const quickSearchVm = useQuickSearchViewModel()
const validationVm = useValidationModalViewModel()
const graphBridge = useGraphBridgeViewModel()
const { t } = useI18nViewModel()

const displayProjectName = computed<string>(() => {
    const name = projectVm.projectName.value?.trim()
    return name || t('topbar.project_placeholder') || 'Moja Gra'
})

const isDirty = computed<boolean>(
    () => projectVm.isDirty.value || workspaceVm.dirtyFiles.size > 0
)

const isGraphMode = computed<boolean>(() => workspaceVm.mainViewMode.value === 'graph')
const isMarkdownMode = computed<boolean>(() => workspaceVm.mainViewMode.value === 'markdown')
const isLeftOpen = computed<boolean>(() => workspaceVm.activeLeftTab.value !== null)
const isRightOpen = computed<boolean>(() => !workspaceVm.isRightSidebarCollapsed.value)

function handleSave(): void {
    void projectActions.saveProject()
}

function handleOpenProject(): void {
    void projectActions.openProjectWithConfirm()
}

function handleRestoreProject(): void {
    void projectActions.restoreProjectFromZipWithConfirm()
}

function handleCloseProject(): void {
    void projectActions.closeProjectWithConfirm()
}

function handleToggleLeftDrawer(): void {
    const layout = workspaceVm.coreVm.layout
    if (layout.isLeftDrawerOpen()) {
        layout.closeLeftDrawer()
    } else {
        layout.setActiveLeftTab('paragraphs')
    }
}

function handleToggleRightSidebar(): void {
    workspaceVm.coreVm.layout.toggleRightSidebar()
}

function handleOpenRules(): void {
    workspaceVm.setMainViewMode('markdown')
    workspaceVm.coreVm.files.openFile('rules.md')
}
</script>

<template>
    <header
        id="main-topbar"
        class="topbar-header shrink-0 flex items-center justify-between px-3 h-11 bg-[#202023] border-b border-[#333338] text-xs select-none z-30"
        aria-label="Pasek górny narzędzi"
    >
        <!-- LEWA STRONA: Brand, Projekt & Operacje na Plikach -->
        <div class="flex items-center gap-1.5 min-w-0">
            <div class="flex items-center gap-2 pr-2 py-0.5 border-r border-[#333338] min-w-0 shrink">
                <span class="text-blue-500 font-bold text-sm tracking-wider shrink-0">§</span>
                <span
                    id="project-name-display"
                    class="text-zinc-200 font-semibold truncate min-w-0 max-w-[96px] lg:max-w-[130px] 2xl:max-w-[200px]"
                    :title="displayProjectName"
                    >{{ displayProjectName }}</span
                >
                <span
                    id="project-dirty-indicator"
                    class="w-2 h-2 rounded-full bg-amber-400 shrink-0"
                    :class="{ hidden: !isDirty }"
                    title="Niezapisane zmiany"
                ></span>
            </div>

            <div class="topbar-group shrink-0">
                <button
                    class="topbar-btn"
                    type="button"
                    data-action="save"
                    :title="t('topbar.buttons.save') || 'Zapisz projekt (Ctrl+S)'"
                    @click="handleSave"
                >
                    <app-icon name="save" class="w-3.5 h-3.5 text-blue-400"></app-icon>
                    <span class="hidden lg:inline">{{
                        t('topbar.buttons.save') || 'Zapisz'
                    }}</span>
                </button>

                <button
                    class="topbar-btn"
                    type="button"
                    data-action="open-project"
                    :title="
                        t('topbar.buttons.open_project_tooltip') || 'Otwórz projekt (Ctrl+O)'
                    "
                    @click="handleOpenProject"
                >
                    <app-icon name="open" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                    <span class="hidden xl:inline">{{
                        t('topbar.buttons.open_project') || 'Otwórz'
                    }}</span>
                </button>

                <button
                    class="topbar-btn"
                    type="button"
                    data-action="restore-project"
                    :title="
                        t('topbar.buttons.restore_project_tooltip') ||
                        'Przywróć projekt z archiwum ZIP'
                    "
                    @click="handleRestoreProject"
                >
                    <app-icon name="import" class="w-3.5 h-3.5 text-amber-400"></app-icon>
                    <span class="hidden xl:inline">{{
                        t('topbar.buttons.restore_project') || 'Przywróć'
                    }}</span>
                </button>

                <button
                    class="topbar-btn"
                    type="button"
                    data-action="close-project"
                    :title="t('topbar.buttons.close_project_tooltip') || 'Zamknij projekt'"
                    @click="handleCloseProject"
                >
                    <app-icon name="close" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                    <span class="hidden xl:inline">{{
                        t('topbar.buttons.close_project') || 'Zamknij'
                    }}</span>
                </button>
            </div>

            <div class="topbar-divider shrink-0"></div>

            <div class="topbar-group shrink-0">
                <button
                    class="topbar-btn topbar-btn-icon-only"
                    type="button"
                    data-action="quick-search"
                    :title="t('topbar.buttons.search') || 'Szybkie szukanie (Ctrl+P)'"
                    @click="quickSearchVm.open()"
                >
                    <app-icon name="search" class="w-3.5 h-3.5 text-zinc-300"></app-icon>
                </button>
            </div>
        </div>

        <!-- ŚRODEK: Przełącznik Widoków, Walidacja & Playtest -->
        <div class="flex items-center gap-2 shrink-0">
            <div class="topbar-segmented" role="tablist" aria-label="Główny widok">
                <button
                    class="topbar-segmented-btn"
                    :class="{ active: isGraphMode }"
                    type="button"
                    data-action="show-graph"
                    role="tab"
                    :aria-selected="isGraphMode"
                    :title="t('topbar.buttons.view_graph') || 'Graf historii (Ctrl+1)'"
                    @click="workspaceVm.setMainViewMode('graph')"
                >
                    <app-icon name="graph" class="w-3.5 h-3.5"></app-icon>
                    <span class="hidden min-[960px]:inline">{{
                        t('topbar.buttons.view_graph') || 'Graf historii'
                    }}</span>
                </button>
                <button
                    class="topbar-segmented-btn"
                    :class="{ active: isMarkdownMode }"
                    type="button"
                    data-action="switch-markdown"
                    role="tab"
                    :aria-selected="isMarkdownMode"
                    :title="t('topbar.buttons.view_editor') || 'Edytor tekstu (Ctrl+2)'"
                    @click="workspaceVm.setMainViewMode('markdown')"
                >
                    <app-icon name="markdown" class="w-3.5 h-3.5"></app-icon>
                    <span class="hidden min-[960px]:inline">{{
                        t('topbar.buttons.view_editor') || 'Edytor tekstu'
                    }}</span>
                </button>
            </div>

            <div class="topbar-group">
                <button
                    class="topbar-btn"
                    type="button"
                    data-action="validate-graph"
                    :title="t('topbar.buttons.validate_graph') || 'Waliduj graf'"
                    @click="validationVm.runValidation(true)"
                >
                    <app-icon name="check" class="w-3.5 h-3.5 text-emerald-400"></app-icon>
                    <span class="hidden 2xl:inline">{{
                        t('topbar.buttons.validate_graph') || 'Waliduj graf'
                    }}</span>
                    <span
                        id="topbar-validation-badge"
                        class="topbar-badge ml-0.5"
                        :class="
                            validationVm.isClean.value
                                ? 'topbar-badge-ok'
                                : 'topbar-badge-warning'
                        "
                        >{{ validationVm.badgeText.value }}</span
                    >
                </button>

                <button
                    class="topbar-btn topbar-btn-icon-only"
                    type="button"
                    data-action="zoom-fit"
                    :title="t('topbar.buttons.zoom_fit') || 'Dopasuj widok grafu'"
                    @click="graphBridge.centerGraph(true)"
                >
                    <app-icon name="zoom-reset" class="w-3.5 h-3.5 text-zinc-300"></app-icon>
                </button>
            </div>

            <div class="topbar-divider hidden sm:block"></div>

            <div class="topbar-group">
                <button
                    class="topbar-btn hover:text-amber-400"
                    type="button"
                    data-action="open-game-rules"
                    :title="t('topbar.buttons.game_rules_tooltip') || 'Zasady gry (F3)'"
                    @click="handleOpenRules"
                >
                    <app-icon name="book" class="w-3.5 h-3.5 text-amber-400"></app-icon>
                    <span class="hidden 2xl:inline">{{
                        t('topbar.buttons.game_rules') || 'Zasady gry'
                    }}</span>
                </button>

                <button
                    class="topbar-btn hover:text-emerald-400"
                    type="button"
                    data-action="run-game"
                    :title="t('topbar.buttons.playtest') || 'Testuj grę (F5)'"
                    @click="modalCoordinator.openPlaytest()"
                >
                    <app-icon name="play" class="w-3.5 h-3.5 text-emerald-400"></app-icon>
                    <span class="hidden xl:inline">{{
                        t('topbar.buttons.playtest') || 'Testuj grę'
                    }}</span>
                </button>
            </div>
        </div>

        <!-- PRAWA STRONA: Panele Boczne, Eksport, Narzędzia -->
        <div class="flex items-center gap-1.5 shrink-0">
            <div class="topbar-group">
                <button
                    class="topbar-btn topbar-btn-icon-only"
                    :class="{ active: isLeftOpen }"
                    type="button"
                    data-action="toggle-left-drawer"
                    :title="t('topbar.buttons.left_panel') || 'Panel lewy (Ctrl+B)'"
                    @click="handleToggleLeftDrawer"
                >
                    <app-icon name="sidebar-left" class="w-3.5 h-3.5 text-zinc-300"></app-icon>
                </button>
                <button
                    class="topbar-btn topbar-btn-icon-only"
                    :class="{ active: isRightOpen }"
                    type="button"
                    data-action="toggle-right-sidebar"
                    :title="t('topbar.buttons.right_panel') || 'Panel prawy (Ctrl+Alt+B)'"
                    @click="handleToggleRightSidebar"
                >
                    <app-icon name="sidebar-right" class="w-3.5 h-3.5 text-zinc-300"></app-icon>
                </button>
            </div>

            <div class="topbar-divider"></div>

            <button
                class="topbar-btn topbar-btn-primary"
                type="button"
                data-action="export-game"
                :title="t('topbar.buttons.export') || 'Eksportuj projekt'"
                @click="modalCoordinator.openExportModal()"
            >
                <app-icon name="export" class="w-3.5 h-3.5 text-white"></app-icon>
                <span class="hidden lg:inline">{{
                    t('topbar.buttons.export') || 'Eksportuj'
                }}</span>
            </button>

            <div class="topbar-divider"></div>

            <div class="topbar-group">
                <button
                    class="topbar-btn topbar-btn-icon-only"
                    type="button"
                    data-action="open-assets"
                    :title="t('topbar.buttons.assets') || 'Zasoby graficzne'"
                    @click="modalCoordinator.openAssetManager()"
                >
                    <app-icon name="image" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                </button>
                <button
                    class="topbar-btn topbar-btn-icon-only"
                    type="button"
                    data-action="open-settings"
                    :title="t('topbar.buttons.settings') || 'Ustawienia'"
                    @click="workspaceVm.setLeftTab('settings')"
                >
                    <app-icon name="settings" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                </button>
                <button
                    class="topbar-btn topbar-btn-icon-only"
                    type="button"
                    data-action="open-help"
                    :title="t('topbar.buttons.help') || 'Pomoc i skróty'"
                    @click="modalCoordinator.openHelpShortcuts()"
                >
                    <app-icon name="help" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                </button>
            </div>
        </div>
    </header>
</template>
