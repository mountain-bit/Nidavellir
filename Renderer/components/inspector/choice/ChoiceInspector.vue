<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import type {
    Choice,
    ChoiceDiceCheck,
    ChoiceModifier,
    DiceBranch,
    DiceBranchMode,
    DiceComparisonOperator,
    DiceFormulaMode,
} from '../../../../Model/Choice'
import {
    Condition,
    ItemCondition,
    StatCondition,
    type StatComparisonOperator,
    TagCondition,
    TextCondition,
} from '../../../../Model/Condition'
import type { Paragraph } from '../../../../Model/Paragraph'
import type { Stat } from '../../../../Model/Stat'
import { getAvatarById } from '../../../../Services'
import type { TranslationKey } from '../../../../Utils/i18n/translate'
import { toast } from '../../../../Utils/ui/toast'
import {
    useGraphBridgeViewModel,
    useI18nViewModel,
    useInspectorViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'

const props = defineProps<{
    item: IHistoryItem
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const inspectorVm = useInspectorViewModel()
const graphBridge = useGraphBridgeViewModel()

function tr(key: string, fallback: string): string {
    const val = t(key as TranslationKey)
    return val && val !== key ? val : fallback
}

const DICE_PRESETS = [
    { value: '1k6', label: '1k6 (1-6)', min: 1, max: 6 },
    { value: '2k6', label: '2k6 (2-12)', min: 2, max: 12 },
    { value: '1k10', label: '1k10 (1-10)', min: 1, max: 10 },
    { value: '1k20', label: '1k20 (1-20)', min: 1, max: 20 },
    { value: '1k100', label: '1k100 (1-100)', min: 1, max: 100 },
] as const

const COMPARISON_OPERATORS: DiceComparisonOperator[] = ['>=', '<=', '>', '<', '==', '!=']

const choice = computed<Choice>(() => {
    void projectVm.revision.value
    return props.item.entity as Choice
})

const choiceName = computed<string>(() => {
    void projectVm.revision.value
    return choice.value?.getName?.() || ''
})

const isCombatOutcome = computed<boolean>(() => {
    void projectVm.revision.value
    return Boolean(choice.value?.getIsCombatOutcome?.())
})

const fromParagraph = computed<Paragraph | undefined>(() => {
    void projectVm.revision.value
    const fromId = choice.value?.getFromParagraphId?.()
    if (fromId) {
        const found = projectVm.paragraphs.value.find(p => p.getId() === fromId)
        if (found) return found
    }
    return props.item.parent as Paragraph | undefined
})

const targetParagraphId = computed<string>(() => {
    void projectVm.revision.value
    return choice.value?.getToParagraphId?.() || ''
})

const diceBranchTargets = computed<Paragraph[]>(() => {
    void projectVm.revision.value
    const dc = choice.value?.getDiceCheck?.()
    if (!dc || !Array.isArray(dc.branches) || dc.branches.length === 0) return []
    const seen = new Set<string>()
    const resolved: Paragraph[] = []
    for (const br of dc.branches) {
        const tid = br?.targetParagraphId || ''
        if (!tid || seen.has(tid)) continue
        seen.add(tid)
        const found = projectVm.paragraphs.value.find(p => p.getId() === tid)
        if (found) resolved.push(found)
    }
    return resolved
})

const toParagraph = computed<Paragraph | undefined>(() => {
    void projectVm.revision.value
    if (diceBranchTargets.value.length > 0) {
        return diceBranchTargets.value[0]
    }
    if (!targetParagraphId.value) return undefined
    return projectVm.paragraphs.value.find(p => p.getId() === targetParagraphId.value)
})

const targetNodeDisplay = computed<string>(() => {
    if (diceBranchTargets.value.length > 0) {
        return diceBranchTargets.value
            .map(p => resolveParagraphDisplay(p, p.getId()))
            .join(' / ')
    }
    return resolveParagraphDisplay(toParagraph.value, targetParagraphId.value)
})

const combatInfo = computed(() => {
    void projectVm.revision.value
    if (!isCombatOutcome.value) return null
    const src = fromParagraph.value
    if (!src || !src.getHasCombat?.()) return null
    const combat = src.getCombat?.()
    if (!combat) return null
    return {
        fromP: src,
        combatName: combat.getName?.() || '',
        opponents: combat.getCombatOpponents?.() || [],
        pTitle: src.getTitle?.() || src.getId(),
    }
})

const currentCondition = computed<Condition | null>(() => {
    void projectVm.revision.value
    return choice.value?.getCondition?.() || null
})

const conditionType = computed<'none' | 'item' | 'stat' | 'tag' | 'text'>(() => {
    const cond = currentCondition.value
    if (!cond) return 'none'
    if (cond instanceof ItemCondition || cond.getType() === 'item') return 'item'
    if (cond instanceof StatCondition || cond.getType() === 'stat') return 'stat'
    if (cond instanceof TagCondition || cond.getType() === 'tag') return 'tag'
    return 'text'
})

const diceCheck = computed<ChoiceDiceCheck | null>(() => {
    void projectVm.revision.value
    return choice.value?.getDiceCheck?.() || null
})

const costs = computed<ChoiceModifier[]>(() => {
    void projectVm.revision.value
    return choice.value?.getCosts?.() || []
})

const rewards = computed<ChoiceModifier[]>(() => {
    void projectVm.revision.value
    return choice.value?.getRewards?.() || []
})

// Unified stat/skill/parameter names for autocomplete datalists
const allStatAndParamNames = computed<string[]>(() => {
    void projectVm.revision.value
    const names = new Set<string>()
    for (const s of projectVm.stats.value) {
        if (s.getName()) names.add(s.getName())
    }
    for (const p of projectVm.parameters.value) {
        if (p.getName()) names.add(p.getName())
    }
    for (const sk of projectVm.skills.value) {
        if (sk.getName()) names.add(sk.getName())
    }
    return Array.from(names)
})

const onlyStatNames = computed<string[]>(() => {
    void projectVm.revision.value
    return projectVm.stats.value.map(s => s.getName()).filter(Boolean)
})

const onlyParamNames = computed<string[]>(() => {
    void projectVm.revision.value
    return projectVm.parameters.value.map(p => p.getName()).filter(Boolean)
})

const itemNames = computed<string[]>(() => {
    void projectVm.revision.value
    return projectVm.items.value.map(i => i.getName()).filter(Boolean)
})

const tagNames = computed<string[]>(() => {
    void projectVm.revision.value
    return projectVm.tags.value.map(tg => tg.getName()).filter(Boolean)
})

// Stat condition list-mode detection
const matchedStatDef = computed<Stat | undefined>(() => {
    void projectVm.revision.value
    const cond = currentCondition.value
    if (!(cond instanceof StatCondition)) return undefined
    const name = (cond.getStatName() || '').trim().toLowerCase()
    if (!name) return undefined
    return projectVm.stats.value.find(s => s.getName().toLowerCase() === name)
})

const isMatchedStatList = computed<boolean>(() => {
    const def = matchedStatDef.value
    return Boolean(def && def.getStatKind() === 'list' && def.getOptions().length > 0)
})

// Progressive disclosure state for Costs & Rewards sections
const showCostsSection = ref<boolean>(false)
const showRewardsSection = ref<boolean>(false)

const newCostType = ref<'item' | 'parameter' | 'stat'>('item')
const newCostName = ref<string>('')
const newCostValue = ref<number>(1)

const newRewardType = ref<'item' | 'parameter' | 'stat'>('item')
const newRewardName = ref<string>('')
const newRewardValue = ref<number>(1)

const nameError = ref<string>('')
const featureSelectValue = ref<string>('')

watch(
    () => props.item.id,
    () => {
        showCostsSection.value = false
        showRewardsSection.value = false
        nameError.value = ''
        featureSelectValue.value = ''
    }
)

function resolveParagraphDisplay(p: Paragraph | undefined, fallbackId: string): string {
    if (!p) return fallbackId || '?'
    const num = p.getDisplayNumber?.()
    const title = p.getTitle?.() || p.getId()
    return num ? `§${num} ${title}` : title
}

function selectParagraph(p: Paragraph | undefined): void {
    if (!p) return
    workspaceVm.coreVm.selection.selectElement(p, 'paragraph')
    inspectorVm.expand()
}

function updateTitle(e: Event): void {
    const raw = (e.target as HTMLTextAreaElement).value
    const trimmed = raw.trim()
    if (!trimmed) {
        nameError.value = t('details.name_required')
        return
    }
    nameError.value = ''
    choice.value.setName(raw)
    if (isCombatOutcome.value && fromParagraph.value?.getHasCombat?.()) {
        fromParagraph.value.getCombat()?.updateOutcome(choice.value.getId(), { name: trimmed })
        inspectorVm.syncCombatMarkdown(fromParagraph.value)
    }
    const sel = workspaceVm.coreVm.selection.getSelectedItem()
    if (sel && sel.id === choice.value.getId()) {
        sel.name = trimmed
    }
    inspectorVm.notifyMutated(true)
}

function updateTarget(e: Event): void {
    const targetId = (e.target as HTMLSelectElement).value
    choice.value.setToParagraphId(targetId)
    if (isCombatOutcome.value && fromParagraph.value?.getHasCombat?.()) {
        fromParagraph.value
            .getCombat()
            ?.updateOutcome(choice.value.getId(), { targetParagraphId: targetId })
        inspectorVm.syncCombatMarkdown(fromParagraph.value)
    }
    inspectorVm.notifyMutated(true)
}

// --- Unified Progressive-Disclosure Feature Dropdown ---

function createDefaultDiceCheck(): ChoiceDiceCheck {
    return {
        dice: '2k6',
        stat: '',
        formulaMode: 'dice_only',
        modifier: 0,
        description: '',
        branches: [
            {
                id: `br_${Date.now()}_1`,
                mode: 'range',
                min: 2,
                max: 6,
                targetParagraphId: choice.value.getToParagraphId() || '',
                description: t('details.dice_failure'),
            },
            {
                id: `br_${Date.now()}_2`,
                mode: 'range',
                min: 7,
                max: 12,
                targetParagraphId: choice.value.getToParagraphId() || '',
                description: t('details.dice_success'),
            },
        ],
    }
}

function setConditionByType(type: 'none' | 'item' | 'stat' | 'tag' | 'text'): void {
    const existing = choice.value.getCondition()
    const condId = existing?.getId() || `cond_${Date.now()}`
    if (type === 'none') {
        choice.value.setCondition(null)
    } else if (type === 'item') {
        choice.value.setCondition(
            new ItemCondition(condId, t('details.condition_type_item'), '', 1)
        )
    } else if (type === 'stat') {
        choice.value.setCondition(
            new StatCondition(condId, t('details.condition_type_stat'), '', '>=', 10)
        )
    } else if (type === 'tag') {
        choice.value.setCondition(
            new TagCondition(condId, t('details.condition_type_tag'), '', false)
        )
    } else if (type === 'text') {
        choice.value.setCondition(new TextCondition(condId, t('condition.type_text'), ''))
    }
    inspectorVm.notifyMutated(true)
}

function onFeatureDropdownChange(e: Event): void {
    const select = e.target as HTMLSelectElement
    const action = select.value
    select.value = ''
    featureSelectValue.value = ''
    if (!action) return

    if (action === 'cond-item') {
        setConditionByType('item')
    } else if (action === 'cond-stat') {
        setConditionByType('stat')
    } else if (action === 'cond-tag') {
        setConditionByType('tag')
    } else if (action === 'cond-text') {
        setConditionByType('text')
    } else if (action === 'dice') {
        if (!choice.value.getDiceCheck()) {
            choice.value.setDiceCheck(createDefaultDiceCheck())
            inspectorVm.notifyMutated(true)
        }
    } else if (action === 'loss') {
        showCostsSection.value = true
    } else if (action === 'gain') {
        showRewardsSection.value = true
    }
}

// --- Condition Updaters ---

function updateItemCondName(val: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof ItemCondition)) return
    cond.setItemName(val)
    inspectorVm.notifyMutated(true)
}

function updateItemCondQty(raw: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof ItemCondition)) return
    const qty = Math.max(1, parseInt(raw, 10) || 1)
    cond.setQuantity(qty)
    inspectorVm.notifyMutated(true)
}

function updateStatCondName(val: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof StatCondition)) return
    cond.setStatName(val)
    const def = projectVm.stats.value.find(
        s => s.getName().toLowerCase() === val.trim().toLowerCase()
    )
    if (def && def.getStatKind() === 'list' && def.getOptions().length > 0) {
        if (cond.getOperator() !== '==' && cond.getOperator() !== '!=') {
            cond.setOperator('==')
        }
        if (!def.getOptions().includes(String(cond.getValue()))) {
            cond.setValue(def.getOptions()[0])
        }
    }
    inspectorVm.notifyMutated(true)
}

function updateStatCondOp(op: StatComparisonOperator): void {
    const cond = currentCondition.value
    if (!(cond instanceof StatCondition)) return
    cond.setOperator(op)
    inspectorVm.notifyMutated(true)
}

function updateStatCondVal(raw: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof StatCondition)) return
    if (isMatchedStatList.value) {
        cond.setValue(raw)
    } else {
        const parsed = parseFloat(raw)
        cond.setValue(Number.isNaN(parsed) ? 0 : parsed)
    }
    inspectorVm.notifyMutated(true)
}

function updateTagCondName(raw: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof TagCondition)) return
    cond.setTagName(raw.replace(/^#/, ''))
    inspectorVm.notifyMutated(true)
}

function updateTagCondMode(mode: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof TagCondition)) return
    cond.setNegated(mode === 'not_has')
    inspectorVm.notifyMutated(true)
}

function updateTextCond(val: string): void {
    const cond = currentCondition.value
    if (!(cond instanceof TextCondition)) return
    cond.setText(val)
    inspectorVm.notifyMutated(true)
}

function removeCondition(): void {
    choice.value.setCondition(null)
    inspectorVm.notifyMutated(true)
}

// --- Dice Check (#5) ---

const dicePresetOptions = computed(() => {
    const currentDice = diceCheck.value?.dice || ''
    const hasPreset = DICE_PRESETS.some(p => p.value === currentDice)
    if (currentDice && !hasPreset) {
        return [{ value: currentDice, label: currentDice, min: 1, max: 6 }, ...DICE_PRESETS]
    }
    return DICE_PRESETS
})

function effectiveFormulaMode(dc: ChoiceDiceCheck): DiceFormulaMode {
    if (dc.formulaMode) return dc.formulaMode
    return dc.stat?.trim() ? 'stat_plus_dice' : 'dice_only'
}

function updateDiceCheckPatch(patch: Partial<ChoiceDiceCheck>): void {
    const dc = choice.value.getDiceCheck()
    if (!dc) return
    choice.value.setDiceCheck({ ...dc, ...patch })
    inspectorVm.notifyMutated(true)
}

function onFormulaModeChange(nextMode: DiceFormulaMode): void {
    const dc = choice.value.getDiceCheck()
    if (!dc) return
    const patch: Partial<ChoiceDiceCheck> = { formulaMode: nextMode }
    if (nextMode === 'dice_vs_stat' && dc.stat?.trim()) {
        // Default comparison branches to compare against stat if switching to dice_vs_stat
        const updatedBranches = (dc.branches || []).map(b =>
            b.mode === 'comparison' && !b.compareToStat
                ? { ...b, compareToStat: dc.stat?.trim() }
                : b
        )
        patch.branches = updatedBranches
    }
    updateDiceCheckPatch(patch)
}

function onDiceModifierInput(raw: string): void {
    const parsed = raw.trim() === '' ? 0 : parseInt(raw, 10)
    updateDiceCheckPatch({ modifier: Number.isNaN(parsed) ? 0 : parsed })
}

function removeDiceCheck(): void {
    const dc = choice.value.getDiceCheck()
    if (!choice.value.getToParagraphId() && dc?.branches) {
        const firstTarget = dc.branches.find(b => b?.targetParagraphId)?.targetParagraphId
        if (firstTarget) {
            choice.value.setToParagraphId(firstTarget)
        }
    }
    choice.value.setDiceCheck(null)
    inspectorVm.notifyMutated(true)
}

function getDiceBounds(diceStr: string): { min: number; max: number } {
    const found = DICE_PRESETS.find(p => p.value === diceStr)
    if (found) return { min: found.min, max: found.max }
    return { min: 1, max: 6 }
}

function addDiceBranch(): void {
    const dc = choice.value.getDiceCheck()
    if (!dc) return
    const mode = effectiveFormulaMode(dc)
    const bounds = getDiceBounds(dc.dice)
    const branches: DiceBranch[] = [...(dc.branches || [])]
    const preferComparison =
        mode === 'dice_vs_stat' || branches.some(b => b.mode === 'comparison')

    branches.push({
        id: `br_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        mode: preferComparison ? 'comparison' : 'range',
        min: bounds.min,
        max: bounds.max,
        operator: mode === 'dice_vs_stat' ? '<=' : '>=',
        threshold: Math.ceil((bounds.min + bounds.max) / 2),
        compareToStat: mode === 'dice_vs_stat' ? dc.stat || '' : undefined,
        targetParagraphId: choice.value.getToParagraphId() || '',
        description: t('details.dice_default_branch_desc'),
    })
    updateDiceCheckPatch({ branches })
}

function updateBranch(idx: number, patch: Partial<DiceBranch>): void {
    const dc = choice.value.getDiceCheck()
    if (!dc || !dc.branches || !dc.branches[idx]) return
    const nextBranches = dc.branches.map((br, i) => (i === idx ? { ...br, ...patch } : br))
    if (patch.targetParagraphId && !choice.value.getToParagraphId()) {
        choice.value.setToParagraphId(patch.targetParagraphId)
    }
    updateDiceCheckPatch({ branches: nextBranches })
}

function setBranchMode(idx: number, nextMode: DiceBranchMode): void {
    const dc = choice.value.getDiceCheck()
    if (!dc || !dc.branches || !dc.branches[idx]) return
    const br = dc.branches[idx]
    if (nextMode === 'comparison') {
        const isVsStat = effectiveFormulaMode(dc) === 'dice_vs_stat'
        updateBranch(idx, {
            mode: 'comparison',
            operator: br.operator || (isVsStat ? '<=' : '>='),
            threshold: br.threshold ?? br.min ?? 7,
            compareToStat:
                br.compareToStat !== undefined
                    ? br.compareToStat
                    : isVsStat
                      ? dc.stat || ''
                      : undefined,
        })
    } else {
        updateBranch(idx, { mode: 'range' })
    }
}

function toggleBranchCompareTarget(idx: number, useStat: boolean): void {
    const dc = choice.value.getDiceCheck()
    if (!dc || !dc.branches || !dc.branches[idx]) return
    const br = dc.branches[idx]
    if (useStat) {
        updateBranch(idx, {
            compareToStat: br.compareToStat || dc.stat || onlyStatNames.value[0] || '',
        })
    } else {
        updateBranch(idx, {
            compareToStat: undefined,
            threshold: br.threshold ?? br.min ?? 10,
        })
    }
}

function removeDiceBranch(idx: number): void {
    const dc = choice.value.getDiceCheck()
    if (!dc || !dc.branches) return
    const branches = dc.branches.filter((_, i) => i !== idx)
    updateDiceCheckPatch({ branches })
}

function formatBranchFormulaPreview(dc: ChoiceDiceCheck, br: DiceBranch): string {
    const dice = dc.dice || '1k6'
    const stat = (dc.stat || '').trim()
    const fMode = effectiveFormulaMode(dc)
    const mod = typeof dc.modifier === 'number' && dc.modifier !== 0 ? dc.modifier : 0
    const modStr = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : ''

    let lhs = `${dice}${modStr}`
    if (fMode === 'stat_plus_dice' && stat) lhs = `${stat} + ${dice}${modStr}`
    else if (fMode === 'stat_minus_dice' && stat) lhs = `${stat} - ${dice}${modStr}`

    if (br.mode === 'comparison') {
        const op = br.operator || '>='
        const rhs =
            br.compareToStat !== undefined && br.compareToStat.trim() !== ''
                ? br.compareToStat.trim()
                : fMode === 'dice_vs_stat' && stat && br.compareToStat !== undefined
                  ? stat
                  : String(br.threshold ?? 0)
        return `${lhs} ${op} ${rhs}`
    }

    return `${lhs} ∈ [${br.min ?? 1}–${br.max ?? 6}]`
}

// --- Costs & Rewards (#6) ---

function getModifierDatalistId(type: 'item' | 'parameter' | 'stat'): string {
    if (type === 'item') return 'choice-items-datalist'
    if (type === 'parameter') return 'choice-params-datalist'
    return 'choice-only-stats-datalist'
}

function getModifierTypeMeta(type: ChoiceModifier['type']): { label: string; cls: string } {
    if (type === 'item') {
        return {
            label: t('details.modifier_item'),
            cls: 'bg-amber-950/60 text-amber-300 border-amber-800/50',
        }
    }
    if (type === 'stat') {
        return {
            label: t('details.type_stat'),
            cls: 'bg-purple-950/60 text-purple-300 border-purple-800/50',
        }
    }
    return {
        label: t('details.modifier_param'),
        cls: 'bg-sky-950/60 text-sky-300 border-sky-800/50',
    }
}

function addCost(): void {
    const name = newCostName.value.trim()
    if (!name) return
    const safeVal = Math.max(1, Math.abs(Number(newCostValue.value) || 1))
    choice.value.addCost({
        id: `cost_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        type: newCostType.value,
        name,
        value: safeVal,
    })
    newCostName.value = ''
    newCostValue.value = 1
    inspectorVm.notifyMutated(true)
}

function removeCost(id: string): void {
    choice.value.removeCost(id)
    inspectorVm.notifyMutated(true)
}

function clearAllCosts(): void {
    choice.value.setCosts([])
    showCostsSection.value = false
    inspectorVm.notifyMutated(true)
}

function addReward(): void {
    const name = newRewardName.value.trim()
    if (!name) return
    const safeVal = Math.max(1, Math.abs(Number(newRewardValue.value) || 1))
    choice.value.addReward({
        id: `reward_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        type: newRewardType.value,
        name,
        value: safeVal,
    })
    newRewardName.value = ''
    newRewardValue.value = 1
    inspectorVm.notifyMutated(true)
}

function removeReward(id: string): void {
    choice.value.removeReward(id)
    inspectorVm.notifyMutated(true)
}

function clearAllRewards(): void {
    choice.value.setRewards([])
    showRewardsSection.value = false
    inspectorVm.notifyMutated(true)
}

// --- Quick Actions ---

function showOnGraph(): void {
    workspaceVm.setMainViewMode('graph')
    const focusId = fromParagraph.value?.getId() || choice.value.getId()
    if (focusId) {
        graphBridge.focusElement(focusId, true)
    }
}

function deleteChoice(): void {
    const choiceId = choice.value.getId()
    if (!choiceId) return
    const deleted = workspaceVm.coreVm.graph.deleteChoice(choiceId, projectVm.paragraphs.value)
    if (!deleted && fromParagraph.value) {
        fromParagraph.value.removeChoice(choiceId)
    }
    inspectorVm.closeHistoryItem(choiceId)
    inspectorVm.notifyMutated(true)
    toast.success(t('toast.connection_deleted'))
}
</script>

<template>
    <div v-if="choice" class="text-xs text-zinc-200 divide-y divide-[#333338]">
        <!-- Shared Datalists for Autocomplete -->
        <datalist id="choice-items-datalist">
            <option v-for="name in itemNames" :key="name" :value="name"></option>
        </datalist>
        <datalist id="choice-stats-datalist">
            <option v-for="name in allStatAndParamNames" :key="name" :value="name"></option>
        </datalist>
        <datalist id="choice-only-stats-datalist">
            <option v-for="name in onlyStatNames" :key="name" :value="name"></option>
        </datalist>
        <datalist id="choice-params-datalist">
            <option v-for="name in onlyParamNames" :key="name" :value="name"></option>
        </datalist>
        <datalist id="choice-tags-datalist">
            <option v-for="name in tagNames" :key="name" :value="name"></option>
        </datalist>

        <!-- 1. Header: Type & ID -->
        <div class="p-3 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] uppercase font-bold tracking-widest text-[#71717a]">
                    {{ t('details.type') }}
                </span>
                <span
                    v-if="isCombatOutcome"
                    class="px-2 py-0.5 text-[11px] rounded border border-rose-800/60 bg-rose-950/60 text-rose-300 font-medium inline-flex items-center gap-1"
                >
                    <app-icon name="swords" class="w-3 h-3"></app-icon>
                    <span>{{ t('details.choice_combat_badge') }}</span>
                </span>
                <span
                    v-else
                    class="px-2 py-0.5 text-[11px] rounded border border-teal-700/50 bg-teal-950/60 text-teal-300 font-medium"
                >
                    {{ t('details.type_choice') }}
                </span>
            </div>
            <div class="text-[10px] text-zinc-500 font-mono truncate">
                ID: {{ choice.getId() }}
            </div>
        </div>

        <!-- 2. Choice Label / Name -->
        <div class="p-3 space-y-1.5">
            <label
                for="details-choice-name-input"
                class="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide"
            >
                {{ t('details.choice_name') }}
            </label>
            <textarea
                id="details-choice-name-input"
                rows="3"
                :value="choiceName"
                :placeholder="t('details.choice_name_placeholder')"
                class="w-full bg-[#18181b] border rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 resize-y whitespace-pre-wrap break-words leading-relaxed min-h-[72px]"
                :class="nameError ? 'border-red-500' : 'border-[#3f3f46]'"
                @input="updateTitle"
            ></textarea>
            <div
                v-if="nameError"
                id="details-choice-name-error"
                class="text-[11px] text-red-400"
                role="alert"
            >
                {{ nameError }}
            </div>
        </div>

        <!-- 3. Connected Nodes (Clickable Source / Target Cards + Target Selector) -->
        <div class="p-3 space-y-2">
            <div class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide">
                {{ t('details.nodes_section') }}
            </div>
            <div class="grid grid-cols-2 gap-2">
                <button
                    id="btn-node-source"
                    type="button"
                    class="group bg-[#18181b] hover:bg-[#222226] border border-[#27272a] hover:border-emerald-500/50 rounded p-2 text-left cursor-pointer transition-colors flex flex-col justify-between min-w-0"
                    :title="fromParagraph ? t('details.open_node_details') : ''"
                    @click="selectParagraph(fromParagraph)"
                >
                    <div class="flex items-center justify-between gap-1 w-full">
                        <span class="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
                            {{ t('details.source_node') }}
                        </span>
                        <app-icon
                            name="arrow-right"
                            class="w-2.5 h-2.5 text-zinc-500 group-hover:text-emerald-400 shrink-0"
                        ></app-icon>
                    </div>
                    <div class="text-xs text-emerald-400 font-medium truncate mt-1 w-full flex items-center gap-1">
                        <app-icon name="paragraph" class="w-3 h-3 shrink-0"></app-icon>
                        <span class="truncate">
                            {{ resolveParagraphDisplay(fromParagraph, choice.getFromParagraphId()) }}
                        </span>
                    </div>
                </button>

                <button
                    id="btn-node-target"
                    type="button"
                    class="group bg-[#18181b] hover:bg-[#222226] border border-[#27272a] hover:border-blue-500/50 rounded p-2 text-left cursor-pointer transition-colors flex flex-col justify-between min-w-0"
                    :title="toParagraph ? t('details.open_node_details') : ''"
                    @click="selectParagraph(toParagraph)"
                >
                    <div class="flex items-center justify-between gap-1 w-full">
                        <span class="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
                            {{ t('details.target_node') }}
                        </span>
                        <app-icon
                            name="arrow-right"
                            class="w-2.5 h-2.5 text-zinc-500 group-hover:text-blue-400 shrink-0"
                        ></app-icon>
                    </div>
                    <div class="text-xs text-blue-400 font-medium truncate mt-1 w-full flex items-center gap-1">
                        <app-icon name="paragraph" class="w-3 h-3 shrink-0"></app-icon>
                        <span class="truncate">
                            {{ targetNodeDisplay }}
                        </span>
                    </div>
                </button>
            </div>

            <div class="space-y-1">
                <label class="block text-[10px] uppercase font-semibold text-zinc-400">
                    {{ t('details.target_node') }}
                </label>
                <select
                    id="choice-target-paragraph-select"
                    :value="targetParagraphId"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                    @change="updateTarget"
                >
                    <option value="">-- {{ t('details.select_target_placeholder') }} --</option>
                    <option
                        v-for="p in projectVm.paragraphs.value"
                        :key="p.getId()"
                        :value="p.getId()"
                    >
                        &sect;{{ p.getDisplayNumber() }} {{ p.getTitle() || p.getId() }}
                    </option>
                </select>
            </div>
        </div>

        <!-- 4. Post-Combat Info Card (when choice is a combat outcome) -->
        <div v-if="combatInfo" class="p-3 space-y-2.5 bg-[#181216]/60">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-rose-300 uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="swords" class="w-3.5 h-3.5 text-rose-400 shrink-0"></app-icon>
                    <span>{{ t('combat.details_title') }}</span>
                </span>
                <span class="px-1.5 py-0.2 rounded text-[10px] bg-rose-950/70 text-rose-300 border border-rose-800/60 font-mono">
                    {{ t('details.combat_outcome') }}
                </span>
            </div>

            <div class="text-[11px] text-zinc-300 space-y-1">
                <div class="flex items-center gap-1.5 text-zinc-400 text-[10px]">
                    <span>{{ t('combat.source_paragraph') }}</span>
                    <span class="font-semibold text-white">&sect; {{ combatInfo.pTitle }}</span>
                </div>
                <div v-if="combatInfo.combatName" class="text-[10px] text-zinc-400">
                    {{ t('combat.encounter_label') }}
                    <span class="text-amber-300">{{ combatInfo.combatName }}</span>
                </div>
            </div>

            <div class="space-y-1">
                <div class="text-[10px] text-zinc-400 uppercase font-semibold">
                    {{ t('combat.opponents_in_encounter') }} ({{ combatInfo.opponents.length }})
                </div>
                <div
                    v-if="combatInfo.opponents.length === 0"
                    class="text-[11px] text-zinc-500 italic p-1.5 bg-zinc-900/40 rounded border border-zinc-800 text-center"
                >
                    {{ t('combat.no_opponents_defined') }}
                </div>
                <div v-else class="space-y-1">
                    <div
                        v-for="opp in combatInfo.opponents"
                        :key="opp.id"
                        class="flex items-center gap-2 p-1.5 bg-[#202124] border border-[#2e3037] rounded"
                    >
                        <!-- eslint-disable-next-line vue/no-v-html -->
                        <div
                            class="w-5 h-5 rounded bg-zinc-800 p-0.5 border border-zinc-700/60 shrink-0 flex items-center justify-center text-amber-400"
                            v-html="getAvatarById(opp.avatar || 'warrior').svg"
                        ></div>
                        <span class="text-xs text-white font-medium truncate">
                            {{ opp.name || t('combat.markdown_default_opponent') }}
                        </span>
                    </div>
                </div>
            </div>

            <button
                id="btn-choice-go-to-combat"
                type="button"
                class="w-full py-1.5 px-2 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/60 hover:border-rose-600 rounded text-xs text-rose-200 font-medium cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                @click="selectParagraph(combatInfo.fromP)"
            >
                <app-icon name="combat" class="w-3.5 h-3.5 shrink-0"></app-icon>
                <span class="truncate">
                    {{ t('combat.configure_in_paragraph', { title: combatInfo.pTitle }) }}
                </span>
            </button>
        </div>

        <!-- 5. Unified Progressive-Disclosure Add Feature Dropdown -->
        <div class="p-3 space-y-1.5">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="filter" class="w-3.5 h-3.5 text-blue-400 shrink-0"></app-icon>
                    <span>{{ t('details.add_to_choice') }}</span>
                </span>
            </div>
            <select
                id="choice-add-feature-select"
                :value="featureSelectValue"
                class="w-full bg-[#18181b] hover:bg-[#222226] border border-[#3f3f46] hover:border-blue-500 text-blue-400 font-medium text-xs rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer transition-colors"
                :aria-label="t('details.add_condition')"
                @change="onFeatureDropdownChange"
            >
                <option value="" disabled>{{ t('details.add_feature_placeholder') }}</option>
                <optgroup :label="t('details.condition_title')">
                    <option value="cond-item">{{ t('details.condition_type_item') }}</option>
                    <option value="cond-stat">{{ t('details.condition_type_stat') }}</option>
                    <option value="cond-tag">{{ t('details.condition_type_tag') }}</option>
                    <option value="cond-text">{{ t('details.condition_type_text') }}</option>
                    <option value="dice">{{ t('details.add_dice_option') }}</option>
                </optgroup>
                <optgroup :label="t('details.gain_loss_group')">
                    <option value="loss">{{ t('details.add_loss_option') }}</option>
                    <option value="gain">{{ t('details.add_gain_option') }}</option>
                </optgroup>
            </select>
        </div>

        <!-- 6. Active Condition Section (Progressive Disclosure) -->
        <div v-if="currentCondition" class="p-3 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5 min-w-0">
                    <app-icon name="filter" class="w-3.5 h-3.5 text-amber-400 shrink-0"></app-icon>
                    <span class="truncate">{{ t('details.condition_title') }}</span>
                </span>
                <div class="flex items-center gap-1.5 shrink-0">
                    <select
                        id="choice-condition-type-select"
                        :value="conditionType"
                        class="bg-[#18181b] border border-[#3f3f46] text-white text-[11px] rounded px-1.5 py-0.5 focus:outline-none focus:border-blue-500 cursor-pointer"
                        @change="
                            setConditionByType(
                                ($event.target as HTMLSelectElement).value as
                                    | 'item'
                                    | 'stat'
                                    | 'tag'
                                    | 'text'
                            )
                        "
                    >
                        <option value="item">{{ t('details.condition_type_item') }}</option>
                        <option value="stat">{{ t('details.condition_type_stat') }}</option>
                        <option value="tag">{{ t('details.condition_type_tag') }}</option>
                        <option value="text">{{ t('condition.type_text') }}</option>
                    </select>
                    <button
                        id="btn-remove-choice-condition"
                        type="button"
                        class="p-1 text-zinc-400 hover:text-red-400 rounded cursor-pointer transition-colors"
                        :title="t('details.remove_condition')"
                        :aria-label="t('details.remove_condition')"
                        @click="removeCondition"
                    >
                        <app-icon name="close" class="w-3 h-3"></app-icon>
                    </button>
                </div>
            </div>

            <!-- Item Condition -->
            <div v-if="currentCondition instanceof ItemCondition" class="grid grid-cols-3 gap-2">
                <div class="col-span-2">
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_item_name') }}
                    </label>
                    <input
                        id="choice-cond-item-name"
                        type="text"
                        list="choice-items-datalist"
                        :value="currentCondition.getItemName()"
                        :placeholder="t('details.item_name_placeholder')"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @input="updateItemCondName(($event.target as HTMLInputElement).value)"
                    />
                </div>
                <div>
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_quantity') }}
                    </label>
                    <input
                        id="choice-cond-item-qty"
                        type="number"
                        min="1"
                        :value="currentCondition.getQuantity()"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                        @input="updateItemCondQty(($event.target as HTMLInputElement).value)"
                    />
                </div>
            </div>

            <!-- Stat Condition (Numeric & List-type stats) -->
            <div v-else-if="currentCondition instanceof StatCondition" class="grid grid-cols-4 gap-1.5">
                <div class="col-span-2">
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_stat_name') }}
                    </label>
                    <input
                        id="choice-cond-stat-name"
                        type="text"
                        list="choice-stats-datalist"
                        :value="currentCondition.getStatName()"
                        :placeholder="t('details.condition_stat_name')"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @input="updateStatCondName(($event.target as HTMLInputElement).value)"
                    />
                </div>
                <div>
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_operator') }}
                    </label>
                    <select
                        v-if="isMatchedStatList"
                        id="choice-cond-stat-op"
                        :value="currentCondition.getOperator()"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-1.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @change="
                            updateStatCondOp(
                                ($event.target as HTMLSelectElement).value as StatComparisonOperator
                            )
                        "
                    >
                        <option value="==">=</option>
                        <option value="!=">&ne;</option>
                    </select>
                    <select
                        v-else
                        id="choice-cond-stat-op"
                        :value="currentCondition.getOperator()"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-1.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @change="
                            updateStatCondOp(
                                ($event.target as HTMLSelectElement).value as StatComparisonOperator
                            )
                        "
                    >
                        <option value=">=">&ge;</option>
                        <option value=">">&gt;</option>
                        <option value="==">=</option>
                        <option value="<=">&le;</option>
                        <option value="<">&lt;</option>
                        <option value="!=">&ne;</option>
                    </select>
                </div>
                <div>
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_value') }}
                    </label>
                    <select
                        v-if="isMatchedStatList && matchedStatDef"
                        id="choice-cond-stat-val"
                        :value="String(currentCondition.getValue())"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-1.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @change="updateStatCondVal(($event.target as HTMLSelectElement).value)"
                    >
                        <option
                            v-for="opt in matchedStatDef.getOptions()"
                            :key="opt"
                            :value="opt"
                        >
                            {{ opt }}
                        </option>
                    </select>
                    <input
                        v-else
                        id="choice-cond-stat-val"
                        type="number"
                        :min="matchedStatDef?.getMin() ?? undefined"
                        :max="matchedStatDef?.getMax() ?? undefined"
                        :value="currentCondition.getValue()"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                        @input="updateStatCondVal(($event.target as HTMLInputElement).value)"
                    />
                </div>
            </div>

            <!-- Tag Condition -->
            <div v-else-if="currentCondition instanceof TagCondition" class="grid grid-cols-3 gap-2">
                <div class="col-span-2">
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_tag_name') }}
                    </label>
                    <div class="relative flex items-center">
                        <span class="absolute left-2 text-zinc-500 text-xs">#</span>
                        <input
                            id="choice-cond-tag-name"
                            type="text"
                            list="choice-tags-datalist"
                            :value="currentCondition.getTagName()"
                            :placeholder="t('details.tag_placeholder')"
                            class="w-full bg-[#18181b] border border-[#3f3f46] rounded pl-5 pr-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                            @input="updateTagCondName(($event.target as HTMLInputElement).value)"
                        />
                    </div>
                </div>
                <div>
                    <label class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold">
                        {{ t('details.condition_tag_mode') }}
                    </label>
                    <select
                        id="choice-cond-tag-mode"
                        :value="currentCondition.isNegated() ? 'not_has' : 'has'"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-1.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                        @change="updateTagCondMode(($event.target as HTMLSelectElement).value)"
                    >
                        <option value="has">{{ t('details.condition_tag_has') }}</option>
                        <option value="not_has">{{ t('details.condition_tag_not_has') }}</option>
                    </select>
                </div>
            </div>

            <!-- Text Condition -->
            <div v-else-if="currentCondition instanceof TextCondition" class="space-y-1">
                <textarea
                    id="details-condition-text"
                    rows="2"
                    :value="currentCondition.getText()"
                    :placeholder="t('details.condition_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded p-2 text-xs text-white focus:outline-none focus:border-blue-500 resize-none"
                    @input="updateTextCond(($event.target as HTMLTextAreaElement).value)"
                ></textarea>
            </div>
        </div>

        <!-- 7. Dice Check Section (#5 - Progressive Disclosure) -->
        <div v-if="diceCheck" class="p-3 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="dice" class="w-3.5 h-3.5 text-purple-400 shrink-0"></app-icon>
                    <span>{{ t('details.dice_check_title') }}</span>
                </span>
                <button
                    id="btn-remove-dice-check"
                    type="button"
                    class="p-1 text-zinc-400 hover:text-red-400 rounded cursor-pointer transition-colors"
                    :title="t('details.remove_dice_check')"
                    :aria-label="t('details.remove_dice_check')"
                    @click="removeDiceCheck"
                >
                    <app-icon name="close" class="w-3 h-3"></app-icon>
                </button>
            </div>
            <p class="text-[11px] text-zinc-400 leading-snug">
                {{ t('details.dice_check_help') }}
            </p>

            <!-- Dice Preset + Formula Mode -->
            <div class="grid grid-cols-2 gap-2">
                <div>
                    <label
                        for="choice-dice-type"
                        class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold"
                    >
                        {{ t('details.dice_type') }}
                    </label>
                    <select
                        id="choice-dice-type"
                        :value="diceCheck.dice"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                        @change="
                            updateDiceCheckPatch({
                                dice: ($event.target as HTMLSelectElement).value,
                            })
                        "
                    >
                        <option
                            v-for="preset in dicePresetOptions"
                            :key="preset.value"
                            :value="preset.value"
                        >
                            {{ preset.label }}
                        </option>
                    </select>
                </div>

                <div>
                    <label
                        for="choice-dice-formula-mode"
                        class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold"
                    >
                        {{ tr('details.dice_formula_mode', 'Formuła testu') }}
                    </label>
                    <select
                        id="choice-dice-formula-mode"
                        :value="effectiveFormulaMode(diceCheck)"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                        @change="
                            onFormulaModeChange(
                                ($event.target as HTMLSelectElement).value as DiceFormulaMode
                            )
                        "
                    >
                        <option value="dice_only">
                            {{ tr('details.dice_formula_dice_only', 'Sama kość') }}
                        </option>
                        <option value="stat_plus_dice">
                            {{ tr('details.dice_formula_stat_plus', 'Cecha + kość') }}
                        </option>
                        <option value="stat_minus_dice">
                            {{ tr('details.dice_formula_stat_minus', 'Cecha - kość') }}
                        </option>
                        <option value="dice_vs_stat">
                            {{ tr('details.dice_formula_vs_stat', 'Kość vs cecha') }}
                        </option>
                    </select>
                </div>
            </div>

            <!-- Stat + Flat Modifier -->
            <div class="grid grid-cols-3 gap-2">
                <div class="col-span-2">
                    <label
                        for="choice-dice-stat"
                        class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold"
                    >
                        {{ t('details.dice_stat') }}
                    </label>
                    <input
                        id="choice-dice-stat"
                        type="text"
                        list="choice-stats-datalist"
                        :value="diceCheck.stat || ''"
                        :placeholder="t('details.dice_stat_placeholder')"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                        @input="
                            updateDiceCheckPatch({
                                stat: ($event.target as HTMLInputElement).value.trim() || undefined,
                            })
                        "
                    />
                </div>
                <div>
                    <label
                        for="choice-dice-modifier"
                        class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold"
                    >
                        {{ tr('details.dice_modifier', 'Modyfikator') }}
                    </label>
                    <input
                        id="choice-dice-modifier"
                        type="number"
                        :value="diceCheck.modifier ?? 0"
                        class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white font-mono text-center focus:outline-none focus:border-purple-500"
                        @input="onDiceModifierInput(($event.target as HTMLInputElement).value)"
                    />
                </div>
            </div>

            <!-- Test Description -->
            <div>
                <label
                    for="choice-dice-desc"
                    class="block text-[10px] text-zinc-400 mb-1 uppercase font-semibold"
                >
                    {{ t('details.dice_desc') }}
                </label>
                <input
                    id="choice-dice-desc"
                    type="text"
                    :value="diceCheck.description || ''"
                    :placeholder="t('details.dice_desc_placeholder')"
                    class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                    @input="
                        updateDiceCheckPatch({
                            description: ($event.target as HTMLInputElement).value,
                        })
                    "
                />
            </div>

            <!-- Branches -->
            <div class="space-y-2 pt-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] text-zinc-400 uppercase font-semibold">
                        {{ t('details.dice_branches_title') }}
                    </span>
                    <button
                        id="btn-add-dice-branch"
                        type="button"
                        class="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer"
                        @click="addDiceBranch"
                    >
                        <app-icon name="plus" class="w-2.5 h-2.5"></app-icon>
                        <span>{{ t('details.add_dice_branch') }}</span>
                    </button>
                </div>

                <div
                    v-if="!diceCheck.branches || diceCheck.branches.length === 0"
                    class="text-[11px] text-zinc-500 italic py-1"
                >
                    {{ t('details.dice_no_branches') }}
                </div>

                <div v-else id="choice-dice-branches-list" class="space-y-2" role="list">
                    <div
                        v-for="(br, bIdx) in diceCheck.branches"
                        :key="br.id || bIdx"
                        class="p-2 rounded bg-[#18181b] border border-[#2e3037] space-y-2"
                        role="listitem"
                    >
                        <!-- Branch Mode Toggle + Live Preview Pill + Delete -->
                        <div class="flex items-center justify-between gap-1.5">
                            <div class="inline-flex rounded p-0.5 bg-[#111113] border border-[#3f3f46]">
                                <button
                                    type="button"
                                    class="px-1.5 py-0.5 text-[10px] font-medium rounded cursor-pointer transition-colors"
                                    :class="
                                        (br.mode || 'range') === 'range'
                                            ? 'bg-purple-600 text-white'
                                            : 'text-zinc-400 hover:text-white'
                                    "
                                    @click="setBranchMode(bIdx, 'range')"
                                >
                                    {{ tr('details.dice_branch_mode_range', 'Przedział') }}
                                </button>
                                <button
                                    type="button"
                                    class="px-1.5 py-0.5 text-[10px] font-medium rounded cursor-pointer transition-colors"
                                    :class="
                                        br.mode === 'comparison'
                                            ? 'bg-purple-600 text-white'
                                            : 'text-zinc-400 hover:text-white'
                                    "
                                    @click="setBranchMode(bIdx, 'comparison')"
                                >
                                    {{ tr('details.dice_branch_mode_comparison', 'Porównanie') }}
                                </button>
                            </div>

                            <button
                                type="button"
                                class="text-zinc-500 hover:text-red-400 p-0.5 cursor-pointer transition-colors shrink-0"
                                :title="t('buttons.delete')"
                                @click="removeDiceBranch(bIdx)"
                            >
                                <app-icon name="trash" class="w-3 h-3"></app-icon>
                            </button>
                        </div>

                        <!-- Live Formula Preview Pill -->
                        <div class="flex items-center">
                            <span
                                class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-950/70 text-purple-200 border border-purple-700/50 truncate max-w-full"
                            >
                                {{ formatBranchFormulaPreview(diceCheck, br) }}
                            </span>
                        </div>

                        <!-- Range Controls -->
                        <div
                            v-if="(br.mode || 'range') === 'range'"
                            class="flex items-center gap-1.5 text-[11px] text-zinc-300 font-mono"
                        >
                            <span>{{ t('details.dice_branch_result_label') }}</span>
                            <input
                                type="number"
                                :value="br.min"
                                :aria-label="t('details.dice_range_from')"
                                class="w-14 bg-[#27272a] border border-[#3f3f46] rounded px-1.5 py-0.5 text-center text-white focus:outline-none focus:border-purple-500"
                                @input="
                                    updateBranch(bIdx, {
                                        min: parseInt(($event.target as HTMLInputElement).value, 10) || 0,
                                    })
                                "
                            />
                            <span>&ndash;</span>
                            <input
                                type="number"
                                :value="br.max"
                                :aria-label="t('details.dice_range_to')"
                                class="w-14 bg-[#27272a] border border-[#3f3f46] rounded px-1.5 py-0.5 text-center text-white focus:outline-none focus:border-purple-500"
                                @input="
                                    updateBranch(bIdx, {
                                        max: parseInt(($event.target as HTMLInputElement).value, 10) || 0,
                                    })
                                "
                            />
                        </div>

                        <!-- Comparison Controls -->
                        <div v-else class="flex items-center gap-1.5">
                            <select
                                :value="br.operator || '>='"
                                class="w-14 bg-[#27272a] border border-[#3f3f46] rounded px-1 py-0.5 text-xs text-white font-mono focus:outline-none focus:border-purple-500 shrink-0"
                                @change="
                                    updateBranch(bIdx, {
                                        operator: ($event.target as HTMLSelectElement)
                                            .value as DiceComparisonOperator,
                                    })
                                "
                            >
                                <option v-for="op in COMPARISON_OPERATORS" :key="op" :value="op">
                                    {{ op }}
                                </option>
                            </select>

                            <input
                                v-if="br.compareToStat !== undefined"
                                type="text"
                                list="choice-stats-datalist"
                                :value="br.compareToStat"
                                :placeholder="t('details.dice_stat_placeholder')"
                                class="flex-1 min-w-0 bg-[#27272a] border border-[#3f3f46] rounded px-2 py-0.5 text-xs text-white focus:outline-none focus:border-purple-500"
                                @input="
                                    updateBranch(bIdx, {
                                        compareToStat: ($event.target as HTMLInputElement).value,
                                    })
                                "
                            />
                            <input
                                v-else
                                type="number"
                                :value="br.threshold ?? 0"
                                class="flex-1 min-w-0 bg-[#27272a] border border-[#3f3f46] rounded px-2 py-0.5 text-xs text-white font-mono focus:outline-none focus:border-purple-500"
                                @input="
                                    updateBranch(bIdx, {
                                        threshold:
                                            parseInt(($event.target as HTMLInputElement).value, 10) ||
                                            0,
                                    })
                                "
                            />

                            <button
                                type="button"
                                class="px-1.5 py-0.5 rounded text-[10px] border cursor-pointer shrink-0 transition-colors"
                                :class="
                                    br.compareToStat !== undefined
                                        ? 'bg-purple-950/70 text-purple-200 border-purple-600/60'
                                        : 'bg-[#27272a] text-zinc-400 border-zinc-600 hover:text-white'
                                "
                                :title="tr('details.dice_compare_to_stat', 'Porównaj z cechą')"
                                @click="
                                    toggleBranchCompareTarget(bIdx, br.compareToStat === undefined)
                                "
                            >
                                {{
                                    br.compareToStat !== undefined
                                        ? t('details.type_stat')
                                        : '#'
                                }}
                            </button>
                        </div>

                        <!-- Branch Label + Target Paragraph -->
                        <div class="grid grid-cols-2 gap-1.5">
                            <input
                                type="text"
                                :value="br.description || ''"
                                :placeholder="t('details.dice_branch_desc')"
                                class="w-full bg-[#27272a] border border-[#3f3f46] rounded px-2 py-1 text-[11px] text-white focus:outline-none focus:border-purple-500"
                                @input="
                                    updateBranch(bIdx, {
                                        description: ($event.target as HTMLInputElement).value,
                                    })
                                "
                            />
                            <select
                                :value="br.targetParagraphId"
                                class="w-full bg-[#27272a] border border-[#3f3f46] rounded px-1.5 py-1 text-[11px] text-white focus:outline-none focus:border-purple-500"
                                @change="
                                    updateBranch(bIdx, {
                                        targetParagraphId: ($event.target as HTMLSelectElement)
                                            .value,
                                    })
                                "
                            >
                                <option value="">{{ t('details.select_target_placeholder') }}</option>
                                <option
                                    v-for="p in projectVm.paragraphs.value"
                                    :key="p.getId()"
                                    :value="p.getId()"
                                >
                                    &sect;{{ p.getDisplayNumber() }} {{ p.getTitle() || p.getId() }}
                                </option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- 8. Costs / Loss Section (#6 - Progressive Disclosure) -->
        <div v-if="showCostsSection || costs.length > 0" class="p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
                    <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide truncate">
                        {{ t('details.costs_title') }}
                    </span>
                    <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                        {{ costs.length }}
                    </span>
                </div>
                <button
                    id="btn-remove-all-costs"
                    type="button"
                    class="text-[10px] text-zinc-400 hover:text-red-400 px-1.5 py-0.5 rounded hover:bg-red-950/40 cursor-pointer transition-colors shrink-0"
                    :title="t('details.remove_costs')"
                    @click="clearAllCosts"
                >
                    {{ t('details.close_all') }}
                </button>
            </div>
            <p class="text-[11px] text-zinc-400 leading-snug">
                {{ t('details.costs_help') }}
            </p>

            <div id="choice-costs-list" class="space-y-1.5" role="list">
                <div
                    v-for="c in costs"
                    :key="c.id || c.name"
                    class="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-red-950/20 border border-red-800/40"
                    role="listitem"
                >
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span
                            class="px-1.5 py-0.2 rounded text-[9px] border font-medium shrink-0"
                            :class="getModifierTypeMeta(c.type).cls"
                        >
                            {{ getModifierTypeMeta(c.type).label }}
                        </span>
                        <span class="text-white font-medium truncate">{{ c.name }}</span>
                        <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-red-950/80 text-red-300 border border-red-700/50 shrink-0">
                            -{{ Math.max(1, Math.abs(Number(c.value) || 1)) }}
                        </span>
                    </div>
                    <button
                        type="button"
                        class="text-zinc-400 hover:text-red-400 px-1 cursor-pointer shrink-0"
                        :title="t('buttons.delete')"
                        @click="removeCost(c.id || c.name)"
                    >
                        ×
                    </button>
                </div>
            </div>

            <!-- Add Cost Inline Form -->
            <div class="p-2 rounded bg-[#18181b] border border-[#2e3037] space-y-1.5">
                <div class="grid grid-cols-3 gap-1.5">
                    <select
                        v-model="newCostType"
                        class="bg-[#202023] border border-[#3f3f46] rounded px-1.5 py-1 text-[11px] text-white focus:outline-none focus:border-red-500"
                    >
                        <option value="item">{{ t('details.modifier_item') }}</option>
                        <option value="parameter">{{ t('details.modifier_param') }}</option>
                        <option value="stat">{{ t('details.type_stat') }}</option>
                    </select>
                    <input
                        v-model="newCostName"
                        type="text"
                        :list="getModifierDatalistId(newCostType)"
                        :placeholder="t('details.modifier_name')"
                        class="col-span-2 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-red-500"
                        @keydown.enter.prevent="addCost"
                    />
                </div>
                <div class="flex items-center gap-1.5">
                    <span class="text-[10px] text-zinc-400 uppercase font-semibold shrink-0">
                        {{ t('details.modifier_value') }}:
                    </span>
                    <input
                        v-model.number="newCostValue"
                        type="number"
                        min="1"
                        class="w-16 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white font-mono text-center focus:outline-none focus:border-red-500"
                        @keydown.enter.prevent="addCost"
                    />
                    <button
                        id="btn-add-choice-cost"
                        type="button"
                        class="ml-auto px-2.5 py-1 rounded bg-red-700/80 hover:bg-red-600 text-xs text-white font-medium cursor-pointer disabled:opacity-40"
                        :disabled="!newCostName.trim()"
                        @click="addCost"
                    >
                        +
                    </button>
                </div>
            </div>
        </div>

        <!-- 9. Rewards / Gain Section (#6 - Progressive Disclosure) -->
        <div v-if="showRewardsSection || rewards.length > 0" class="p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                    <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide truncate">
                        {{ t('details.rewards_title') }}
                    </span>
                    <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                        {{ rewards.length }}
                    </span>
                </div>
                <button
                    id="btn-remove-all-rewards"
                    type="button"
                    class="text-[10px] text-zinc-400 hover:text-red-400 px-1.5 py-0.5 rounded hover:bg-red-950/40 cursor-pointer transition-colors shrink-0"
                    :title="t('details.remove_rewards')"
                    @click="clearAllRewards"
                >
                    {{ t('details.close_all') }}
                </button>
            </div>
            <p class="text-[11px] text-zinc-400 leading-snug">
                {{ t('details.rewards_help') }}
            </p>

            <div id="choice-rewards-list" class="space-y-1.5" role="list">
                <div
                    v-for="r in rewards"
                    :key="r.id || r.name"
                    class="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-emerald-950/20 border border-emerald-800/40"
                    role="listitem"
                >
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span
                            class="px-1.5 py-0.2 rounded text-[9px] border font-medium shrink-0"
                            :class="getModifierTypeMeta(r.type).cls"
                        >
                            {{ getModifierTypeMeta(r.type).label }}
                        </span>
                        <span class="text-white font-medium truncate">{{ r.name }}</span>
                        <span class="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-700/50 shrink-0">
                            +{{ Math.max(1, Math.abs(Number(r.value) || 1)) }}
                        </span>
                    </div>
                    <button
                        type="button"
                        class="text-zinc-400 hover:text-red-400 px-1 cursor-pointer shrink-0"
                        :title="t('buttons.delete')"
                        @click="removeReward(r.id || r.name)"
                    >
                        ×
                    </button>
                </div>
            </div>

            <!-- Add Reward Inline Form -->
            <div class="p-2 rounded bg-[#18181b] border border-[#2e3037] space-y-1.5">
                <div class="grid grid-cols-3 gap-1.5">
                    <select
                        v-model="newRewardType"
                        class="bg-[#202023] border border-[#3f3f46] rounded px-1.5 py-1 text-[11px] text-white focus:outline-none focus:border-emerald-500"
                    >
                        <option value="item">{{ t('details.modifier_item') }}</option>
                        <option value="parameter">{{ t('details.modifier_param') }}</option>
                        <option value="stat">{{ t('details.type_stat') }}</option>
                    </select>
                    <input
                        v-model="newRewardName"
                        type="text"
                        :list="getModifierDatalistId(newRewardType)"
                        :placeholder="t('details.modifier_name')"
                        class="col-span-2 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                        @keydown.enter.prevent="addReward"
                    />
                </div>
                <div class="flex items-center gap-1.5">
                    <span class="text-[10px] text-zinc-400 uppercase font-semibold shrink-0">
                        {{ t('details.modifier_value') }}:
                    </span>
                    <input
                        v-model.number="newRewardValue"
                        type="number"
                        min="1"
                        class="w-16 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white font-mono text-center focus:outline-none focus:border-emerald-500"
                        @keydown.enter.prevent="addReward"
                    />
                    <button
                        id="btn-add-choice-reward"
                        type="button"
                        class="ml-auto px-2.5 py-1 rounded bg-emerald-700/80 hover:bg-emerald-600 text-xs text-white font-medium cursor-pointer disabled:opacity-40"
                        :disabled="!newRewardName.trim()"
                        @click="addReward"
                    >
                        +
                    </button>
                </div>
            </div>
        </div>

        <!-- 10. Quick Actions -->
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
                id="btn-details-delete-choice"
                type="button"
                class="w-full py-1.5 px-3 rounded bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 text-xs text-left text-red-300 flex items-center justify-between cursor-pointer transition-colors"
                @click="deleteChoice"
            >
                <span>{{ t('details.delete_connection') }}</span>
                <app-icon name="trash" class="w-3.5 h-3.5 text-red-400 shrink-0"></app-icon>
            </button>
        </div>
    </div>
</template>
