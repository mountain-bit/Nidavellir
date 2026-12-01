<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { useContextMenuViewModel, useI18nViewModel } from '../../../ViewModel'

const ctxVm = useContextMenuViewModel()
const { t } = useI18nViewModel()

const presetColors = [
    '#4a5b6d',
    '#3f5263',
    '#245842',
    '#4c573f',
    '#69563c',
    '#69453b',
    '#643c42',
    '#55425a',
    '#41455a',
    '#4f545c',
]

function handleGlobalClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null
    if (
        ctxVm.isMenuOpen.value &&
        target &&
        !target.closest('#custom-context-menu')
    ) {
        ctxVm.closeMenu()
    }
    if (
        ctxVm.isColorPickerOpen.value &&
        target &&
        !target.closest('#tag-color-picker-popover')
    ) {
        ctxVm.closeColorPicker()
    }
}

function handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
        if (ctxVm.isMenuOpen.value) ctxVm.closeMenu()
        if (ctxVm.isColorPickerOpen.value) ctxVm.closeColorPicker()
    }
}

onMounted(() => {
    document.addEventListener('click', handleGlobalClick)
    document.addEventListener('keydown', handleKeyDown)
})

onBeforeUnmount(() => {
    document.removeEventListener('click', handleGlobalClick)
    document.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
    <div>
        <!-- Custom Context Menu for Items -->
        <div
            id="custom-context-menu"
            class="fixed bg-[#1b1c20] border border-[#2e3037] shadow-2xl rounded-md py-1 text-xs text-white z-50 min-w-[200px] max-w-[240px]"
            :class="{ hidden: !ctxVm.isMenuOpen.value }"
            :style="{ left: `${ctxVm.menuX.value}px`, top: `${ctxVm.menuY.value}px` }"
        >
            <button
                v-if="ctxVm.menuType.value === 'paragraph'"
                id="ctx-playtest-from-here"
                type="button"
                class="w-full px-3 py-1.5 text-left hover:bg-emerald-950/60 flex items-center gap-2 cursor-pointer text-emerald-300 hover:text-white"
                @click="ctxVm.playtestFromParagraph()"
            >
                <app-icon name="play" class="w-3.5 h-3.5 text-emerald-400 shrink-0"></app-icon>
                <span>{{ t('playtest.start_from_here') }}</span>
            </button>

            <button
                id="ctx-edit-title"
                type="button"
                :disabled="ctxVm.isStartNode.value"
                class="w-full px-3 py-1.5 text-left flex items-center gap-2"
                :class="
                    ctxVm.isStartNode.value
                        ? 'opacity-40 cursor-not-allowed'
                        : 'hover:bg-[#3d4e61] cursor-pointer'
                "
                @click="ctxVm.renameEntity()"
            >
                <app-icon name="edit" class="w-3.5 h-3.5 text-gray-400 shrink-0"></app-icon>
                <span>{{ t('context_menu.edit_title') }}</span>
            </button>

            <button
                v-if="ctxVm.menuType.value === 'template'"
                id="ctx-create-character-from-template"
                type="button"
                class="w-full px-3 py-1.5 text-left hover:bg-[#53406b] flex items-center gap-2 cursor-pointer text-purple-200 hover:text-white"
                @click="ctxVm.createCharacterFromTemplate()"
            >
                <app-icon name="character" class="w-3.5 h-3.5 text-purple-400 shrink-0"></app-icon>
                <span>{{ t('context_menu.create_character_from_template') }}</span>
            </button>

            <!-- Expandable Add Tag Submenu -->
            <div v-if="ctxVm.canAssignTag.value" id="ctx-add-tag-group">
                <button
                    id="ctx-add-tag-toggle"
                    type="button"
                    class="w-full px-3 py-1.5 text-left hover:bg-[#2a2d35] flex items-center justify-between gap-2 cursor-pointer text-zinc-200 hover:text-white"
                    @click.stop="ctxVm.toggleTagList()"
                >
                    <span class="flex items-center gap-2">
                        <app-icon name="tag" class="w-3.5 h-3.5 text-indigo-400 shrink-0"></app-icon>
                        <span>{{ t('context_menu.add_tag') }}</span>
                    </span>
                    <app-icon
                        :name="ctxVm.tagListExpanded.value ? 'chevronDown' : 'chevronRight'"
                        class="w-3 h-3 text-zinc-400 shrink-0"
                    ></app-icon>
                </button>
                <div
                    v-show="ctxVm.tagListExpanded.value"
                    id="ctx-add-tag-list"
                    class="max-h-36 overflow-y-auto bg-[#141518] border-y border-[#2a2c34] py-1"
                >
                    <p
                        v-if="ctxVm.availableTags.value.length === 0"
                        class="px-3 py-1 text-[11px] italic text-zinc-500"
                    >
                        {{ t('left_panel.no_tags') }}
                    </p>
                    <button
                        v-for="tg in ctxVm.availableTags.value"
                        :key="tg.getId()"
                        type="button"
                        class="w-full px-4 py-1 text-left hover:bg-[#2a2d35] flex items-center gap-2 cursor-pointer text-zinc-200"
                        @click.stop="ctxVm.assignTagToEntity(tg.getId())"
                    >
                        <span
                            class="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/20"
                            :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                        ></span>
                        <span class="truncate">{{ tg.getName() }}</span>
                    </button>
                </div>
            </div>

            <!-- Expandable Add Trait Submenu (Characters / Templates) -->
            <div v-if="ctxVm.canAssignTrait.value" id="ctx-add-trait-group">
                <button
                    id="ctx-add-trait-toggle"
                    type="button"
                    class="w-full px-3 py-1.5 text-left hover:bg-[#2a2d35] flex items-center justify-between gap-2 cursor-pointer text-zinc-200 hover:text-white"
                    @click.stop="ctxVm.toggleTraitList()"
                >
                    <span class="flex items-center gap-2">
                        <app-icon name="stat" class="w-3.5 h-3.5 text-amber-400 shrink-0"></app-icon>
                        <span>{{ t('context_menu.add_trait') }}</span>
                    </span>
                    <app-icon
                        :name="ctxVm.traitListExpanded.value ? 'chevronDown' : 'chevronRight'"
                        class="w-3 h-3 text-zinc-400 shrink-0"
                    ></app-icon>
                </button>
                <div
                    v-show="ctxVm.traitListExpanded.value"
                    id="ctx-add-trait-list"
                    class="max-h-36 overflow-y-auto bg-[#141518] border-y border-[#2a2c34] py-1"
                >
                    <p
                        v-if="ctxVm.availableStats.value.length === 0"
                        class="px-3 py-1 text-[11px] italic text-zinc-500"
                    >
                        {{ t('left_panel.no_traits') }}
                    </p>
                    <button
                        v-for="st in ctxVm.availableStats.value"
                        :key="st.getId()"
                        type="button"
                        class="w-full px-4 py-1 text-left hover:bg-[#2a2d35] flex items-center gap-2 cursor-pointer text-zinc-200"
                        @click.stop="ctxVm.assignStatToEntity(st.getId())"
                    >
                        <app-icon name="stat" class="w-3 h-3 text-amber-400 shrink-0"></app-icon>
                        <span class="truncate">{{ st.getName() }}</span>
                    </button>
                </div>
            </div>

            <div class="my-1 border-t border-[#2e3037]"></div>
            <button
                id="ctx-delete"
                type="button"
                :disabled="ctxVm.isStartNode.value"
                class="w-full px-3 py-1.5 text-left flex items-center gap-2"
                :class="
                    ctxVm.isStartNode.value
                        ? 'opacity-40 cursor-not-allowed text-zinc-500'
                        : 'hover:bg-red-600 text-red-300 hover:text-white cursor-pointer'
                "
                @click="ctxVm.deleteEntity()"
            >
                <app-icon name="trash" class="w-3.5 h-3.5 text-red-400 shrink-0"></app-icon>
                <span>{{ t('context_menu.delete') }}</span>
            </button>
        </div>

        <!-- Rich Text Editor Context Menu (Managed by MarkdownEditorWorkspace) -->
        <div
            id="editor-context-menu"
            class="hidden fixed bg-[#1b1c20] border border-[#2e3037] shadow-2xl rounded-md py-1 text-xs text-white z-50 min-w-[210px]"
        >
            <button
                id="ctx-editor-link-selection"
                type="button"
                class="hidden w-full px-3 py-1.5 text-left hover:bg-[#3d4e61] flex items-center gap-2 cursor-pointer text-zinc-200 hover:text-white"
            >
                <app-icon name="link" class="w-3.5 h-3.5 text-[#9bb7d4] shrink-0"></app-icon>
                <span id="ctx-editor-link-selection-label">{{ t('editor.context_menu.link_entity') }}</span>
            </button>
            <button
                id="ctx-editor-edit-badge"
                type="button"
                class="hidden w-full px-3 py-1.5 text-left hover:bg-[#856338] flex items-center gap-2 cursor-pointer text-zinc-200 hover:text-white"
            >
                <app-icon name="edit" class="w-3.5 h-3.5 text-[#dfb87c] shrink-0"></app-icon>
                <span>{{ t('editor.context_menu.edit_badge') }}</span>
            </button>
            <button
                id="ctx-editor-unlink-badge"
                type="button"
                class="hidden w-full px-3 py-1.5 text-left hover:bg-red-600 flex items-center gap-2 cursor-pointer text-red-300 hover:text-white"
            >
                <app-icon name="close" class="w-3.5 h-3.5 text-red-400 shrink-0"></app-icon>
                <span>{{ t('editor.context_menu.unlink_badge') }}</span>
            </button>
        </div>

        <!-- Tag / Scene Color Picker Popover -->
        <div
            id="tag-color-picker-popover"
            class="fixed bg-[#141517] border border-[#2e3037] shadow-2xl rounded-lg p-2.5 z-50 w-48 space-y-2"
            :class="{ hidden: !ctxVm.isColorPickerOpen.value }"
            :style="{
                left: `${ctxVm.colorPickerX.value}px`,
                top: `${ctxVm.colorPickerY.value}px`,
            }"
        >
            <span class="block text-[10px] font-semibold text-[#8b8e96] uppercase tracking-wider mb-1">
                {{ t('tags.choose_color') }}
            </span>
            <div class="grid grid-cols-5 gap-1.5" id="preset-colors-grid">
                <button
                    v-for="col in presetColors"
                    :key="col"
                    type="button"
                    :data-color="col"
                    class="w-6 h-6 rounded-full border border-white/20 hover:scale-110 transition-transform cursor-pointer"
                    :style="{ backgroundColor: col }"
                    @click="ctxVm.applyColor(col)"
                ></button>
            </div>
            <div class="flex items-center gap-2 pt-1 border-t border-[#2d2d32]">
                <span class="text-[10px] text-[#a1a1aa]">{{ t('tags.custom_color') }}</span>
                <input
                    id="tag-custom-color-input"
                    type="color"
                    :value="ctxVm.colorValue.value"
                    class="w-full h-6 rounded bg-transparent border-0 cursor-pointer"
                    @input="
                        ctxVm.applyColor(($event.target as HTMLInputElement).value)
                    "
                />
            </div>
        </div>
    </div>
</template>
