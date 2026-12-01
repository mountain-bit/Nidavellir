<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { Paragraph } from '../../../Model/Paragraph'
import { Scene } from '../../../Model/Scene'
import { StoryGraph } from '../../../Modules/Graph'
import { t as staticT } from '../../../Utils/i18n/translate'
import { toast } from '../../../Utils/ui/toast'
import {
    useContextMenuViewModel,
    useGraphBridgeViewModel,
    useI18nViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const graphBridge = useGraphBridgeViewModel()
const contextVm = useContextMenuViewModel()

const canvasRef = ref<HTMLElement | null>(null)
const nodesLayerRef = ref<HTMLElement | null>(null)
const zoomPercent = ref<number>(100)
const selectedCount = ref<number>(0)
const isGridVisible = ref<boolean>(
    typeof localStorage !== 'undefined'
        ? localStorage.getItem('gamebook_setting_show_grid') !== 'false'
        : true
)

let storyGraph: StoryGraph | null = null

const selectionLabel = computed<string>(() =>
    t('graph.selection.selected_count', { count: selectedCount.value })
)

function syncZoomBadge(): void {
    if (storyGraph) {
        zoomPercent.value = storyGraph.getZoomPercentage()
    }
}

function handleZoomOut(): void {
    storyGraph?.zoomOut()
    syncZoomBadge()
}

function handleZoomIn(): void {
    storyGraph?.zoomIn()
    syncZoomBadge()
}

function handleZoomReset(): void {
    storyGraph?.resetZoom()
    syncZoomBadge()
}

function handleZoomFit(): void {
    storyGraph?.center(true)
    syncZoomBadge()
}

function handleCreateSceneFromSelection(): void {
    const created = storyGraph?.createSceneFromSelection()
    if (created) {
        projectVm.addScene(created)
        storyGraph?.render(true)
        workspaceVm.coreVm.selection.selectElement(created, 'scene')
    }
}

function handleClearSelection(): void {
    storyGraph?.clearSelection()
    selectedCount.value = 0
}

function handleDrop(e: DragEvent): void {
    e.preventDefault()
    if (!storyGraph || !canvasRef.value) return

    const dt = e.dataTransfer
    if (!dt) return
    const type =
        dt.getData('application/x-entity-type') ||
        dt.getData('application/x-sgp-type') ||
        dt.getData('text/plain')
    const id = dt.getData('application/x-entity-id') || dt.getData('application/x-sgp-id')
    if (!type || !id) return

    const cy = storyGraph.getCyInstance()
    const rect = canvasRef.value.getBoundingClientRect()
    const pan = cy ? cy.pan() : { x: 0, y: 0 }
    const zoom = cy ? cy.zoom() : 1
    const modelPos = {
        x: Math.round((e.clientX - rect.left - pan.x) / zoom),
        y: Math.round((e.clientY - rect.top - pan.y) / zoom),
    }

    if (type === 'scene') {
        const scene = projectVm.scenes.value.find(s => s.getId() === id)
        if (scene) {
            storyGraph.addSceneToGraph(scene, modelPos)
            projectVm.notifyMutated()
        }
    } else if (type === 'paragraph') {
        const p = projectVm.paragraphs.value.find(x => x.getId() === id)
        if (p) {
            p.setPosition(modelPos)
            storyGraph.render(true)
            projectVm.notifyMutated()
        }
    }
}

function onWindowResize(): void {
    storyGraph?.resize()
}

function onGridSettingChanged(e: Event): void {
    const custom = e as CustomEvent<{ visible?: boolean }>
    if (typeof custom.detail?.visible === 'boolean') {
        isGridVisible.value = custom.detail.visible
    }
}

onMounted(() => {
    if (!canvasRef.value || !nodesLayerRef.value) return

    projectVm.ensureStartParagraph()

    storyGraph = new StoryGraph({
        canvasContainer: canvasRef.value,
        nodesLayer: nodesLayerRef.value,
        getParagraphs: (): Paragraph[] => projectVm.paragraphs.value,
        getScenes: (): Scene[] => projectVm.scenes.value,
        getTags: () => projectVm.tags.value,
        getCharacters: () => projectVm.characters.value,
        getLocations: () => projectVm.locations.value,
        t: (key, params) => staticT(key, params),
        onToast: (level, msg, title) => {
            if (level === 'error') toast.error(msg, title)
            else if (level === 'warning') toast.warning(msg, title)
            else toast.success(msg, title)
        },
        onSelectParagraph: (p, parentScene) => {
            workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
            workspaceVm.coreVm.selection.selectElement(p, 'paragraph', parentScene)
        },
        onSelectScene: s => {
            workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
            workspaceVm.coreVm.selection.selectElement(s, 'scene')
        },
        onParagraphContextMenu: (p, x, y) => {
            contextVm.openMenu(x, y, p, 'paragraph')
        },
        onSceneContextMenu: (s, x, y) => {
            contextVm.openMenu(x, y, s, 'scene')
        },
        onItemAssigned: () => {
            projectVm.notifyMutated()
            storyGraph?.render(true)
        },
        onSelectChoice: (choice, src) => {
            workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
            workspaceVm.coreVm.selection.selectElement(choice, 'choice', src)
        },
        onCreateParagraph: title => {
            const newP = workspaceVm.coreVm.factory.createParagraph(title)
            projectVm.addParagraph(newP)
            return newP
        },
        onCreateScene: (name, position, width, height, assignedParagraphs) => {
            const newScene = workspaceVm.coreVm.factory.createScene(name)
            newScene.setPosition(position)
            newScene.setWidth(width)
            newScene.setHeight(height)
            if (Array.isArray(assignedParagraphs)) {
                newScene.setParagraphs(assignedParagraphs)
            }
            projectVm.addScene(newScene)
            return newScene
        },
        onCreateConnection: (src, dst, label) => {
            const created = workspaceVm.coreVm.graph.createChoice(src, dst, label)
            projectVm.notifyMutated()
            return created
        },
        onGraphModified: () => {
            projectVm.notifyMutated()
        },
        onSceneAssignmentChange: () => {
            projectVm.notifyMutated()
        },
        onZoomChange: zoom => {
            zoomPercent.value = Math.round(zoom * 100)
        },
        onSelectionChange: ids => {
            selectedCount.value = ids.length
        },
    })

    graphBridge.setGraphInstance(storyGraph)
    storyGraph.render(false)
    syncZoomBadge()

    window.addEventListener('resize', onWindowResize)
    window.addEventListener('sgp:grid-visibility-changed', onGridSettingChanged)
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', onWindowResize)
    window.removeEventListener('sgp:grid-visibility-changed', onGridSettingChanged)
    graphBridge.setGraphInstance(null)
    storyGraph?.destroy()
    storyGraph = null
})
</script>

<template>
    <section
        id="graph-container"
        class="flex-1 flex flex-col min-h-0 relative w-full h-full"
        :aria-label="t('graph.title')"
    >
        <div
            id="story-graph-wrapper"
            class="flex-1 min-h-0 relative overflow-hidden w-full h-full"
            @dragover.prevent
            @drop="handleDrop"
        >
            <svg
                id="graph-grid-svg"
                class="absolute inset-0 w-full h-full pointer-events-none"
                :class="{ hidden: !isGridVisible }"
                xmlns="http://www.w3.org/2000/svg"
            >
                <defs>
                    <pattern
                        id="graph-dashed-grid-pattern"
                        width="40"
                        height="40"
                        patternUnits="userSpaceOnUse"
                    >
                        <path
                            d="M 40 0 L 0 0 0 40"
                            fill="none"
                            stroke="#2c2c34"
                            stroke-width="1"
                            stroke-dasharray="3 3"
                        />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#graph-dashed-grid-pattern)" />
            </svg>
            <div id="story-graph" ref="canvasRef" class="absolute inset-0 w-full h-full"></div>
            <div
                id="graph-nodes-layer"
                ref="nodesLayerRef"
                class="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            ></div>

            <div
                id="graph-selection-marquee"
                class="hidden pointer-events-none absolute z-20 border border-dashed border-blue-400 bg-blue-500/15 rounded"
            ></div>

            <div
                id="graph-selection-toolbar"
                class="absolute top-4 left-1/2 -translate-x-1/2 z-30 items-center bg-[#202023]/95 backdrop-blur-md border border-blue-500/40 rounded-lg shadow-2xl p-1.5 px-3 gap-2.5 select-none"
                :class="selectedCount > 1 ? 'flex' : 'hidden'"
                role="toolbar"
                :aria-label="t('common.selection_toolbar')"
            >
                <div
                    class="flex items-center gap-1.5 text-xs font-medium text-zinc-300 pr-2 border-r border-zinc-700"
                >
                    <app-icon name="paragraph" class="w-3.5 h-3.5 text-blue-400"></app-icon>
                    <span id="graph-selection-count-text">{{ selectionLabel }}</span>
                </div>
                <button
                    id="btn-selection-create-scene"
                    type="button"
                    class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 transition-all cursor-pointer shadow-sm"
                    :title="t('graph.selection.create_scene_title')"
                    @click="handleCreateSceneFromSelection"
                >
                    <app-icon name="scene" class="w-3.5 h-3.5 text-white"></app-icon>
                    <span>{{ t('graph.selection.create_scene') }}</span>
                    <span class="text-[10px] opacity-75 font-normal">(Ctrl+G)</span>
                </button>
                <button
                    id="btn-selection-clear"
                    type="button"
                    class="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all cursor-pointer"
                    :title="t('graph.selection.clear_selection_title')"
                    :aria-label="t('graph.selection.clear_selection')"
                    @click="handleClearSelection"
                >
                    <app-icon name="close" class="w-3.5 h-3.5"></app-icon>
                </button>
            </div>

            <div
                id="graph-zoom-toolbar"
                class="absolute bottom-4 right-4 z-30 flex items-center bg-[#202023]/90 backdrop-blur-md border border-[#333338] rounded-lg shadow-2xl p-1 gap-1 select-none"
                :aria-label="t('common.zoom_toolbar')"
            >
                <button
                    id="btn-graph-zoom-out"
                    type="button"
                    class="w-7 h-7 flex items-center justify-center rounded text-[#a1a1aa] hover:text-white hover:bg-[#2e2e33] active:scale-95 transition-all cursor-pointer font-bold text-sm"
                    :title="t('graph.zoom_out')"
                    :aria-label="t('graph.zoom_out')"
                    @click="handleZoomOut"
                >
                    <app-icon name="zoom-out" class="w-4 h-4"></app-icon>
                </button>

                <button
                    id="btn-graph-zoom-reset"
                    type="button"
                    class="px-2 h-7 flex items-center justify-center rounded text-xs font-semibold text-[#e4e4e7] hover:text-white hover:bg-[#2e2e33] active:scale-95 transition-all cursor-pointer min-w-[54px] text-center"
                    :title="t('graph.zoom_reset')"
                    :aria-label="t('common.zoom_reset_aria')"
                    @click="handleZoomReset"
                >
                    <span id="graph-zoom-level-badge">{{ zoomPercent }}%</span>
                </button>

                <button
                    id="btn-graph-zoom-in"
                    type="button"
                    class="w-7 h-7 flex items-center justify-center rounded text-[#a1a1aa] hover:text-white hover:bg-[#2e2e33] active:scale-95 transition-all cursor-pointer font-bold text-sm"
                    :title="t('graph.zoom_in')"
                    :aria-label="t('graph.zoom_in')"
                    @click="handleZoomIn"
                >
                    <app-icon name="zoom-in" class="w-4 h-4"></app-icon>
                </button>

                <div class="w-[1px] h-4 bg-[#333338] mx-0.5"></div>

                <button
                    id="btn-graph-zoom-fit"
                    type="button"
                    class="w-7 h-7 flex items-center justify-center rounded text-[#a1a1aa] hover:text-white hover:bg-[#2e2e33] active:scale-95 transition-all cursor-pointer"
                    :title="t('graph.zoom_fit')"
                    :aria-label="t('graph.zoom_fit')"
                    @click="handleZoomFit"
                >
                    <app-icon name="zoom-reset" class="w-3.5 h-3.5"></app-icon>
                </button>
            </div>
        </div>
    </section>
</template>
