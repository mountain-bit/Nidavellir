<script setup lang="ts">
import { ref } from 'vue'

import type { Paragraph } from '../../../Model/Paragraph'
import type { Scene } from '../../../Model/Scene'
import {
    useContextMenuViewModel,
    useDrawerViewModel,
    useI18nViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const { t } = useI18nViewModel()
const workspaceVm = useWorkspaceViewModel()
const projectVm = useProjectViewModel()
const drawerVm = useDrawerViewModel()
const contextVm = useContextMenuViewModel()

const showSceneForm = ref<boolean>(false)
const newSceneName = ref<string>('')
const showTagForm = ref<boolean>(false)
const newTagName = ref<string>('')
const dragOverTargetId = ref<string | null>(null)

function handleDragStart(e: DragEvent, type: string, id: string): void {
    if (!e.dataTransfer) return
    e.dataTransfer.effectAllowed = 'copyMove'
    e.dataTransfer.setData('text/plain', type)
    e.dataTransfer.setData('application/x-entity-type', type)
    e.dataTransfer.setData('application/x-entity-id', id)
    e.dataTransfer.setData(`application/x-${type}-id`, id)
    e.dataTransfer.setData('application/x-sgp-type', type)
    e.dataTransfer.setData('application/x-sgp-id', id)
}

function extractDroppedEntity(
    dt: DataTransfer | null
): { type: 'tag' | 'character' | 'location'; id: string } | null {
    if (!dt) return null
    const rawType =
        dt.getData('application/x-entity-type') || dt.getData('application/x-sgp-type') || ''
    const rawId = dt.getData('application/x-entity-id') || dt.getData('application/x-sgp-id') || ''
    if (
        (rawType === 'tag' || rawType === 'character' || rawType === 'location') &&
        rawId
    ) {
        return { type: rawType, id: rawId }
    }
    const tagId = dt.getData('application/x-tag-id')
    if (tagId) return { type: 'tag', id: tagId }
    const charId = dt.getData('application/x-character-id')
    if (charId) return { type: 'character', id: charId }
    const locId = dt.getData('application/x-location-id')
    if (locId) return { type: 'location', id: locId }
    return null
}

function handleDragOverTarget(e: DragEvent, targetId: string): void {
    const dt = e.dataTransfer
    if (!dt) return
    const types = Array.from(dt.types || [])
    const acceptable =
        types.includes('application/x-entity-type') ||
        types.includes('application/x-tag-id') ||
        types.includes('application/x-character-id') ||
        types.includes('application/x-location-id') ||
        types.includes('application/x-sgp-type')
    if (!acceptable) return
    e.preventDefault()
    dt.dropEffect = 'copy'
    dragOverTargetId.value = targetId
}

function handleDragLeaveTarget(targetId: string): void {
    if (dragOverTargetId.value === targetId) {
        dragOverTargetId.value = null
    }
}

function handleDropOnTarget(e: DragEvent, target: Paragraph | Scene, targetId: string): void {
    dragOverTargetId.value = null
    const dropped = extractDroppedEntity(e.dataTransfer)
    if (!dropped) return
    e.preventDefault()
    e.stopPropagation()
    drawerVm.assignEntityToTarget(target, dropped.type, dropped.id)
}

function handleCreateScene(): void {
    drawerVm.createScene(newSceneName.value)
    newSceneName.value = ''
    showSceneForm.value = false
}

function handleCreateTag(): void {
    drawerVm.createTag(newTagName.value)
    newTagName.value = ''
    showTagForm.value = false
}

function isSelected(type: string, id: string): boolean {
    const sel = workspaceVm.selectedItem.value
    return !!sel && sel.type === type && sel.id === id
}

function getParagraphCardClass(p: Paragraph): string {
    const selected = isSelected('paragraph', p.getId())
    const dragOver = dragOverTargetId.value === p.getId()
    const ring = dragOver
        ? 'ring-2 ring-blue-400 border-blue-400'
        : selected
          ? 'ring-1 ring-[#4f6b8a]'
          : ''

    if (p.getIsStart()) {
        return `bg-[#18201b] border border-[#357357]/70 hover:border-[#499875] ${ring}`
    }
    if (p.getIsEnd()) {
        return `bg-[#201518] border border-[#9f2a40]/60 hover:border-rose-400/80 ${ring}`
    }
    return `bg-[#1a1b1e] border border-[#2e3037] hover:border-[#4f6b8a]/60 ${ring}`
}

function hasParagraphMeta(p: Paragraph): boolean {
    return (
        p.getHasCombat() ||
        p.getLocations().length > 0 ||
        p.getCharacters().length > 0 ||
        p.getTags().length > 0
    )
}
</script>

<template>
    <div>
        <!-- Content: Paragraphs -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'paragraphs'"
            id="left-content-paragraphs"
            class="left-tab-content"
        >
            <div class="px-1 py-1 space-y-1.5 border-b border-[#2d2d32] pb-2 mb-2">
                <div class="flex items-center gap-1">
                    <input
                        id="paragraph-search-input"
                        v-model="drawerVm.paragraphSearch.value"
                        type="text"
                        :placeholder="t('left_panel.paragraphs_search_placeholder')"
                        class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                        id="paragraph-filter-btn"
                        type="button"
                        class="relative px-2 py-1.5 rounded bg-[#25262c] hover:bg-[#2e3037] border border-[#3b3d45] text-xs text-[#d4d4d8] flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                        :title="t('left_panel.filter_tile_title')"
                        @click="
                            drawerVm.isFilterPopoverOpen.value =
                                !drawerVm.isFilterPopoverOpen.value
                        "
                    >
                        <app-icon name="filter" class="w-3.5 h-3.5 text-[#9bb7d4]"></app-icon>
                        <span class="hidden sm:inline">{{ t('left_panel.filter_tile_title') }}</span>
                        <span
                            id="active-filter-badge"
                            class="w-2 h-2 rounded-full bg-[#4f6b8a]"
                            :class="{ hidden: drawerVm.activeFiltersCount.value === 0 }"
                        ></span>
                    </button>
                </div>

                <div
                    id="paragraph-filter-popover"
                    class="mt-1 p-2 bg-[#1b1c20] border border-[#2e3037] rounded-md shadow-xl text-xs space-y-2 relative z-30"
                    :class="{ hidden: !drawerVm.isFilterPopoverOpen.value }"
                >
                    <div>
                        <span class="block text-[10px] font-semibold uppercase text-[#a1a1aa] mb-1">
                            {{ t('left_panel.filter_by_scenes') }}
                        </span>
                        <select
                            id="filter-scene-select"
                            v-model="drawerVm.filterState.sceneId"
                            class="w-full bg-[#1e1f24] border border-[#35373f] rounded px-2 py-1 text-xs text-white"
                        >
                            <option value="">{{ t('left_panel.all_scenes') }}</option>
                            <option
                                v-for="sc in projectVm.scenes.value"
                                :key="sc.getId()"
                                :value="sc.getId()"
                            >
                                {{ sc.getName() }}
                            </option>
                        </select>
                    </div>
                    <div>
                        <span class="block text-[10px] font-semibold uppercase text-[#a1a1aa] mb-1">
                            {{ t('left_panel.filter_by_tags') }}
                        </span>
                        <div
                            id="filter-tags-list"
                            class="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1 bg-[#16171a] rounded border border-[#25262c]"
                        >
                            <button
                                v-for="tg in projectVm.tags.value"
                                :key="tg.getId()"
                                type="button"
                                class="px-1.5 py-0.5 rounded text-[10px] border cursor-pointer transition-colors"
                                :class="
                                    drawerVm.filterState.tags.includes(tg.getId())
                                        ? 'bg-blue-600/30 border-blue-400 text-white'
                                        : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                                "
                                @click="drawerVm.toggleTagFilter(tg.getId())"
                            >
                                {{ tg.getName() }}
                            </button>
                            <span
                                v-if="projectVm.tags.value.length === 0"
                                class="text-[10px] italic text-zinc-500 px-1"
                            >
                                {{ t('left_panel.no_tags') }}
                            </span>
                        </div>
                    </div>
                    <div>
                        <span class="block text-[10px] font-semibold uppercase text-[#a1a1aa] mb-1">
                            {{ t('left_panel.filter_by_characters') }}
                        </span>
                        <select
                            id="filter-character-select"
                            v-model="drawerVm.filterState.characterId"
                            class="w-full bg-[#1e1f24] border border-[#35373f] rounded px-2 py-1 text-xs text-white"
                        >
                            <option value="">{{ t('left_panel.all_characters') }}</option>
                            <option
                                v-for="ch in projectVm.characters.value"
                                :key="ch.getId()"
                                :value="ch.getId()"
                            >
                                {{ ch.getName() }}
                            </option>
                        </select>
                    </div>
                    <div class="pt-1 flex justify-end">
                        <button
                            id="btn-clear-paragraph-filters"
                            type="button"
                            class="text-[10px] text-[#9bb7d4] hover:text-[#c4d7ec] hover:underline cursor-pointer"
                            @click="drawerVm.clearAllFilters()"
                        >
                            {{ t('left_panel.clear_filters') }}
                        </button>
                    </div>
                </div>
            </div>

            <div class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.paragraphs') }} ({{ drawerVm.filteredParagraphs.value.length }})
                </span>
                <button
                    id="btn-add-paragraph"
                    type="button"
                    class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-sm"
                    :title="t('paragraph.new')"
                    @click="drawerVm.createParagraph()"
                >
                    +
                </button>
            </div>

            <div id="paragraphs-list-container" class="space-y-1.5 px-1 pb-2 text-xs text-[#a1a1aa]">
                <p
                    v-if="drawerVm.filteredParagraphs.value.length === 0"
                    class="italic text-gray-500 px-2 py-2 text-center"
                >
                    {{ t('left_panel.no_paragraphs') }}
                </p>
                <div
                    v-for="p in drawerVm.filteredParagraphs.value"
                    :key="p.getId()"
                    role="button"
                    tabindex="0"
                    :data-item-id="p.getId()"
                    data-item-type="paragraph"
                    draggable="true"
                    class="drawer-item group p-2 rounded-md cursor-pointer transition-all select-none"
                    :class="getParagraphCardClass(p)"
                    @dragstart="handleDragStart($event, 'paragraph', p.getId())"
                    @dragover="handleDragOverTarget($event, p.getId())"
                    @dragleave="handleDragLeaveTarget(p.getId())"
                    @drop="handleDropOnTarget($event, p, p.getId())"
                    @click="drawerVm.selectEntityAndFocus(p, 'paragraph')"
                    @keydown.enter.prevent="drawerVm.selectEntityAndFocus(p, 'paragraph')"
                    @contextmenu.prevent="
                        contextVm.openMenu($event.clientX, $event.clientY, p, 'paragraph')
                    "
                >
                    <div class="flex items-center justify-between gap-1.5 min-w-0">
                        <div class="flex items-center gap-1.5 min-w-0 flex-1">
                            <span
                                v-if="p.getIsStart()"
                                class="text-[#7ec19f] shrink-0 flex items-center"
                            >
                                <app-icon name="play" class="w-3.5 h-3.5"></app-icon>
                            </span>
                            <span
                                v-else-if="p.getIsEnd()"
                                class="text-rose-400 shrink-0 flex items-center"
                            >
                                <app-icon name="flag" class="w-3.5 h-3.5"></app-icon>
                            </span>
                            <span v-else class="text-zinc-400 shrink-0 flex items-center">
                                <app-icon name="paragraph" class="w-3.5 h-3.5"></app-icon>
                            </span>

                            <span
                                class="truncate font-medium text-xs"
                                :class="
                                    p.getIsStart()
                                        ? 'text-[#b8e6cf] font-semibold'
                                        : p.getIsEnd()
                                          ? 'text-rose-100'
                                          : 'text-zinc-100'
                                "
                            >
                                <template v-if="p.getIsStart()">START</template>
                                <template v-else>
                                    <span
                                        v-if="p.getDisplayNumber() > 0"
                                        class="font-mono text-[11px] mr-1"
                                        :class="
                                            p.getIsNumberLocked()
                                                ? 'text-amber-400'
                                                : 'text-[#89aed4]'
                                        "
                                        >§{{ p.getDisplayNumber() }}</span
                                    >
                                    {{ p.getTitle() || p.getId() }}
                                </template>
                            </span>
                        </div>

                        <span
                            v-if="p.getIsStart()"
                            class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#245842]/40 text-[#8ec8ad] border border-[#357357]/60 shrink-0"
                        >
                            {{ t('graph.start_node') }}
                        </span>
                        <span
                            v-else-if="p.getIsEnd()"
                            class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#4a1823]/70 text-[#fca5a5] border border-[#9f2a40]/60 shrink-0"
                        >
                            {{ t('graph.end_node_badge') }}
                        </span>
                        <span
                            v-else-if="p.getChoices().length > 0"
                            class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#25262c] text-zinc-400 border border-[#32343d] shrink-0"
                            :title="t('details.paragraph_exits')"
                        >
                            {{ p.getChoices().length }} →
                        </span>
                    </div>

                    <div
                        v-if="p.getIsStart()"
                        class="flex items-center gap-1.5 mt-1 text-[10px] text-[#8ec8ad]/80"
                    >
                        <span class="w-1.5 h-1.5 rounded-full bg-[#357357] shrink-0"></span>
                        <span class="truncate">{{ t('graph.start_node_desc') }}</span>
                    </div>

                    <div v-if="hasParagraphMeta(p)" class="flex flex-wrap items-center gap-1 mt-1.5">
                        <span
                            v-if="p.getHasCombat()"
                            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-amber-950/70 text-amber-300 border border-amber-700/50"
                        >
                            <app-icon name="swords" class="w-2.5 h-2.5"></app-icon>
                            <span>{{ t('combat.badge') }}</span>
                        </span>
                        <span
                            v-for="loc in p.getLocations()"
                            :key="loc.getId()"
                            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] bg-rose-950/70 text-rose-300 border border-rose-800/40 max-w-full truncate"
                        >
                            <app-icon name="location" class="w-2.5 h-2.5 shrink-0"></app-icon>
                            <span class="truncate">{{ loc.getName() }}</span>
                        </span>
                        <span
                            v-for="ch in p.getCharacters()"
                            :key="ch.getId()"
                            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] bg-purple-950/70 text-purple-300 border border-purple-800/40 max-w-full truncate"
                        >
                            <app-icon name="character" class="w-2.5 h-2.5 shrink-0"></app-icon>
                            <span class="truncate">{{ ch.getName() }}</span>
                        </span>
                        <span
                            v-for="tg in p.getTags()"
                            :key="tg.getId()"
                            class="px-1.5 py-0.5 rounded text-[9px] font-medium text-white shadow-sm truncate max-w-[110px]"
                            :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                        >
                            {{ tg.getName() }}
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Content: Scenes -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'scenes'"
            id="left-content-scenes"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.scenes') }} ({{ drawerVm.filteredScenes.value.length }})
                </span>
                <button
                    id="btn-add-scene"
                    type="button"
                    class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-sm"
                    :title="t('left_panel.add_scene')"
                    @click="showSceneForm = !showSceneForm"
                >
                    +
                </button>
            </div>
            <div v-if="showSceneForm" id="scene-create-form" class="px-1 py-1 mb-2 flex gap-1">
                <input
                    id="scene-create-name"
                    v-model="newSceneName"
                    type="text"
                    :placeholder="t('left_panel.scene_name_placeholder')"
                    class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                    @keydown.enter="handleCreateScene"
                />
                <button
                    id="scene-create-submit"
                    type="button"
                    class="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs cursor-pointer shrink-0"
                    @click="handleCreateScene"
                >
                    {{ t('buttons.add') }}
                </button>
            </div>
            <div class="px-1 py-1 mb-2">
                <input
                    id="scene-search-input"
                    v-model="drawerVm.sceneSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_scenes_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>
            <div id="scenes-list-container" class="space-y-1.5 px-1 pb-2 text-xs text-[#a1a1aa]">
                <p
                    v-if="drawerVm.filteredScenes.value.length === 0"
                    class="italic text-gray-500 px-2 py-2 text-center"
                >
                    {{ t('left_panel.no_scenes') }}
                </p>
                <div
                    v-for="s in drawerVm.filteredScenes.value"
                    :key="s.getId()"
                    role="button"
                    tabindex="0"
                    :data-item-id="s.getId()"
                    data-item-type="scene"
                    draggable="true"
                    class="drawer-item group p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-blue-500/50 cursor-grab active:cursor-grabbing transition-all select-none"
                    :class="{
                        'ring-2 ring-blue-400 border-blue-400': dragOverTargetId === s.getId(),
                        'ring-1 ring-blue-500/60 border-blue-500/40': isSelected('scene', s.getId()),
                    }"
                    @dragstart="handleDragStart($event, 'scene', s.getId())"
                    @dragover="handleDragOverTarget($event, s.getId())"
                    @dragleave="handleDragLeaveTarget(s.getId())"
                    @drop="handleDropOnTarget($event, s, s.getId())"
                    @click="drawerVm.selectEntityAndFocus(s, 'scene')"
                    @keydown.enter.prevent="drawerVm.selectEntityAndFocus(s, 'scene')"
                    @contextmenu.prevent="
                        contextVm.openMenu($event.clientX, $event.clientY, s, 'scene')
                    "
                >
                    <div class="flex items-center justify-between gap-2 min-w-0">
                        <div class="flex items-center gap-2 min-w-0 flex-1">
                            <span
                                class="scene-color-badge w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20 hover:scale-125 transition-transform cursor-pointer"
                                :style="{ backgroundColor: s.getColor() }"
                                :title="t('tags.change_color')"
                                @click.stop="
                                    contextVm.openColorPicker(
                                        $event.clientX,
                                        $event.clientY,
                                        s,
                                        'scene'
                                    )
                                "
                            ></span>
                            <span class="text-blue-400 shrink-0 flex items-center">
                                <app-icon name="scene" class="w-3.5 h-3.5"></app-icon>
                            </span>
                            <span class="truncate text-zinc-100 font-medium">{{ s.getName() }}</span>
                        </div>
                        <span
                            class="px-1.5 py-0.5 rounded text-[9px] font-mono shrink-0"
                            :class="
                                s.getPosition() !== null
                                    ? 'bg-blue-900/50 text-blue-300 border border-blue-700/40'
                                    : 'bg-zinc-800 text-zinc-400 border border-zinc-700/60'
                            "
                        >
                            {{ s.getParagraphs().length }} §
                        </span>
                    </div>

                    <div
                        v-if="s.getTags().length > 0 || s.getLocations().length > 0"
                        class="flex flex-wrap gap-1 mt-1.5"
                    >
                        <span
                            v-for="loc in s.getLocations()"
                            :key="loc.getId()"
                            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] bg-rose-950/70 text-rose-300 border border-rose-800/40 truncate max-w-[110px]"
                        >
                            <app-icon name="location" class="w-2.5 h-2.5 shrink-0"></app-icon>
                            <span class="truncate">{{ loc.getName() }}</span>
                        </span>
                        <span
                            v-for="tg in s.getTags()"
                            :key="tg.getId()"
                            class="px-1.5 py-0.5 rounded text-[9px] font-medium text-white truncate max-w-[100px]"
                            :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                        >
                            {{ tg.getName() }}
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Content: Connections -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'connections'"
            id="left-content-connections"
            class="left-tab-content"
        >
            <div
                class="px-2 py-1 border-b border-[#2d2d32] text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 pb-1.5"
            >
                {{ t('left_panel.connections') }} ({{ drawerVm.filteredConnections.value.length }})
            </div>
            <div class="px-1 py-1 mb-2">
                <input
                    id="connection-search-input"
                    v-model="drawerVm.connectionSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_connections_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>
            <div id="connections-list-container" class="space-y-1.5 px-1 pb-2 text-xs text-[#a1a1aa]">
                <p
                    v-if="drawerVm.filteredConnections.value.length === 0"
                    class="italic text-gray-500 px-2 py-2 text-center"
                >
                    {{ t('left_panel.no_connections') }}
                </p>
                <div
                    v-for="row in drawerVm.filteredConnections.value"
                    :key="row.choice.getId()"
                    role="button"
                    tabindex="0"
                    :data-item-id="row.choice.getId()"
                    data-item-type="choice"
                    class="drawer-item group p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-teal-500/50 cursor-pointer transition-all select-none space-y-1"
                    :class="{
                        'ring-1 ring-teal-500/60 border-teal-500/40': isSelected(
                            'choice',
                            row.choice.getId()
                        ),
                    }"
                    @click="
                        drawerVm.selectEntityAndFocus(
                            row.choice,
                            'choice',
                            row.sourceParagraph
                        )
                    "
                    @keydown.enter.prevent="
                        drawerVm.selectEntityAndFocus(
                            row.choice,
                            'choice',
                            row.sourceParagraph
                        )
                    "
                >
                    <div class="flex items-center justify-between gap-1.5 min-w-0">
                        <div class="flex items-center gap-1.5 min-w-0 flex-1">
                            <span
                                class="shrink-0 flex items-center"
                                :class="
                                    row.choice.getIsCombatOutcome()
                                        ? 'text-rose-400'
                                        : 'text-teal-400'
                                "
                            >
                                <app-icon
                                    :name="row.choice.getIsCombatOutcome() ? 'swords' : 'choice'"
                                    class="w-3.5 h-3.5"
                                ></app-icon>
                            </span>
                            <span class="truncate font-medium text-zinc-100">
                                {{ row.choice.getTitle() || t('details.type_choice') }}
                            </span>
                        </div>
                        <button
                            type="button"
                            class="opacity-0 group-hover:opacity-100 p-0.5 rounded text-zinc-500 hover:text-rose-400 hover:bg-rose-950/50 transition-all cursor-pointer shrink-0"
                            :title="t('buttons.delete')"
                            @click.stop="
                                drawerVm.deleteConnection(
                                    row.sourceParagraph,
                                    row.choice.getId()
                                )
                            "
                        >
                            <app-icon name="trash" class="w-3 h-3"></app-icon>
                        </button>
                    </div>
                    <div class="flex items-center gap-1 text-[10px] font-mono text-zinc-400 truncate">
                        <span class="truncate max-w-[44%]">
                            {{
                                row.sourceParagraph.getIsStart()
                                    ? 'START'
                                    : `§${row.sourceParagraph.getDisplayNumber()} ${row.sourceParagraph.getTitle()}`
                            }}
                        </span>
                        <app-icon name="arrow-right" class="w-2.5 h-2.5 text-zinc-500 shrink-0"></app-icon>
                        <span class="truncate max-w-[44%] text-blue-300">
                            {{
                                row.targetParagraph
                                    ? `§${row.targetParagraph.getDisplayNumber()} ${row.targetParagraph.getTitle()}`
                                    : '?'
                            }}
                        </span>
                    </div>
                    <div
                        v-if="
                            row.choice.getIsCombatOutcome() ||
                            row.choice.hasCondition() ||
                            row.choice.getDiceCheck()
                        "
                        class="flex flex-wrap gap-1 pt-0.5"
                    >
                        <span
                            v-if="row.choice.getIsCombatOutcome()"
                            class="px-1.5 py-0.5 rounded text-[9px] bg-rose-950/70 text-rose-300 border border-rose-800/40"
                        >
                            {{ t('combat.badge') }}
                        </span>
                        <span
                            v-if="row.choice.hasCondition()"
                            class="px-1.5 py-0.5 rounded text-[9px] bg-amber-950/70 text-amber-300 border border-amber-800/40"
                        >
                            {{ t('details.exit_badge_condition') }}
                        </span>
                        <span
                            v-if="row.choice.getDiceCheck()"
                            class="px-1.5 py-0.5 rounded text-[9px] bg-indigo-950/70 text-indigo-300 border border-indigo-800/40 font-mono"
                        >
                            {{ row.choice.getDiceCheck()?.dice }}
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Content: Tags -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'tags'"
            id="left-content-tags"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.tags') }} ({{ drawerVm.filteredTags.value.length }})
                </span>
                <button
                    id="btn-add-tag"
                    type="button"
                    class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-sm"
                    :title="t('left_panel.add_tag')"
                    @click="showTagForm = !showTagForm"
                >
                    +
                </button>
            </div>
            <div v-if="showTagForm" id="tag-create-form" class="px-1 py-1 mb-2 flex gap-1">
                <input
                    id="tag-create-name"
                    v-model="newTagName"
                    type="text"
                    :placeholder="t('left_panel.tag_name_placeholder')"
                    class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                    @keydown.enter="handleCreateTag"
                />
                <button
                    id="tag-create-submit"
                    type="button"
                    class="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs cursor-pointer shrink-0"
                    @click="handleCreateTag"
                >
                    {{ t('buttons.add') }}
                </button>
            </div>
            <div class="px-1 py-1 mb-2">
                <input
                    id="tag-search-input"
                    v-model="drawerVm.tagSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_tags_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>
            <div id="tags-list-container" class="space-y-1.5 px-1 pb-2 text-xs text-[#a1a1aa]">
                <p
                    v-if="drawerVm.filteredTags.value.length === 0"
                    class="italic text-gray-500 px-2 py-2 text-center"
                >
                    {{ t('left_panel.no_tags') }}
                </p>
                <div
                    v-for="tg in drawerVm.filteredTags.value"
                    :key="tg.getId()"
                    role="button"
                    tabindex="0"
                    :data-item-id="tg.getId()"
                    data-item-type="tag"
                    draggable="true"
                    class="drawer-item group flex items-center justify-between gap-2 p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-blue-500/50 cursor-grab active:cursor-grabbing transition-all select-none"
                    :class="{
                        'ring-1 ring-blue-500/60 border-blue-500/40': isSelected('tag', tg.getId()),
                    }"
                    @dragstart="handleDragStart($event, 'tag', tg.getId())"
                    @click="drawerVm.selectEntityAndFocus(tg, 'tag')"
                    @keydown.enter.prevent="drawerVm.selectEntityAndFocus(tg, 'tag')"
                    @contextmenu.prevent="
                        contextVm.openMenu($event.clientX, $event.clientY, tg, 'tag')
                    "
                >
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                        <span
                            class="tag-color-badge w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20 hover:scale-125 transition-transform cursor-pointer"
                            :style="{ backgroundColor: tg.getColor() }"
                            :title="t('tags.change_color')"
                            @click.stop="
                                contextVm.openColorPicker(
                                    $event.clientX,
                                    $event.clientY,
                                    tg,
                                    'tag'
                                )
                            "
                        ></span>
                        <span class="truncate text-zinc-100 font-medium">{{ tg.getName() }}</span>
                    </div>
                    <app-icon
                        name="tag"
                        class="w-3 h-3 text-zinc-500 group-hover:text-zinc-300 shrink-0"
                    ></app-icon>
                </div>
            </div>
        </div>
    </div>
</template>
