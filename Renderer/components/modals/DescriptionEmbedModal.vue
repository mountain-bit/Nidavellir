<script setup lang="ts">
import { computed, ref } from 'vue'

import { useI18nViewModel, useProjectViewModel } from '../../../ViewModel'
import { useEditorModalsState } from '../../composables/useEditorModalsState'

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const editorModals = useEditorModalsState()

const searchQuery = ref<string>('')
const variant = ref<'summary' | 'full' | 'card'>('summary')

interface IEmbedCandidate {
    id: string
    name: string
    type: 'character' | 'location' | 'item'
}

const candidates = computed<IEmbedCandidate[]>(() => {
    const list: IEmbedCandidate[] = [
        ...projectVm.characters.value.map(c => ({
            id: c.getId(),
            name: c.getName(),
            type: 'character' as const,
        })),
        ...projectVm.locations.value.map(l => ({
            id: l.getId(),
            name: l.getName(),
            type: 'location' as const,
        })),
        ...projectVm.items.value.map(i => ({
            id: i.getId(),
            name: i.getName(),
            type: 'item' as const,
        })),
    ]
    const q = searchQuery.value.trim().toLowerCase()
    return q ? list.filter(x => x.name.toLowerCase().includes(q)) : list
})

function insertEmbed(item: IEmbedCandidate): void {
    editorModals.submitDescriptionEmbed({
        ...item,
        variant: variant.value,
    })
    searchQuery.value = ''
}
</script>

<template>
    <div
        v-if="editorModals.isDescriptionEmbedOpen.value"
        id="description-embed-modal"
        class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="w-full max-w-md bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-200 max-h-[80vh]"
        >
            <div class="px-4 py-3 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 id="description-embed-modal-title" class="text-xs font-semibold text-zinc-100">
                    {{ t('editor.embed_modal.title') }}
                </h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="editorModals.closeDescriptionEmbedModal()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>
            <div class="p-3 space-y-2 border-b border-[#2e3037]">
                <input
                    v-model="searchQuery"
                    type="text"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    :placeholder="t('editor.embed_modal.search_placeholder')"
                />
                <div class="flex items-center gap-2 text-xs">
                    <span class="text-zinc-400">{{ t('editor.embed_modal.variant_label') }}</span>
                    <select
                        v-model="variant"
                        class="bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white"
                    >
                        <option value="summary">{{ t('common.variant_summary') }}</option>
                        <option value="full">{{ t('common.variant_full') }}</option>
                        <option value="card">{{ t('common.variant_card') }}</option>
                    </select>
                </div>
            </div>
            <div class="flex-1 overflow-y-auto p-2 space-y-1">
                <button
                    v-for="item in candidates"
                    :key="`${item.type}:${item.id}`"
                    type="button"
                    class="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#27272c] flex items-center justify-between text-xs cursor-pointer"
                    @click="insertEmbed(item)"
                >
                    <span class="truncate">{{ item.name }}</span>
                    <span class="text-[10px] font-mono text-zinc-500 uppercase">{{ item.type }}</span>
                </button>
                <div v-if="candidates.length === 0" class="text-xs text-zinc-500 text-center py-6">
                    {{ t('editor.embed_modal.empty_list') }}
                </div>
            </div>
        </div>
    </div>
</template>
