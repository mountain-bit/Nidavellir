<script setup lang="ts">
import { computed, ref } from 'vue'

import type { ChoiceDiceCheck, DiceBranch } from '../../../../Model/Choice'
import { Choice, Paragraph } from '../../../../Model'
import { CombatSyncService } from '../../../../Services'
import { toast } from '../../../../Utils/ui/toast'
import {
    useI18nViewModel,
    useInspectorViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../../ViewModel'

const props = defineProps<{
    entity: Paragraph
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const inspectorVm = useInspectorViewModel()

const showAddPanel = ref<boolean>(false)
const selectedTargetId = ref<string>('')
const newExitLabel = ref<string>('')
const newTargetTitle = ref<string>('')

const choices = computed<Choice[]>(() => {
    void projectVm.revision.value
    return props.entity.getChoices?.() || []
})

const hasExitsBlockInMarkdown = computed<boolean>(() => {
    void projectVm.revision.value
    const fp = props.entity.getContent?.()?.getFilePath?.() || ''
    if (fp) {
        void workspaceVm.getFileContent(fp)
    }
    return inspectorVm.hasExitsMarkdownBlock(props.entity)
})

function toggleExitsMarkdownBlock(): void {
    if (hasExitsBlockInMarkdown.value) {
        inspectorVm.syncExitsMarkdown(props.entity, { forceRemove: true })
        inspectorVm.notifyMutated(false)
        toast.info(t('exits.block_removed_from_md') || 'Usunięto blok przeskoków z pliku .md')
    } else {
        inspectorVm.syncExitsMarkdown(props.entity, { forceInsert: true })
        inspectorVm.notifyMutated(false)
        toast.success(t('exits.block_added_to_md') || 'Dodano blok przeskoków do pliku .md')
    }
}

const availableTargets = computed<Paragraph[]>(() => {
    void projectVm.revision.value
    const currentId = props.entity.getId()
    return projectVm.paragraphs.value.filter(p => p.getId() !== currentId && !p.getIsStart())
})

function resolveTargetLabel(choice: Choice): string {
    const dc = choice.getDiceCheck?.()
    if (dc && Array.isArray(dc.branches) && dc.branches.length > 0) {
        const branchLabels: string[] = []
        const seen = new Set<string>()
        for (const br of dc.branches) {
            const tid = br?.targetParagraphId || ''
            if (!tid || seen.has(tid)) continue
            seen.add(tid)
            const target = projectVm.paragraphs.value.find(p => p.getId() === tid)
            if (target) {
                const num = target.getDisplayNumber?.() || target.getNumber?.()
                const title = target.getTitle?.() || target.getId?.() || ''
                branchLabels.push(num ? `#${num} ${title}` : title)
            } else {
                branchLabels.push(tid)
            }
        }
        if (branchLabels.length > 0) {
            return branchLabels.join(' / ')
        }
    }

    const targetId = choice.getToParagraphId?.()
    const target = targetId
        ? projectVm.paragraphs.value.find(p => p.getId() === targetId)
        : undefined
    if (!target) return targetId || t('combat.select_target_placeholder') || 'Brak celu'
    const num = target.getDisplayNumber?.() || target.getNumber?.()
    const title = target.getTitle?.() || target.getId?.() || ''
    return num ? `#${num} ${title}` : title
}

function formatDiceFormula(dc: ChoiceDiceCheck): string {
    const dice = dc.dice || '1k6'
    const stat = (dc.stat || '').trim()
    const mode = dc.formulaMode || (stat ? 'stat_plus_dice' : 'dice_only')
    const mod = typeof dc.modifier === 'number' && dc.modifier !== 0 ? dc.modifier : 0
    const modStr = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : ''

    if (mode === 'stat_plus_dice' && stat) return `${stat} + ${dice}${modStr}`
    if (mode === 'stat_minus_dice' && stat) return `${stat} - ${dice}${modStr}`
    if (mode === 'dice_vs_stat' && stat) return `${dice}${modStr} vs ${stat}`
    return `${dice}${modStr}`
}

function formatBranchRule(br: DiceBranch): string {
    if (br.mode === 'comparison') {
        const op = br.operator || '>='
        const rhs = br.compareToStat?.trim()
            ? br.compareToStat.trim()
            : String(br.threshold ?? br.min ?? 0)
        return `${op} ${rhs}`
    }
    return `${br.min ?? 1}–${br.max ?? 6}`
}

function formatDiceBadgeText(dc: ChoiceDiceCheck): string {
    const formula = formatDiceFormula(dc)
    const branches = dc.branches || []
    if (branches.length === 0) return formula
    if (branches.length <= 2) {
        const rules = branches.map(formatBranchRule).join(' / ')
        return `${formula} (${rules})`
    }
    return `${formula} (${branches.length})`
}

function getChoiceBadges(choice: Choice): Array<{ text: string; cls: string }> {
    const badges: Array<{ text: string; cls: string }> = []
    if (choice.getIsCombatOutcome?.()) {
        badges.push({
            text: t('details.combat_outcome') || 'Wynik walki',
            cls: 'bg-rose-950/60 text-rose-300 border-rose-800/40',
        })
    }
    const cond = choice.getCondition?.()
    const condText = cond?.getSummary?.()?.trim?.() || ''
    if (condText) {
        badges.push({
            text: `${t('details.exit_badge_condition') || 'Warunek'}: ${condText}`,
            cls: 'bg-amber-950/60 text-amber-300 border-amber-800/40',
        })
    }
    if (choice.hasCosts?.()) {
        const costsStr = (choice.getCosts?.() || [])
            .map(c => `-${Math.max(1, Math.abs(Number(c.value) || 1))} ${c.name}`)
            .join(', ')
        badges.push({
            text: `${t('details.exit_badge_cost') || 'Koszt'}: ${costsStr}`,
            cls: 'bg-red-950/60 text-red-300 border-red-800/40',
        })
    }
    if (choice.hasRewards?.()) {
        const rewardsStr = (choice.getRewards?.() || [])
            .map(r => `+${Math.max(1, Math.abs(Number(r.value) || 1))} ${r.name}`)
            .join(', ')
        badges.push({
            text: `${t('details.exit_badge_reward') || 'Nagroda'}: ${rewardsStr}`,
            cls: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/40',
        })
    }
    if (choice.hasDiceCheck?.()) {
        const dc = choice.getDiceCheck?.()
        if (dc) {
            badges.push({
                text: `${t('details.exit_badge_dice') || 'Rzut'}: ${formatDiceBadgeText(dc)}`,
                cls: 'bg-purple-950/60 text-purple-300 border-purple-800/40',
            })
        }
    }
    return badges
}

function openChoiceInspector(choice: Choice): void {
    workspaceVm.coreVm.selection.selectElement(choice, 'choice', props.entity)
    inspectorVm.expand()
}

function handleDeleteChoice(choice: Choice): void {
    const choiceId = choice.getId?.()
    if (!choiceId) return
    props.entity.removeChoice?.(choiceId)
    if (props.entity.getHasCombat?.() && props.entity.getCombat?.()) {
        props.entity.getCombat().removeOutcome(choiceId)
        CombatSyncService.syncParagraphCombatChoices(props.entity)
        inspectorVm.syncCombatMarkdown(props.entity)
    }
    inspectorVm.syncExitsMarkdown(props.entity)
    inspectorVm.notifyMutated(true)
}

function handleAddToExisting(): void {
    if (!selectedTargetId.value) return
    const target = projectVm.paragraphs.value.find(p => p.getId() === selectedTargetId.value)
    if (!target) return
    const label = newExitLabel.value.trim() || target.getTitle() || 'Dalej'
    const newChoice = new Choice(
        `choice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        props.entity.getId(),
        target.getId()
    )
    props.entity.addChoice?.(newChoice)
    selectedTargetId.value = ''
    newExitLabel.value = ''
    showAddPanel.value = false
    inspectorVm.syncExitsMarkdown(props.entity)
    inspectorVm.notifyMutated(true)
    toast.success(t('details.add_exit') || 'Dodano wyjście')
}

function handleCreateNewTarget(): void {
    const title = newTargetTitle.value.trim() || `Paragraf ${projectVm.paragraphs.value.length + 1}`
    const newParagraph = new Paragraph(
        `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title
    )
    projectVm.addParagraph(newParagraph)
    const label = newExitLabel.value.trim() || title
    const newChoice = new Choice(
        `choice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        props.entity.getId(),
        newParagraph.getId()
    )
    props.entity.addChoice?.(newChoice)
    newTargetTitle.value = ''
    newExitLabel.value = ''
    showAddPanel.value = false
    inspectorVm.syncExitsMarkdown(props.entity)
    inspectorVm.notifyMutated(true)
    toast.success(t('details.add_exit') || 'Dodano wyjście i nowy paragraf')
}
</script>

<template>
    <div class="border-b border-[#333338] p-3 space-y-2.5">
        <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5 min-w-0">
                <app-icon name="choice" class="w-3.5 h-3.5 text-teal-400 shrink-0"></app-icon>
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide truncate">
                    {{ t('details.paragraph_exits') }}
                </span>
                <span
                    class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono"
                >
                    {{ choices.length }}
                </span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                <button
                    id="btn-toggle-exits-markdown-block"
                    type="button"
                    class="px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors border"
                    :class="
                        hasExitsBlockInMarkdown
                            ? 'bg-emerald-950/60 hover:bg-rose-950/60 text-emerald-300 hover:text-rose-200 border-emerald-600/50 hover:border-rose-500/50'
                            : 'bg-zinc-800 hover:bg-emerald-900/50 text-zinc-300 hover:text-emerald-200 border-zinc-700 hover:border-emerald-600/50'
                    "
                    :title="
                        hasExitsBlockInMarkdown
                            ? t('exits.remove_block_tooltip') ||
                              'Usuń moduł przeskoków z pliku .md paragrafu'
                            : t('exits.add_block_tooltip') ||
                              'Wstaw niemodyfikowalny moduł przeskoków do pliku .md paragrafu'
                    "
                    @click="toggleExitsMarkdownBlock"
                >
                    {{
                        hasExitsBlockInMarkdown
                            ? t('exits.remove_from_md') || 'Usuń z .md'
                            : t('exits.add_to_md') || 'Dodaj do .md'
                    }}
                </button>
                <button
                    id="btn-toggle-add-exit"
                    type="button"
                    class="px-2 py-0.5 bg-blue-600 hover:bg-blue-500 rounded text-[11px] text-white font-medium cursor-pointer transition-colors shrink-0"
                    @click="showAddPanel = !showAddPanel"
                >
                    {{ t('details.add_exit') }}
                </button>
            </div>
        </div>

        <div
            v-if="showAddPanel"
            class="p-2.5 rounded bg-[#18181b] border border-[#3f3f46] space-y-2"
        >
            <input
                v-model="newExitLabel"
                type="text"
                class="w-full bg-[#111113] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                :placeholder="t('details.choice_name_placeholder')"
            />
            <div class="flex gap-1">
                <select
                    v-model="selectedTargetId"
                    class="flex-1 bg-[#111113] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none"
                >
                    <option value="">-- {{ t('details.select_target_placeholder') }} --</option>
                    <option v-for="p in availableTargets" :key="p.getId()" :value="p.getId()">
                        {{ p.getNumber() ? `#${p.getNumber()} ` : '' }}{{ p.getTitle() }}
                    </option>
                </select>
                <button
                    type="button"
                    class="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-[11px] text-white cursor-pointer disabled:opacity-40"
                    :disabled="!selectedTargetId"
                    @click="handleAddToExisting"
                >
                    {{ t('common.connect') }}
                </button>
            </div>
            <div class="flex gap-1 pt-1 border-t border-[#27272a]">
                <input
                    v-model="newTargetTitle"
                    type="text"
                    class="flex-1 bg-[#111113] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none"
                    :placeholder="t('graph.add_paragraph_placeholder')"
                    @keyup.enter="handleCreateNewTarget"
                />
                <button
                    type="button"
                    class="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] text-white cursor-pointer"
                    @click="handleCreateNewTarget"
                >
                    {{ t('common.new_target') }}
                </button>
            </div>
        </div>

        <div
            v-if="choices.length === 0"
            class="text-xs text-gray-500 italic py-2 text-center bg-[#18181b]/50 rounded border border-[#27272a] border-dashed"
        >
            {{ t('details.no_exits') }}
        </div>

        <div v-else id="details-exits-list" class="space-y-1.5">
            <div
                v-for="ch in choices"
                :key="ch.getId()"
                class="btn-inspect-exit group p-2 rounded bg-[#18181b] border border-[#27272a] hover:border-teal-500/40 transition-colors space-y-1 cursor-pointer"
                @click="openChoiceInspector(ch)"
            >
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium text-zinc-200 truncate">
                        {{ ch.getName() || t('common.no_text') }}
                    </span>
                    <button
                        type="button"
                        class="btn-delete-exit text-zinc-500 hover:text-red-400 cursor-pointer shrink-0 p-0.5"
                        :title="t('buttons.delete')"
                        @click.stop="handleDeleteChoice(ch)"
                    >
                        <app-icon name="close" class="w-3 h-3"></app-icon>
                    </button>
                </div>
                <div class="text-[11px] text-teal-400/90 flex items-center gap-1 truncate">
                    <span>&rarr;</span>
                    <span class="truncate">{{ resolveTargetLabel(ch) }}</span>
                </div>
                <div v-if="getChoiceBadges(ch).length > 0" class="flex flex-wrap gap-1 pt-0.5">
                    <span
                        v-for="(badge, idx) in getChoiceBadges(ch)"
                        :key="idx"
                        class="px-1.5 py-0.2 rounded text-[9px] border font-mono truncate max-w-full"
                        :class="badge.cls"
                    >
                        {{ badge.text }}
                    </span>
                </div>
            </div>
        </div>
    </div>
</template>
