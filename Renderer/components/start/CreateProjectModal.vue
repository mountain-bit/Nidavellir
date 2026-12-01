<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import { useI18nViewModel } from '../../../ViewModel/useI18nViewModel'

const props = defineProps<{
    isOpen: boolean
    projectName: string
    selectedFolder: string | null
    canSubmit: boolean
}>()

const emit = defineEmits<{
    close: []
    browseFolder: []
    updateName: [name: string]
    submit: []
}>()

const { t } = useI18nViewModel()
const nameInputRef = ref<HTMLInputElement | null>(null)

watch(
    () => props.isOpen,
    async (open: boolean) => {
        if (open) {
            await nextTick()
            nameInputRef.value?.focus()
        }
    }
)

function onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
        emit('close')
    }
}

function onNameKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && props.canSubmit) {
        emit('submit')
    }
}
</script>

<template>
    <div
        id="new-project-modal"
        :class="[
            isOpen ? '' : 'hidden',
            'fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-auto',
        ]"
        style="-webkit-app-region: no-drag"
        @click="onBackdropClick"
    >
        <div
            class="bg-zinc-900 border border-zinc-800 rounded-xl p-6 w-[420px] shadow-2xl flex flex-col gap-4"
        >
            <div class="flex items-start justify-between">
                <h2 class="text-lg font-semibold text-zinc-100">
                    {{ t('start_window.new_project_title') }}
                </h2>
                <button
                    id="btn-close-new-project-modal"
                    type="button"
                    class="ml-4 flex-shrink-0 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                    aria-label="Zamknij"
                    style="-webkit-app-region: no-drag"
                    @click="emit('close')"
                >
                    <app-icon name="close" class="w-4 h-4" />
                </button>
            </div>

            <div class="flex flex-col gap-1.5">
                <label for="np-name" class="text-sm text-zinc-400">
                    {{ t('start_window.np_name') }}
                </label>
                <input
                    id="np-name"
                    ref="nameInputRef"
                    type="text"
                    :value="projectName"
                    :placeholder="t('start_window.np_name_placeholder')"
                    class="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-slate-500/60 focus:ring-1 focus:ring-slate-500/40 placeholder-zinc-700"
                    style="-webkit-app-region: no-drag"
                    @input="emit('updateName', ($event.target as HTMLInputElement).value)"
                    @keydown="onNameKeydown"
                />
            </div>

            <div class="flex flex-col gap-1.5">
                <label class="text-sm text-zinc-400">
                    {{ t('start_window.np_folder') }}
                </label>
                <div class="flex gap-2 items-center">
                    <div
                        id="np-folder-display"
                        :class="[
                            'flex-1 min-w-0 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm truncate select-none',
                            selectedFolder ? 'text-zinc-200' : 'text-zinc-500',
                        ]"
                    >
                        {{ selectedFolder || t('start_window.np_folder_placeholder') }}
                    </div>
                    <button
                        id="btn-browse-folder"
                        type="button"
                        class="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded border border-zinc-700 bg-zinc-800 text-sm text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100 transition-colors cursor-pointer"
                        style="-webkit-app-region: no-drag"
                        @click="emit('browseFolder')"
                    >
                        <app-icon name="open" class="w-3.5 h-3.5" />
                        <span>{{ t('start_window.np_browse') }}</span>
                    </button>
                </div>
            </div>

            <div class="flex justify-end gap-3 mt-2">
                <button
                    id="btn-cancel-new-project"
                    type="button"
                    class="px-4 py-2 rounded text-sm text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                    style="-webkit-app-region: no-drag"
                    @click="emit('close')"
                >
                    {{ t('start_window.np_cancel') }}
                </button>
                <button
                    id="btn-submit-new-project"
                    type="button"
                    :disabled="!canSubmit"
                    class="px-4 py-2 rounded bg-zinc-50 text-zinc-900 text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:enabled:bg-zinc-200 cursor-pointer"
                    style="-webkit-app-region: no-drag"
                    @click="emit('submit')"
                >
                    {{ t('start_window.np_create') }}
                </button>
            </div>
        </div>
    </div>
</template>
