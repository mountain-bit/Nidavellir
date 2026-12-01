<script setup lang="ts">
import { computed } from 'vue'

import type { TranslationKey } from '../../../Utils/i18n/translate'
import { useI18nViewModel, useWorkspaceViewModel } from '../../../ViewModel'
import DrawerNarrativePanes from './DrawerNarrativePanes.vue'
import DrawerSystemPanes from './DrawerSystemPanes.vue'
import DrawerWorldPanes from './DrawerWorldPanes.vue'

const workspaceVm = useWorkspaceViewModel()
const { t } = useI18nViewModel()

const isOpen = computed<boolean>(() => workspaceVm.activeLeftTab.value !== null)

const tabTitleMap: Record<string, string> = {
    paragraphs: 'left_panel.paragraphs',
    scenes: 'left_panel.scenes',
    connections: 'left_panel.connections',
    characters: 'left_panel.characters',
    locations: 'left_panel.locations',
    items: 'left_panel.items',
    traits: 'left_panel.traits',
    'main-character': 'left_panel.main_character',
    tags: 'left_panel.tags',
    search: 'left_panel.search',
    settings: 'left_panel.settings',
    explorer: 'left_panel.explorer',
}

const drawerTitle = computed<string>(() => {
    const tab = workspaceVm.activeLeftTab.value
    if (!tab) return t('left_panel.paragraphs') || 'Paragrafy'
    const key = (tabTitleMap[tab] || 'left_panel.paragraphs') as TranslationKey
    return t(key) || tab
})
</script>

<template>
    <aside
        id="left-drawer"
        class="left-drawer-panel bg-[#202023] border-r border-[#333338] flex flex-col shrink-0 z-10"
        :class="{ collapsed: !isOpen }"
        :style="{
            width: isOpen ? `${workspaceVm.leftDrawerWidth.value}px` : '0px',
            '--left-drawer-width': `${workspaceVm.leftDrawerWidth.value}px`,
        }"
        aria-label="Panel boczny"
    >
        <div class="drawer-content-wrapper flex flex-col h-full min-h-0">
            <div
                class="flex h-10 items-center justify-between px-3 border-b border-[#2d2d32] bg-[#1f1f22]"
            >
                <h2
                    id="left-drawer-title"
                    class="m-0 text-xs font-semibold uppercase tracking-wider text-[#d4d4d8]"
                >
                    {{ drawerTitle }}
                </h2>
                <button
                    id="close-left-drawer-btn"
                    class="text-[#a1a1aa] hover:text-white p-1 rounded hover:bg-[#333338] cursor-pointer"
                    type="button"
                    :title="t('left_panel.close_panel') || 'Zamknij panel'"
                    @click="workspaceVm.setLeftTab(null)"
                >
                    ‹
                </button>
            </div>

            <div class="flex-1 overflow-y-auto p-2">
                <DrawerNarrativePanes />
                <DrawerWorldPanes />
                <DrawerSystemPanes />
            </div>
        </div>
    </aside>
</template>
