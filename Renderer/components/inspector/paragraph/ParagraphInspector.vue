<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import type { Paragraph } from '../../../../Model'
import { toast } from '../../../../Utils/ui/toast'
import {
    useGraphBridgeViewModel,
    useI18nViewModel,
    useInspectorViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'
import ParagraphAssociationsSection from './ParagraphAssociationsSection.vue'
import ParagraphExitsSection from './ParagraphExitsSection.vue'

const props = defineProps<{
    item: IHistoryItem
}>()

const { t } = useI18nViewModel()

const projectVm = useProjectViewModel()
const inspectorVm = useInspectorViewModel()
const workspaceVm = useWorkspaceViewModel()
const graphBridge = useGraphBridgeViewModel()

const paragraph = computed<Paragraph>(() => {
    void projectVm.revision.value
    return props.item.entity as Paragraph
})

const isStartNode = computed<boolean>(() => {
    void projectVm.revision.value
    return Boolean(paragraph.value?.getIsStart?.())
})

const title = computed<string>(() => {
    void projectVm.revision.value
    return paragraph.value?.getTitle?.() || ''
})

const number = computed<number>(() => {
    void projectVm.revision.value
    return paragraph.value?.getNumber?.() || 0
})

const displayNumber = computed<number>(() => {
    void projectVm.revision.value
    if (typeof paragraph.value?.getDisplayNumber === 'function') {
        return paragraph.value.getDisplayNumber()
    }
    return number.value || 1
})

const isNumberLocked = computed<boolean>(() => {
    void projectVm.revision.value
    return Boolean(paragraph.value?.getIsNumberLocked?.())
})

const isEnd = computed<boolean>(() => {
    void projectVm.revision.value
    return Boolean(paragraph.value?.getIsEnd?.())
})

const summary = computed<string>(() => {
    void projectVm.revision.value
    return paragraph.value?.getContent?.()?.getSummary?.() || ''
})

const localTitle = ref<string>(title.value)
const nameError = ref<string>('')
const numberError = ref<string>('')

watch(
    () => [props.item.id, title.value] as const,
    ([, nextTitle], prev) => {
        const idChanged = !prev || prev[0] !== props.item.id
        if (idChanged) {
            localTitle.value = nextTitle
            nameError.value = ''
            validateCurrentNumber()
        } else if (!nameError.value && localTitle.value !== nextTitle) {
            localTitle.value = nextTitle
        }
    },
    { immediate: true }
)

function validateTitleValue(rawValue: string): { valid: boolean; message: string } {
    const trimmed = rawValue.trim()
    if (!trimmed) {
        return { valid: false, message: t('details.name_required') || 'Nazwa nie może być pusta.' }
    }
    const validation = workspaceVm.coreVm.selection.validateName(
        trimmed,
        props.item,
        projectVm.paragraphs.value
    )
    if (!validation.valid) {
        return {
            valid: false,
            message: t('details.name_collision') || validation.message || 'Element o takiej nazwie już istnieje.',
        }
    }
    return { valid: true, message: '' }
}

function onTitleInput(rawValue: string): void {
    localTitle.value = rawValue
    const res = validateTitleValue(rawValue)
    if (!res.valid) {
        nameError.value = res.message
        return
    }
    nameError.value = ''
    saveTitle(rawValue)
}

function saveTitle(rawValue: string): void {
    const trimmed = rawValue.trim()
    const res = validateTitleValue(trimmed)
    if (!res.valid) {
        nameError.value = res.message
        return
    }
    nameError.value = ''

    const currentSelected = workspaceVm.coreVm.selection.getSelectedItem()
    if (currentSelected?.entity === paragraph.value) {
        workspaceVm.coreVm.selection.updateName(
            trimmed,
            projectVm.paragraphs.value,
            projectVm.project.value
        )
    } else {
        paragraph.value.setTitle?.(trimmed)
    }
    inspectorVm.notifyMutated(true)
}

function validateCurrentNumber(valOverride?: number): boolean {
    const p = paragraph.value
    if (!p || !isNumberLocked.value) {
        numberError.value = ''
        return true
    }
    const val = valOverride !== undefined ? valOverride : number.value
    if (!val || val <= 0) {
        numberError.value = ''
        return true
    }
    const res = workspaceVm.coreVm.selection.validateParagraphNumber(
        val,
        p.getId(),
        projectVm.paragraphs.value
    )
    if (!res.valid) {
        numberError.value = res.message || t('details.number_taken')
        return false
    }
    numberError.value = ''
    return true
}

function toggleNumberLock(): void {
    const p = paragraph.value
    if (!p) return
    const nextLocked = !isNumberLocked.value
    const allParagraphs = projectVm.paragraphs.value
    const isSelected = workspaceVm.coreVm.selection.getSelectedItem()?.entity === p

    if (!nextLocked) {
        if (isSelected) {
            workspaceVm.coreVm.selection.toggleNumberLock(false, allParagraphs)
            workspaceVm.coreVm.selection.updateCustomNumber(0, allParagraphs)
        } else {
            p.setIsNumberLocked?.(false)
            p.setNumber?.(0)
            workspaceVm.coreVm.selection.ensureParagraphNumbers(allParagraphs)
        }
        numberError.value = ''
    } else {
        const nextNum = number.value > 0 ? number.value : displayNumber.value || 1
        if (isSelected) {
            workspaceVm.coreVm.selection.toggleNumberLock(true, allParagraphs)
            workspaceVm.coreVm.selection.updateCustomNumber(nextNum, allParagraphs)
        } else {
            p.setIsNumberLocked?.(true)
            p.setNumber?.(nextNum)
            workspaceVm.coreVm.selection.ensureParagraphNumbers(allParagraphs)
        }
        validateCurrentNumber(nextNum)
    }

    inspectorVm.notifyMutated(true)
}

function onCustomNumberInput(raw: string): void {
    const p = paragraph.value
    if (!p || !isNumberLocked.value) return
    const parsed = raw.trim() === '' ? 0 : parseInt(raw, 10)
    if (Number.isNaN(parsed)) return
    const safeVal = parsed > 0 ? parsed : 0

    validateCurrentNumber(safeVal)

    const allParagraphs = projectVm.paragraphs.value
    const isSelected = workspaceVm.coreVm.selection.getSelectedItem()?.entity === p
    if (isSelected) {
        workspaceVm.coreVm.selection.updateCustomNumber(safeVal, allParagraphs)
    } else {
        p.setNumber?.(safeVal)
        workspaceVm.coreVm.selection.ensureParagraphNumbers(allParagraphs)
    }
    inspectorVm.notifyMutated(true)
}

function toggleEndNode(checked: boolean): void {
    paragraph.value.setIsEnd?.(checked)
    inspectorVm.notifyMutated(true)
}

function onSummaryInput(value: string): void {
    paragraph.value.getContent?.()?.setSummary?.(value)
    inspectorVm.notifyMutated(false)
}

function openMarkdown(): void {
    inspectorVm.openEntityMarkdown(paragraph.value)
}

function showOnGraph(): void {
    workspaceVm.setMainViewMode('graph')
    graphBridge.focusElement(paragraph.value.getId(), true)
}

function handleDeleteParagraph(): void {
    const p = paragraph.value
    if (!p || isStartNode.value) return

    const id = p.getId()
    const displayName = title.value || id
    const confirmMsg = t('context_menu.confirm_delete', { name: displayName })
    const confirmed =
        typeof window !== 'undefined' && typeof window.confirm === 'function'
            ? window.confirm(confirmMsg)
            : true
    if (!confirmed) return

    const deleted = workspaceVm.coreVm.graph.deleteParagraph(
        id,
        projectVm.paragraphs.value,
        projectVm.scenes.value
    )
    if (!deleted) return

    inspectorVm.closeHistoryItem(id)
    inspectorVm.notifyMutated(true)
    toast.success(t('toast.paragraph_deleted'))
}
</script>

<template>
    <div v-if="paragraph" class="text-xs text-zinc-200">
        <!-- Header -->
        <div class="p-3 border-b border-[#333338] space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <span
                    id="details-paragraph-role-badge"
                    class="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border"
                    :class="
                        isStartNode
                            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/50'
                            : isEnd
                              ? 'bg-rose-950/70 text-rose-300 border-rose-700/60'
                              : 'bg-blue-950/70 text-blue-300 border-blue-700/50'
                    "
                >
                    {{
                        isStartNode
                            ? 'START'
                            : isEnd
                              ? t('details.role_finale')
                              : t('details.type_paragraph')
                    }}
                </span>
                <span class="text-[10px] font-mono text-zinc-500 truncate">
                    ID: {{ paragraph.getId() }}
                </span>
            </div>
            <div
                v-if="!isStartNode"
                class="flex items-center gap-1.5 text-xs font-semibold text-white min-w-0"
            >
                <span class="font-mono text-blue-400 shrink-0">&sect;{{ displayNumber }}</span>
                <span class="truncate">{{ title || paragraph.getId() }}</span>
            </div>
        </div>

        <!-- Start Node Info -->
        <div v-if="isStartNode" class="border-b border-[#333338] p-3 space-y-1">
            <div class="flex items-center gap-2">
                <app-icon name="play" class="w-3.5 h-3.5 text-emerald-400 shrink-0"></app-icon>
                <span class="text-xs font-semibold text-zinc-200">
                    {{ t('graph.start_node_entry_point') }}
                </span>
            </div>
            <p class="text-[11px] text-zinc-400 leading-relaxed">
                {{ t('graph.start_node_technical_hint') }}
            </p>
        </div>

        <!-- Standard Paragraph Properties -->
        <template v-else>
            <!-- Title Section -->
            <div class="p-3 border-b border-[#333338] space-y-1.5">
                <label
                    for="details-paragraph-title"
                    class="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide"
                >
                    {{ t('paragraph.title') }}
                </label>
                <input
                    id="details-paragraph-title"
                    type="text"
                    :value="localTitle"
                    :placeholder="t('details.name_placeholder')"
                    class="w-full bg-[#18181b] border rounded px-2.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                    :class="nameError ? 'border-red-500' : 'border-[#3f3f46]'"
                    @input="onTitleInput(($event.target as HTMLInputElement).value)"
                    @blur="saveTitle(($event.target as HTMLInputElement).value)"
                    @keydown.enter="($event.target as HTMLInputElement).blur()"
                />
                <div
                    v-if="nameError"
                    id="details-name-error"
                    class="text-[11px] text-red-400"
                    role="alert"
                >
                    {{ nameError }}
                </div>
            </div>

            <!-- Numbering Section -->
            <div class="p-3 border-b border-[#333338] space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide">
                        {{ t('details.paragraph_number') }}
                    </span>
                    <span
                        id="details-number-mode-badge"
                        class="text-[10px] font-medium px-2 py-0.5 rounded border truncate"
                        :class="
                            isNumberLocked
                                ? 'bg-amber-900/50 text-amber-300 border-amber-700/50'
                                : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                        "
                    >
                        {{
                            isNumberLocked
                                ? `#${number || displayNumber} (${t('details.custom_number')})`
                                : `#${displayNumber} (${t('details.auto_number')})`
                        }}
                    </span>
                </div>

                <div class="flex items-center gap-2 pt-0.5">
                    <button
                        id="details-number-lock"
                        type="button"
                        :aria-pressed="isNumberLocked"
                        class="flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium cursor-pointer transition-colors shrink-0"
                        :class="
                            isNumberLocked
                                ? 'bg-amber-950/60 border-amber-700/60 text-amber-300 hover:bg-amber-950/80'
                                : 'bg-[#18181b] border-[#3f3f46] text-zinc-300 hover:bg-[#222226]'
                        "
                        :title="t('details.lock_number')"
                        @click="toggleNumberLock"
                    >
                        <app-icon
                            :name="isNumberLocked ? 'lock' : 'unlock'"
                            class="w-3.5 h-3.5 shrink-0"
                        ></app-icon>
                        <span>{{ t('details.lock_number') }}</span>
                    </button>

                    <input
                        id="details-custom-number"
                        type="number"
                        min="1"
                        :disabled="!isNumberLocked"
                        :value="isNumberLocked && number > 0 ? number : ''"
                        :placeholder="String(displayNumber)"
                        class="flex-1 min-w-0 bg-[#18181b] border disabled:opacity-35 rounded px-2 py-1 text-xs text-white font-mono text-right focus:outline-none focus:border-blue-500"
                        :class="numberError ? 'border-red-500' : 'border-[#3f3f46]'"
                        @input="onCustomNumberInput(($event.target as HTMLInputElement).value)"
                    />
                </div>

                <div
                    v-if="numberError"
                    id="details-number-error"
                    class="text-[11px] text-red-400"
                    role="alert"
                >
                    {{ numberError }}
                </div>
            </div>

            <!-- Narrative Role Section -->
            <div class="p-3 border-b border-[#333338] space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide">
                        {{ t('details.narrative_role') }}
                    </span>
                    <span
                        class="text-[10px] font-semibold px-2 py-0.5 rounded border"
                        :class="
                            isEnd
                                ? 'bg-rose-950/70 text-rose-300 border-rose-700/60'
                                : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                        "
                    >
                        {{ isEnd ? t('details.role_finale') : t('details.role_regular') }}
                    </span>
                </div>
                <label class="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer select-none">
                    <input
                        id="details-paragraph-role-end"
                        type="checkbox"
                        :checked="isEnd"
                        class="rounded bg-[#18181b] border-[#3f3f46] accent-rose-500 cursor-pointer"
                        @change="toggleEndNode(($event.target as HTMLInputElement).checked)"
                    />
                    <span class="font-medium">{{ t('details.end_paragraph_checkbox') }}</span>
                </label>
                <p class="text-[11px] text-zinc-400 leading-relaxed">
                    {{ t('details.end_paragraph_hint') }}
                </p>
            </div>

            <!-- Summary & Description File Section -->
            <div class="p-3 border-b border-[#333338] space-y-2.5">
                <div class="space-y-1.5">
                    <label
                        for="details-paragraph-summary"
                        class="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide"
                    >
                        {{ t('details.summary') }}
                    </label>
                    <textarea
                        id="details-paragraph-summary"
                        rows="3"
                        :value="summary"
                        :placeholder="t('details.summary_placeholder')"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded p-2 text-xs text-white focus:outline-none focus:border-blue-500 resize-y"
                        @input="onSummaryInput(($event.target as HTMLTextAreaElement).value)"
                    ></textarea>
                </div>

                <div class="space-y-1.5 pt-1">
                    <div class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide">
                        {{ t('details.description_file') }}
                    </div>
                    <button
                        id="btn-open-player-text"
                        type="button"
                        class="w-full px-2.5 py-1.5 bg-[#27272a] hover:bg-[#323238] border border-[#3f3f46] rounded text-xs text-white text-left flex items-center justify-between cursor-pointer transition-colors"
                        @click="openMarkdown"
                    >
                        <span class="flex items-center gap-2 min-w-0">
                            <app-icon
                                name="paragraph"
                                class="w-3.5 h-3.5 text-blue-400 shrink-0"
                            ></app-icon>
                            <span class="truncate">{{ t('details.open_player_text') }}</span>
                        </span>
                        <app-icon
                            name="arrow-right"
                            class="w-3.5 h-3.5 text-blue-400 shrink-0"
                        ></app-icon>
                    </button>
                </div>
            </div>
        </template>

        <!-- Exits -->
        <ParagraphExitsSection :entity="paragraph" />

        <!-- Associations (only non-start paragraphs) -->
        <ParagraphAssociationsSection v-if="!isStartNode" :entity="paragraph" />

        <!-- Quick Actions -->
        <div class="p-3 space-y-2">
            <div class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide">
                {{ t('right_panel.quick_actions') }}
            </div>
            <button
                id="btn-details-show-graph"
                type="button"
                class="w-full py-1.5 px-3 rounded bg-[#2e2e33] hover:bg-[#38383f] text-xs text-left text-white flex items-center justify-between cursor-pointer transition-colors"
                @click="showOnGraph"
            >
                <span>{{ t('right_panel.show_story_graph') }}</span>
                <app-icon name="graph" class="w-3.5 h-3.5 text-blue-400 shrink-0"></app-icon>
            </button>
            <button
                v-if="!isStartNode"
                id="btn-details-delete-paragraph"
                type="button"
                class="w-full py-1.5 px-3 rounded bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 text-xs text-left text-red-300 flex items-center justify-between cursor-pointer transition-colors"
                @click="handleDeleteParagraph"
            >
                <span>{{ t('paragraph.delete') }}</span>
                <app-icon name="trash" class="w-3.5 h-3.5 text-red-400 shrink-0"></app-icon>
            </button>
        </div>
    </div>
</template>
