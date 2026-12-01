<script setup lang="ts">
import { computed, ref } from 'vue'

import { CURATED_FONTS, type IFontDefinition } from '../../../Modules/Editor'
import { useI18nViewModel } from '../../../ViewModel'
import { useEditorModalsState } from '../../composables/useEditorModalsState'

const { t } = useI18nViewModel()
const editorModals = useEditorModalsState()
const query = ref<string>('')
const selectedCategory = ref<string>('all')

const filteredFonts = computed<IFontDefinition[]>(() => {
    const q = query.value.trim().toLowerCase()
    return CURATED_FONTS.filter(f => {
        if (selectedCategory.value !== 'all' && f.category !== selectedCategory.value) {
            return false
        }
        return !q || f.name.toLowerCase().includes(q)
    })
})
</script>

<template>
    <div
        v-if="editorModals.isFontBrowserOpen.value"
        id="font-browser-modal"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <div class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 class="text-sm font-semibold text-zinc-100">{{ t('font_browser.title') }}</h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="editorModals.closeFontBrowserModal()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>
            <div class="p-3 border-b border-[#2e3037] flex gap-2">
                <input
                    v-model="query"
                    type="text"
                    class="flex-1 bg-[#141517] border border-[#3f3f46] rounded px-3 py-1.5 text-xs text-white"
                    :placeholder="t('font_browser.search_placeholder')"
                />
                <select
                    v-model="selectedCategory"
                    class="bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white"
                >
                    <option value="all">{{ t('font_browser.all_categories') }}</option>
                    <option value="serif">Serif</option>
                    <option value="sans-serif">Sans-serif</option>
                    <option value="display">Display</option>
                    <option value="handwriting">Handwriting</option>
                    <option value="monospace">Monospace</option>
                </select>
            </div>
            <div class="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div
                    v-for="font in filteredFonts"
                    :key="font.name"
                    class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] flex items-center justify-between"
                >
                    <div>
                        <div class="text-xs font-semibold text-zinc-100">{{ font.name }}</div>
                        <div class="text-[10px] text-zinc-500 uppercase">{{ font.category }}</div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
