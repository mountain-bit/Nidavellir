<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { useI18nViewModel } from '../../../../ViewModel'

export interface ITraitPickerOption {
    id: string
    name: string
    badge?: string
}

const props = withDefaults(
    defineProps<{
        items: ITraitPickerOption[]
        pickerId?: string
        accentClass?: string
    }>(),
    {
        pickerId: undefined,
        accentClass: 'text-zinc-200 border-[#3f3f46] hover:border-blue-400',
    }
)

const emit = defineEmits<{
    select: [id: string]
}>()

const { t } = useI18nViewModel()

const rootRef = ref<HTMLElement | null>(null)
const isOpen = ref<boolean>(false)
const query = ref<string>('')

const filteredItems = computed<ITraitPickerOption[]>(() => {
    const q = query.value.trim().toLowerCase()
    if (!q) return props.items
    return props.items.filter(item => item.name.toLowerCase().includes(q))
})

function toggleOpen(): void {
    if (props.items.length === 0) return
    isOpen.value = !isOpen.value
    if (isOpen.value) {
        query.value = ''
    }
}

function close(): void {
    isOpen.value = false
    query.value = ''
}

function handleSelect(id: string): void {
    const remainingAfter = props.items.length - 1
    emit('select', id)
    if (remainingAfter <= 0) {
        close()
    }
}

function onDocumentClick(event: MouseEvent): void {
    if (!isOpen.value) return
    const target = event.target as Node | null
    if (rootRef.value && target && !rootRef.value.contains(target)) {
        close()
    }
}

function onKeyDown(event: KeyboardEvent): void {
    if (isOpen.value && event.key === 'Escape') {
        close()
    }
}

onMounted(() => {
    document.addEventListener('mousedown', onDocumentClick)
    document.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
    document.removeEventListener('mousedown', onDocumentClick)
    document.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
    <div ref="rootRef" class="relative shrink-0">
        <button
            :id="pickerId"
            type="button"
            :disabled="items.length === 0"
            class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border bg-[#1b1c20] text-[10px] font-medium cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            :class="accentClass"
            @click="toggleOpen"
        >
            <span>{{ t('hero.pick_from_list') }} ({{ items.length }})</span>
            <app-icon name="chevron-down" class="w-3 h-3"></app-icon>
        </button>

        <div
            v-if="isOpen"
            class="absolute right-0 mt-1 w-64 z-30 rounded-lg bg-[#1b1c20] border border-[#3f3f46] shadow-2xl p-2 space-y-1.5"
        >
            <div class="relative">
                <app-icon
                    name="search"
                    class="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                ></app-icon>
                <input
                    v-model="query"
                    type="search"
                    :placeholder="t('hero.search_placeholder')"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded pl-6 pr-2 py-1 text-[11px] text-white focus:outline-none focus:border-blue-500"
                />
            </div>

            <div class="max-h-44 overflow-y-auto space-y-0.5">
                <button
                    v-for="item in filteredItems"
                    :key="item.id"
                    type="button"
                    :data-picker-option="item.name"
                    class="w-full text-left px-2 py-1.5 rounded hover:bg-[#272932] text-zinc-200 text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    @click="handleSelect(item.id)"
                >
                    <span class="truncate">+ {{ item.name }}</span>
                    <span
                        v-if="item.badge"
                        class="text-[9px] font-mono text-zinc-400 bg-[#141517] px-1.5 py-0.5 rounded border border-[#2e3037] shrink-0"
                    >
                        {{ item.badge }}
                    </span>
                </button>
                <div
                    v-if="filteredItems.length === 0"
                    class="px-2 py-3 text-center text-[10px] italic text-zinc-500"
                >
                    {{ t('hero.no_matching_items') }}
                </div>
            </div>
        </div>
    </div>
</template>
