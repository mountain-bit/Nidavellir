<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useI18nViewModel, useProjectViewModel } from '../../../ViewModel'
import {
    type EditorEntityLinkCategory,
    useEditorModalsState,
} from '../../composables/useEditorModalsState'

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const editorModals = useEditorModalsState()

const searchQuery = ref<string>('')
const activeCategory = ref<EditorEntityLinkCategory>('all')
const aliasLabel = ref<string>('')

const availableChoices = computed(() => editorModals.entityLinkOptions.value.choices || [])

const categories = computed<EditorEntityLinkCategory[]>(() => {
    const base: EditorEntityLinkCategory[] = ['all', 'character', 'location', 'item', 'tag']
    if (availableChoices.value.length > 0) {
        base.push('choice')
    }
    return base
})

watch(
    () => editorModals.isEntityLinkOpen.value,
    isOpen => {
        if (isOpen) {
            const opts = editorModals.entityLinkOptions.value
            activeCategory.value = opts.initialCategory || 'all'
            aliasLabel.value = opts.initialLabel || ''
            searchQuery.value = ''
        }
    },
    { immediate: true }
)

interface IEntityCandidate {
    id: string
    name: string
    subtitle?: string
    type: 'character' | 'location' | 'item' | 'tag' | 'choice'
}

const candidates = computed<IEntityCandidate[]>(() => {
    const items: IEntityCandidate[] = []
    if (activeCategory.value === 'all' || activeCategory.value === 'choice') {
        availableChoices.value.forEach(ch =>
            items.push({
                id: ch.id,
                name: ch.name,
                subtitle: ch.targetTitle ? `→ ${ch.targetTitle}` : undefined,
                type: 'choice',
            })
        )
    }
    if (activeCategory.value === 'all' || activeCategory.value === 'character') {
        projectVm.characters.value.forEach(c =>
            items.push({ id: c.getId(), name: c.getName(), type: 'character' })
        )
    }
    if (activeCategory.value === 'all' || activeCategory.value === 'location') {
        projectVm.locations.value.forEach(l =>
            items.push({ id: l.getId(), name: l.getName(), type: 'location' })
        )
    }
    if (activeCategory.value === 'all' || activeCategory.value === 'item') {
        projectVm.items.value.forEach(i =>
            items.push({ id: i.getId(), name: i.getName(), type: 'item' })
        )
    }
    if (activeCategory.value === 'all' || activeCategory.value === 'tag') {
        projectVm.tags.value.forEach(tg =>
            items.push({ id: tg.getId(), name: tg.getName(), type: 'tag' })
        )
    }
    const q = searchQuery.value.trim().toLowerCase()
    return q
        ? items.filter(
              it =>
                  it.name.toLowerCase().includes(q) ||
                  (it.subtitle && it.subtitle.toLowerCase().includes(q))
          )
        : items
})

function selectCandidate(item: IEntityCandidate): void {
    editorModals.submitEntityLink({
        id: item.id,
        name: item.name,
        type: item.type,
        label: aliasLabel.value.trim() || item.name,
    })
    searchQuery.value = ''
    aliasLabel.value = ''
}
</script>

<template>
    <div
        v-if="editorModals.isEntityLinkOpen.value"
        id="entity-link-modal"
        class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="w-full max-w-md bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-200 max-h-[80vh]"
        >
            <div class="px-4 py-3 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 id="entity-link-modal-title" class="text-xs font-semibold text-zinc-100">
                    {{ t('editor.entity_modal.title') }}
                </h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="editorModals.closeEntityLinkModal()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>
            <div class="p-3 space-y-2.5 border-b border-[#2e3037]">
                <input
                    v-model="searchQuery"
                    type="text"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    :placeholder="t('editor.entity_modal.search_placeholder')"
                />
                <input
                    v-model="aliasLabel"
                    type="text"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    :placeholder="t('editor.entity_modal.label_in_text')"
                />
                <div class="flex gap-1 flex-wrap text-[11px]">
                    <button
                        v-for="cat in categories"
                        :key="cat"
                        type="button"
                        class="px-2 py-0.5 rounded border cursor-pointer"
                        :class="
                            activeCategory === cat
                                ? 'bg-blue-600/30 border-blue-500 text-blue-200'
                                : 'bg-[#202023] border-[#3f3f46] text-zinc-400'
                        "
                        @click="activeCategory = cat"
                    >
                        {{
                            cat === 'all'
                                ? t('editor.entity_modal.all')
                                : cat === 'character'
                                  ? t('details.characters')
                                  : cat === 'location'
                                    ? t('details.locations')
                                    : cat === 'item'
                                      ? t('editor.entity_modal.items')
                                      : cat === 'choice'
                                        ? 'Przeskoki'
                                        : t('details.tags')
                        }}
                    </button>
                </div>
            </div>
            <div class="flex-1 overflow-y-auto p-2 space-y-1">
                <button
                    v-for="item in candidates"
                    :key="`${item.type}:${item.id}`"
                    type="button"
                    class="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#27272c] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    @click="selectCandidate(item)"
                >
                    <span class="truncate">
                        <span>{{ item.name }}</span>
                        <span v-if="item.subtitle" class="ml-1.5 text-[11px] text-orange-300/80">{{
                            item.subtitle
                        }}</span>
                    </span>
                    <span class="text-[10px] font-mono text-zinc-500 uppercase shrink-0">{{
                        item.type === 'choice' ? 'PRZESKOK' : item.type
                    }}</span>
                </button>
                <div v-if="candidates.length === 0" class="text-xs text-zinc-500 text-center py-6">
                    {{ t('editor.entity_modal.empty_list') }}
                </div>
            </div>
        </div>
    </div>
</template>
