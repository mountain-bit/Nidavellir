import { computed, type ComputedRef, triggerRef } from 'vue'

import type { Choice } from '../Model/Choice'
import type { Location } from '../Model/Location'
import type { NPC } from '../Model/NPC'
import type { NPC_Template } from '../Model/NPC_Template'
import type { Paragraph } from '../Model/Paragraph'
import type { PlayerCharacter } from '../Model/PlayerCharacter'
import type { Scene } from '../Model/Scene'
import type { IIdentifiableEntity } from './mainWindow/types'
import type { IHistoryItem } from './MainWindowViewModel'
import { useGraphBridgeViewModel } from './useGraphBridgeViewModel'
import { useProjectViewModel } from './useProjectViewModel'
import { useWorkspaceViewModel } from './useWorkspaceViewModel'

export interface IInspectorViewModel {
    selectedItem: ComputedRef<IHistoryItem | null>
    history: ComputedRef<IHistoryItem[]>
    isCollapsed: ComputedRef<boolean>
    sidebarWidth: ComputedRef<number>
    notifyMutated: (rerenderGraph?: boolean) => void
    openEntityMarkdown: (
        entity: Paragraph | Scene | Location | NPC | NPC_Template | PlayerCharacter | object
    ) => void
    selectHistoryItem: (item: IHistoryItem) => void
    closeHistoryItem: (id: string) => void
    closeAllHistory: () => void
    toggleCollapsed: () => void
    expand: () => void
}

export function useInspectorViewModel(): IInspectorViewModel {
    const projectVm = useProjectViewModel()
    const workspaceVm = useWorkspaceViewModel()
    const graphBridge = useGraphBridgeViewModel()

    const selectedItem = computed<IHistoryItem | null>(() => workspaceVm.selectedItem.value)
    const history = computed<IHistoryItem[]>(() => workspaceVm.selectionHistory.value)
    const isCollapsed = computed<boolean>(() => workspaceVm.isRightSidebarCollapsed.value)
    const sidebarWidth = computed<number>(() => workspaceVm.rightSidebarWidth.value)

    function notifyMutated(rerenderGraph = false): void {
        projectVm.notifyMutated()
        triggerRef(workspaceVm.coreVm.selection.selectedItemRef)
        if (rerenderGraph) {
            graphBridge.renderGraph(true)
        }
    }

    function openEntityMarkdown(
        entity: Paragraph | Scene | Location | NPC | NPC_Template | PlayerCharacter | object
    ): void {
        const current = selectedItem.value
        if (!current || current.entity !== entity) {
            workspaceVm.coreVm.selection.selectElement(
                entity as IIdentifiableEntity,
                current?.type || 'paragraph'
            )
        }
        const opened = workspaceVm.coreVm.files.openOrCreateDescriptionFile(
            'text',
            workspaceVm.filesCache
        )
        if (opened.fileName && workspaceVm.getFileContent(opened.fileName) === undefined) {
            workspaceVm.setFileContent(opened.fileName, opened.content)
        }
        workspaceVm.setMainViewMode('markdown')
    }

    function selectHistoryItem(item: IHistoryItem): void {
        workspaceVm.coreVm.selection.selectElement(item.entity, item.type, item.parent)
        if (item.type === 'paragraph' || item.type === 'scene') {
            graphBridge.focusElement(item.id, true)
        }
    }

    function closeHistoryItem(id: string): void {
        workspaceVm.coreVm.selection.closeHistoryItem(id)
    }

    function closeAllHistory(): void {
        workspaceVm.coreVm.selection.closeAllHistory()
    }

    function toggleCollapsed(): void {
        workspaceVm.coreVm.layout.toggleRightSidebar()
    }

    function expand(): void {
        workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
    }

    return {
        selectedItem,
        history,
        isCollapsed,
        sidebarWidth,
        notifyMutated,
        openEntityMarkdown,
        selectHistoryItem,
        closeHistoryItem,
        closeAllHistory,
        toggleCollapsed,
        expand,
    }
}

export function getChoiceLabel(ch: Choice): string {
    return ch.getTitle() || ch.getId()
}
