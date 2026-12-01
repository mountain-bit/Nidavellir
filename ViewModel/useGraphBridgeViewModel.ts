import { type Ref, ref, type ShallowRef, shallowRef } from 'vue'

import type { Paragraph } from '../Model/Paragraph'
import type { Scene } from '../Model/Scene'
import type { StoryGraph } from '../Modules/Graph'

export interface IGraphBridgeViewModel {
    graphInstance: ShallowRef<StoryGraph | null>
    zoomPercentage: Ref<number>
    showGrid: Ref<boolean>
    setGraphInstance: (instance: StoryGraph | null) => void
    renderGraph: (preserveViewport?: boolean) => void
    focusElement: (elementId: string, animate?: boolean) => void
    centerGraph: (animate?: boolean) => void
    zoomIn: () => void
    zoomOut: () => void
    resetZoom: () => void
    syncZoomPercentage: () => void
    setShowGrid: (visible: boolean) => void
    updateNodeColors: (paragraphs: Paragraph[], scenes: Scene[]) => void
    updateSceneBadges: (scenes: Scene[]) => void
}

const GRID_STORAGE_KEY = 'gamebook_setting_show_grid'

function readInitialGridPref(): boolean {
    if (typeof localStorage === 'undefined') return true
    const raw = localStorage.getItem(GRID_STORAGE_KEY)
    return raw !== null ? raw === 'true' : true
}

export function createGraphBridgeViewModel(): IGraphBridgeViewModel {
    const graphInstance = shallowRef<StoryGraph | null>(null)
    const zoomPercentage = ref<number>(100)
    const showGrid = ref<boolean>(readInitialGridPref())

    function syncZoomPercentage(): void {
        const inst = graphInstance.value
        if (inst && typeof inst.getZoomPercentage === 'function') {
            zoomPercentage.value = inst.getZoomPercentage()
        }
    }

    function setGraphInstance(instance: StoryGraph | null): void {
        graphInstance.value = instance
        syncZoomPercentage()
    }

    function renderGraph(preserveViewport: boolean = true): void {
        graphInstance.value?.render(preserveViewport)
        syncZoomPercentage()
    }

    function focusElement(elementId: string, animate: boolean = true): void {
        if (!elementId) return
        graphInstance.value?.focusOnElement(elementId, animate)
        syncZoomPercentage()
    }

    function centerGraph(animate: boolean = true): void {
        const inst = graphInstance.value as
            (StoryGraph & { centerGraph?: (anim?: boolean) => void }) | null
        if (inst?.centerGraph) {
            inst.centerGraph(animate)
        } else {
            inst?.resetZoom()
        }
        syncZoomPercentage()
    }

    function zoomIn(): void {
        graphInstance.value?.zoomIn()
        syncZoomPercentage()
    }

    function zoomOut(): void {
        graphInstance.value?.zoomOut()
        syncZoomPercentage()
    }

    function resetZoom(): void {
        graphInstance.value?.resetZoom()
        syncZoomPercentage()
    }

    function setShowGrid(visible: boolean): void {
        showGrid.value = visible
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(GRID_STORAGE_KEY, String(visible))
        }
    }

    function updateNodeColors(paragraphs: Paragraph[], scenes: Scene[]): void {
        graphInstance.value?.updateParagraphNodeColors(paragraphs, scenes)
    }

    function updateSceneBadges(scenes: Scene[]): void {
        graphInstance.value?.updateSceneNodeBadges(scenes)
    }

    return {
        graphInstance,
        zoomPercentage,
        showGrid,
        setGraphInstance,
        renderGraph,
        focusElement,
        centerGraph,
        zoomIn,
        zoomOut,
        resetZoom,
        syncZoomPercentage,
        setShowGrid,
        updateNodeColors,
        updateSceneBadges,
    }
}

let sharedGraphBridgeVm: IGraphBridgeViewModel | null = null

export function useGraphBridgeViewModel(): IGraphBridgeViewModel {
    if (!sharedGraphBridgeVm) {
        sharedGraphBridgeVm = createGraphBridgeViewModel()
    }
    return sharedGraphBridgeVm
}

export function resetGraphBridgeViewModel(): void {
    sharedGraphBridgeVm = null
}
