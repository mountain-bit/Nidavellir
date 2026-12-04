<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import {
    compileGamebookHtml,
    type ExportSeparatorType,
    getAllStyles,
    getAvailablePlayerCharacters,
    getStyleById,
    type IExportStyleConfig,
    type InlineChoiceDisplayMode,
    type SectionPlacement,
} from '../../../Services'
import { toast } from '../../../Utils/ui/toast'
import {
    useI18nViewModel,
    useModalCoordinator,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()

const exportFormat = ref<'pdf' | 'docx' | 'zip'>('pdf')
const includeImages = ref<boolean>(true)

// Book style & separator
const selectedStyleId = ref<string>('classic-fantasy')
const separatorType = ref<ExportSeparatorType>('ornament')

// Entity sections & Start/End placement
const includeLocations = ref<boolean>(true)
const locationsPlacement = ref<SectionPlacement>('start')
const includeNpcs = ref<boolean>(true)
const npcsPlacement = ref<SectionPlacement>('end')
const includeItems = ref<boolean>(true)
const itemsPlacement = ref<SectionPlacement>('end')
const includeGlossary = ref<boolean>(false)
const glossaryPlacement = ref<SectionPlacement>('end')

// Conveniences
const shuffleParagraphs = ref<boolean>(true)
const inlineChoiceFormat = ref<InlineChoiceDisplayMode>('text_and_number')
const includeCover = ref<boolean>(true)
const includeRules = ref<boolean>(true)
const includeCharacterSheet = ref<boolean>(true)
const selectedHeroIds = ref<string[]>([])

const isExporting = ref<boolean>(false)
const diskFilesCache = ref<Record<string, string>>({})

const allStyles = computed<IExportStyleConfig[]>(() => {
    void modalCoordinator.exportStylesRevision.value
    return getAllStyles()
})

const activeStyle = computed<IExportStyleConfig>(() => {
    void modalCoordinator.exportStylesRevision.value
    const base = getStyleById(selectedStyleId.value)
    return {
        ...base,
        separatorType: separatorType.value,
    }
})

interface IHeroOption {
    id: string
    name: string
    className: string
    statsCount: number
    paramsCount: number
    itemsCount: number
}

const availableHeroes = computed<IHeroOption[]>(() => {
    void projectVm.revision.value
    const raw = getAvailablePlayerCharacters({
        project: projectVm.project.value,
        files: workspaceVm.filesCache,
    })
    return raw.map((h, idx) => {
        const rec = h as Record<string, unknown>
        const getVal = (fn: string, prop: string): unknown =>
            typeof rec[fn] === 'function' ? (rec[fn] as () => unknown)() : rec[prop]
        const id = String(getVal('getId', 'id') || getVal('getName', 'name') || `hero_${idx}`)
        const name = String(getVal('getName', 'name') || t('common.unnamed_hero'))
        const charClass = getVal('getCharacterClass', 'characterClass') as
            | { getName?: () => string; name?: string }
            | null
            | undefined
        const className = charClass
            ? typeof charClass.getName === 'function'
                ? charClass.getName()
                : charClass.name || ''
            : ''
        const stats = (getVal('getStats', 'stats') as unknown[]) || []
        const params = (getVal('getParameters', 'parameters') as unknown[]) || []
        const items = (getVal('getItems', 'items') as unknown[]) || []
        return {
            id,
            name,
            className,
            statsCount: Array.isArray(stats) ? stats.length : 0,
            paramsCount: Array.isArray(params) ? params.length : 0,
            itemsCount: Array.isArray(items) ? items.length : 0,
        }
    })
})

const mergedFilesCache = computed<Record<string, string>>(() => ({
    ...diskFilesCache.value,
    ...workspaceVm.filesCache,
}))

const heroSelectionIndicator = computed<string>(() => {
    if (!includeCharacterSheet.value) return t('export.indicator_disabled')
    if (selectedHeroIds.value.length === 0) return t('export.indicator_no_selection')
    if (availableHeroes.value.length === 1) {
        return `(${availableHeroes.value[0].name})`
    }
    return t('export.indicator_selected_count', {
        count: selectedHeroIds.value.length,
        total: availableHeroes.value.length,
    })
})

async function preloadMarkdownFilesFromDisk(): Promise<Record<string, string>> {
    const merged: Record<string, string> = { ...workspaceVm.filesCache }
    const readMd = window.electronAPI?.readMarkdownFile
    const projPath = projectVm.projectPath.value
    if (!readMd || !projPath) return merged

    const paths = new Set<string>(['Rules/GameRules.md', 'GameRules.md', 'rules.md', 'Zasady.md'])
    const collectPath = (entity: unknown): void => {
        const e = entity as {
            getDescription?: () => { getFilePath?: () => string; filePath?: string } | null
        } | null
        const desc = e?.getDescription?.()
        const fp = desc?.getFilePath?.() || desc?.filePath || ''
        if (fp) paths.add(fp)
    }

    projectVm.paragraphs.value.forEach(collectPath)
    projectVm.locations.value.forEach(collectPath)
    projectVm.characters.value.forEach(collectPath)
    projectVm.items.value.forEach(collectPath)
    projectVm.scenes.value.forEach(collectPath)

    await Promise.all(
        Array.from(paths).map(async fp => {
            if (merged[fp] && merged[fp].trim().length > 0) return
            try {
                const res = await readMd(projPath, fp)
                if (res && typeof res === 'object' && 'content' in res && typeof res.content === 'string') {
                    merged[fp] = res.content
                } else if (typeof res === 'string') {
                    merged[fp] = res
                }
            } catch {
                // Ignore missing optional markdown files
            }
        })
    )
    diskFilesCache.value = merged
    return merged
}

// Sync modal open & style changes
watch(
    () => modalCoordinator.isExportModalOpen.value,
    open => {
        if (!open) return
        selectedStyleId.value = modalCoordinator.selectedExportStyleId.value || 'classic-fantasy'
        const st = getStyleById(selectedStyleId.value)
        separatorType.value = st.separatorType || 'ornament'
        selectedHeroIds.value = availableHeroes.value.map(h => h.id)
        void preloadMarkdownFilesFromDisk()
    }
)

watch(
    () => modalCoordinator.exportStylesRevision.value,
    () => {
        const nextId = modalCoordinator.selectedExportStyleId.value
        if (nextId && allStyles.value.some(s => s.id === nextId)) {
            selectedStyleId.value = nextId
            const st = getStyleById(nextId)
            separatorType.value = st.separatorType || 'ornament'
        } else if (!allStyles.value.some(s => s.id === selectedStyleId.value)) {
            selectedStyleId.value = allStyles.value[0]?.id || 'classic-fantasy'
        }
    }
)

function onStyleSelectChange(): void {
    modalCoordinator.selectedExportStyleId.value = selectedStyleId.value
    const st = getStyleById(selectedStyleId.value)
    separatorType.value = st.separatorType || 'ornament'
}

function toggleAllHeroes(): void {
    if (selectedHeroIds.value.length === availableHeroes.value.length) {
        selectedHeroIds.value = []
    } else {
        selectedHeroIds.value = availableHeroes.value.map(h => h.id)
    }
}

function toggleHero(heroId: string): void {
    const idx = selectedHeroIds.value.indexOf(heroId)
    if (idx >= 0) {
        selectedHeroIds.value.splice(idx, 1)
    } else {
        selectedHeroIds.value.push(heroId)
    }
}

const compiledPreview = computed(() => {
    void projectVm.revision.value
    return compileGamebookHtml(
        projectVm.project.value,
        mergedFilesCache.value,
        {
            format: exportFormat.value,
            styleId: selectedStyleId.value,
            includeCover: includeCover.value,
            includeRules: includeRules.value,
            includeCharacterSheet: includeCharacterSheet.value,
            selectedHeroIds: selectedHeroIds.value,
            antiSpoiler: shuffleParagraphs.value,
            inlineChoiceFormat: inlineChoiceFormat.value,
            includeLocations: includeLocations.value,
            locationsPlacement: locationsPlacement.value,
            includeNpcs: includeNpcs.value,
            npcsPlacement: npcsPlacement.value,
            includeItems: includeItems.value,
            itemsPlacement: itemsPlacement.value,
            includeGlossary: includeGlossary.value,
            glossaryPlacement: glossaryPlacement.value,
            separatorType: separatorType.value,
            projectPath: projectVm.projectPath.value || '',
        },
        activeStyle.value
    )
})

const bookStats = computed(() => {
    const paras = compiledPreview.value.bookData.paragraphs
    let words = 0
    for (const p of paras) {
        const text = (p.text || '').trim()
        if (text) {
            words += text.split(/\s+/).filter(Boolean).length
        }
    }
    const estPages = Math.max(1, Math.ceil(words / 240) + (includeCover.value ? 1 : 0))
    return {
        paragraphs: paras.length,
        words,
        pages: estPages,
    }
})

const miniPreviewParagraph = computed(() => {
    const paras = compiledPreview.value.bookData.paragraphs
    const first = paras.find(p => p.text && p.text.trim().length > 0) || paras[0]
    if (!first) {
        return {
            number: 1,
            text: 'Wkraczasz do mrocznej sali z wysokim sklepieniem. W świetle pochodni dostrzegasz dwoje ciężkich wrót.',
            choiceText: 'Otwórz dębowe drzwi po lewej',
            targetNum: 14,
        }
    }
    const plain = (first.text || '')
        .replace(/[#*_`>\[\]]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    const snippet = plain.length > 200 ? `${plain.slice(0, 200)}…` : plain || first.title
    const ch = first.choices[0]
    return {
        number: first.displayNumber || 1,
        text: snippet,
        choiceText: ch?.text || ch?.name || 'Kontynuuj przygodę',
        targetNum: ch?.targetNumber ?? 2,
    }
})

async function handleExport(): Promise<void> {
    isExporting.value = true
    const defaultName = projectVm.projectName.value || 'Gra_Paragrafowa'
    try {
        if (exportFormat.value === 'zip') {
            if (!window.electronAPI?.exportProjectZip) {
                toast.warning(t('export.toast_no_project_dir'), t('export.toast_title_no_support'))
                return
            }
            const res = await window.electronAPI.exportProjectZip({
                projectPath: projectVm.projectPath.value || undefined,
                includeImages: includeImages.value,
                defaultName: `${defaultName}.zip`,
            })
            if (res.success && !res.canceled) {
                toast.success(
                    t('export.toast_zip_success', { size: '' }),
                    t('export.toast_title_zip')
                )
                modalCoordinator.closeExportModal()
            } else if (res.error) {
                toast.error(
                    t('export.toast_zip_error', { error: res.error }),
                    t('export.toast_title_zip_error')
                )
            }
            return
        }

        const freshFiles = await preloadMarkdownFilesFromDisk()
        const styleCfg = activeStyle.value
        const compiled = compileGamebookHtml(
            projectVm.project.value,
            freshFiles,
            {
                format: exportFormat.value,
                styleId: selectedStyleId.value,
                includeCover: includeCover.value,
                includeRules: includeRules.value,
                includeCharacterSheet: includeCharacterSheet.value,
                selectedHeroIds: selectedHeroIds.value,
                antiSpoiler: shuffleParagraphs.value,
                includeLocations: includeLocations.value,
                locationsPlacement: locationsPlacement.value,
                includeNpcs: includeNpcs.value,
                npcsPlacement: npcsPlacement.value,
                includeItems: includeItems.value,
                itemsPlacement: itemsPlacement.value,
                includeGlossary: includeGlossary.value,
                glossaryPlacement: glossaryPlacement.value,
                separatorType: separatorType.value,
                projectPath: projectVm.projectPath.value || '',
            },
            styleCfg
        )

        if (exportFormat.value === 'pdf') {
            if (!window.electronAPI?.exportProjectPdf) {
                toast.warning(
                    t('export.toast_pdf_desktop_required'),
                    t('export.toast_title_no_support')
                )
                return
            }
            const res = await window.electronAPI.exportProjectPdf({
                defaultName,
                htmlContent: compiled.html,
                styleConfig: styleCfg,
            })
            if (res.success && !res.canceled) {
                toast.success(t('export.toast_pdf_success'), t('export.toast_title_pdf'))
                modalCoordinator.closeExportModal()
            } else if (res.error) {
                toast.error(
                    t('export.toast_error', { error: res.error }),
                    t('export.toast_title_pdf_error')
                )
            }
            return
        }

        if (exportFormat.value === 'docx') {
            if (!window.electronAPI?.exportProjectDocx) {
                toast.warning(
                    t('export.toast_docx_desktop_required'),
                    t('export.toast_title_no_support')
                )
                return
            }
            const res = await window.electronAPI.exportProjectDocx({
                defaultName,
                bookData: compiled.bookData,
                styleConfig: styleCfg,
                projectPath: projectVm.projectPath.value || undefined,
            })
            if (res.success && !res.canceled) {
                toast.success(t('export.toast_docx_success'), t('export.toast_title_docx'))
                modalCoordinator.closeExportModal()
            } else if (res.error) {
                toast.error(
                    t('export.toast_error', { error: res.error }),
                    t('export.toast_title_docx_error')
                )
            }
        }
    } catch (err) {
        const msg = err instanceof Error ? err.message : t('export.toast_error_unknown')
        toast.error(t('export.toast_error', { error: msg }), t('export.toast_title_export'))
    } finally {
        isExporting.value = false
    }
}
</script>

<template>
    <div
        v-if="modalCoordinator.isExportModalOpen.value"
        id="export-modal"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <!-- Header -->
            <div
                class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]"
            >
                <div>
                    <h3 class="text-sm font-semibold text-zinc-100">
                        {{ t('export.modal_title') }}
                    </h3>
                    <p class="text-[11px] text-zinc-400 mt-0.5">
                        {{ t('export.modal_subtitle') }}
                    </p>
                </div>
                <button
                    id="btn-close-export-modal"
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer p-1 rounded hover:bg-[#2e3037]"
                    @click="modalCoordinator.closeExportModal()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <!-- Main body -->
            <div class="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                <!-- Left Column: Format & Options -->
                <div class="lg:col-span-7 space-y-4">
                    <!-- 1. Format Cards -->
                    <div class="space-y-2">
                        <div class="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                            {{ t('export.format_target') }}
                        </div>
                        <div class="grid grid-cols-3 gap-2.5">
                            <button
                                data-format="pdf"
                                type="button"
                                class="export-format-card p-2.5 rounded-lg border text-left cursor-pointer transition-all"
                                :class="
                                    exportFormat === 'pdf'
                                        ? 'bg-rose-950/30 border-rose-500 text-zinc-100 shadow-sm'
                                        : 'bg-[#141517] border-[#2e3037] text-zinc-400 hover:border-zinc-500'
                                "
                                @click="exportFormat = 'pdf'"
                            >
                                <div class="flex items-center justify-between mb-1">
                                    <span class="font-semibold text-xs text-zinc-100">
                                        {{ t('export.format_pdf_title') }}
                                    </span>
                                    <span
                                        class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-900/50 text-rose-300"
                                    >
                                        {{ t('export.format_pdf_ext') }}
                                    </span>
                                </div>
                                <div class="text-[10px] text-zinc-400 leading-snug">
                                    {{ t('export.format_pdf_desc') }}
                                </div>
                            </button>

                            <button
                                data-format="docx"
                                type="button"
                                class="export-format-card p-2.5 rounded-lg border text-left cursor-pointer transition-all"
                                :class="
                                    exportFormat === 'docx'
                                        ? 'bg-blue-950/30 border-blue-500 text-zinc-100 shadow-sm'
                                        : 'bg-[#141517] border-[#2e3037] text-zinc-400 hover:border-zinc-500'
                                "
                                @click="exportFormat = 'docx'"
                            >
                                <div class="flex items-center justify-between mb-1">
                                    <span class="font-semibold text-xs text-zinc-100">
                                        {{ t('export.format_docx_title') }}
                                    </span>
                                    <span
                                        class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-900/50 text-blue-300"
                                    >
                                        {{ t('export.format_docx_ext') }}
                                    </span>
                                </div>
                                <div class="text-[10px] text-zinc-400 leading-snug">
                                    {{ t('export.format_docx_desc') }}
                                </div>
                            </button>

                            <button
                                data-format="zip"
                                type="button"
                                class="export-format-card p-2.5 rounded-lg border text-left cursor-pointer transition-all"
                                :class="
                                    exportFormat === 'zip'
                                        ? 'bg-amber-950/30 border-amber-500 text-zinc-100 shadow-sm'
                                        : 'bg-[#141517] border-[#2e3037] text-zinc-400 hover:border-zinc-500'
                                "
                                @click="exportFormat = 'zip'"
                            >
                                <div class="flex items-center justify-between mb-1">
                                    <span class="font-semibold text-xs text-zinc-100">
                                        {{ t('export.format_zip_title') }}
                                    </span>
                                    <span
                                        class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-900/50 text-amber-300"
                                    >
                                        {{ t('export.format_zip_ext') }}
                                    </span>
                                </div>
                                <div class="text-[10px] text-zinc-400 leading-snug">
                                    {{ t('export.format_zip_desc') }}
                                </div>
                            </button>
                        </div>
                    </div>

                    <!-- ZIP Backup Section -->
                    <div
                        v-if="exportFormat === 'zip'"
                        id="export-section-zip-options"
                        class="p-3.5 rounded-lg bg-[#141517] border border-[#2e3037] space-y-3"
                    >
                        <div class="font-semibold text-amber-300 text-xs">
                            {{ t('export.zip_title') }}
                        </div>
                        <p class="text-[11px] text-zinc-400 leading-relaxed">
                            {{ t('export.zip_desc') }}
                        </p>
                        <label class="flex items-center gap-2 cursor-pointer pt-1">
                            <input
                                v-model="includeImages"
                                type="checkbox"
                                class="accent-amber-500"
                            />
                            <span class="text-zinc-200">{{ t('export.zip_images') }}</span>
                        </label>
                    </div>

                    <!-- Book Options Section (PDF / DOCX) -->
                    <div v-else id="export-section-book-options" class="space-y-4">
                        <!-- Typography Style & Separator -->
                        <div
                            class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-3"
                        >
                            <div>
                                <label class="block text-[11px] font-semibold text-zinc-300 mb-1.5">
                                    {{ t('export.style_label') }}
                                </label>
                                <div class="flex gap-2">
                                    <select
                                        id="export-style-select"
                                        v-model="selectedStyleId"
                                        class="flex-1 bg-[#1b1c20] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white"
                                        @change="onStyleSelectChange"
                                    >
                                        <option
                                            v-for="st in allStyles"
                                            :key="st.id"
                                            :value="st.id"
                                        >
                                            {{ st.name }}
                                            {{
                                                st.isBuiltIn
                                                    ? t('export.style_default_suffix')
                                                    : t('export.style_custom_suffix')
                                            }}
                                        </option>
                                    </select>
                                    <button
                                        id="btn-manage-export-styles"
                                        type="button"
                                        class="px-3 py-1.5 rounded bg-[#2a2b32] hover:bg-[#34353e] border border-[#3f3f46] text-xs text-zinc-100 cursor-pointer shrink-0 transition-colors"
                                        @click="modalCoordinator.openStyleEditor(selectedStyleId)"
                                    >
                                        {{ t('export.manage_styles') }}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label class="block text-[11px] font-semibold text-zinc-300 mb-1.5">
                                    {{ t('export.separator_label') }}
                                </label>
                                <select
                                    id="export-opt-separator"
                                    v-model="separatorType"
                                    class="w-full bg-[#1b1c20] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white"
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
                        </div>

                        <!-- Additional Entity Sections + Start/End Placement -->
                        <div
                            class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5"
                        >
                            <div class="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
                                {{ t('export.additional_sections') }}
                            </div>

                            <!-- Locations -->
                            <div class="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[#25262c]">
                                <label class="flex items-center gap-2 cursor-pointer">
                                    <input
                                        v-model="includeLocations"
                                        type="checkbox"
                                        class="accent-blue-500"
                                    />
                                    <span>{{ t('export.locations_desc') }}</span>
                                </label>
                                <div
                                    class="flex items-center gap-2 text-[11px]"
                                    :class="{ 'opacity-40 pointer-events-none': !includeLocations }"
                                >
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="locationsPlacement"
                                            type="radio"
                                            name="loc-placement"
                                            value="start"
                                        />
                                        <span>{{ t('export.place_start') }}</span>
                                    </label>
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="locationsPlacement"
                                            type="radio"
                                            name="loc-placement"
                                            value="end"
                                        />
                                        <span>{{ t('export.place_end') }}</span>
                                    </label>
                                </div>
                            </div>

                            <!-- NPCs -->
                            <div class="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[#25262c]">
                                <label class="flex items-center gap-2 cursor-pointer">
                                    <input
                                        v-model="includeNpcs"
                                        type="checkbox"
                                        class="accent-blue-500"
                                    />
                                    <span>{{ t('export.npcs_desc') }}</span>
                                </label>
                                <div
                                    class="flex items-center gap-2 text-[11px]"
                                    :class="{ 'opacity-40 pointer-events-none': !includeNpcs }"
                                >
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="npcsPlacement"
                                            type="radio"
                                            name="npc-placement"
                                            value="start"
                                        />
                                        <span>{{ t('export.place_start') }}</span>
                                    </label>
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="npcsPlacement"
                                            type="radio"
                                            name="npc-placement"
                                            value="end"
                                        />
                                        <span>{{ t('export.place_end') }}</span>
                                    </label>
                                </div>
                            </div>

                            <!-- Items -->
                            <div class="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[#25262c]">
                                <label class="flex items-center gap-2 cursor-pointer">
                                    <input
                                        v-model="includeItems"
                                        type="checkbox"
                                        class="accent-blue-500"
                                    />
                                    <span>{{ t('export.items_desc') }}</span>
                                </label>
                                <div
                                    class="flex items-center gap-2 text-[11px]"
                                    :class="{ 'opacity-40 pointer-events-none': !includeItems }"
                                >
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="itemsPlacement"
                                            type="radio"
                                            name="item-placement"
                                            value="start"
                                        />
                                        <span>{{ t('export.place_start') }}</span>
                                    </label>
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="itemsPlacement"
                                            type="radio"
                                            name="item-placement"
                                            value="end"
                                        />
                                        <span>{{ t('export.place_end') }}</span>
                                    </label>
                                </div>
                            </div>

                            <!-- Glossary -->
                            <div class="flex flex-wrap items-center justify-between gap-2 py-1">
                                <label class="flex items-center gap-2 cursor-pointer">
                                    <input
                                        v-model="includeGlossary"
                                        type="checkbox"
                                        class="accent-blue-500"
                                    />
                                    <span>{{ t('export.glossary_desc') }}</span>
                                </label>
                                <div
                                    class="flex items-center gap-2 text-[11px]"
                                    :class="{ 'opacity-40 pointer-events-none': !includeGlossary }"
                                >
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="glossaryPlacement"
                                            type="radio"
                                            name="glossary-placement"
                                            value="start"
                                        />
                                        <span>{{ t('export.place_start') }}</span>
                                    </label>
                                    <label class="flex items-center gap-1 cursor-pointer">
                                        <input
                                            v-model="glossaryPlacement"
                                            type="radio"
                                            name="glossary-placement"
                                            value="end"
                                        />
                                        <span>{{ t('export.place_end') }}</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <!-- Conveniences & Character Sheets -->
                        <div
                            class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5"
                        >
                            <div class="text-[11px] font-semibold text-zinc-300 uppercase tracking-wider">
                                {{ t('export.conveniences_label') }}
                            </div>

                            <label class="flex items-start gap-2 cursor-pointer">
                                <input
                                    id="export-opt-shuffle"
                                    v-model="shuffleParagraphs"
                                    type="checkbox"
                                    class="mt-0.5 accent-blue-500"
                                />
                                <span>
                                    <span class="block text-zinc-200">
                                        {{ t('export.shuffle_paragraphs') }}
                                    </span>
                                    <span class="block text-[10px] text-zinc-500">
                                        {{ t('export.shuffle_hint') }}
                                    </span>
                                </span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer">
                                <input
                                    id="export-opt-cover"
                                    v-model="includeCover"
                                    type="checkbox"
                                    class="accent-blue-500"
                                />
                                <span>{{ t('export.cover_page') }}</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer">
                                <input
                                    id="export-opt-rules"
                                    v-model="includeRules"
                                    type="checkbox"
                                    class="accent-blue-500"
                                />
                                <span>{{ t('export.rules_page') }}</span>
                            </label>

                            <!-- Inline Marked Choices Display Format -->
                            <div class="pt-2 border-t border-[#25262c] space-y-1.5">
                                <div class="text-[11px] font-medium text-zinc-300">
                                    Przeskoki oznaczone w treści (.md)
                                </div>
                                <div class="flex flex-col gap-1.5 text-[11px] text-zinc-300">
                                    <label class="flex items-center gap-2 cursor-pointer">
                                        <input
                                            id="export-opt-inline-choice-full"
                                            v-model="inlineChoiceFormat"
                                            type="radio"
                                            name="inline-choice-format"
                                            value="text_and_number"
                                            class="accent-blue-500"
                                        />
                                        <span>
                                            Cały tekst przeskoku + numer
                                            <span class="text-zinc-500">(np. otwórz drzwi (→ § 14))</span>
                                        </span>
                                    </label>
                                    <label class="flex items-center gap-2 cursor-pointer">
                                        <input
                                            id="export-opt-inline-choice-number"
                                            v-model="inlineChoiceFormat"
                                            type="radio"
                                            name="inline-choice-format"
                                            value="number_only"
                                            class="accent-blue-500"
                                        />
                                        <span>
                                            Tylko numer następnego paragrafu
                                            <span class="text-zinc-500">(np. § 14)</span>
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <!-- Multi-Hero Character Sheet Selector -->
                            <div
                                v-if="availableHeroes.length > 0"
                                id="export-container-character-sheet"
                                class="pt-1 border-t border-[#25262c] space-y-2"
                            >
                                <div class="flex items-center justify-between gap-2">
                                    <label class="flex items-center gap-2 cursor-pointer">
                                        <input
                                            id="export-opt-character-sheet"
                                            v-model="includeCharacterSheet"
                                            type="checkbox"
                                            class="accent-blue-500"
                                        />
                                        <span>{{ t('export.character_sheet') }}</span>
                                        <span
                                            id="export-single-hero-indicator"
                                            class="text-[10px] text-zinc-400"
                                        >
                                            {{ heroSelectionIndicator }}
                                        </span>
                                    </label>
                                    <button
                                        v-if="includeCharacterSheet && availableHeroes.length > 1"
                                        type="button"
                                        class="text-[10px] text-blue-400 hover:underline cursor-pointer"
                                        @click="toggleAllHeroes"
                                    >
                                        {{ t('export.toggle_all_heroes') }}
                                    </button>
                                </div>

                                <div
                                    v-if="includeCharacterSheet"
                                    id="export-heroes-selection-panel"
                                    class="space-y-1 pl-5"
                                >
                                    <label
                                        v-for="h in availableHeroes"
                                        :key="h.id"
                                        class="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#1b1c20] border border-[#2e3037] cursor-pointer"
                                    >
                                        <span class="flex items-center gap-2 min-w-0">
                                            <input
                                                type="checkbox"
                                                :checked="selectedHeroIds.includes(h.id)"
                                                class="accent-amber-500"
                                                @change="toggleHero(h.id)"
                                            />
                                            <span class="font-medium text-zinc-200 truncate">
                                                {{ h.name }}
                                            </span>
                                            <span
                                                v-if="h.className"
                                                class="text-[9px] px-1.5 py-0.2 rounded bg-amber-950/60 text-amber-300 border border-amber-800/40"
                                            >
                                                {{ h.className }}
                                            </span>
                                        </span>
                                        <span class="text-[10px] text-zinc-500 shrink-0">
                                            {{
                                                t('export.details_traits_count', {
                                                    count: h.statsCount,
                                                })
                                            }}
                                            ·
                                            {{
                                                t('export.details_params_count', {
                                                    count: h.paramsCount,
                                                })
                                            }}
                                        </span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right Column: Estimates & Live Mini-Preview -->
                <div class="lg:col-span-5 flex flex-col gap-4">
                    <!-- Publication Estimates -->
                    <div class="p-3.5 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5">
                        <div class="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                            {{ t('export.estimates_title') }}
                        </div>
                        <div class="grid grid-cols-3 gap-2 text-center">
                            <div class="p-2 rounded bg-[#1b1c20] border border-[#2a2c34]">
                                <div class="text-[10px] text-zinc-500">
                                    {{ t('export.stat_paragraphs') }}
                                </div>
                                <div id="export-stat-count" class="text-sm font-bold text-zinc-100 mt-0.5">
                                    {{ bookStats.paragraphs }}
                                </div>
                            </div>
                            <div class="p-2 rounded bg-[#1b1c20] border border-[#2a2c34]">
                                <div class="text-[10px] text-zinc-500">
                                    {{ t('export.stat_words') }}
                                </div>
                                <div id="export-stat-words" class="text-sm font-bold text-zinc-100 mt-0.5">
                                    ~{{ bookStats.words }}
                                </div>
                            </div>
                            <div class="p-2 rounded bg-[#1b1c20] border border-[#2a2c34]">
                                <div class="text-[10px] text-zinc-500">
                                    {{ t('export.stat_volume') }}
                                </div>
                                <div id="export-stat-pages" class="text-sm font-bold text-blue-300 mt-0.5">
                                    ~{{ bookStats.pages }} str.
                                </div>
                            </div>
                        </div>
                        <div class="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
                            <span>{{ activeStyle.name }}</span>
                            <span class="font-mono text-zinc-300">
                                {{ activeStyle.pageFormat }} · {{ activeStyle.columns }} kol. ·
                                {{ activeStyle.bodyFontSize }}pt
                            </span>
                        </div>
                    </div>

                    <!-- Live Mini-Preview -->
                    <div
                        class="flex-1 flex flex-col p-3.5 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5 min-h-[260px]"
                    >
                        <div class="flex items-center justify-between">
                            <span class="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                                {{ t('export.preview_title') }}
                            </span>
                            <span
                                class="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-700/40"
                            >
                                {{ t('export.preview_live') }}
                            </span>
                        </div>

                        <div
                            id="export-mini-preview-content"
                            class="flex-1 rounded-md p-4 border border-black/20 shadow-inner overflow-y-auto transition-all"
                            :style="{
                                backgroundColor: activeStyle.backgroundColor,
                                color: activeStyle.textColor,
                                fontFamily: activeStyle.bodyFont,
                                fontSize: `${Math.max(10, Math.min(14, activeStyle.bodyFontSize + 1))}px`,
                                lineHeight: String(activeStyle.lineHeight),
                            }"
                        >
                            <div
                                class="text-center font-bold mb-2"
                                :style="{
                                    fontFamily: activeStyle.headerFont,
                                    fontSize: `${Math.max(13, Math.min(20, activeStyle.headerFontSize + 2))}px`,
                                    color: activeStyle.accentColor,
                                }"
                            >
                                {{ miniPreviewParagraph.number }}
                            </div>

                            <p class="mb-3" :style="{ textAlign: activeStyle.textAlign || 'justify' }">
                                {{ miniPreviewParagraph.text }}
                            </p>

                            <div
                                class="mb-3"
                                :class="{
                                    italic: activeStyle.choiceStyle === 'italic',
                                    'font-bold': activeStyle.choiceStyle === 'bold',
                                    'p-2 rounded border': activeStyle.choiceStyle === 'box',
                                }"
                                :style="
                                    activeStyle.choiceStyle === 'box'
                                        ? { borderColor: activeStyle.accentColor }
                                        : undefined
                                "
                            >
                                <span>{{ activeStyle.choicePrefix }}</span>
                                <span>{{ miniPreviewParagraph.choiceText }} — </span>
                                <strong :style="{ color: activeStyle.accentColor }">
                                    przejdź do {{ miniPreviewParagraph.targetNum }}
                                </strong>
                            </div>

                            <!-- Separator Preview -->
                            <div
                                v-if="separatorType === 'ornament'"
                                class="text-center my-3 tracking-widest"
                                :style="{ color: activeStyle.accentColor }"
                            >
                                {{ activeStyle.separatorOrnament || '❖ ❖ ❖' }}
                            </div>
                            <hr
                                v-else-if="separatorType === 'line'"
                                class="my-3 border-t"
                                :style="{ borderColor: activeStyle.accentColor, opacity: 0.5 }"
                            />
                            <div
                                v-else-if="separatorType === 'page-break'"
                                class="my-3 text-center text-[10px] border-t border-dashed pt-1 opacity-60"
                                :style="{ borderColor: activeStyle.accentColor }"
                            >
                                — Nowa strona (Page Break) —
                            </div>
                            <div v-else class="h-4"></div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Footer -->
            <div class="px-5 py-3.5 border-t border-[#2e3037] bg-[#141517] flex justify-end gap-2">
                <button
                    id="btn-cancel-export"
                    type="button"
                    class="px-3.5 py-1.5 rounded bg-[#222429] hover:bg-[#2c2e35] text-xs cursor-pointer"
                    @click="modalCoordinator.closeExportModal()"
                >
                    {{ t('export.btn_cancel') }}
                </button>
                <button
                    id="btn-confirm-export"
                    type="button"
                    :disabled="isExporting"
                    class="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold cursor-pointer disabled:opacity-50"
                    @click="handleExport"
                >
                    {{ isExporting ? t('export.btn_exporting') : t('export.btn_export') }}
                </button>
            </div>
        </div>
    </div>
</template>
