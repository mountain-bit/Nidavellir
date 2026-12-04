<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { DEFAULT_TAG_COLOR } from '../../../../Model/constants'
import { Tag } from '../../../../Model/Tag'
import { useI18nViewModel, useProjectViewModel } from '../../../../ViewModel'

const props = withDefaults(
    defineProps<{
        tags: Tag[]
        title?: string
        emptyText?: string
        inputId?: string
        pickerId?: string
    }>(),
    {
        title: undefined,
        emptyText: undefined,
        inputId: 'hero-tag-search-input',
        pickerId: 'hero-tag-list-picker',
    }
)

const emit = defineEmits<{
    add: [tag: Tag]
    remove: [tagId: string]
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()

const tagQuery = ref<string>('')
const newTagColor = ref<string>(DEFAULT_TAG_COLOR)

const pickerRootRef = ref<HTMLElement | null>(null)
const isPickerOpen = ref<boolean>(false)
const pickerQuery = ref<string>('')

const normalizedQuery = computed<string>(() => tagQuery.value.trim().toLowerCase())

const assignedIdSet = computed<Set<string>>(
    () => new Set(props.tags.map(tg => tg.getId()).filter(Boolean))
)
const assignedNameSet = computed<Set<string>>(
    () => new Set(props.tags.map(tg => tg.getName().trim().toLowerCase()).filter(Boolean))
)

const availableTags = computed<Tag[]>(() =>
    projectVm.tags.value.filter(
        tg =>
            !assignedIdSet.value.has(tg.getId()) &&
            !assignedNameSet.value.has(tg.getName().trim().toLowerCase())
    )
)

const filteredAvailableTags = computed<Tag[]>(() => {
    const q = normalizedQuery.value
    if (!q) return availableTags.value
    return availableTags.value.filter(tg => tg.getName().trim().toLowerCase().includes(q))
})

const filteredPickerTags = computed<Tag[]>(() => {
    const q = pickerQuery.value.trim().toLowerCase()
    if (!q) return availableTags.value
    return availableTags.value.filter(tg => tg.getName().trim().toLowerCase().includes(q))
})

const exactExistingAvailable = computed<Tag | undefined>(() => {
    const q = normalizedQuery.value
    if (!q) return undefined
    return availableTags.value.find(tg => tg.getName().trim().toLowerCase() === q)
})

const isAlreadyAssigned = computed<boolean>(() => {
    const q = normalizedQuery.value
    if (!q) return false
    return assignedNameSet.value.has(q)
})

const canCreateNewTag = computed<boolean>(() => {
    const q = normalizedQuery.value
    if (!q) return false
    return !isAlreadyAssigned.value && !exactExistingAvailable.value
})

function togglePicker(): void {
    if (availableTags.value.length === 0) return
    isPickerOpen.value = !isPickerOpen.value
    if (isPickerOpen.value) {
        pickerQuery.value = ''
    }
}

function closePicker(): void {
    isPickerOpen.value = false
    pickerQuery.value = ''
}

function selectExistingTag(tag: Tag, fromDropdown: boolean = false): void {
    const remainingAfter = availableTags.value.length - 1
    emit('add', tag)
    tagQuery.value = ''
    if (fromDropdown && remainingAfter <= 0) {
        closePicker()
    }
}

function submitTagInput(): void {
    const trimmed = tagQuery.value.trim()
    if (!trimmed || isAlreadyAssigned.value) return

    if (exactExistingAvailable.value) {
        selectExistingTag(exactExistingAvailable.value)
        return
    }

    const newTag = new Tag(
        `tag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        trimmed,
        newTagColor.value || DEFAULT_TAG_COLOR
    )
    emit('add', newTag)
    tagQuery.value = ''
}

function onDocumentMouseDown(event: MouseEvent): void {
    if (!isPickerOpen.value) return
    const target = event.target as Node | null
    if (pickerRootRef.value && target && !pickerRootRef.value.contains(target)) {
        closePicker()
    }
}

function onDocumentKeyDown(event: KeyboardEvent): void {
    if (isPickerOpen.value && event.key === 'Escape') {
        closePicker()
    }
}

onMounted(() => {
    document.addEventListener('mousedown', onDocumentMouseDown)
    document.addEventListener('keydown', onDocumentKeyDown)
})

onBeforeUnmount(() => {
    document.removeEventListener('mousedown', onDocumentMouseDown)
    document.removeEventListener('keydown', onDocumentKeyDown)
})
</script>

<template>
    <div class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5">
        <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-indigo-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <app-icon name="tag" class="w-3.5 h-3.5"></app-icon>
                <span>{{ title || t('hero.tags_title') }} ({{ tags.length }})</span>
            </span>

            <!-- Searchable dropdown list of existing tags -->
            <div ref="pickerRootRef" class="relative shrink-0">
                <button
                    :id="pickerId"
                    type="button"
                    :disabled="availableTags.length === 0"
                    class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border bg-[#1b1c20] text-[10px] font-medium cursor-pointer transition-colors text-indigo-200 border-indigo-700/50 hover:border-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed"
                    @click="togglePicker"
                >
                    <span>{{ t('hero.pick_from_list') }} ({{ availableTags.length }})</span>
                    <app-icon name="chevron-down" class="w-3 h-3"></app-icon>
                </button>

                <div
                    v-if="isPickerOpen"
                    class="absolute right-0 mt-1 w-64 z-30 rounded-lg bg-[#1b1c20] border border-[#3f3f46] shadow-2xl p-2 space-y-1.5"
                >
                    <div class="relative">
                        <app-icon
                            name="search"
                            class="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                        ></app-icon>
                        <input
                            v-model="pickerQuery"
                            type="search"
                            :placeholder="t('hero.search_placeholder')"
                            class="w-full bg-[#141517] border border-[#3f3f46] rounded pl-6 pr-2 py-1 text-[11px] text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div class="max-h-44 overflow-y-auto space-y-0.5">
                        <button
                            v-for="tg in filteredPickerTags"
                            :key="tg.getId()"
                            type="button"
                            :data-tag-picker-option="tg.getName()"
                            class="w-full text-left px-2 py-1.5 rounded hover:bg-[#272932] text-zinc-200 text-[11px] flex items-center gap-2 cursor-pointer transition-colors"
                            @click="selectExistingTag(tg, true)"
                        >
                            <span
                                class="w-2.5 h-2.5 rounded-full shrink-0"
                                :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                            ></span>
                            <span class="truncate">+ {{ tg.getName() }}</span>
                        </button>
                        <div
                            v-if="filteredPickerTags.length === 0"
                            class="px-2 py-3 text-center text-[10px] italic text-zinc-500"
                        >
                            {{ t('hero.no_matching_items') }}
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Assigned tags -->
        <div class="flex flex-wrap gap-1.5">
            <span
                v-for="tg in tags"
                :key="tg.getId() || tg.getName()"
                :data-assigned-tag="tg.getName()"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-white"
                :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
            >
                <span>{{ tg.getName() }}</span>
                <button
                    type="button"
                    class="hover:text-rose-200 cursor-pointer font-bold"
                    :title="t('buttons.delete')"
                    @click="emit('remove', tg.getId() || tg.getName())"
                >
                    &times;
                </button>
            </span>
            <span v-if="tags.length === 0" class="italic text-zinc-500 text-[11px]">
                {{ emptyText || t('hero.empty_tags') }}
            </span>
        </div>

        <!-- Search existing or create new tag -->
        <div class="space-y-2 pt-1.5 border-t border-[#26272e]">
            <div class="flex items-center gap-1.5">
                <div class="relative flex-1 min-w-0">
                    <app-icon
                        name="search"
                        class="w-3.5 h-3.5 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                    ></app-icon>
                    <input
                        :id="inputId"
                        v-model="tagQuery"
                        type="search"
                        :placeholder="t('hero.tag_search_placeholder')"
                        class="w-full bg-[#1b1c20] border border-[#3f3f46] rounded pl-7 pr-2 py-1 text-white text-xs focus:outline-none focus:border-indigo-500"
                        @keyup.enter="submitTagInput"
                    />
                </div>
                <input
                    v-model="newTagColor"
                    type="color"
                    class="w-7 h-7 rounded bg-[#1b1c20] border border-[#3f3f46] p-0.5 cursor-pointer shrink-0"
                    :title="t('hero.add_tag')"
                />
                <button
                    id="btn-add-hero-tag"
                    type="button"
                    :disabled="!tagQuery.trim() || isAlreadyAssigned"
                    class="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold cursor-pointer shrink-0"
                    @click="submitTagInput"
                >
                    + {{ t('buttons.add') }}
                </button>
            </div>

            <!-- Hint when already assigned -->
            <div v-if="isAlreadyAssigned" class="text-[10px] text-amber-400">
                {{ t('hero.tag_already_added') }}
            </div>

            <!-- Quick create action when typed query doesn't exist yet -->
            <button
                v-if="canCreateNewTag"
                id="btn-create-new-hero-tag"
                type="button"
                class="w-full text-left px-2.5 py-1.5 rounded-md bg-indigo-950/60 hover:bg-indigo-900/70 border border-indigo-500/40 text-indigo-200 text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
                @click="submitTagInput"
            >
                <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: newTagColor }"
                ></span>
                <span>+ {{ t('hero.create_tag_action', { name: tagQuery.trim() }) }}</span>
            </button>

            <!-- Searchable list of existing tags -->
            <div
                v-if="filteredAvailableTags.length > 0"
                class="flex flex-wrap gap-1 max-h-28 overflow-y-auto pr-1"
            >
                <button
                    v-for="tg in filteredAvailableTags"
                    :key="tg.getId()"
                    type="button"
                    :data-available-tag="tg.getName()"
                    class="px-2 py-0.5 rounded-full text-[10px] border border-[#3f3f46] bg-[#1b1c20] hover:border-indigo-400 hover:bg-indigo-950/40 text-zinc-200 cursor-pointer flex items-center gap-1 transition-colors"
                    @click="selectExistingTag(tg)"
                >
                    <span
                        class="w-2 h-2 rounded-full shrink-0"
                        :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                    ></span>
                    <span>+ {{ tg.getName() }}</span>
                </button>
            </div>
            <div
                v-else-if="normalizedQuery && !canCreateNewTag && !isAlreadyAssigned"
                class="text-[10px] italic text-zinc-500"
            >
                {{ t('hero.no_matching_items') }}
            </div>
        </div>
    </div>
</template>
