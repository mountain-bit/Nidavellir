<script setup lang="ts">
import { type Component, computed } from 'vue'

import { useI18nViewModel, useInspectorViewModel } from '../../../ViewModel'
import CharacterReadOnlyInspector from './character/CharacterReadOnlyInspector.vue'
import ChoiceInspector from './choice/ChoiceInspector.vue'
import CombatInspector from './combat/CombatInspector.vue'
import InspectorHistoryBar from './InspectorHistoryBar.vue'
import ItemInspector from './item/ItemInspector.vue'
import ParagraphInspector from './paragraph/ParagraphInspector.vue'
import RpgTraitInspector from './traits/RpgTraitInspector.vue'
import EntityConfigInspector from './world/EntityConfigInspector.vue'

const { t } = useI18nViewModel()
const inspectorVm = useInspectorViewModel()

const activeInspectorComponent = computed<Component | null>(() => {
    const item = inspectorVm.selectedItem.value
    if (!item) return null
    switch (item.type) {
        case 'paragraph':
            return ParagraphInspector
        case 'choice':
            return ChoiceInspector
        case 'item':
            return ItemInspector
        case 'combat':
            return CombatInspector
        case 'character':
        case 'template':
        case 'hero':
        case 'player_character':
        case 'playerCharacter':
        case 'main-character':
            return CharacterReadOnlyInspector
        case 'stat':
        case 'skill':
        case 'parameter':
        case 'feature':
            return RpgTraitInspector
        case 'scene':
        case 'location':
        case 'tag':
            return EntityConfigInspector
        default:
            return null
    }
})
</script>

<template>
    <aside
        id="right-sidebar"
        class="right-details-panel relative bg-[#1a1a1d] border-l border-[#333338] flex flex-col shrink-0"
        :class="{ hidden: inspectorVm.isCollapsed.value, collapsed: inspectorVm.isCollapsed.value }"
        :style="{
            width: inspectorVm.isCollapsed.value ? '0px' : `${inspectorVm.sidebarWidth.value}px`,
            '--right-sidebar-width': `${inspectorVm.sidebarWidth.value}px`,
        }"
    >
        <div class="sidebar-content-wrapper flex flex-col h-full min-h-0">

        <div
            class="h-9 px-3 border-b border-[#333338] flex items-center justify-between text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider shrink-0"
        >
            <span>
                {{ t('right_panel.title') }}
            </span>
            <button
                id="toggle-right-sidebar-btn"
                type="button"
                class="p-1 hover:bg-[#2e2e33] rounded text-[#a1a1aa] hover:text-white transition-colors cursor-pointer"
                :title="t('right_panel.toggle_collapse')"
                @click="inspectorVm.toggleCollapsed()"
            >
                <app-icon name="chevronRight" class="w-4 h-4"></app-icon>
            </button>
        </div>

        <InspectorHistoryBar />

        <div id="details-content" class="flex-1 overflow-y-auto">
            <component
                :is="activeInspectorComponent"
                v-if="inspectorVm.selectedItem.value && activeInspectorComponent"
                :key="`${inspectorVm.selectedItem.value.type}:${inspectorVm.selectedItem.value.id}`"
                :item="inspectorVm.selectedItem.value"
            />
            <div v-else class="text-xs text-[#71717a] text-center mt-10 p-4">
                {{ t('details.no_selection') }}
            </div>
        </div>
        </div>
    </aside>

    <button
        id="reopen-right-sidebar-btn"
        type="button"
        class="fixed right-2 top-11 z-30 p-1.5 bg-[#242428] border border-[#3e3e44] rounded-md text-[#a1a1aa] hover:text-white hover:bg-[#2e2e33] shadow-md transition-all cursor-pointer"
        :class="{ hidden: !inspectorVm.isCollapsed.value }"
        :title="t('right_panel.expand')"
        @click="inspectorVm.expand()"
    >
        <app-icon name="chevronLeft" class="w-4 h-4"></app-icon>
    </button>
</template>
