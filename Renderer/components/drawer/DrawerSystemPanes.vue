<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { AutoSaveService } from '../../../Services/project/AutoSaveService'
import {
    type QuickSearchCategory,
    searchProjectObjects,
} from '../../../Services/search/QuickSearchService'
import { applyTranslations, getLanguage, setLanguage } from '../../../Utils/i18n/translate'
import { toast } from '../../../Utils/ui/toast'
import {
    useGraphBridgeViewModel,
    useI18nViewModel,
    useProjectActionsViewModel,
    useProjectViewModel,
    useQuickSearchViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'
import SettingsGitSection from './SettingsGitSection.vue'

const workspaceVm = useWorkspaceViewModel()
const projectVm = useProjectViewModel()
const projectActions = useProjectActionsViewModel()
const quickSearchVm = useQuickSearchViewModel()
const graphBridge = useGraphBridgeViewModel()
const { locale, t } = useI18nViewModel()

const drawerSearchQuery = ref<string>('')
const drawerSearchCategory = ref<QuickSearchCategory>('all')
const autoSaveEnabled = ref<boolean>(AutoSaveService.isAutoSaveEnabled())
const showGrid = ref<boolean>(
    typeof localStorage !== 'undefined'
        ? localStorage.getItem('gamebook_setting_show_grid') !== 'false'
        : true
)
const zoomSensitivity = ref<number>(workspaceVm.coreVm.layout.getZoomSensitivity())
const selectedLanguage = ref<string>(getLanguage())

const searchCategories: Array<{ id: QuickSearchCategory; label: string }> = [
    { id: 'all', label: 'Wszystkie' },
    { id: 'paragraphs', label: 'Paragrafy' },
    { id: 'scenes', label: 'Sceny' },
    { id: 'characters', label: 'Postacie' },
    { id: 'locations', label: 'Lokacje' },
    { id: 'items', label: 'Przedmioty' },
    { id: 'rules', label: 'Cechy' },
]

const drawerSearchResults = computed(() => {
    return searchProjectObjects(
        quickSearchVm.allItems.value,
        drawerSearchQuery.value,
        drawerSearchCategory.value
    ).slice(0, 80)
})

async function handleLanguageChange(e: Event): Promise<void> {
    const newLang = (e.target as HTMLSelectElement).value as 'pl' | 'en' | 'de'
    selectedLanguage.value = newLang
    await setLanguage(newLang)
    applyTranslations()
}

function handleAutoSaveChange(e: Event): void {
    const enabled = (e.target as HTMLInputElement).checked
    autoSaveEnabled.value = enabled
    AutoSaveService.setAutoSaveEnabled(enabled, {
        projectVm,
        workspaceVm,
        saveFn: async ({ isAutoSave }) => projectActions.saveProject({ isAutoSave }),
    })
    toast.info(
        enabled
            ? t('toast.auto_save_enabled') || 'Włączono automatyczny zapis w tle.'
            : t('toast.auto_save_disabled') || 'Wyłączono automatyczny zapis w tle.',
        t('toast.auto_save_title') || 'Auto-zapis'
    )
}

function handleGridToggle(e: Event): void {
    const visible = (e.target as HTMLInputElement).checked
    showGrid.value = visible
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('gamebook_setting_show_grid', String(visible))
    }
    window.dispatchEvent(new CustomEvent('sgp:grid-visibility-changed', { detail: { visible } }))
}

function handleZoomSensitivityChange(e: Event): void {
    const val = parseFloat((e.target as HTMLInputElement).value)
    zoomSensitivity.value = val
    workspaceVm.coreVm.layout.setZoomSensitivity(val)
    graphBridge.graphInstance.value?.setWheelSensitivity(val)
}

onMounted(() => {
    selectedLanguage.value = locale.value || getLanguage()
    if (AutoSaveService.isAutoSaveEnabled()) {
        AutoSaveService.startAutoSave({
            projectVm,
            workspaceVm,
            saveFn: async ({ isAutoSave }) => projectActions.saveProject({ isAutoSave }),
        })
    }
})
</script>

<template>
    <div>
        <!-- Content: Explorer -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'explorer'"
            id="left-content-explorer"
            class="left-tab-content"
        >
            <div class="px-2 py-1 text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider">
                Struktura Gry
            </div>
            <ul id="explorer-file-list" class="mt-1 space-y-0.5" aria-label="Pliki projektu">
                <li
                    v-for="file in workspaceVm.openFiles.value"
                    :key="file"
                    class="px-2 py-1 rounded text-xs cursor-pointer truncate"
                    :class="
                        workspaceVm.activeFile.value === file
                            ? 'bg-blue-600/20 text-blue-300'
                            : 'text-zinc-300 hover:bg-[#2a2a30]'
                    "
                    @click="workspaceVm.coreVm.files.openFile(file)"
                >
                    {{ file }}
                </li>
            </ul>
        </div>

        <!-- Content: Search -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'search'"
            id="left-content-search"
            class="left-tab-content flex flex-col h-full"
        >
            <div
                class="px-2 py-1 text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 flex items-center justify-between"
            >
                <span>Wyszukiwanie</span>
                <span id="drawer-search-stats" class="text-[10px] text-zinc-400 font-normal"
                    >{{ drawerSearchResults.length }} obiektów</span
                >
            </div>
            <div class="px-1 space-y-2 mb-2">
                <div class="relative flex items-center">
                    <input
                        id="drawer-search-input"
                        v-model="drawerSearchQuery"
                        type="text"
                        placeholder="Szukaj w projekcie..."
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 pr-7 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                        v-if="drawerSearchQuery"
                        id="btn-drawer-search-clear"
                        type="button"
                        class="absolute right-1.5 text-zinc-400 hover:text-zinc-200 p-0.5 rounded cursor-pointer"
                        title="Wyczyść"
                        @click="drawerSearchQuery = ''"
                    >
                        <app-icon name="close" class="w-3.5 h-3.5"></app-icon>
                    </button>
                </div>
                <div id="drawer-search-category-filters" class="flex flex-wrap gap-1">
                    <button
                        v-for="cat in searchCategories"
                        :key="cat.id"
                        type="button"
                        class="px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer border"
                        :class="
                            drawerSearchCategory === cat.id
                                ? 'bg-blue-600/25 text-blue-300 border-blue-500/50'
                                : 'bg-zinc-800/60 text-zinc-400 border-zinc-700/50 hover:text-zinc-200'
                        "
                        @click="drawerSearchCategory = cat.id"
                    >
                        {{ cat.label }}
                    </button>
                </div>
            </div>
            <div id="drawer-search-results" class="flex-1 overflow-y-auto p-1 space-y-1">
                <button
                    v-for="(item, idx) in drawerSearchResults"
                    :key="`${item.type}-${item.id}-${idx}`"
                    type="button"
                    class="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-xs text-zinc-200 hover:bg-[#2a2a30] cursor-pointer"
                    @click="quickSearchVm.executeItem(item)"
                >
                    <span class="truncate">{{ item.title }}</span>
                    <span class="text-[10px] text-zinc-500 shrink-0">{{ item.typeLabel }}</span>
                </button>
            </div>
        </div>

        <!-- Content: Settings -->
        <div
            v-show="workspaceVm.activeLeftTab.value === 'settings'"
            id="left-content-settings"
            class="left-tab-content"
        >
            <div
                class="px-2 py-1 text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2"
            >
                {{ t('settings.title') || 'Ustawienia Edytora' }}
            </div>
            <div class="text-xs text-[#a1a1aa] p-2 space-y-3">
                <div class="space-y-1">
                    <label class="block font-medium text-[#d4d4d8]">{{
                        t('settings.language') || 'Język interfejsu'
                    }}</label>
                    <select
                        id="settings-language-select"
                        :value="selectedLanguage"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer"
                        @change="handleLanguageChange"
                    >
                        <option value="pl">Polski</option>
                        <option value="en">English</option>
                        <option value="de">Deutsch</option>
                    </select>
                </div>

                <div class="pt-2 space-y-2 border-t border-[#2d2d32]">
                    <div class="space-y-1">
                        <label class="flex items-center gap-2 cursor-pointer">
                            <input
                                id="settings-auto-save"
                                type="checkbox"
                                :checked="autoSaveEnabled"
                                class="rounded accent-blue-500 cursor-pointer"
                                @change="handleAutoSaveChange"
                            />
                            <span class="text-[#d4d4d8]">{{
                                t('settings.auto_save') || 'Automatyczny zapis'
                            }}</span>
                        </label>
                        <p class="text-[10px] text-[#71717a] leading-tight ml-5">
                            {{
                                t('settings.auto_save_help') ||
                                'Automatycznie zapisuje projekt w tle, gdy występują niezapisane zmiany.'
                            }}
                        </p>
                    </div>
                    <label class="flex items-center gap-2 cursor-pointer">
                        <input
                            id="settings-show-grid"
                            type="checkbox"
                            :checked="showGrid"
                            class="rounded accent-blue-500 cursor-pointer"
                            @change="handleGridToggle"
                        />
                        <span class="text-[#d4d4d8]">{{
                            t('settings.show_grid') || 'Pokazuj siatkę w grafie'
                        }}</span>
                    </label>
                </div>

                <!-- Section: Git Version History -->
                <SettingsGitSection />

                <div class="pt-2 space-y-1.5 border-t border-[#2d2d32]">
                    <div class="flex items-center justify-between">
                        <label
                            for="settings-zoom-sensitivity"
                            class="font-medium text-[#d4d4d8] cursor-pointer"
                        >
                            {{
                                t('settings.zoom_sensitivity') || 'Krok powiększenia kółkiem myszy'
                            }}
                        </label>
                        <span
                            id="settings-zoom-sensitivity-value"
                            class="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#202023] border border-[#333338] text-blue-400"
                        >
                            {{ Math.round(zoomSensitivity * 100) }}%
                        </span>
                    </div>
                    <input
                        id="settings-zoom-sensitivity"
                        type="range"
                        min="0.05"
                        max="0.80"
                        step="0.05"
                        :value="zoomSensitivity"
                        class="w-full accent-blue-500 cursor-pointer h-1.5 bg-[#27272a] rounded-lg appearance-none"
                        @input="handleZoomSensitivityChange"
                    />
                    <p class="text-[10px] text-[#71717a] leading-tight">
                        {{
                            t('settings.zoom_sensitivity_help') ||
                            'Czułość zmiany skali widoku grafu przy obrocie rolki myszy.'
                        }}
                    </p>
                </div>
            </div>
        </div>
    </div>
</template>
