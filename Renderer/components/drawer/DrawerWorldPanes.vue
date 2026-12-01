<script setup lang="ts">
import { computed, ref } from 'vue'

import { evaluateParameterFormula, getAvatarById, isCustomAvatarPath } from '../../../Services'
import {
    useContextMenuViewModel,
    useDrawerViewModel,
    useI18nViewModel,
    useModalCoordinator,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const { t } = useI18nViewModel()
const workspaceVm = useWorkspaceViewModel()
const projectVm = useProjectViewModel()
const drawerVm = useDrawerViewModel()
const modalCoordinator = useModalCoordinator()
const contextVm = useContextMenuViewModel()

const isCharactersExpanded = ref<boolean>(true)
const isTemplatesExpanded = ref<boolean>(true)

const showLocationForm = ref<boolean>(false)
const newLocationName = ref<string>('')

const showItemForm = ref<boolean>(false)
const newItemName = ref<string>('')
const newItemCategory = ref<string>('misc')

const showTraitForm = ref<boolean>(false)
const newTraitName = ref<string>('')
const newTraitKind = ref<'stat' | 'parameter' | 'skill' | 'feature'>('stat')

const hero = computed(() => {
    void projectVm.revision.value
    return projectVm.playerCharacter.value
})
const heroAvatar = computed(() => {
    void projectVm.revision.value
    return getAvatarById(hero.value.getAvatar() || 'warrior')
})
const heroName = computed<string>(() => {
    void projectVm.revision.value
    return hero.value.getName() || ''
})
const heroSummary = computed<string>(() => {
    void projectVm.revision.value
    return hero.value.getSummary() || ''
})
const heroTags = computed(() => {
    void projectVm.revision.value
    return hero.value.getTags()
})
const heroStats = computed(() => {
    void projectVm.revision.value
    return hero.value.getStats()
})
const heroParameters = computed(() => {
    void projectVm.revision.value
    return hero.value.getParameters()
})
const isHeroConfigured = computed<boolean>(() => {
    void projectVm.revision.value
    const h = hero.value
    return Boolean(
        h.getName()?.trim() ||
            h.getStats().length > 0 ||
            h.getParameters().length > 0 ||
            h.getSkills().length > 0 ||
            h.getFeatures().length > 0 ||
            h.getSummary()?.trim()
    )
})
const heroCustomAvatarUrl = computed<string | null>(() => {
    void projectVm.revision.value
    const raw = hero.value.getAvatar() || ''
    if (!isCustomAvatarPath(raw)) return null
    if (raw.startsWith('data:') || raw.startsWith('http') || raw.startsWith('file://')) {
        return raw
    }
    const base = projectVm.projectPath.value
    if (!base) return null
    const cleanBase = base.replace(/\\/g, '/').replace(/\/+$/, '')
    const cleanRel = raw.replace(/\\/g, '/').replace(/^\/+/, '')
    return `file:///${cleanBase}/${cleanRel}`
})

const CATEGORY_BADGE_COLORS: Record<string, string> = {
    weapon: 'bg-rose-950/70 text-rose-300 border-rose-800/50',
    armor: 'bg-sky-950/70 text-sky-300 border-sky-800/50',
    consumable: 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50',
    quest: 'bg-purple-950/70 text-purple-300 border-purple-800/50',
    misc: 'bg-zinc-800 text-zinc-300 border-zinc-700',
}

function getCategoryBadgeClass(cat: string): string {
    return CATEGORY_BADGE_COLORS[cat] || CATEGORY_BADGE_COLORS.misc
}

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

function getHeroParamDisplay(p: {
    getMode: () => string
    getFormula: () => string
    getValue: () => string | number
}): string | number {
    if (p.getMode() === 'formula' && p.getFormula()) {
        const val = evaluateParameterFormula(p.getFormula(), hero.value.getStats())
        if (val !== null) return val
    }
    return p.getValue()
}

function isSelected(type: string, id: string): boolean {
    const sel = workspaceVm.selectedItem.value
    return !!sel && sel.type === type && sel.id === id
}

function handleCreateLocation(): void {
    drawerVm.createLocation(newLocationName.value)
    newLocationName.value = ''
    showLocationForm.value = false
}

function handleCreateItem(): void {
    drawerVm.createItem(newItemName.value, newItemCategory.value)
    newItemName.value = ''
    newItemCategory.value = 'misc'
    showItemForm.value = false
}

function handleCreateTrait(): void {
    drawerVm.createTrait(newTraitKind.value, newTraitName.value)
    newTraitName.value = ''
    showTraitForm.value = false
}
</script>

<template>
    <div>
        <!-- Content: Characters & Templates -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'characters'"
            id="left-content-characters"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between gap-1 px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.characters') }}
                </span>
                <div class="flex items-center gap-1 shrink-0">
                    <button
                        id="btn-add-character"
                        type="button"
                        class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                        :title="t('left_panel.add_character')"
                        @click="modalCoordinator.openNpcFolio({ mode: 'character' })"
                    >
                        <span>+</span>
                        <span>{{ t('left_panel.add_character') }}</span>
                    </button>
                    <button
                        id="btn-add-template"
                        type="button"
                        class="px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                        :title="t('left_panel.add_template')"
                        @click="modalCoordinator.openNpcFolio({ mode: 'template' })"
                    >
                        <span>+</span>
                        <span>{{ t('left_panel.add_template') }}</span>
                    </button>
                </div>
            </div>
            <div class="px-1 py-1 mb-2">
                <input
                    id="character-search-input"
                    v-model="drawerVm.characterSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_characters_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>

            <div id="characters-list-container" class="px-1 pb-2 space-y-2.5 text-xs text-[#a1a1aa]">
                <!-- Collapsible Characters Group -->
                <div>
                    <button
                        id="btn-toggle-characters-section"
                        type="button"
                        class="w-full flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#25262c] text-blue-300 font-semibold uppercase tracking-wider text-[10px] cursor-pointer transition-colors"
                        @click="isCharactersExpanded = !isCharactersExpanded"
                    >
                        <span class="flex items-center gap-1.5 truncate">
                            <app-icon
                                :name="isCharactersExpanded ? 'chevronDown' : 'chevronRight'"
                                class="w-3 h-3 shrink-0"
                            ></app-icon>
                            <app-icon name="character" class="w-3.5 h-3.5 shrink-0"></app-icon>
                            <span class="truncate">{{ t('left_panel.characters') }}</span>
                        </span>
                        <span
                            class="px-1.5 py-0.2 rounded-full text-[9px] bg-blue-950/60 text-blue-300 border border-blue-800/40 shrink-0"
                        >
                            {{ drawerVm.filteredCharacters.value.length }}
                        </span>
                    </button>

                    <div v-show="isCharactersExpanded" class="mt-1 space-y-1.5">
                        <p
                            v-if="drawerVm.filteredCharacters.value.length === 0"
                            class="italic text-gray-500 px-2 py-1 text-[11px]"
                        >
                            {{ t('left_panel.no_characters') }}
                        </p>
                        <div
                            v-for="ch in drawerVm.filteredCharacters.value"
                            :key="ch.getId()"
                            role="button"
                            tabindex="0"
                            :data-item-id="ch.getId()"
                            data-item-type="character"
                            draggable="true"
                            class="drawer-item group p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-blue-500/50 cursor-grab active:cursor-grabbing transition-all select-none"
                            :class="{
                                'ring-1 ring-blue-500/60 border-blue-500/40': isSelected(
                                    'character',
                                    ch.getId()
                                ),
                            }"
                            @dragstart="handleDragStart($event, 'character', ch.getId())"
                            @click="drawerVm.selectEntityAndFocus(ch, 'character')"
                            @keydown.enter.prevent="drawerVm.selectEntityAndFocus(ch, 'character')"
                            @contextmenu.prevent="
                                contextVm.openMenu($event.clientX, $event.clientY, ch, 'character')
                            "
                        >
                            <div class="flex items-center justify-between gap-2 min-w-0">
                                <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                    <span class="text-blue-400 shrink-0 flex items-center">
                                        <app-icon name="character" class="w-3.5 h-3.5"></app-icon>
                                    </span>
                                    <span class="truncate text-zinc-100 font-medium">
                                        {{ ch.getName() }}
                                    </span>
                                </div>
                                <span
                                    class="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-800/40 shrink-0"
                                >
                                    NPC
                                </span>
                            </div>
                            <div
                                v-if="ch.getTags().length > 0 || ch.getStats().length > 0"
                                class="flex flex-wrap gap-1 mt-1.5"
                            >
                                <span
                                    v-for="tg in ch.getTags()"
                                    :key="tg.getId()"
                                    class="px-1.5 py-0.5 rounded text-[9px] font-medium text-white truncate max-w-[100px]"
                                    :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                                >
                                    {{ tg.getName() }}
                                </span>
                                <span
                                    v-for="st in ch.getStats().slice(0, 3)"
                                    :key="st.getId()"
                                    class="px-1.5 py-0.5 rounded text-[9px] bg-blue-900/50 text-blue-200 border border-blue-800/40 font-mono truncate max-w-[90px]"
                                >
                                    {{ st.getName() }}: {{ st.getValue() }}
                                </span>
                                <span
                                    v-if="ch.getStats().length > 3"
                                    class="px-1 py-0.5 text-[9px] text-zinc-500"
                                >
                                    +{{ ch.getStats().length - 3 }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Collapsible Templates Group -->
                <div class="pt-1 border-t border-[#27272a]">
                    <button
                        id="btn-toggle-templates-section"
                        type="button"
                        class="w-full flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#25262c] text-purple-300 font-semibold uppercase tracking-wider text-[10px] cursor-pointer transition-colors"
                        @click="isTemplatesExpanded = !isTemplatesExpanded"
                    >
                        <span class="flex items-center gap-1.5 truncate">
                            <app-icon
                                :name="isTemplatesExpanded ? 'chevronDown' : 'chevronRight'"
                                class="w-3 h-3 shrink-0"
                            ></app-icon>
                            <app-icon name="template" class="w-3.5 h-3.5 shrink-0"></app-icon>
                            <span class="truncate">{{ t('left_panel.templates_section') }}</span>
                        </span>
                        <span
                            class="px-1.5 py-0.2 rounded-full text-[9px] bg-purple-950/60 text-purple-300 border border-purple-800/40 shrink-0"
                        >
                            {{ drawerVm.filteredTemplates.value.length }}
                        </span>
                    </button>

                    <div v-show="isTemplatesExpanded" class="mt-1 space-y-1.5">
                        <p
                            v-if="drawerVm.filteredTemplates.value.length === 0"
                            class="italic text-gray-500 px-2 py-1 text-[11px]"
                        >
                            {{ t('left_panel.no_templates_in_section') }}
                        </p>
                        <div
                            v-for="tpl in drawerVm.filteredTemplates.value"
                            :key="tpl.getId()"
                            role="button"
                            tabindex="0"
                            :data-item-id="tpl.getId()"
                            data-item-type="template"
                            draggable="true"
                            class="drawer-item group p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-purple-500/50 cursor-grab active:cursor-grabbing transition-all select-none"
                            :class="{
                                'ring-1 ring-purple-500/60 border-purple-500/40': isSelected(
                                    'template',
                                    tpl.getId()
                                ),
                            }"
                            @dragstart="handleDragStart($event, 'template', tpl.getId())"
                            @click="drawerVm.selectEntityAndFocus(tpl, 'template')"
                            @keydown.enter.prevent="drawerVm.selectEntityAndFocus(tpl, 'template')"
                            @contextmenu.prevent="
                                contextVm.openMenu($event.clientX, $event.clientY, tpl, 'template')
                            "
                        >
                            <div class="flex items-center justify-between gap-2 min-w-0">
                                <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                    <span class="text-purple-400 shrink-0 flex items-center">
                                        <app-icon name="template" class="w-3.5 h-3.5"></app-icon>
                                    </span>
                                    <span class="truncate text-zinc-100 font-medium">
                                        {{ tpl.getName() }}
                                    </span>
                                </div>
                                <span
                                    class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-purple-950/70 text-purple-300 border border-purple-800/40 shrink-0"
                                >
                                    {{ t('npc.template_badge') }}
                                </span>
                            </div>
                            <div
                                v-if="tpl.getTags().length > 0 || tpl.getStats().length > 0"
                                class="flex flex-wrap gap-1 mt-1.5"
                            >
                                <span
                                    v-for="tg in tpl.getTags()"
                                    :key="tg.getId()"
                                    class="px-1.5 py-0.5 rounded text-[9px] font-medium text-white truncate max-w-[100px]"
                                    :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                                >
                                    {{ tg.getName() }}
                                </span>
                                <span
                                    v-for="st in tpl.getStats().slice(0, 3)"
                                    :key="st.getId()"
                                    class="px-1.5 py-0.5 rounded text-[9px] bg-purple-900/40 text-purple-200 border border-purple-800/40 font-mono truncate max-w-[90px]"
                                >
                                    {{ st.getName() }}: {{ st.getValue() }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Content: Locations -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'locations'"
            id="left-content-locations"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.locations') }} ({{ drawerVm.filteredLocations.value.length }})
                </span>
                <button
                    id="btn-add-location"
                    type="button"
                    class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-sm"
                    :title="t('left_panel.add_location')"
                    @click="showLocationForm = !showLocationForm"
                >
                    +
                </button>
            </div>
            <div v-if="showLocationForm" id="location-create-form" class="px-1 py-1 mb-2 flex gap-1">
                <input
                    id="location-create-name"
                    v-model="newLocationName"
                    type="text"
                    :placeholder="t('left_panel.location_name_placeholder')"
                    class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                    @keydown.enter="handleCreateLocation"
                />
                <button
                    id="location-create-submit"
                    type="button"
                    class="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs cursor-pointer shrink-0"
                    @click="handleCreateLocation"
                >
                    {{ t('buttons.add') }}
                </button>
            </div>
            <div class="px-1 py-1 mb-2">
                <input
                    id="location-search-input"
                    v-model="drawerVm.locationSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_locations_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>
            <div id="locations-list-container" class="px-1 pb-2 space-y-1.5 text-xs text-[#a1a1aa]">
                <p
                    v-if="drawerVm.filteredLocations.value.length === 0"
                    class="italic text-gray-500 px-2 py-2 text-center"
                >
                    {{ t('left_panel.no_locations') }}
                </p>
                <div
                    v-for="loc in drawerVm.filteredLocations.value"
                    :key="loc.getId()"
                    role="button"
                    tabindex="0"
                    :data-item-id="loc.getId()"
                    data-item-type="location"
                    draggable="true"
                    class="drawer-item group p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-rose-500/50 cursor-grab active:cursor-grabbing transition-all select-none"
                    :class="{
                        'ring-1 ring-rose-500/60 border-rose-500/40': isSelected(
                            'location',
                            loc.getId()
                        ),
                    }"
                    @dragstart="handleDragStart($event, 'location', loc.getId())"
                    @click="drawerVm.selectEntityAndFocus(loc, 'location')"
                    @keydown.enter.prevent="drawerVm.selectEntityAndFocus(loc, 'location')"
                    @contextmenu.prevent="
                        contextVm.openMenu($event.clientX, $event.clientY, loc, 'location')
                    "
                >
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-rose-400 shrink-0 flex items-center">
                            <app-icon name="location" class="w-3.5 h-3.5"></app-icon>
                        </span>
                        <span class="truncate text-zinc-100 font-medium">{{ loc.getName() }}</span>
                    </div>
                    <div v-if="loc.getTags().length > 0" class="flex flex-wrap gap-1 mt-1.5">
                        <span
                            v-for="tg in loc.getTags()"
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

        <!-- Content: Items -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'items'"
            id="left-content-items"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.items') }} ({{ drawerVm.filteredItems.value.length }})
                </span>
                <button
                    id="btn-add-item"
                    type="button"
                    class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-sm"
                    :title="t('left_panel.add_item')"
                    @click="showItemForm = !showItemForm"
                >
                    +
                </button>
            </div>
            <div
                v-if="showItemForm"
                id="item-create-form"
                class="px-1 py-1.5 mb-2 space-y-1.5 bg-[#1b1c20] border border-[#2e3037] rounded"
            >
                <input
                    id="item-create-name"
                    v-model="newItemName"
                    type="text"
                    :placeholder="t('left_panel.item_name_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                    @keydown.enter="handleCreateItem"
                />
                <div class="flex gap-1">
                    <select
                        v-model="newItemCategory"
                        class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-1.5 py-1 text-xs text-zinc-200"
                    >
                        <option value="misc">{{ t('details.item_category_misc') }}</option>
                        <option value="weapon">{{ t('details.item_category_weapon') }}</option>
                        <option value="armor">{{ t('details.item_category_armor') }}</option>
                        <option value="consumable">{{ t('details.item_category_consumable') }}</option>
                        <option value="quest">{{ t('details.item_category_quest') }}</option>
                    </select>
                    <button
                        id="item-create-submit"
                        type="button"
                        class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs cursor-pointer shrink-0"
                        @click="handleCreateItem"
                    >
                        {{ t('buttons.add') }}
                    </button>
                </div>
            </div>
            <div class="px-1 py-1 mb-2">
                <input
                    id="item-search-input"
                    v-model="drawerVm.itemSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_items_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>
            <div id="items-list-container" class="px-1 pb-2 space-y-1.5 text-xs text-[#a1a1aa]">
                <p
                    v-if="drawerVm.filteredItems.value.length === 0"
                    class="italic text-gray-500 px-2 py-2 text-center"
                >
                    {{ t('left_panel.no_items') }}
                </p>
                <div
                    v-for="it in drawerVm.filteredItems.value"
                    :key="it.getId()"
                    role="button"
                    tabindex="0"
                    :data-item-id="it.getId()"
                    data-item-type="item"
                    draggable="true"
                    class="drawer-item group p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-amber-500/50 cursor-grab active:cursor-grabbing transition-all select-none"
                    :class="{
                        'ring-1 ring-amber-500/60 border-amber-500/40': isSelected(
                            'item',
                            it.getId()
                        ),
                    }"
                    @dragstart="handleDragStart($event, 'item', it.getId())"
                    @click="drawerVm.selectEntityAndFocus(it, 'item')"
                    @keydown.enter.prevent="drawerVm.selectEntityAndFocus(it, 'item')"
                    @contextmenu.prevent="
                        contextVm.openMenu($event.clientX, $event.clientY, it, 'item')
                    "
                >
                    <div class="flex items-center justify-between gap-1.5 min-w-0">
                        <div class="flex items-center gap-1.5 min-w-0 flex-1">
                            <span class="text-amber-400 shrink-0 flex items-center">
                                <app-icon name="backpack" class="w-3.5 h-3.5"></app-icon>
                            </span>
                            <span class="truncate text-zinc-100 font-medium">{{ it.getName() }}</span>
                        </div>
                        <span
                            class="text-[9px] px-1.5 py-0.5 rounded border shrink-0 uppercase font-semibold"
                            :class="getCategoryBadgeClass(it.getCategory())"
                        >
                            {{ it.getCategory() }}
                        </span>
                    </div>
                    <div
                        v-if="
                            it.isInStartingInventory() ||
                            it.getModifiers().length > 0 ||
                            it.getTags().length > 0
                        "
                        class="flex flex-wrap gap-1 mt-1.5"
                    >
                        <span
                            v-if="it.isInStartingInventory()"
                            class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-700/40"
                        >
                            START
                        </span>
                        <span
                            v-if="it.getModifiers().length > 0"
                            class="px-1.5 py-0.5 rounded text-[9px] font-mono bg-blue-950/70 text-blue-300 border border-blue-800/40"
                        >
                            +{{ it.getModifiers().length }} mod
                        </span>
                        <span
                            v-for="tg in it.getTags()"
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

        <!-- Content: Traits -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'traits'"
            id="left-content-traits"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.traits') }}
                </span>
                <button
                    id="btn-add-trait"
                    type="button"
                    class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-sm"
                    :title="t('left_panel.add_trait')"
                    @click="showTraitForm = !showTraitForm"
                >
                    +
                </button>
            </div>

            <div
                v-if="showTraitForm"
                id="trait-create-form"
                class="px-1 py-1.5 mb-2 space-y-1.5 bg-[#1b1c20] border border-[#2e3037] rounded"
            >
                <select
                    id="trait-create-type"
                    v-model="newTraitKind"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-zinc-200"
                >
                    <option value="stat">{{ t('left_panel.type_stat') }}</option>
                    <option value="parameter">{{ t('left_panel.type_parameter') }}</option>
                    <option value="skill">{{ t('left_panel.type_skill') }}</option>
                    <option value="feature">{{ t('left_panel.type_feature') }}</option>
                </select>
                <div class="flex gap-1">
                    <input
                        id="trait-create-name"
                        v-model="newTraitName"
                        type="text"
                        :placeholder="t('left_panel.trait_name_placeholder')"
                        class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @keydown.enter="handleCreateTrait"
                    />
                    <button
                        id="trait-create-submit"
                        type="button"
                        class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs cursor-pointer shrink-0"
                        @click="handleCreateTrait"
                    >
                        {{ t('buttons.add') }}
                    </button>
                </div>
            </div>

            <div class="px-1 py-1 mb-2">
                <input
                    id="traits-search-input"
                    v-model="drawerVm.traitSearch.value"
                    type="text"
                    :placeholder="t('left_panel.search_traits_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
            </div>

            <div id="traits-list-container" class="px-1 pb-2 space-y-3 text-xs text-[#a1a1aa]">
                <!-- Stats -->
                <div>
                    <div
                        class="flex items-center justify-between px-1 mb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-400"
                    >
                        <span class="flex items-center gap-1.5 truncate">
                            <app-icon name="stat" class="w-3 h-3 shrink-0"></app-icon>
                            <span>{{ t('left_panel.type_stat') }}</span>
                        </span>
                        <span
                            class="px-1.5 rounded-full bg-amber-950/60 text-amber-300 border border-amber-800/40"
                        >
                            {{ drawerVm.filteredStats.value.length }}
                        </span>
                    </div>
                    <div class="space-y-1">
                        <div
                            v-for="s in drawerVm.filteredStats.value"
                            :key="s.getId()"
                            role="button"
                            tabindex="0"
                            :data-item-id="s.getId()"
                            data-item-type="stat"
                            draggable="true"
                            class="drawer-item flex items-center justify-between gap-2 p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-amber-500/50 text-zinc-100 cursor-grab transition-all select-none"
                            :class="{
                                'ring-1 ring-amber-500/60 border-amber-500/40': isSelected(
                                    'stat',
                                    s.getId()
                                ),
                            }"
                            @dragstart="handleDragStart($event, 'stat', s.getId())"
                            @click="drawerVm.selectEntityAndFocus(s, 'stat')"
                            @keydown.enter.prevent="drawerVm.selectEntityAndFocus(s, 'stat')"
                            @contextmenu.prevent="
                                contextVm.openMenu($event.clientX, $event.clientY, s, 'stat')
                            "
                        >
                            <span class="truncate font-medium">{{ s.getName() }}</span>
                            <span
                                class="text-[9px] px-1.5 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-800/40 shrink-0"
                            >
                                {{ s.getStatKind() === 'list' ? t('details.stat_type_list') : t('details.stat_type_numeric') }}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Parameters -->
                <div>
                    <div
                        class="flex items-center justify-between px-1 mb-1 text-[10px] font-semibold uppercase tracking-wider text-rose-400"
                    >
                        <span class="flex items-center gap-1.5 truncate">
                            <app-icon name="heart" class="w-3 h-3 shrink-0"></app-icon>
                            <span>{{ t('left_panel.type_parameter') }}</span>
                        </span>
                        <span
                            class="px-1.5 rounded-full bg-rose-950/60 text-rose-300 border border-rose-800/40"
                        >
                            {{ drawerVm.filteredParameters.value.length }}
                        </span>
                    </div>
                    <div class="space-y-1">
                        <div
                            v-for="pr in drawerVm.filteredParameters.value"
                            :key="pr.getId()"
                            role="button"
                            tabindex="0"
                            :data-item-id="pr.getId()"
                            data-item-type="parameter"
                            draggable="true"
                            class="drawer-item flex items-center justify-between gap-2 p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-rose-500/50 text-zinc-100 cursor-grab transition-all select-none"
                            :class="{
                                'ring-1 ring-rose-500/60 border-rose-500/40': isSelected(
                                    'parameter',
                                    pr.getId()
                                ),
                            }"
                            @dragstart="handleDragStart($event, 'parameter', pr.getId())"
                            @click="drawerVm.selectEntityAndFocus(pr, 'parameter')"
                            @keydown.enter.prevent="drawerVm.selectEntityAndFocus(pr, 'parameter')"
                            @contextmenu.prevent="
                                contextVm.openMenu($event.clientX, $event.clientY, pr, 'parameter')
                            "
                        >
                            <span class="truncate font-medium">{{ pr.getName() }}</span>
                            <span
                                class="text-[9px] px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-300 border border-rose-800/40 shrink-0 font-mono truncate max-w-[90px]"
                            >
                                {{
                                    pr.getMode() === 'formula'
                                        ? pr.getFormula() || t('details.mode_formula')
                                        : t('details.mode_direct')
                                }}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Skills -->
                <div>
                    <div
                        class="flex items-center justify-between px-1 mb-1 text-[10px] font-semibold uppercase tracking-wider text-blue-400"
                    >
                        <span class="flex items-center gap-1.5 truncate">
                            <app-icon name="skill" class="w-3 h-3 shrink-0"></app-icon>
                            <span>{{ t('left_panel.type_skill') }}</span>
                        </span>
                        <span
                            class="px-1.5 rounded-full bg-blue-950/60 text-blue-300 border border-blue-800/40"
                        >
                            {{ drawerVm.filteredSkills.value.length }}
                        </span>
                    </div>
                    <div class="space-y-1">
                        <div
                            v-for="sk in drawerVm.filteredSkills.value"
                            :key="sk.getId()"
                            role="button"
                            tabindex="0"
                            :data-item-id="sk.getId()"
                            data-item-type="skill"
                            draggable="true"
                            class="drawer-item flex items-center justify-between gap-2 p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-blue-500/50 text-zinc-100 cursor-grab transition-all select-none"
                            :class="{
                                'ring-1 ring-blue-500/60 border-blue-500/40': isSelected(
                                    'skill',
                                    sk.getId()
                                ),
                            }"
                            @dragstart="handleDragStart($event, 'skill', sk.getId())"
                            @click="drawerVm.selectEntityAndFocus(sk, 'skill')"
                            @keydown.enter.prevent="drawerVm.selectEntityAndFocus(sk, 'skill')"
                            @contextmenu.prevent="
                                contextVm.openMenu($event.clientX, $event.clientY, sk, 'skill')
                            "
                        >
                            <span class="truncate font-medium">{{ sk.getName() }}</span>
                            <span
                                class="text-[9px] px-1.5 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-800/40 shrink-0 truncate max-w-[90px]"
                            >
                                {{
                                    sk.getMode() === 'stat_mod' && sk.getStatName()
                                        ? sk.getStatName()
                                        : t('details.mode_direct')
                                }}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Features -->
                <div>
                    <div
                        class="flex items-center justify-between px-1 mb-1 text-[10px] font-semibold uppercase tracking-wider text-purple-400"
                    >
                        <span class="flex items-center gap-1.5 truncate">
                            <app-icon name="feature" class="w-3 h-3 shrink-0"></app-icon>
                            <span>{{ t('left_panel.type_feature') }}</span>
                        </span>
                        <span
                            class="px-1.5 rounded-full bg-purple-950/60 text-purple-300 border border-purple-800/40"
                        >
                            {{ drawerVm.filteredFeatures.value.length }}
                        </span>
                    </div>
                    <div class="space-y-1">
                        <div
                            v-for="ft in drawerVm.filteredFeatures.value"
                            :key="ft.getId()"
                            role="button"
                            tabindex="0"
                            :data-item-id="ft.getId()"
                            data-item-type="feature"
                            draggable="true"
                            class="drawer-item flex items-center justify-between gap-2 p-2 rounded-md bg-[#18181b] border border-[#27272a] hover:border-purple-500/50 text-zinc-100 cursor-grab transition-all select-none"
                            :class="{
                                'ring-1 ring-purple-500/60 border-purple-500/40': isSelected(
                                    'feature',
                                    ft.getId()
                                ),
                            }"
                            @dragstart="handleDragStart($event, 'feature', ft.getId())"
                            @click="drawerVm.selectEntityAndFocus(ft, 'feature')"
                            @keydown.enter.prevent="drawerVm.selectEntityAndFocus(ft, 'feature')"
                            @contextmenu.prevent="
                                contextVm.openMenu($event.clientX, $event.clientY, ft, 'feature')
                            "
                        >
                            <span class="truncate font-medium">{{ ft.getName() }}</span>
                            <span
                                class="text-[9px] px-1.5 py-0.5 rounded bg-purple-950/60 text-purple-300 border border-purple-800/40 shrink-0"
                            >
                                {{
                                    ft.getFeatureKind() === 'list'
                                        ? t('details.feature_type_list')
                                        : ft.getFeatureKind() === 'value'
                                          ? t('details.feature_type_value')
                                          : t('details.feature_type_flag')
                                }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Content: Main Character -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'main-character'"
            id="left-content-main-character"
            class="left-tab-content"
        >
            <div
                class="flex items-center justify-between px-2 py-1 border-b border-[#2d2d32] mb-2 pb-1.5"
            >
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider truncate">
                    {{ t('left_panel.main_character') }}
                </span>
                <button
                    id="btn-add-main-character"
                    type="button"
                    class="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold cursor-pointer shrink-0 transition-colors"
                    @click="modalCoordinator.openHeroFolio({ editEntity: hero })"
                >
                    {{ t('buttons.edit') }}
                </button>
            </div>
            <div id="main-character-container" class="p-2 text-xs text-zinc-200 space-y-2.5">
                <div
                    v-if="!isHeroConfigured"
                    class="p-3 rounded-lg bg-[#18181b] border border-dashed border-[#3f3f46] text-center space-y-2"
                >
                    <div class="text-amber-400 flex justify-center">
                        <app-icon name="hero" class="w-7 h-7"></app-icon>
                    </div>
                    <p class="text-[11px] text-zinc-400">
                        {{ t('hero.no_hero_configured') }}
                    </p>
                    <button
                        type="button"
                        class="w-full py-1.5 px-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                        @click="modalCoordinator.openHeroFolio({ editEntity: hero })"
                    >
                        {{ t('hero.create_hero_btn') }}
                    </button>
                </div>

                <template v-else>
                    <div
                        class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] hover:border-amber-500/50 cursor-pointer transition-colors space-y-2"
                        @click="drawerVm.selectEntityAndFocus(hero, 'hero')"
                    >
                        <div class="flex items-center gap-2.5">
                            <img
                                v-if="heroCustomAvatarUrl"
                                :src="heroCustomAvatarUrl"
                                :alt="heroName"
                                class="w-10 h-10 rounded-lg object-cover border border-amber-500/40 shrink-0"
                            />
                            <div
                                v-else
                                class="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 p-1.5 border"
                                :style="{
                                    color: heroAvatar.color,
                                    backgroundColor: heroAvatar.bgColor,
                                    borderColor: heroAvatar.borderColor,
                                }"
                                v-html="heroAvatar.svg"
                            ></div>
                            <div class="min-w-0 flex-1">
                                <div class="font-semibold text-zinc-100 truncate">
                                    {{ heroName || t('common.unnamed_hero') }}
                                </div>
                                <div class="text-[10px] text-amber-400/90 uppercase tracking-wider">
                                    {{ t('hero.badge') }}
                                </div>
                            </div>
                        </div>

                        <p
                            v-if="heroSummary"
                            class="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed"
                        >
                            {{ heroSummary }}
                        </p>

                        <div v-if="heroTags.length > 0" class="flex flex-wrap gap-1">
                            <span
                                v-for="tg in heroTags"
                                :key="tg.getId()"
                                class="px-1.5 py-0.5 rounded text-[9px] font-medium text-white"
                                :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                            >
                                {{ tg.getName() }}
                            </span>
                        </div>

                        <div v-if="heroStats.length > 0" class="flex flex-wrap gap-1 pt-0.5">
                            <span
                                v-for="st in heroStats.slice(0, 6)"
                                :key="st.getId()"
                                class="px-1.5 py-0.5 rounded text-[10px] bg-[#22232a] text-blue-200 border border-[#32343d] font-mono"
                            >
                                {{ st.getName() }}: {{ st.getValue() }}
                            </span>
                        </div>
                    </div>

                    <div v-if="heroParameters.length > 0" class="space-y-1">
                        <div
                            v-for="p in heroParameters"
                            :key="p.getId()"
                            class="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#18181b] border border-[#25262c] text-[11px]"
                        >
                            <span class="text-zinc-300 truncate">{{ p.getName() }}</span>
                            <span class="font-mono font-semibold text-amber-300">
                                {{ getHeroParamDisplay(p) }}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        class="w-full py-1.5 px-2.5 rounded bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer transition-colors"
                        @click="modalCoordinator.openHeroFolio({ editEntity: hero })"
                    >
                        {{ t('hero.edit_hero_btn') }}
                    </button>
                </template>
            </div>
        </div>
    </div>
</template>
