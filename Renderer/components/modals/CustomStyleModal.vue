<script setup lang="ts">
import { ref, watch } from 'vue'

import { useI18nViewModel } from '../../../ViewModel'
import { useEditorModalsState } from '../../composables/useEditorModalsState'

const { t } = useI18nViewModel()
const editorModals = useEditorModalsState()

const name = ref<string>('')
const fontFamily = ref<string>('serif')
const fontSize = ref<string>('1em')
const color = ref<string>('#e4e4e7')
const italic = ref<boolean>(false)
const bold = ref<boolean>(false)

watch(
    () => editorModals.isCustomStyleOpen.value,
    isOpen => {
        if (!isOpen) return
        const st = editorModals.editingStyle.value
        name.value = st?.name || ''
        fontFamily.value = st?.fontFamily || 'serif'
        fontSize.value = st?.fontSize || '1em'
        color.value = st?.color || '#e4e4e7'
        italic.value = Boolean(st?.italic)
        bold.value = Boolean(st?.bold)
    }
)

function handleSave(): void {
    if (!name.value.trim()) return
    editorModals.submitCustomStyle({
        id: editorModals.editingStyle.value?.id || `style_${Date.now()}`,
        name: name.value.trim(),
        fontFamily: fontFamily.value,
        fontSize: fontSize.value,
        color: color.value,
        italic: italic.value,
        bold: bold.value,
    })
}
</script>

<template>
    <div
        v-if="editorModals.isCustomStyleOpen.value"
        id="custom-style-modal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
        <div
            class="w-full max-w-md bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl overflow-hidden flex flex-col text-zinc-200"
        >
            <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#2e3037] bg-[#212226]">
                <h3 id="custom-style-modal-title" class="text-sm font-semibold text-zinc-100">
                    {{
                        editorModals.editingStyle.value
                            ? t('editor.styles.modal_title_edit')
                            : t('editor.styles.modal_title_new')
                    }}
                </h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="editorModals.closeCustomStyleModal()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>
            <div class="p-4 space-y-3 text-xs">
                <div>
                    <label class="block text-zinc-400 mb-1">{{ t('editor.styles.name_label') }}</label>
                    <input
                        v-model="name"
                        type="text"
                        class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-white"
                        :placeholder="t('editor.styles.name_placeholder')"
                    />
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <div>
                        <label class="block text-zinc-400 mb-1">{{ t('editor.styles.font_label') }}</label>
                        <input
                            v-model="fontFamily"
                            type="text"
                            class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-white"
                        />
                    </div>
                    <div>
                        <label class="block text-zinc-400 mb-1">{{ t('editor.styles.color_label') }}</label>
                        <input v-model="color" type="color" class="w-full h-8 bg-[#141517] rounded" />
                    </div>
                </div>
                <div class="flex gap-4 pt-1">
                    <label class="inline-flex items-center gap-1.5 cursor-pointer">
                        <input v-model="bold" type="checkbox" />
                        <span>{{ t('editor.styles.bold') }}</span>
                    </label>
                    <label class="inline-flex items-center gap-1.5 cursor-pointer">
                        <input v-model="italic" type="checkbox" />
                        <span>{{ t('editor.styles.italic') }}</span>
                    </label>
                </div>
            </div>
            <div class="px-4 py-3 border-t border-[#2e3037] bg-[#141517] flex justify-end gap-2">
                <button
                    type="button"
                    class="px-3 py-1.5 rounded bg-[#222429] hover:bg-[#2c2e35] text-xs cursor-pointer"
                    @click="editorModals.closeCustomStyleModal()"
                >
                    {{ t('editor.styles.cancel_btn') }}
                </button>
                <button
                    type="button"
                    class="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-medium cursor-pointer"
                    @click="handleSave"
                >
                    {{ t('editor.styles.save_btn') }}
                </button>
            </div>
        </div>
    </div>
</template>
