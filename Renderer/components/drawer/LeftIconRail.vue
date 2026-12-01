<script setup lang="ts">
import { useI18nViewModel, useWorkspaceViewModel } from '../../../ViewModel'
import type { LeftTab } from '../../../ViewModel/MainWindowViewModel'

const workspaceVm = useWorkspaceViewModel()
const { t } = useI18nViewModel()

const topTabs: Array<{ id: LeftTab; icon: string; titleKey: string; labelKey: string; fallback: string; extraClass?: string }> = [
    { id: 'paragraphs', icon: 'paragraph', titleKey: 'left_panel.paragraphs', labelKey: 'left_bar.paragraphs', fallback: 'Paragrafy' },
    { id: 'scenes', icon: 'scene', titleKey: 'left_panel.scenes', labelKey: 'left_bar.scenes', fallback: 'Sceny' },
    { id: 'connections', icon: 'choice', titleKey: 'left_panel.connections', labelKey: 'left_bar.connections', fallback: 'Przeskoki' },
    { id: 'characters', icon: 'character', titleKey: 'left_panel.characters', labelKey: 'left_bar.characters', fallback: 'Postacie' },
    { id: 'locations', icon: 'location', titleKey: 'left_panel.locations', labelKey: 'left_bar.locations', fallback: 'Lokacje' },
    { id: 'items', icon: 'item', titleKey: 'left_panel.items', labelKey: 'left_bar.items', fallback: 'Przedmioty' },
    { id: 'traits', icon: 'trait', titleKey: 'left_panel.traits', labelKey: 'left_bar.traits', fallback: 'Cechy' },
    { id: 'main-character', icon: 'character', titleKey: 'left_panel.main_character', labelKey: 'left_bar.main_character', fallback: 'Bohater', extraClass: 'text-center leading-tight' },
    { id: 'tags', icon: 'tag', titleKey: 'left_panel.tags', labelKey: 'left_bar.tags', fallback: 'Tagi' },
]

const bottomTabs: Array<{ id: LeftTab; icon: string; titleKey: string; labelKey: string; fallback: string }> = [
    { id: 'search', icon: 'search', titleKey: 'left_panel.search', labelKey: 'left_bar.search', fallback: 'Szukaj' },
    { id: 'settings', icon: 'settings', titleKey: 'left_panel.settings', labelKey: 'left_bar.settings', fallback: 'Opcje' },
]

function toggleTab(tabId: LeftTab): void {
    workspaceVm.coreVm.layout.toggleLeftTab(tabId)
}
</script>

<template>
    <aside
        class="w-[52px] bg-[#1c1c1f] border-r border-[#333338] flex flex-col items-center py-2 shrink-0 z-20"
        aria-label="Pasek ikon akcji"
    >
        <div class="flex flex-col gap-1 w-full items-center">
            <button
                v-for="tab in topTabs"
                :key="tab.id"
                class="icon-bar-item"
                :class="{ active: workspaceVm.activeLeftTab.value === tab.id }"
                type="button"
                :data-left-tab="tab.id"
                :title="t(tab.titleKey as never) || tab.fallback"
                @click="toggleTab(tab.id)"
            >
                <app-icon :name="tab.icon" class="w-5 h-5"></app-icon>
                <span class="text-[9px] mt-0.5" :class="tab.extraClass">{{
                    t(tab.labelKey as never) || tab.fallback
                }}</span>
            </button>
        </div>
        <div class="mt-auto flex flex-col gap-1 w-full items-center">
            <button
                v-for="tab in bottomTabs"
                :key="tab.id"
                class="icon-bar-item"
                :class="{ active: workspaceVm.activeLeftTab.value === tab.id }"
                type="button"
                :data-left-tab="tab.id"
                :title="t(tab.titleKey as never) || tab.fallback"
                @click="toggleTab(tab.id)"
            >
                <app-icon :name="tab.icon" class="w-5 h-5"></app-icon>
                <span class="text-[9px] mt-0.5">{{ t(tab.labelKey as never) || tab.fallback }}</span>
            </button>
        </div>
    </aside>
</template>
