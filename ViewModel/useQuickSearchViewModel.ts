import { computed, type ComputedRef, type Ref, ref } from 'vue'

import type { Paragraph } from '../Model/Paragraph'
import type { Scene } from '../Model/Scene'
import {
    getAllProjectObjects,
    type IQuickSearchCandidate,
    type QuickSearchCategory,
    searchProjectObjects,
} from '../Services/search/QuickSearchService'
import { t } from '../Utils/i18n/translate'
import { toast } from '../Utils/ui/toast'
import type { IIdentifiableEntity } from './MainWindowViewModel'
import { useGraphBridgeViewModel } from './useGraphBridgeViewModel'
import { useProjectViewModel } from './useProjectViewModel'
import { useWorkspaceViewModel } from './useWorkspaceViewModel'

export interface IQuickSearchViewModel {
    isOpen: Ref<boolean>
    query: Ref<string>
    selectedCategory: Ref<QuickSearchCategory>
    selectedIndex: Ref<number>
    allItems: ComputedRef<IQuickSearchCandidate[]>
    results: ComputedRef<IQuickSearchCandidate[]>
    categoryCounts: ComputedRef<Record<string, number>>
    open: () => void
    close: () => void
    setCategory: (category: QuickSearchCategory) => void
    clearQuery: () => void
    moveSelection: (delta: number) => void
    executeItem: (item: IQuickSearchCandidate) => void
    executeSelected: () => void
}

export function createQuickSearchViewModel(): IQuickSearchViewModel {
    const isOpen = ref<boolean>(false)
    const query = ref<string>('')
    const selectedCategory = ref<QuickSearchCategory>('all')
    const selectedIndex = ref<number>(0)

    const allItems = computed<IQuickSearchCandidate[]>(() => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        void projectVm.revision.value
        return getAllProjectObjects(projectVm.project.value, workspaceVm.filesCache)
    })

    const categoryCounts = computed<Record<string, number>>(() => {
        const counts: Record<string, number> = { all: allItems.value.length }
        for (const item of allItems.value) {
            counts[item.category] = (counts[item.category] || 0) + 1
        }
        return counts
    })

    const results = computed<IQuickSearchCandidate[]>(() => {
        return searchProjectObjects(allItems.value, query.value, selectedCategory.value).slice(
            0,
            50
        )
    })

    function open(): void {
        isOpen.value = true
        query.value = ''
        selectedCategory.value = 'all'
        selectedIndex.value = 0
    }

    function close(): void {
        isOpen.value = false
    }

    function setCategory(category: QuickSearchCategory): void {
        selectedCategory.value = category
        selectedIndex.value = 0
    }

    function clearQuery(): void {
        query.value = ''
        selectedIndex.value = 0
    }

    function moveSelection(delta: number): void {
        const count = results.value.length
        if (count === 0) {
            selectedIndex.value = 0
            return
        }
        selectedIndex.value = (selectedIndex.value + delta + count) % count
    }

    function executeItem(item: IQuickSearchCandidate): void {
        if (!item) return
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()

        const { type, entity, id } = item
        const targetId =
            id ||
            (entity && typeof (entity as Paragraph).getId === 'function'
                ? (entity as Paragraph).getId()
                : '')

        workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)

        if (type === 'paragraph' || type === 'scene') {
            workspaceVm.setMainViewMode('graph')
            workspaceVm.coreVm.selection.selectElement(entity as Paragraph | Scene, type)
            if (targetId) {
                graphBridge.focusElement(targetId, true)
            }
            toast.info(
                type === 'paragraph'
                    ? t('common.opened_details_toast', { title: item.title })
                    : t('common.selected_scene_toast', { title: item.title }),
                type === 'paragraph' ? t('graph.title') : t('details.type_scene')
            )
        } else {
            if (type === 'character' || type === 'template') {
                workspaceVm.setLeftTab('characters')
            } else if (type === 'location') {
                workspaceVm.setLeftTab('locations')
            } else if (type === 'item') {
                workspaceVm.setLeftTab('items')
            } else if (
                type === 'stat' ||
                type === 'skill' ||
                type === 'parameter' ||
                type === 'feature'
            ) {
                workspaceVm.setLeftTab('traits')
            } else if (type === 'tag') {
                workspaceVm.setLeftTab('tags')
            } else if (type === 'player_character') {
                workspaceVm.setLeftTab('main-character')
            }

            workspaceVm.coreVm.selection.selectElement(entity as IIdentifiableEntity, type)
            toast.info(t('common.opened_details_toast', { title: item.title }), item.typeLabel)
        }

        close()
    }

    function executeSelected(): void {
        const list = results.value
        if (list.length === 0) return
        const idx = Math.min(Math.max(selectedIndex.value, 0), list.length - 1)
        executeItem(list[idx])
    }

    return {
        isOpen,
        query,
        selectedCategory,
        selectedIndex,
        allItems,
        results,
        categoryCounts,
        open,
        close,
        setCategory,
        clearQuery,
        moveSelection,
        executeItem,
        executeSelected,
    }
}

let sharedQuickSearchVm: IQuickSearchViewModel | null = null

export function useQuickSearchViewModel(): IQuickSearchViewModel {
    if (!sharedQuickSearchVm) {
        sharedQuickSearchVm = createQuickSearchViewModel()
    }
    return sharedQuickSearchVm
}

export function resetQuickSearchViewModel(): void {
    sharedQuickSearchVm = null
}
