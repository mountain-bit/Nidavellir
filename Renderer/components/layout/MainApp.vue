<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { AutoSaveService } from '../../../Services'
import { toast } from '../../../Utils/ui/toast'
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
import { useGlobalHotkeys } from '../../composables/useGlobalHotkeys'
import { usePanelResizer } from '../../composables/usePanelResizer'
import { bootstrapMainWorkspace } from '../../composables/useWorkspaceBootstrap'
import CenterWorkspace from '../canvas/CenterWorkspace.vue'
import WorkspacePopoversAndMenus from '../common/WorkspacePopoversAndMenus.vue'
import LeftDrawer from '../drawer/LeftDrawer.vue'
import LeftIconRail from '../drawer/LeftIconRail.vue'
import RightInspectorSidebar from '../inspector/RightInspectorSidebar.vue'
import ModalsHost from '../modals/ModalsHost.vue'
import TopBar from './TopBar.vue'

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const projectActions = useProjectActionsViewModel()
const modalCoordinator = useModalCoordinator()
const quickSearchVm = useQuickSearchViewModel()
const validationVm = useValidationModalViewModel()
const graphBridge = useGraphBridgeViewModel()

usePanelResizer({
    leftDrawerWidth: workspaceVm.leftDrawerWidth,
    rightSidebarWidth: workspaceVm.rightSidebarWidth,
    isRightSidebarCollapsed: workspaceVm.isRightSidebarCollapsed,
    activeLeftTab: workspaceVm.activeLeftTab,
    onResizeEnd: () => {
        graphBridge.graphInstance.value?.resize()
    },
})

useGlobalHotkeys({
    onSave: () => {
        void projectActions.saveProject()
    },
    onOpenProject: () => {
        void projectActions.openProjectWithConfirm()
    },
    onQuickSearch: () => quickSearchVm.open(),
    onSwitchToGraph: () => workspaceVm.setMainViewMode('graph'),
    onSwitchToMarkdown: () => workspaceVm.setMainViewMode('markdown'),
    onToggleLeftDrawer: () => {
        const layout = workspaceVm.coreVm.layout
        if (layout.isLeftDrawerOpen()) {
            layout.closeLeftDrawer()
        } else {
            layout.setActiveLeftTab('paragraphs')
        }
    },
    onToggleRightSidebar: () => workspaceVm.coreVm.layout.toggleRightSidebar(),
    onOpenHelp: () => modalCoordinator.openHelpShortcuts(),
    onOpenRules: () => {
        workspaceVm.setMainViewMode('markdown')
        workspaceVm.coreVm.files.openFile('rules.md')
    },
    onPlaytest: () => modalCoordinator.openPlaytest(),
    onValidateGraph: () => validationVm.runValidation(true),
    onDeleteSelectedParagraph: () => {
        const sel = workspaceVm.selectedItem.value
        if (sel && sel.type === 'paragraph' && sel.entity) {
            const p = sel.entity as { getId: () => string; getTitle?: () => string; getIsStart?: () => boolean }
            if (p.getIsStart?.()) {
                toast.warning(
                    t('graph.start_node_cannot_be_deleted') ||
                        'Węzeł START nie może zostać usunięty'
                )
                return
            }
            if (
                window.confirm(
                    t('context_menu.confirm_delete', {
                        name: p.getTitle?.() || p.getId(),
                    })
                )
            ) {
                projectVm.removeParagraph(p.getId())
                workspaceVm.coreVm.selection.clearSelection()
                graphBridge.renderGraph(true)
                toast.success(t('toast.paragraph_deleted') || 'Paragraf został usunięty')
            }
        }
    },
})

onMounted(async () => {
    await bootstrapMainWorkspace(projectVm, workspaceVm)
    if (AutoSaveService.isAutoSaveEnabled()) {
        AutoSaveService.startAutoSave({
            projectVm,
            workspaceVm,
            saveFn: async ({ isAutoSave }) => projectActions.saveProject({ isAutoSave }),
        })
    }
})

onBeforeUnmount(() => {
    AutoSaveService.stopAutoSave()
})
</script>

<template>
    <div
        class="h-screen w-screen overflow-hidden bg-[#141517] text-[#dcdde0] flex flex-col font-sans select-none"
    >
        <TopBar />
        <div class="flex flex-1 min-h-0 overflow-hidden relative">
            <LeftIconRail />
            <LeftDrawer />
            <div
                id="left-resizer"
                class="resizer-line"
                :class="{ collapsed: workspaceVm.activeLeftTab.value === null }"
                :title="t('common.resizer_title')"
            ></div>
            <CenterWorkspace />
            <div
                id="right-resizer"
                class="resizer-line"
                :class="{ collapsed: workspaceVm.isRightSidebarCollapsed.value }"
                :title="t('common.resizer_title')"
            ></div>
            <RightInspectorSidebar />
        </div>
        <div
            id="toast-container"
            class="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none"
        ></div>
        <WorkspacePopoversAndMenus />
        <ModalsHost />
    </div>
</template>
