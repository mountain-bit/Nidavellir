<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import { type QuickSearchCategory } from '../../../Services/search/QuickSearchService'
import { useI18nViewModel, useQuickSearchViewModel } from '../../../ViewModel'

const { t } = useI18nViewModel()
const quickSearchVm = useQuickSearchViewModel()
const inputRef = ref<HTMLInputElement | null>(null)

const categories = computed<Array<{ id: QuickSearchCategory; label: string }>>(() => [
    { id: 'all', label: t('quick_search.cat_all') },
    { id: 'paragraphs', label: t('quick_search.cat_paragraphs') },
    { id: 'scenes', label: t('quick_search.cat_scenes') },
    { id: 'characters', label: t('quick_search.cat_characters') },
    { id: 'locations', label: t('quick_search.cat_locations') },
    { id: 'items', label: t('quick_search.cat_items') },
    { id: 'rules', label: t('quick_search.cat_rules') },
    { id: 'tags', label: t('quick_search.cat_tags') },
])

watch(
    () => quickSearchVm.isOpen.value,
    async open => {
        if (open) {
            await nextTick()
            inputRef.value?.focus()
        }
    }
)

function handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
        e.preventDefault()
        quickSearchVm.close()
    } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        quickSearchVm.moveSelection(1)
    } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        quickSearchVm.moveSelection(-1)
    } else if (e.key === 'Enter') {
        e.preventDefault()
        quickSearchVm.executeSelected()
    }
}
</script>

<template>
    <div
        id="modal-quick-search"
        class="fixed inset-0 bg-black/75 backdrop-blur-md z-[100] flex flex-col items-center justify-start pt-16 sm:pt-24 p-4 transition-opacity duration-150"
        :class="{ hidden: !quickSearchVm.isOpen.value }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-search-input"
        @click.self="quickSearchVm.close()"
        @keydown="handleKeyDown"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100"
        >
            <div class="p-3.5 border-b border-[#2e3037] flex items-center gap-3 bg-[#212226]">
                <div class="text-zinc-400 shrink-0 pl-1">
                    <app-icon name="search" class="w-5 h-5 text-zinc-400"></app-icon>
                </div>
                <input
                    id="quick-search-input"
                    ref="inputRef"
                    v-model="quickSearchVm.query.value"
                    type="text"
                    class="bg-transparent text-sm sm:text-base text-zinc-100 placeholder-zinc-500 focus:outline-none flex-1 font-normal w-full"
                    :placeholder="t('quick_search.placeholder')"
                    autocomplete="off"
                    spellcheck="false"
                />
                <button
                    v-if="quickSearchVm.query.value"
                    id="btn-quick-search-clear"
                    type="button"
                    class="text-zinc-400 hover:text-zinc-200 p-1 rounded-md hover:bg-zinc-800 transition-colors"
                    :title="t('quick_search.clear')"
                    @click="quickSearchVm.clearQuery()"
                >
                    <app-icon name="x" class="w-4 h-4"></app-icon>
                </button>
                <button
                    type="button"
                    class="text-xs text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded bg-zinc-800/80 hover:bg-zinc-800 border border-zinc-700/60 font-mono transition-colors cursor-pointer"
                    :title="t('quick_search.close_esc')"
                    @click="quickSearchVm.close()"
                >
                    ESC
                </button>
            </div>

            <div
                id="quick-search-category-filters"
                class="flex items-center gap-1.5 px-4 py-2 border-b border-[#2e3037] bg-[#17181b] overflow-x-auto text-xs no-scrollbar"
            >
                <button
                    v-for="cat in categories"
                    :key="cat.id"
                    type="button"
                    class="px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer border"
                    :class="
                        quickSearchVm.selectedCategory.value === cat.id
                            ? 'bg-blue-600/25 text-blue-300 border-blue-500/50'
                            : 'bg-zinc-800/60 text-zinc-400 border-zinc-700/50 hover:text-zinc-200'
                    "
                    @click="quickSearchVm.setCategory(cat.id)"
                >
                    {{ cat.label }} ({{ quickSearchVm.categoryCounts.value[cat.id] || 0 }})
                </button>
            </div>

            <div
                id="quick-search-results"
                class="p-3 max-h-[50vh] overflow-y-auto space-y-1.5 custom-scrollbar"
            >
                <div
                    v-if="quickSearchVm.results.value.length === 0"
                    class="p-6 text-center text-xs text-zinc-500"
                >
                    {{ t('quick_search.empty') }}
                </div>

                <button
                    v-for="(item, idx) in quickSearchVm.results.value"
                    :key="`${item.type}-${item.id}-${idx}`"
                    type="button"
                    class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer border"
                    :class="
                        idx === quickSearchVm.selectedIndex.value
                            ? 'bg-blue-600/20 border-blue-500/40 text-white'
                            : 'bg-[#17181b] border-transparent hover:bg-[#22242a] text-zinc-200'
                    "
                    @mouseenter="quickSearchVm.selectedIndex.value = idx"
                    @click="quickSearchVm.executeItem(item)"
                >
                    <div class="flex items-center gap-2.5 min-w-0">
                        <app-icon
                            :name="item.icon"
                            class="w-4 h-4 shrink-0 text-zinc-400"
                        ></app-icon>
                        <div class="min-w-0">
                            <div class="text-xs font-semibold truncate">{{ item.title }}</div>
                            <div v-if="item.description" class="text-[11px] text-zinc-500 truncate">
                                {{ item.description }}
                            </div>
                        </div>
                    </div>
                    <span
                        class="text-[10px] px-2 py-0.5 rounded border shrink-0 font-medium"
                        :class="item.badgeColor"
                    >
                        {{ item.typeLabel }}
                    </span>
                </button>
            </div>

            <div
                class="px-4 py-2.5 bg-[#141517] border-t border-[#2e3037] flex items-center justify-between text-[11px] text-zinc-400 select-none"
            >
                <span id="quick-search-stats" class="text-zinc-500 font-medium"
                    >{{ t('quick_search.found_count', { count: quickSearchVm.results.value.length }) }}</span
                >
                <div class="flex items-center gap-3 text-zinc-500">
                    <span
                        ><kbd
                            class="px-1 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-[10px]"
                            >↑</kbd
                        >
                        <kbd
                            class="px-1 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-[10px]"
                            >↓</kbd
                        >
                        {{ t('quick_search.hint_navigate') }}</span
                    >
                    <span
                        ><kbd
                            class="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-[10px]"
                            >↵</kbd
                        >
                        {{ t('quick_search.hint_open') }}</span
                    >
                    <span
                        ><kbd
                            class="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-[10px]"
                            >ESC</kbd
                        >
                        {{ t('quick_search.hint_close') }}</span
                    >
                </div>
            </div>
        </div>
    </div>
</template>
