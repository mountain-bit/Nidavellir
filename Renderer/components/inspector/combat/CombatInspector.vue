<script setup lang="ts">
import { computed, ref } from 'vue'

import type { CombatOpponent, CombatOutcome } from '../../../../Model/Combat'
import { Paragraph } from '../../../../Model/Paragraph'
import { getAvatarById } from '../../../../Services'
import { CombatSyncService, type INpcLike } from '../../../../Services/combat/CombatSyncService'
import { toast } from '../../../../Utils/ui/toast'
import {
    useI18nViewModel,
    useInspectorViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'

interface ITraitItem {
    id: string
    name: string
    kind: 'stat' | 'parameter' | 'skill'
}

const props = defineProps<{
    item?: IHistoryItem
    paragraph?: Paragraph
    inline?: boolean
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const inspectorVm = useInspectorViewModel()

const showAddOpponentForm = ref<boolean>(false)
const selectedNpcId = ref<string>('')
const customOpponentName = ref<string>('')

const showAddOutcomeForm = ref<boolean>(false)
const newOutcomeName = ref<string>('')
const outcomeTargetMode = ref<'existing' | 'new'>('existing')
const selectedOutcomeTargetId = ref<string>('')
const newOutcomeParagraphTitle = ref<string>('')
const newTitleManuallyEdited = ref<boolean>(false)

const paragraph = computed<Paragraph>(() => {
    void projectVm.revision.value
    return props.paragraph ?? (props.item?.parent as Paragraph)
})

const hasCombat = computed<boolean>(() => {
    void projectVm.revision.value
    return Boolean(paragraph.value?.getHasCombat?.())
})

const combat = computed(() => {
    void projectVm.revision.value
    return paragraph.value.getCombat()
})

const combatName = computed<string>(() => {
    void projectVm.revision.value
    return combat.value?.getName?.() || ''
})

const visibleStatIds = computed<string[]>(() => {
    void projectVm.revision.value
    return combat.value?.getVisibleStatIds?.() || []
})

const opponents = computed<CombatOpponent[]>(() => {
    void projectVm.revision.value
    return combat.value?.getCombatOpponents?.() || []
})

const outcomes = computed<CombatOutcome[]>(() => {
    void projectVm.revision.value
    return combat.value?.getOutcomes?.() || []
})

const allNpcs = computed(() => {
    void projectVm.revision.value
    return [...projectVm.characters.value, ...projectVm.templates.value]
})

const availableTraits = computed<ITraitItem[]>(() => {
    void projectVm.revision.value
    const result: ITraitItem[] = []
    const seenIds = new Set<string>()
    const seenNames = new Set<string>()

    const collect = (
        list: Array<{ getId: () => string; getName: () => string }>,
        kind: ITraitItem['kind']
    ): void => {
        for (const item of list) {
            const id = item.getId?.() || ''
            const name = item.getName?.() || ''
            const lower = name.toLowerCase()
            if (id && name && !seenIds.has(id) && !seenNames.has(lower)) {
                seenIds.add(id)
                seenNames.add(lower)
                result.push({ id, name, kind })
            }
        }
    }

    collect(projectVm.stats.value, 'stat')
    collect(projectVm.parameters.value, 'parameter')
    collect(projectVm.skills.value, 'skill')
    return result
})

const availableTargetParagraphs = computed<Paragraph[]>(() => {
    void projectVm.revision.value
    const currentId = paragraph.value?.getId?.()
    return projectVm.paragraphs.value.filter(p => p.getId() !== currentId && !p.getIsStart())
})

const isOpponentFormVisible = computed<boolean>(
    () => showAddOpponentForm.value || opponents.value.length === 0
)

const isOutcomeFormVisible = computed<boolean>(
    () => showAddOutcomeForm.value || outcomes.value.length === 0
)

function syncCombat(rerenderGraph = true): void {
    CombatSyncService.syncParagraphCombatChoices(paragraph.value, workspaceVm.coreVm)
    inspectorVm.syncCombatMarkdown(paragraph.value)
    inspectorVm.notifyMutated(rerenderGraph)
}

function toggleHasCombat(e: Event): void {
    const enabled = (e.target as HTMLInputElement).checked
    paragraph.value.setHasCombat(enabled)
    if (!enabled) {
        CombatSyncService.cleanupCombatChoices(
            paragraph.value,
            combat.value,
            projectVm.paragraphs.value,
            workspaceVm.coreVm
        )
        inspectorVm.syncCombatMarkdown(paragraph.value)
        inspectorVm.notifyMutated(true)
    } else {
        syncCombat(true)
    }
}

function updateCombatName(e: Event): void {
    combat.value.setName((e.target as HTMLInputElement).value)
    syncCombat(true)
}

function toggleVisibleTrait(trait: ITraitItem): void {
    const willBeVisible = !visibleStatIds.value.includes(trait.id)
    combat.value.toggleVisibleStatId(trait.id)

    if (willBeVisible) {
        for (const opp of opponents.value) {
            const curVal = opp.overriddenStats?.[trait.id]
            if (curVal === undefined || curVal === '') {
                const origNpc = allNpcs.value.find(n => n.getId() === opp.npcId)
                const baseVal = CombatSyncService.resolveNpcTraitValue(
                    origNpc as INpcLike | undefined,
                    trait.id,
                    trait
                )
                if (baseVal !== undefined && baseVal !== null && baseVal !== '') {
                    combat.value.updateCombatOpponent(opp.id, {
                        overriddenStats: {
                            ...(opp.overriddenStats || {}),
                            [trait.id]: baseVal,
                        },
                    })
                }
            }
        }
    }

    syncCombat(false)
}

function resolveAvatarSvg(avatarId: string): string {
    return getAvatarById(avatarId || 'warrior')?.svg || ''
}

function resolveTraitName(traitId: string): string {
    return availableTraits.value.find(tr => tr.id === traitId)?.name || traitId
}

function resolveOpponentStatValue(opp: CombatOpponent, traitId: string): string {
    if (opp.overriddenStats && opp.overriddenStats[traitId] !== undefined) {
        return String(opp.overriddenStats[traitId])
    }
    const origNpc = allNpcs.value.find(n => n.getId() === opp.npcId)
    const traitDef = availableTraits.value.find(tr => tr.id === traitId)
    const baseVal = CombatSyncService.resolveNpcTraitValue(
        origNpc as INpcLike | undefined,
        traitId,
        traitDef
    )
    return baseVal !== undefined && baseVal !== null ? String(baseVal) : ''
}

function updateOpponentName(opp: CombatOpponent, nextName: string): void {
    const finalName = nextName.trim() || opp.name
    combat.value.updateCombatOpponent(opp.id, { name: finalName })
    syncCombat(false)
}

function updateOpponentStat(opp: CombatOpponent, traitId: string, rawVal: string): void {
    const val = rawVal.trim()
    const nextOverrides: Record<string, string | number> = { ...(opp.overriddenStats || {}) }
    if (val === '') {
        delete nextOverrides[traitId]
    } else {
        nextOverrides[traitId] = val
    }
    combat.value.updateCombatOpponent(opp.id, { overriddenStats: nextOverrides })
    syncCombat(false)
}

function addOpponent(): void {
    const npc = allNpcs.value.find(c => c.getId() === selectedNpcId.value)
    if (!npc) {
        toast.error(t('combat.select_npc_required'))
        return
    }
    const initialStats: Record<string, string | number> = {}
    for (const trait of availableTraits.value) {
        const val = CombatSyncService.resolveNpcTraitValue(
            npc as INpcLike,
            trait.id,
            trait
        )
        if (val !== undefined && val !== null && val !== '') {
            initialStats[trait.id] = val
        }
    }
    const finalName = customOpponentName.value.trim() || npc.getName()
    combat.value.addCombatOpponent({
        id: `opp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        npcId: npc.getId(),
        name: finalName,
        avatar: npc.getAvatar?.() || 'warrior',
        overriddenStats: initialStats,
    })
    selectedNpcId.value = ''
    customOpponentName.value = ''
    showAddOpponentForm.value = false
    syncCombat(true)
    toast.success(t('combat.opponent_added', { name: finalName }))
}

function cloneOpponent(opp: CombatOpponent): void {
    const copySuffix = t('combat.copy_suffix') || 'kopia'
    combat.value.addCombatOpponent({
        ...opp,
        id: `opp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${opp.name} (${copySuffix})`,
        overriddenStats: { ...(opp.overriddenStats || {}) },
    })
    syncCombat(true)
}

function removeOpponent(oppId: string): void {
    combat.value.removeCombatOpponent(oppId)
    syncCombat(true)
}

function setTargetMode(mode: 'existing' | 'new'): void {
    outcomeTargetMode.value = mode
    if (mode === 'new' && !newOutcomeParagraphTitle.value.trim() && newOutcomeName.value.trim()) {
        newOutcomeParagraphTitle.value = newOutcomeName.value.trim()
    }
}

function onNewOutcomeNameInput(val: string): void {
    newOutcomeName.value = val
    if (outcomeTargetMode.value === 'new' && !newTitleManuallyEdited.value) {
        newOutcomeParagraphTitle.value = val.trim()
    }
}

function resetOutcomeForm(): void {
    newOutcomeName.value = ''
    selectedOutcomeTargetId.value = ''
    newOutcomeParagraphTitle.value = ''
    newTitleManuallyEdited.value = false
    outcomeTargetMode.value = 'existing'
    showAddOutcomeForm.value = false
}

function addOutcome(): void {
    const nameVal = newOutcomeName.value.trim()
    if (!nameVal) {
        toast.error(t('combat.outcome_name_required'))
        return
    }

    if (outcomeTargetMode.value === 'new') {
        const newTitle = newOutcomeParagraphTitle.value.trim() || nameVal
        const newParagraph = new Paragraph(
            `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            newTitle
        )
        const srcPos = paragraph.value.getPosition?.() || { x: 100, y: 100 }
        newParagraph.setPosition({
            x: (srcPos.x || 100) + 260,
            y: (srcPos.y || 100) + outcomes.value.length * 90,
        })
        projectVm.addParagraph(newParagraph)

        const fallbackOutcomeId = `outcome_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
        const choiceId = CombatSyncService.createOutcomeChoice(
            paragraph.value,
            newParagraph,
            fallbackOutcomeId,
            nameVal,
            newParagraph.getId(),
            workspaceVm.coreVm
        )
        combat.value.addOutcome({
            id: choiceId,
            name: nameVal,
            targetParagraphId: newParagraph.getId(),
            description: '',
        })
        syncCombat(true)
        resetOutcomeForm()
        toast.success(
            t('combat.outcome_created_with_paragraph', { title: newTitle, outcome: nameVal })
        )
        return
    }

    const targetId = selectedOutcomeTargetId.value
    const targetP = targetId
        ? projectVm.paragraphs.value.find(p => p.getId() === targetId)
        : undefined
    const fallbackOutcomeId = `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`

    if (targetId && targetP) {
        const choiceId = CombatSyncService.createOutcomeChoice(
            paragraph.value,
            targetP,
            fallbackOutcomeId,
            nameVal,
            targetId,
            workspaceVm.coreVm
        )
        combat.value.addOutcome({
            id: choiceId,
            name: nameVal,
            targetParagraphId: targetId,
            description: '',
        })
        syncCombat(true)
    } else {
        combat.value.addOutcome({
            id: fallbackOutcomeId,
            name: nameVal,
            targetParagraphId: targetId || '',
            description: '',
        })
        inspectorVm.syncCombatMarkdown(paragraph.value)
        inspectorVm.notifyMutated(false)
    }

    resetOutcomeForm()
    toast.success(t('combat.outcome_added', { name: nameVal }))
}

function updateOutcomeName(out: CombatOutcome, val: string): void {
    const finalName = val.trim() || out.name
    out.name = finalName
    combat.value.updateOutcome(out.id, { name: finalName })
    CombatSyncService.updateOutcomeChoiceName(paragraph.value, out.id, finalName)
    syncCombat(true)
}

function updateOutcomeTarget(out: CombatOutcome, targetId: string): void {
    out.targetParagraphId = targetId
    combat.value.updateOutcome(out.id, { targetParagraphId: targetId })
    const existingChoice = paragraph.value.getChoices().find(c => c.getId() === out.id)
    if (existingChoice) {
        existingChoice.setToParagraphId(targetId)
    }
    syncCombat(true)
}

function inspectTargetParagraph(targetId: string): void {
    if (!targetId) return
    const target = projectVm.paragraphs.value.find(p => p.getId() === targetId)
    if (!target) return
    workspaceVm.coreVm.selection.selectElement(target, 'paragraph')
    inspectorVm.expand()
}

function removeOutcome(out: CombatOutcome): void {
    combat.value.removeOutcome(out.id)
    CombatSyncService.removeOutcomeChoice(
        paragraph.value,
        out.id,
        projectVm.paragraphs.value,
        workspaceVm.coreVm
    )
    syncCombat(true)
    toast.info(t('combat.outcome_removed', { name: out.name }))
}
</script>

<template>
    <div
        class="combat-module-container rounded-lg bg-[#18181b] border border-[#2e3037] space-y-3 text-xs text-zinc-200"
        :class="inline ? 'p-2.5' : 'p-3'"
    >
        <!-- Standalone Header (omitted when rendered inline under ParagraphAssociationsSection toggle) -->
        <div v-if="!inline" class="flex items-center justify-between">
            <span class="text-[10px] uppercase tracking-wider text-rose-300 font-semibold flex items-center gap-1.5">
                <app-icon name="swords" class="w-3.5 h-3.5 text-rose-400"></app-icon>
                <span>{{ t('combat.title') }}</span>
            </span>
            <label class="flex items-center gap-1.5 text-[11px] cursor-pointer">
                <input
                    type="checkbox"
                    :checked="hasCombat"
                    class="rounded accent-rose-500"
                    @change="toggleHasCombat"
                />
                <span>{{ hasCombat ? t('combat.badge') : t('combat.badge_off') }}</span>
            </label>
        </div>

        <div v-if="hasCombat" class="space-y-3">
            <!-- Encounter Title -->
            <div>
                <label class="block text-[10px] uppercase font-semibold text-zinc-400 mb-1">
                    {{ t('combat.details_title') }}
                </label>
                <input
                    type="text"
                    :value="combatName"
                    :placeholder="t('combat.title')"
                    class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-rose-500"
                    @input="updateCombatName"
                />
            </div>

            <!-- Visible Combat Traits Chips -->
            <div class="bg-[#141417] border border-[#2e3037] rounded-lg p-2 space-y-1.5">
                <div class="flex items-center justify-between">
                    <span class="text-[10px] font-bold text-amber-300/90 uppercase tracking-wide flex items-center gap-1.5">
                        <app-icon name="stat" class="w-3 h-3 shrink-0"></app-icon>
                        <span>{{ t('combat.visible_stats_title') }}</span>
                    </span>
                    <span class="text-[10px] text-zinc-400 font-mono">
                        {{ visibleStatIds.length }} / {{ availableTraits.length }}
                    </span>
                </div>
                <p class="text-[10px] text-zinc-400 leading-snug">
                    {{ t('combat.visible_stats_desc') }}
                </p>
                <div
                    v-if="availableTraits.length === 0"
                    class="text-[11px] text-zinc-500 italic p-1.5 bg-zinc-900/50 rounded border border-zinc-800"
                >
                    {{ t('combat.no_stats_available') }}
                </div>
                <div v-else id="combat-traits-chips-list" class="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                        v-for="trait in availableTraits"
                        :key="trait.id"
                        type="button"
                        :data-trait-id="trait.id"
                        :aria-pressed="visibleStatIds.includes(trait.id)"
                        class="combat-trait-chip px-2 py-0.5 rounded text-[11px] font-medium border transition-colors flex items-center gap-1.5 cursor-pointer"
                        :class="
                            visibleStatIds.includes(trait.id)
                                ? 'bg-amber-950/70 text-amber-200 border-amber-600/70 shadow-sm'
                                : 'bg-[#27272a] text-zinc-400 border-zinc-700/60 hover:border-zinc-500 hover:text-zinc-200'
                        "
                        @click="toggleVisibleTrait(trait)"
                    >
                        <span
                            class="w-2.5 h-2.5 rounded-full flex items-center justify-center text-[8px]"
                            :class="
                                visibleStatIds.includes(trait.id)
                                    ? 'bg-amber-500 text-black font-bold'
                                    : 'bg-zinc-700 text-transparent'
                            "
                        >
                            <app-icon name="check" class="w-2 h-2"></app-icon>
                        </span>
                        <span>{{ trait.name }}</span>
                    </button>
                </div>
            </div>

            <!-- Opponents Section -->
            <div class="bg-[#141417] border border-[#2e3037] rounded-lg p-2 space-y-2">
                <div class="flex items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <app-icon name="character" class="w-3.5 h-3.5 text-amber-400 shrink-0"></app-icon>
                        <span class="text-[11px] font-bold text-zinc-200 uppercase tracking-wide truncate">
                            {{ t('combat.opponents_title') }}
                        </span>
                        <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                            {{ opponents.length }}
                        </span>
                    </div>
                    <button
                        id="btn-toggle-add-opponent"
                        type="button"
                        class="px-2 py-0.5 bg-amber-600 hover:bg-amber-500 rounded text-[11px] text-white font-medium cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                        @click="showAddOpponentForm = true"
                    >
                        <app-icon name="plus" class="w-3 h-3"></app-icon>
                        <span>{{ t('combat.add_opponent') }}</span>
                    </button>
                </div>

                <!-- Add Opponent Form -->
                <div
                    v-if="isOpponentFormVisible"
                    id="combat-add-opponent-form"
                    class="bg-[#202124] border border-[#3f3f46] rounded p-2 space-y-1.5"
                >
                    <div class="flex gap-1">
                        <select
                            id="combat-add-opponent-select"
                            v-model="selectedNpcId"
                            class="flex-1 min-w-0 bg-[#27272a] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                        >
                            <option value="">{{ t('combat.select_npc_placeholder') }}</option>
                            <option
                                v-for="npc in allNpcs"
                                :key="npc.getId()"
                                :value="npc.getId()"
                            >
                                {{ npc.getName() }}
                            </option>
                        </select>
                        <button
                            id="btn-submit-add-opponent"
                            type="button"
                            class="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-xs text-white font-semibold cursor-pointer shrink-0"
                            :title="t('combat.add_opponent')"
                            @click="addOpponent"
                        >
                            +
                        </button>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <input
                            id="combat-add-opponent-name"
                            v-model="customOpponentName"
                            type="text"
                            :placeholder="t('combat.opponent_name_placeholder')"
                            class="flex-1 min-w-0 bg-[#27272a] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                            @keydown.enter.prevent="addOpponent"
                        />
                        <button
                            v-if="opponents.length > 0"
                            id="btn-cancel-add-opponent"
                            type="button"
                            class="px-2 py-1 rounded bg-[#27272a] hover:bg-[#323238] text-[11px] text-zinc-300 cursor-pointer shrink-0"
                            @click="showAddOpponentForm = false"
                        >
                            {{ t('buttons.cancel') }}
                        </button>
                    </div>
                </div>

                <!-- Opponents List -->
                <div
                    v-if="opponents.length === 0"
                    class="text-[11px] text-zinc-500 italic p-2 bg-zinc-900/40 rounded border border-zinc-800 text-center"
                >
                    {{ t('combat.no_opponents') }}
                </div>
                <div v-else id="combat-opponents-list" class="space-y-1.5">
                    <div
                        v-for="opp in opponents"
                        :key="opp.id"
                        :data-opponent-id="opp.id"
                        class="p-2 bg-[#202124] border border-[#2e3037] hover:border-amber-500/40 rounded space-y-2 transition-colors"
                    >
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0 flex-1">
                                <!-- eslint-disable-next-line vue/no-v-html -->
                                <div
                                    class="w-6 h-6 rounded bg-zinc-800 p-0.5 border border-zinc-700/60 shrink-0 flex items-center justify-center text-amber-400"
                                    v-html="resolveAvatarSvg(opp.avatar)"
                                ></div>
                                <span class="sr-only">{{ opp.name }}</span>
                                <input
                                    type="text"
                                    :value="opp.name"
                                    :title="t('combat.edit_opponent_name')"
                                    class="opp-name-input bg-[#27272a] hover:bg-[#2d2e33] focus:bg-[#27272a] border border-transparent focus:border-amber-500 rounded px-1.5 py-0.5 text-xs text-white font-medium w-full min-w-0 focus:outline-none"
                                    @change="
                                        updateOpponentName(
                                            opp,
                                            ($event.target as HTMLInputElement).value
                                        )
                                    "
                                />
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    class="btn-clone-opp p-1 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded cursor-pointer transition-colors"
                                    :title="t('combat.duplicate_opponent')"
                                    @click="cloneOpponent(opp)"
                                >
                                    <app-icon name="copy" class="w-3 h-3"></app-icon>
                                </button>
                                <button
                                    type="button"
                                    class="btn-remove-opp p-1 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 rounded cursor-pointer transition-colors"
                                    :title="t('combat.remove_opponent')"
                                    @click="removeOpponent(opp.id)"
                                >
                                    <app-icon name="trash" class="w-3 h-3"></app-icon>
                                </button>
                            </div>
                        </div>

                        <!-- Stat Overrides Grid -->
                        <div
                            v-if="visibleStatIds.length > 0"
                            class="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#2e3037]"
                        >
                            <div
                                v-for="traitId in visibleStatIds"
                                :key="traitId"
                                class="flex items-center justify-between gap-1 bg-[#1a1b1e] border border-zinc-700/50 rounded px-1.5 py-0.5"
                            >
                                <span
                                    class="text-[10px] text-zinc-400 truncate font-medium"
                                    :title="resolveTraitName(traitId)"
                                >
                                    {{ resolveTraitName(traitId) }}:
                                </span>
                                <input
                                    type="text"
                                    :value="resolveOpponentStatValue(opp, traitId)"
                                    class="opp-stat-input w-14 bg-[#27272a] border border-zinc-600 rounded px-1 py-0.2 text-[11px] text-right text-amber-200 focus:outline-none focus:border-amber-500 font-mono"
                                    @change="
                                        updateOpponentStat(
                                            opp,
                                            traitId,
                                            ($event.target as HTMLInputElement).value
                                        )
                                    "
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Outcomes Section -->
            <div class="bg-[#141417] border border-[#2e3037] rounded-lg p-2 space-y-2">
                <div class="flex items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <app-icon name="choice" class="w-3.5 h-3.5 text-teal-400 shrink-0"></app-icon>
                        <span class="text-[11px] font-bold text-zinc-200 uppercase tracking-wide truncate">
                            {{ t('combat.outcomes_title') }}
                        </span>
                        <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                            {{ outcomes.length }}
                        </span>
                    </div>
                    <button
                        id="btn-toggle-add-outcome"
                        type="button"
                        class="px-2 py-0.5 bg-blue-600 hover:bg-blue-500 rounded text-[11px] text-white font-medium cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                        @click="showAddOutcomeForm = true"
                    >
                        <app-icon name="plus" class="w-3 h-3"></app-icon>
                        <span>{{ t('combat.add_outcome') }}</span>
                    </button>
                </div>

                <!-- Add Outcome Form -->
                <div
                    v-if="isOutcomeFormVisible"
                    id="combat-add-outcome-form"
                    class="bg-[#202124] border border-[#3f3f46] rounded p-2 space-y-2"
                >
                    <div class="flex gap-1">
                        <input
                            id="combat-add-outcome-name"
                            :value="newOutcomeName"
                            type="text"
                            :placeholder="t('combat.outcome_name_placeholder')"
                            class="flex-1 min-w-0 bg-[#27272a] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                            @input="onNewOutcomeNameInput(($event.target as HTMLInputElement).value)"
                            @keydown.enter.prevent="addOutcome"
                        />
                        <button
                            id="btn-submit-add-outcome"
                            type="button"
                            class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold cursor-pointer shrink-0"
                            :title="t('combat.add_outcome')"
                            @click="addOutcome"
                        >
                            +
                        </button>
                    </div>

                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] uppercase font-semibold text-zinc-400">
                                {{ t('combat.target_paragraph') }}
                            </span>
                            <div class="inline-flex rounded p-0.5 bg-[#18181b] border border-[#3f3f46]">
                                <button
                                    id="btn-outcome-target-mode-existing"
                                    type="button"
                                    class="px-2 py-0.5 text-[10px] font-medium rounded transition-colors cursor-pointer"
                                    :class="
                                        outcomeTargetMode === 'existing'
                                            ? 'bg-blue-600 text-white'
                                            : 'text-zinc-400 hover:text-white'
                                    "
                                    @click="setTargetMode('existing')"
                                >
                                    {{ t('combat.target_mode_existing') }}
                                </button>
                                <button
                                    id="btn-outcome-target-mode-new"
                                    type="button"
                                    class="px-2 py-0.5 text-[10px] font-medium rounded transition-colors cursor-pointer"
                                    :class="
                                        outcomeTargetMode === 'new'
                                            ? 'bg-blue-600 text-white'
                                            : 'text-zinc-400 hover:text-white'
                                    "
                                    @click="setTargetMode('new')"
                                >
                                    {{ t('combat.target_mode_new') }}
                                </button>
                            </div>
                        </div>

                        <div v-if="outcomeTargetMode === 'existing'">
                            <select
                                id="combat-add-outcome-target"
                                v-model="selectedOutcomeTargetId"
                                class="w-full bg-[#27272a] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                            >
                                <option value="">{{ t('combat.select_target_placeholder') }}</option>
                                <option
                                    v-for="p in availableTargetParagraphs"
                                    :key="p.getId()"
                                    :value="p.getId()"
                                >
                                    &sect;{{ p.getDisplayNumber() }} {{ p.getTitle() || p.getId() }}
                                </option>
                            </select>
                        </div>

                        <div v-else class="space-y-1">
                            <input
                                id="combat-add-outcome-new-title"
                                v-model="newOutcomeParagraphTitle"
                                type="text"
                                :placeholder="t('combat.new_paragraph_title_placeholder')"
                                class="w-full bg-[#27272a] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                                @input="newTitleManuallyEdited = true"
                                @keydown.enter.prevent="addOutcome"
                            />
                            <p class="text-[10px] text-zinc-400 leading-tight">
                                {{ t('combat.new_paragraph_hint') }}
                            </p>
                        </div>
                    </div>

                    <div v-if="outcomes.length > 0" class="flex justify-end">
                        <button
                            id="btn-cancel-add-outcome"
                            type="button"
                            class="px-2 py-0.5 rounded bg-[#27272a] hover:bg-[#323238] text-[11px] text-zinc-300 cursor-pointer"
                            @click="resetOutcomeForm"
                        >
                            {{ t('buttons.cancel') }}
                        </button>
                    </div>
                </div>

                <!-- Outcomes List -->
                <div
                    v-if="outcomes.length === 0"
                    class="text-[11px] text-zinc-500 italic p-2 bg-zinc-900/40 rounded border border-zinc-800 text-center"
                >
                    {{ t('combat.no_outcomes') }}
                </div>
                <div v-else id="combat-outcomes-list" class="space-y-1.5">
                    <div
                        v-for="out in outcomes"
                        :key="out.id"
                        :data-outcome-id="out.id"
                        class="p-1.5 rounded bg-[#202124] border border-[#2e3037] hover:border-blue-500/40 space-y-1.5 transition-colors"
                    >
                        <div class="flex items-center justify-between gap-1.5">
                            <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                <app-icon name="choice" class="w-3 h-3 text-teal-400 shrink-0"></app-icon>
                                <input
                                    type="text"
                                    :value="out.name"
                                    :title="t('combat.edit_outcome_name')"
                                    class="outcome-name-input flex-1 min-w-0 bg-[#27272a] border border-transparent focus:border-blue-500 rounded px-1.5 py-0.5 text-xs text-white font-medium focus:outline-none"
                                    @change="
                                        updateOutcomeName(
                                            out,
                                            ($event.target as HTMLInputElement).value
                                        )
                                    "
                                />
                            </div>
                            <button
                                type="button"
                                class="btn-remove-outcome p-1 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 rounded cursor-pointer shrink-0 transition-colors"
                                :title="t('combat.remove_outcome')"
                                @click="removeOutcome(out)"
                            >
                                <app-icon name="trash" class="w-3 h-3"></app-icon>
                            </button>
                        </div>

                        <div class="flex items-center gap-1">
                            <select
                                :value="out.targetParagraphId"
                                class="flex-1 min-w-0 bg-[#18181b] border border-[#3f3f46] rounded px-1.5 py-0.5 text-[11px] text-zinc-200 focus:outline-none focus:border-blue-500"
                                @change="
                                    updateOutcomeTarget(
                                        out,
                                        ($event.target as HTMLSelectElement).value
                                    )
                                "
                            >
                                <option value="">{{ t('combat.select_target_placeholder') }}</option>
                                <option
                                    v-for="p in availableTargetParagraphs"
                                    :key="p.getId()"
                                    :value="p.getId()"
                                >
                                    &sect;{{ p.getDisplayNumber() }} {{ p.getTitle() || p.getId() }}
                                </option>
                            </select>
                            <button
                                v-if="out.targetParagraphId"
                                type="button"
                                class="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-blue-400 border border-zinc-700 cursor-pointer shrink-0"
                                :title="t('details.open_node_details')"
                                @click="inspectTargetParagraph(out.targetParagraphId)"
                            >
                                <app-icon name="arrow-right" class="w-3 h-3"></app-icon>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
