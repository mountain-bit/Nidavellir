<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import {
    createNewCustomStyleTemplate,
    deleteCustomStyle,
    type ExportChoiceStyle,
    type ExportColumns,
    type ExportPageFormat,
    type ExportSeparatorType,
    getAllStyles,
    getStyleById,
    type IExportStyleConfig,
    saveCustomStyle,
} from '../../../Services'
import { toast } from '../../../Utils/ui/toast'
import { useI18nViewModel, useModalCoordinator } from '../../../ViewModel'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()

const BODY_FONTS = [
    { label: 'Georgia (Szeryfowa)', value: 'Georgia, "Times New Roman", serif' },
    { label: 'Baskerville / Palatino', value: '"Palatino Linotype", "Book Antiqua", Palatino, serif' },
    { label: 'Garamond', value: 'Garamond, "EB Garamond", Georgia, serif' },
    { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
    { label: 'Inter (Bezszeryfowa)', value: 'Inter, "Segoe UI", Arial, sans-serif' },
    { label: 'Lora / Serif', value: 'Lora, Georgia, serif' },
]

const HEADER_FONTS = [
    { label: 'Cinzel (Fantasy)', value: 'Cinzel, Georgia, serif' },
    { label: 'Georgia', value: 'Georgia, serif' },
    { label: 'Playfair Display', value: '"Playfair Display", Georgia, serif' },
    { label: 'Inter (Nowoczesna)', value: 'Inter, "Segoe UI", sans-serif' },
    { label: 'Times New Roman', value: '"Times New Roman", serif' },
]

const listRev = ref<number>(0)
const stylesList = computed<IExportStyleConfig[]>(() => {
    void listRev.value
    return getAllStyles()
})

const draft = reactive<IExportStyleConfig>({
    ...getStyleById('classic-fantasy'),
    margins: { ...getStyleById('classic-fantasy').margins },
})

function loadStyleIntoDraft(style: IExportStyleConfig): void {
    Object.assign(draft, style, {
        margins: { ...style.margins },
    })
}

watch(
    () => modalCoordinator.isStyleEditorOpen.value,
    open => {
        if (!open) return
        listRev.value += 1
        const targetId =
            modalCoordinator.editingExportStyleId.value ||
            modalCoordinator.selectedExportStyleId.value ||
            'classic-fantasy'
        loadStyleIntoDraft(getStyleById(targetId))
    }
)

function selectProfile(st: IExportStyleConfig): void {
    loadStyleIntoDraft(st)
}

function createNewProfile(): void {
    const tpl = createNewCustomStyleTemplate(draft)
    loadStyleIntoDraft(tpl)
}

function handleDeleteProfile(): void {
    if (draft.isBuiltIn || !draft.id) return
    if (!window.confirm(t('style_editor.confirm_delete', { name: draft.name }))) return
    const removedName = draft.name
    deleteCustomStyle(draft.id)
    listRev.value += 1
    const fallback = getAllStyles()[0]
    if (fallback) {
        loadStyleIntoDraft(fallback)
        modalCoordinator.notifyExportStyleSaved(fallback.id)
    }
    toast.success(t('style_editor.toast_deleted', { name: removedName }))
}

function handleSave(): void {
    const toSave: Partial<IExportStyleConfig> = {
        ...draft,
        id: draft.isBuiltIn ? '' : draft.id,
        name:
            draft.name.trim() ||
            (draft.isBuiltIn
                ? `${draft.name} (${t('style_editor.badge_custom')})`
                : t('style_editor.default_name')),
        fontFamily: draft.bodyFont,
        fontSize: draft.bodyFontSize,
        headerFontFamily: draft.headerFont,
        customSeparator: draft.separatorOrnament,
        margins: { ...draft.margins },
    }
    const saved = saveCustomStyle(toSave)
    listRev.value += 1
    loadStyleIntoDraft(saved)
    modalCoordinator.notifyExportStyleSaved(saved.id)
    toast.success(t('style_editor.toast_saved', { name: saved.name }))
    modalCoordinator.closeStyleEditor()
}
</script>

<template>
    <div
        v-if="modalCoordinator.isStyleEditorOpen.value"
        id="style-editor-modal"
        class="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <!-- Header -->
            <div
                class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]"
            >
                <h3 class="text-sm font-semibold text-zinc-100">{{ t('style_editor.title') }}</h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer p-1 rounded hover:bg-[#2e3037]"
                    @click="modalCoordinator.closeStyleEditor()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <!-- 3-Column Body -->
            <div class="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 text-xs min-h-0">
                <!-- Col 1: Profiles List -->
                <div
                    class="lg:col-span-3 border-r border-[#2e3037] bg-[#141517] p-3 flex flex-col gap-2 overflow-y-auto"
                >
                    <div class="flex items-center justify-between pb-1 border-b border-[#25262c]">
                        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.profiles_title') }}
                        </span>
                        <button
                            id="btn-style-editor-new"
                            type="button"
                            class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold cursor-pointer"
                            @click="createNewProfile"
                        >
                            {{ t('style_editor.btn_new_style') }}
                        </button>
                    </div>

                    <div class="space-y-1 flex-1">
                        <button
                            v-for="st in stylesList"
                            :key="st.id"
                            type="button"
                            class="w-full px-2.5 py-2 rounded-md border text-left cursor-pointer transition-colors flex items-center justify-between gap-2"
                            :class="
                                draft.id === st.id
                                    ? 'bg-blue-600/20 border-blue-500 text-white'
                                    : 'bg-[#1b1c20] border-[#2a2c34] text-zinc-300 hover:border-zinc-500'
                            "
                            @click="selectProfile(st)"
                        >
                            <span class="truncate font-medium">{{ st.name }}</span>
                            <span
                                class="text-[9px] px-1.5 py-0.5 rounded shrink-0"
                                :class="
                                    st.isBuiltIn
                                        ? 'bg-zinc-800 text-zinc-400'
                                        : 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/40'
                                "
                            >
                                {{
                                    st.isBuiltIn
                                        ? t('style_editor.badge_builtin')
                                        : t('style_editor.badge_custom')
                                }}
                            </span>
                        </button>
                    </div>

                    <button
                        id="btn-style-editor-delete"
                        type="button"
                        :disabled="draft.isBuiltIn || !draft.id"
                        class="w-full py-1.5 rounded border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/50 text-rose-300 text-xs cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        @click="handleDeleteProfile"
                    >
                        {{ t('style_editor.btn_delete_style') }}
                    </button>
                </div>

                <!-- Col 2: Typography & Layout Controls -->
                <div class="lg:col-span-5 p-4 space-y-4 overflow-y-auto border-r border-[#2e3037]">
                    <div
                        v-if="draft.isBuiltIn"
                        class="px-2.5 py-1.5 rounded bg-amber-950/40 border border-amber-700/40 text-amber-200 text-[11px]"
                    >
                        {{ t('style_editor.builtin_copy_hint') }}
                    </div>

                    <!-- Profile Name -->
                    <div>
                        <label class="block text-zinc-400 mb-1">
                            {{ t('editor.styles.name_label') }}
                        </label>
                        <input
                            id="style-editor-name-input"
                            v-model="draft.name"
                            type="text"
                            class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-white"
                        />
                    </div>

                    <!-- Page Layout -->
                    <div class="space-y-2 pt-2 border-t border-[#2a2c34]">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.section_page') }}
                        </div>
                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.page_format') }}
                                </label>
                                <select
                                    v-model="draft.pageFormat"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                    @change="
                                        draft.pageFormat = (
                                            $event.target as HTMLSelectElement
                                        ).value as ExportPageFormat
                                    "
                                >
                                    <option value="A5">A5 (148 × 210 mm)</option>
                                    <option value="A4">A4 (210 × 297 mm)</option>
                                    <option value="B5">B5 (176 × 250 mm)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.columns') }}
                                </label>
                                <select
                                    :value="draft.columns"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                    @change="
                                        draft.columns = (
                                            Number(($event.target as HTMLSelectElement).value) === 2
                                                ? 2
                                                : 1
                                        ) as ExportColumns
                                    "
                                >
                                    <option :value="1">{{ t('style_editor.columns_1') }}</option>
                                    <option :value="2">{{ t('style_editor.columns_2') }}</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <!-- Typography -->
                    <div class="space-y-2.5 pt-2 border-t border-[#2a2c34]">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.section_typography') }}
                        </div>
                        <div class="grid grid-cols-12 gap-2">
                            <div class="col-span-7">
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.body_font') }}
                                </label>
                                <select
                                    v-model="draft.bodyFont"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                >
                                    <option
                                        v-for="f in BODY_FONTS"
                                        :key="f.value"
                                        :value="f.value"
                                    >
                                        {{ f.label }}
                                    </option>
                                </select>
                            </div>
                            <div class="col-span-2">
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.font_size_pt') }}
                                </label>
                                <input
                                    v-model.number="draft.bodyFontSize"
                                    type="number"
                                    min="7"
                                    max="18"
                                    step="0.5"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                />
                            </div>
                            <div class="col-span-3">
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.line_height') }}
                                </label>
                                <input
                                    v-model.number="draft.lineHeight"
                                    type="number"
                                    min="1"
                                    max="2.5"
                                    step="0.05"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                />
                            </div>
                        </div>

                        <div class="grid grid-cols-12 gap-2">
                            <div class="col-span-8">
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.header_font') }}
                                </label>
                                <select
                                    v-model="draft.headerFont"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                >
                                    <option
                                        v-for="f in HEADER_FONTS"
                                        :key="f.value"
                                        :value="f.value"
                                    >
                                        {{ f.label }}
                                    </option>
                                </select>
                            </div>
                            <div class="col-span-4">
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.header_size_pt') }}
                                </label>
                                <input
                                    v-model.number="draft.headerFontSize"
                                    type="number"
                                    min="9"
                                    max="28"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                />
                            </div>
                        </div>
                    </div>

                    <!-- Colors -->
                    <div class="space-y-2 pt-2 border-t border-[#2a2c34]">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.section_colors') }}
                        </div>
                        <div class="grid grid-cols-3 gap-3">
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.text_color') }}
                                </label>
                                <input
                                    v-model="draft.textColor"
                                    type="color"
                                    class="w-full h-8 rounded cursor-pointer bg-transparent"
                                />
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.accent_color') }}
                                </label>
                                <input
                                    v-model="draft.accentColor"
                                    type="color"
                                    class="w-full h-8 rounded cursor-pointer bg-transparent"
                                />
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.bg_color') }}
                                </label>
                                <input
                                    v-model="draft.backgroundColor"
                                    type="color"
                                    class="w-full h-8 rounded cursor-pointer bg-transparent"
                                />
                            </div>
                        </div>
                    </div>

                    <!-- Choices & Separators -->
                    <div class="space-y-2.5 pt-2 border-t border-[#2a2c34]">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.section_elements') }}
                        </div>
                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.separator_type') }}
                                </label>
                                <select
                                    :value="draft.separatorType"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                    @change="
                                        draft.separatorType = (
                                            $event.target as HTMLSelectElement
                                        ).value as ExportSeparatorType
                                    "
                                >
                                    <option value="ornament">
                                        {{ t('export.separator_ornament') }}
                                    </option>
                                    <option value="page-break">
                                        {{ t('export.separator_page_break') }}
                                    </option>
                                    <option value="line">{{ t('export.separator_line') }}</option>
                                    <option value="space">{{ t('export.separator_space') }}</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.separator_ornament') }}
                                </label>
                                <input
                                    v-model="draft.separatorOrnament"
                                    type="text"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                />
                            </div>
                        </div>

                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.choice_style') }}
                                </label>
                                <select
                                    :value="draft.choiceStyle"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                    @change="
                                        draft.choiceStyle = (
                                            $event.target as HTMLSelectElement
                                        ).value as ExportChoiceStyle
                                    "
                                >
                                    <option value="italic">
                                        {{ t('style_editor.choice_style_italic') }}
                                    </option>
                                    <option value="bold">
                                        {{ t('style_editor.choice_style_bold') }}
                                    </option>
                                    <option value="box">
                                        {{ t('style_editor.choice_style_box') }}
                                    </option>
                                    <option value="bullet">
                                        {{ t('style_editor.choice_style_bullet') }}
                                    </option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1">
                                    {{ t('style_editor.choice_prefix') }}
                                </label>
                                <input
                                    v-model="draft.choicePrefix"
                                    type="text"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1.5 text-white"
                                />
                            </div>
                        </div>
                    </div>

                    <!-- Margins -->
                    <div class="space-y-2 pt-2 border-t border-[#2a2c34]">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.section_margins') }}
                        </div>
                        <div class="grid grid-cols-4 gap-2">
                            <div>
                                <label class="block text-zinc-400 mb-1 text-[10px]">
                                    {{ t('style_editor.margin_top') }}
                                </label>
                                <input
                                    v-model.number="draft.margins.top"
                                    type="number"
                                    min="5"
                                    max="40"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                                />
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1 text-[10px]">
                                    {{ t('style_editor.margin_bottom') }}
                                </label>
                                <input
                                    v-model.number="draft.margins.bottom"
                                    type="number"
                                    min="5"
                                    max="40"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                                />
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1 text-[10px]">
                                    {{ t('style_editor.margin_left') }}
                                </label>
                                <input
                                    v-model.number="draft.margins.left"
                                    type="number"
                                    min="5"
                                    max="40"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                                />
                            </div>
                            <div>
                                <label class="block text-zinc-400 mb-1 text-[10px]">
                                    {{ t('style_editor.margin_right') }}
                                </label>
                                <input
                                    v-model.number="draft.margins.right"
                                    type="number"
                                    min="5"
                                    max="40"
                                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Col 3: Live Style Preview -->
                <div class="lg:col-span-4 bg-[#111214] p-4 flex flex-col gap-2 overflow-y-auto">
                    <div class="flex items-center justify-between">
                        <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('style_editor.preview_title') }}
                        </span>
                        <span class="text-[10px] font-mono text-zinc-500">
                            {{ draft.pageFormat }} · {{ draft.columns }} kol.
                        </span>
                    </div>

                    <div
                        id="style-editor-preview-card"
                        class="flex-1 rounded-lg shadow-xl border border-black/30 overflow-y-auto transition-all"
                        :style="{
                            backgroundColor: draft.backgroundColor,
                            color: draft.textColor,
                            fontFamily: draft.bodyFont,
                            fontSize: `${draft.bodyFontSize}pt`,
                            lineHeight: String(draft.lineHeight),
                            padding: `${Math.max(10, draft.margins.top)}px ${Math.max(10, draft.margins.right)}px ${Math.max(10, draft.margins.bottom)}px ${Math.max(10, draft.margins.left)}px`,
                            columnCount: draft.columns,
                            columnGap: '16px',
                        }"
                    >
                        <div
                            class="text-center font-bold mb-2"
                            :style="{
                                fontFamily: draft.headerFont,
                                fontSize: `${draft.headerFontSize}pt`,
                                color: draft.accentColor,
                            }"
                        >
                            14
                        </div>
                        <p class="mb-3 text-justify">
                            Kamienne schody prowadzą w głąb zapomnianej krypty. Powietrze pachnie
                            starym pergaminem i wilgocią, a w oddali słychać miarowe kapanie wody.
                        </p>
                        <div
                            class="mb-2"
                            :class="{
                                italic: draft.choiceStyle === 'italic',
                                'font-bold': draft.choiceStyle === 'bold',
                                'p-2 rounded border': draft.choiceStyle === 'box',
                            }"
                            :style="
                                draft.choiceStyle === 'box'
                                    ? { borderColor: draft.accentColor }
                                    : undefined
                            "
                        >
                            <span>{{ draft.choicePrefix }}</span>
                            Jeśli zapalasz pochodnię, przejdź do
                            <strong :style="{ color: draft.accentColor }">15</strong>.
                        </div>

                        <div
                            v-if="draft.separatorType === 'ornament'"
                            class="text-center my-4 tracking-widest"
                            :style="{ color: draft.accentColor }"
                        >
                            {{ draft.separatorOrnament || '❖ ❖ ❖' }}
                        </div>
                        <hr
                            v-else-if="draft.separatorType === 'line'"
                            class="my-4 border-t"
                            :style="{ borderColor: draft.accentColor, opacity: 0.5 }"
                        />
                        <div
                            v-else-if="draft.separatorType === 'page-break'"
                            class="my-4 text-center text-[9px] border-t border-dashed pt-1 opacity-60"
                            :style="{ borderColor: draft.accentColor }"
                        >
                            — Page Break —
                        </div>
                        <div v-else class="h-5"></div>

                        <div
                            class="text-center font-bold mb-2"
                            :style="{
                                fontFamily: draft.headerFont,
                                fontSize: `${draft.headerFontSize}pt`,
                                color: draft.accentColor,
                            }"
                        >
                            15
                        </div>
                        <p class="text-justify">
                            Płomień rozświetla wyrzeźbione runy na filarach. Na ołtarzu spoczywa
                            zapieczętowany zwój.
                        </p>
                    </div>
                </div>
            </div>

            <!-- Footer -->
            <div class="px-5 py-3.5 border-t border-[#2e3037] bg-[#141517] flex justify-end gap-2">
                <button
                    type="button"
                    class="px-3.5 py-1.5 rounded bg-[#222429] hover:bg-[#2c2e35] text-xs cursor-pointer"
                    @click="modalCoordinator.closeStyleEditor()"
                >
                    {{ t('buttons.cancel') }}
                </button>
                <button
                    id="btn-save-style-editor"
                    type="button"
                    class="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold cursor-pointer"
                    @click="handleSave"
                >
                    {{ t('editor.styles.save_btn') }}
                </button>
            </div>
        </div>
    </div>
</template>
