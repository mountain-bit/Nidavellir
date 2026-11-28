<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import type { Choice, IChoiceDiceCheck } from '../../../Model/Choice'
import type { Paragraph } from '../../../Model/Paragraph'
import type { Scene } from '../../../Model/Scene'
import { getAvatarById } from '../../../Services/character/NpcAvatarsCatalog'
import { CombatSyncService, type TraitDefinition } from '../../../Services/combat/CombatSyncService'
import { ParagraphNumberingService } from '../../../Services/graph/ParagraphNumberingService'
import {
    type IPlaytestHistoryEntry,
    PlaytestEngine,
} from '../../../Services/playtest/PlaytestEngineService'
import { formatMarkdown } from '../../../Services/playtest/playtestMarkdown'
import { toast } from '../../../Utils/ui/toast'
import {
    useGraphBridgeViewModel,
    useI18nViewModel,
    useModalCoordinator,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const graphBridge = useGraphBridgeViewModel()

const engine = shallowRef<PlaytestEngine | null>(null)
const currentParagraph = shallowRef<Paragraph | null>(null)
const engineVersion = ref<number>(0)

// Teleportation & Search drawer state
const isTeleportOpen = ref<boolean>(false)
const teleportSceneId = ref<string>('')
const teleportLocationId = ref<string>('')
const teleportSearchQuery = ref<string>('')
const selectedTeleportParagraphId = ref<string>('')
const teleportSearchInputRef = ref<HTMLInputElement | null>(null)
const bodyScrollRef = ref<HTMLElement | null>(null)

function syncFromEngine(): void {
    currentParagraph.value = engine.value?.getCurrentParagraph() ?? null
    engineVersion.value += 1
    nextTick(() => {
        if (bodyScrollRef.value) {
            bodyScrollRef.value.scrollTop = 0
        }
    })
}

function startPlaytest(explicitStartId?: string): void {
    const startId =
        explicitStartId !== undefined
            ? explicitStartId
            : modalCoordinator.playtestModalOptions.value.startParagraphId
    const inst = new PlaytestEngine(
        projectVm.paragraphs.value,
        projectVm.playerCharacter.value,
        {
            scenes: projectVm.scenes.value,
            startParagraphId: startId || undefined,
            autoStart: true,
            ensureNumbers: true,
        }
    )
    engine.value = inst
    isTeleportOpen.value = false
    syncFromEngine()
}

function restartPlaytest(): void {
    if (!engine.value) {
        startPlaytest('')
    } else {
        engine.value.restart()
        isTeleportOpen.value = false
        syncFromEngine()
    }
    toast.info('Zrestartowano rozgrywkę od początku.', 'Playtest')
}

watch(
    () => modalCoordinator.isPlaytestModalOpen.value,
    open => {
        if (open) {
            startPlaytest()
        } else {
            isTeleportOpen.value = false
        }
    }
)

// Derived navigation & display state
const canStepBack = computed<boolean>(() => {
    void engineVersion.value
    return Boolean(engine.value?.canStepBack())
})

const stepCount = computed<number>(() => {
    void engineVersion.value
    return engine.value?.getStepCount() ?? 0
})

const visitedCount = computed<number>(() => {
    void engineVersion.value
    return engine.value?.getVisitedCount() ?? 0
})

const historyTrail = computed<IPlaytestHistoryEntry[]>(() => {
    void engineVersion.value
    return engine.value?.getHistoryTrail() ?? []
})

const currentHistoryIndex = computed<number>(() => {
    void engineVersion.value
    return engine.value?.currentIndex ?? -1
})

const currentScene = computed<Scene | null>(() => {
    void engineVersion.value
    return engine.value?.getCurrentScene() ?? null
})

const currentParagraphNumber = computed<number>(() => {
    if (!currentParagraph.value) return 1
    return ParagraphNumberingService.getDisplayNumber(currentParagraph.value)
})

const currentParagraphTitle = computed<string>(() => {
    if (!currentParagraph.value) return ''
    return (
        currentParagraph.value.getTitle() ||
        `${t('details.type_paragraph')} ${currentParagraphNumber.value}`
    )
})

// Metadata pills for current paragraph
const currentLocations = computed(() => currentParagraph.value?.getLocations() ?? [])
const currentCharacters = computed(() => currentParagraph.value?.getCharacters() ?? [])
const currentTags = computed(() => currentParagraph.value?.getTags() ?? [])
const isCurrentStart = computed<boolean>(() => Boolean(currentParagraph.value?.getIsStart()))
const isCurrentEnd = computed<boolean>(() => Boolean(currentParagraph.value?.getIsEnd()))
const hasCurrentCombat = computed<boolean>(() => Boolean(currentParagraph.value?.getHasCombat()))

// Narrative Markdown rendering (filesCache + transclusions + combat strip)
const renderedHtml = computed<string>(() => {
    void engineVersion.value
    const p = currentParagraph.value
    if (!p) {
        return `<p class="text-zinc-500">${t('playtest.no_paragraphs')}</p>`
    }
    const desc = p.getContent()
    const filePath = desc.getFilePath()
    const rawMd =
        (filePath && workspaceVm.filesCache[filePath]) ||
        desc.getText() ||
        desc.getSummary() ||
        ''

    if (!rawMd.trim()) {
        return '<p class="italic text-zinc-500">Brak zapisanego tekstu w tym paragrafie. Możesz uzupełnić treść w edytorze Markdown.</p>'
    }

    return formatMarkdown(rawMd, {
        projectData: {
            items: projectVm.items.value,
            characters: projectVm.characters.value,
            locations: projectVm.locations.value,
            playerCharacter: projectVm.playerCharacter.value,
        },
        filesCache: workspaceVm.filesCache,
    })
})

// Inline combat card data
interface IPlaytestCombatOpponentView {
    id: string
    name: string
    avatarSvg: string
    stats: { label: string; value: string }[]
}

const combatOpponentsView = computed<IPlaytestCombatOpponentView[]>(() => {
    const p = currentParagraph.value
    if (!p || !p.getHasCombat()) return []

    const combat = p.getCombat()
    const opponents = combat.getCombatOpponents()
    const visibleStatIds = combat.getVisibleStatIds()
    const allNpcs = [...projectVm.characters.value, ...projectVm.templates.value]
    const allTraits: TraitDefinition[] = [
        ...projectVm.stats.value.map(s => ({ id: s.getId(), name: s.getName() })),
        ...projectVm.parameters.value.map(param => ({ id: param.getId(), name: param.getName() })),
    ]

    return opponents.map(opp => {
        const avatarObj = getAvatarById(opp.avatar || 'warrior')
        const originalNpc = allNpcs.find(n => n.getId() === opp.npcId) || null

        const stats = visibleStatIds.map(traitId => {
            const traitDef = allTraits.find(tr => tr.id === traitId || tr.name === traitId)
            let label = traitDef?.name || ''

            if (!label && originalNpc) {
                const npcEntries = [...originalNpc.getStats(), ...originalNpc.getParameters()]
                const found = npcEntries.find(
                    entry => entry.getId() === traitId || entry.getName() === traitId
                )
                if (found) label = found.getName()
            }
            if (!label) label = traitId

            let val: string | number = ''
            if (opp.overriddenStats) {
                if (
                    opp.overriddenStats[traitId] !== undefined &&
                    opp.overriddenStats[traitId] !== ''
                ) {
                    val = opp.overriddenStats[traitId]
                } else if (
                    traitDef?.id &&
                    opp.overriddenStats[traitDef.id] !== undefined &&
                    opp.overriddenStats[traitDef.id] !== ''
                ) {
                    val = opp.overriddenStats[traitDef.id]
                } else if (
                    traitDef?.name &&
                    opp.overriddenStats[traitDef.name] !== undefined &&
                    opp.overriddenStats[traitDef.name] !== ''
                ) {
                    val = opp.overriddenStats[traitDef.name]
                }
            }

            if ((val === '' || val === undefined) && originalNpc) {
                val = CombatSyncService.resolveNpcTraitValue(originalNpc, traitId, traitDef)
            }

            return {
                label,
                value: val !== '' && val !== undefined && val !== null ? String(val) : '-',
            }
        })

        return {
            id: opp.id || opp.npcId || opp.name,
            name: opp.name || t('combat.default_opponent_name'),
            avatarSvg: avatarObj.svg,
            stats,
        }
    })
})

// Choices presentation helpers
const choices = computed<Choice[]>(() => currentParagraph.value?.getChoices() ?? [])

const isEndOrDeadEnd = computed<boolean>(
    () => Boolean(currentParagraph.value) && (isCurrentEnd.value || choices.value.length === 0)
)

function getChoiceTargetLabel(choice: Choice): string {
    const targetId = choice.getToParagraphId()
    const targetP = targetId ? engine.value?.findParagraph(targetId) : null
    if (!targetP) {
        return targetId ? `Paragraf ${targetId}` : '?'
    }
    const num = ParagraphNumberingService.getDisplayNumber(targetP)
    const title = targetP.getTitle() || `Paragraf ${num}`
    return `§ ${num}: ${title}`
}

function isChoiceCombatOutcome(choice: Choice): boolean {
    if (!hasCurrentCombat.value || !currentParagraph.value) return false
    if (choice.getIsCombatOutcome()) return true
    const outcomes = currentParagraph.value.getCombat().getOutcomes()
    const chId = choice.getId()
    const chName = choice.getName()
    return outcomes.some(o => (chId && o.id === chId) || (chName && o.name === chName))
}

function formatDiceFormulaSummary(dc: IChoiceDiceCheck): string {
    const dice = dc.dice || '1k6'
    const stat = dc.stat?.trim()
    const mod = typeof dc.modifier === 'number' && dc.modifier !== 0 ? dc.modifier : 0
    const modStr = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : ''
    const mode = dc.formulaMode || (stat ? 'stat_plus_dice' : 'dice_only')

    if (mode === 'stat_plus_dice' && stat) return `${stat} + ${dice}${modStr}`
    if (mode === 'stat_minus_dice' && stat) return `${stat} - ${dice}${modStr}`
    if (mode === 'dice_vs_stat' && stat) return `${dice}${modStr} vs ${stat}`
    return `${dice}${modStr}`
}

// Choice execution with dice check + costs/rewards feedback
function selectChoice(choice: Choice): void {
    if (!engine.value) return
    const result = engine.value.choose(choice)

    if (result.diceResult) {
        const dr = result.diceResult
        const branchDesc = dr.matchedBranch?.description ? ` [${dr.matchedBranch.description}]` : ''
        toast.info(
            `${t('details.dice_result')}: ${dr.formulaText} → ${dr.roll} = ${dr.total}${branchDesc}`,
            t('details.dice_check_title')
        )
    }

    if (result.appliedCosts.length > 0) {
        toast.warning(
            `Utracono: ${result.appliedCosts.map(c => `${c.value || 1} ${c.name}`).join(', ')}`,
            t('details.exit_badge_cost')
        )
    }

    if (result.appliedRewards.length > 0) {
        toast.success(
            `Zyskano: ${result.appliedRewards.map(r => `${r.value || 1} ${r.name}`).join(', ')}`,
            t('details.exit_badge_reward')
        )
    }

    if (result.error === 'NO_TARGET') {
        toast.warning('Ten wybór nie ma przypisanego węzła docelowego.', 'Playtest')
        return
    }
    if (result.error === 'TARGET_NOT_FOUND') {
        toast.error(
            `Nie znaleziono paragrafu o ID: ${result.targetParagraphId}`,
            t('toast.error_title')
        )
        return
    }

    syncFromEngine()
}

function goBack(): void {
    if (!engine.value || !engine.value.canStepBack()) return
    engine.value.stepBack()
    syncFromEngine()
}

function rewindToStep(idx: number): void {
    if (!engine.value) return
    if (engine.value.stepToIndex(idx)) {
        syncFromEngine()
    }
}

// Click delegation for inline paragraph jumps in narrative body
function handleNarrativeClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null
    const btn = target?.closest<HTMLElement>('[data-playtest-jump-id], .btn-playtest-inline-link')
    if (!btn || !engine.value) return

    const jumpId = btn.dataset.playtestJumpId || btn.dataset.targetId
    if (!jumpId) return

    const nextP = engine.value.goTo(jumpId, 'Odnośnik w narracji')
    if (nextP) {
        syncFromEngine()
    } else {
        toast.error(`Nie znaleziono paragrafu o ID: ${jumpId}`, t('toast.error_title'))
    }
}

// Show current node in editor / story graph
function showCurrentInEditor(): void {
    const p = currentParagraph.value
    if (!p) return
    const pId = p.getId()
    const pTitle = currentParagraphTitle.value
    const scene = currentScene.value

    modalCoordinator.closePlaytest()
    workspaceVm.setMainViewMode('graph')
    workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
    workspaceVm.selectEntity({
        id: pId,
        name: pTitle,
        type: 'paragraph',
        entity: p,
        parent: scene || undefined,
    })
    graphBridge.focusElement(pId, true)
    toast.info(`Wybrano paragraf „${pTitle}” w edytorze.`, t('graph.title'))
}

// Teleportation & Search filtering
const scenesList = computed<Scene[]>(() => projectVm.scenes.value)
const locationsList = computed(() => projectVm.locations.value)

interface ITeleportCandidate {
    paragraph: Paragraph
    id: string
    number: number
    title: string
    sceneName: string
    locationNames: string[]
    isStart: boolean
    isEnd: boolean
}

const filteredTeleportCandidates = computed<ITeleportCandidate[]>(() => {
    void engineVersion.value
    let list: Paragraph[] = projectVm.paragraphs.value

    if (teleportSceneId.value) {
        const scene = scenesList.value.find(s => s.getId() === teleportSceneId.value)
        if (scene) {
            const ids = new Set(scene.getParagraphs().map(p => p.getId()))
            list = list.filter(p => ids.has(p.getId()))
        }
    }

    if (teleportLocationId.value) {
        list = list.filter(p =>
            p.getLocations().some(loc => loc.getId() === teleportLocationId.value)
        )
    }

    const query = teleportSearchQuery.value.trim().toLowerCase()

    const mapped: ITeleportCandidate[] = list.map(p => {
        const id = p.getId()
        const num = ParagraphNumberingService.getDisplayNumber(p)
        const title = p.getTitle() || `Paragraf ${num}`
        const scene = engine.value?.findSceneForParagraph(id)
        const sceneName = scene ? scene.getName() : ''
        const locationNames = p.getLocations().map(l => l.getName()).filter(Boolean)
        return {
            paragraph: p,
            id,
            number: num,
            title,
            sceneName,
            locationNames,
            isStart: p.getIsStart(),
            isEnd: p.getIsEnd(),
        }
    })

    if (!query) return mapped

    return mapped.filter(item => {
        const numStr = String(item.number)
        return (
            numStr.includes(query) ||
            item.title.toLowerCase().includes(query) ||
            item.sceneName.toLowerCase().includes(query) ||
            item.locationNames.some(ln => ln.toLowerCase().includes(query))
        )
    })
})

watch(
    filteredTeleportCandidates,
    candidates => {
        if (candidates.length === 0) {
            selectedTeleportParagraphId.value = ''
            return
        }
        if (!candidates.some(c => c.id === selectedTeleportParagraphId.value)) {
            selectedTeleportParagraphId.value = candidates[0].id
        }
    },
    { immediate: true }
)

function toggleTeleportPanel(): void {
    isTeleportOpen.value = !isTeleportOpen.value
    if (isTeleportOpen.value) {
        teleportSceneId.value = currentScene.value?.getId() || ''
        teleportLocationId.value = ''
        teleportSearchQuery.value = ''
        if (filteredTeleportCandidates.value.length > 0) {
            selectedTeleportParagraphId.value = filteredTeleportCandidates.value[0].id
        }
        nextTick(() => {
            teleportSearchInputRef.value?.focus()
        })
    }
}

function executeTeleport(explicitParagraphId?: string): void {
    if (!engine.value) return
    const targetParagraphId = explicitParagraphId || selectedTeleportParagraphId.value
    const targetSceneId = teleportSceneId.value

    if (!targetParagraphId && !targetSceneId) {
        toast.warning('Wybierz scenę lub paragraf docelowy.', 'Teleportacja')
        return
    }

    const targetP = engine.value.teleportTo(targetSceneId || undefined, targetParagraphId || undefined)
    if (targetP) {
        isTeleportOpen.value = false
        syncFromEngine()
        toast.success('Przeteleportowano do wybranego węzła!', 'Teleportacja')
    } else {
        toast.error('Nie znaleziono węzła docelowego.', 'Teleportacja')
    }
}

// Keyboard shortcuts: 1-9, Backspace/Alt+ArrowLeft, T, R, Escape
function handleKeydown(e: KeyboardEvent): void {
    if (!modalCoordinator.isPlaytestModalOpen.value || !engine.value) return

    const targetEl = e.target as HTMLElement | null
    const tagName = targetEl?.tagName?.toLowerCase()
    const isTypingInControl =
        tagName === 'input' || tagName === 'textarea' || tagName === 'select'

    if (isTypingInControl) {
        if (e.key === 'Escape' && isTeleportOpen.value) {
            isTeleportOpen.value = false
            e.preventDefault()
        }
        return
    }

    if (e.key === 'Escape') {
        e.preventDefault()
        if (isTeleportOpen.value) {
            isTeleportOpen.value = false
        } else {
            modalCoordinator.closePlaytest()
        }
        return
    }

    if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowLeft')) {
        if (canStepBack.value) {
            e.preventDefault()
            goBack()
        }
        return
    }

    if (e.key === 't' || e.key === 'T') {
        e.preventDefault()
        toggleTeleportPanel()
        return
    }

    if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        restartPlaytest()
        return
    }

    const num = parseInt(e.key, 10)
    if (!Number.isNaN(num) && num >= 1 && num <= 9 && !isEndOrDeadEnd.value) {
        const ch = choices.value[num - 1]
        if (ch) {
            e.preventDefault()
            selectChoice(ch)
        }
    }
}

onMounted(() => {
    window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
    <div
        v-if="modalCoordinator.isPlaytestModalOpen.value"
        id="modal-playtest"
        class="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <!-- Header -->
            <div
                class="px-5 py-3 border-b border-[#2e3037] bg-[#212226] flex items-center justify-between gap-3"
            >
                <div class="flex items-center gap-2.5 min-w-0">
                    <app-icon name="play" class="w-4 h-4 text-[#8ec8ad] shrink-0"></app-icon>
                    <h3 class="font-semibold text-sm text-zinc-100 truncate">
                        {{ t('playtest.title') }}
                    </h3>
                    <span
                        v-if="currentScene"
                        id="playtest-scene-badge"
                        class="px-2 py-0.5 rounded bg-[#202733] border border-[#3b4c61] text-[11px] text-[#9bb7d4] font-medium truncate max-w-[160px]"
                    >
                        {{ t('details.type_scene') }}: {{ currentScene.getName() }}
                    </span>
                    <span
                        v-if="currentParagraph"
                        id="playtest-paragraph-badge"
                        class="px-2 py-0.5 rounded bg-[#1d2b23] border border-[#2d4d3c] text-[11px] text-[#8ec8ad] font-mono shrink-0 truncate max-w-[240px]"
                    >
                        § {{ currentParagraphNumber }}: {{ currentParagraphTitle }}
                    </span>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                    <button
                        v-if="currentParagraph"
                        id="btn-playtest-edit-node"
                        type="button"
                        class="px-2.5 py-1 rounded-lg text-xs bg-[#212226] hover:bg-[#2a2c33] text-zinc-300 hover:text-white transition-colors cursor-pointer border border-[#2e3037] hover:border-[#4a5e74] flex items-center gap-1.5"
                        title="Zamknij test i zaznacz ten paragraf w edytorze"
                        @click="showCurrentInEditor"
                    >
                        <app-icon name="edit" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                        <span class="hidden sm:inline">Pokaż w edytorze</span>
                    </button>
                    <button
                        id="btn-close-playtest-modal"
                        type="button"
                        class="text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-[#2a2c33] transition-colors cursor-pointer"
                        :title="`${t('buttons.close')} (Esc)`"
                        @click="modalCoordinator.closePlaytest()"
                    >
                        <app-icon name="close" class="w-4 h-4"></app-icon>
                    </button>
                </div>
            </div>

            <!-- Secondary Navigation Toolbar -->
            <div
                class="px-5 py-2.5 border-b border-[#2e3037] bg-[#1c1d22] flex items-center flex-wrap gap-2 text-xs"
            >
                <button
                    id="btn-playtest-back"
                    type="button"
                    :disabled="!canStepBack"
                    class="px-2.5 py-1 rounded-lg bg-[#212226] hover:bg-[#2a2c33] text-zinc-200 border border-[#2e3037] hover:border-[#4a5e74] transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Cofnij do poprzedniego paragrafu (Backspace)"
                    @click="goBack"
                >
                    <app-icon name="arrow-left" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                    <span>{{ t('playtest.btn_back') }}</span>
                    <kbd
                        class="text-[9px] bg-[#141517] px-1 rounded border border-[#2e3037] font-mono text-zinc-400"
                        >⌫</kbd
                    >
                </button>

                <button
                    id="btn-playtest-restart"
                    type="button"
                    class="px-2.5 py-1 rounded-lg bg-[#212226] hover:bg-[#2a2c33] text-zinc-200 border border-[#2e3037] hover:border-[#4a5e74] transition-colors cursor-pointer flex items-center gap-1.5"
                    title="Zacznij od początku (R)"
                    @click="restartPlaytest"
                >
                    <app-icon name="undo" class="w-3.5 h-3.5 text-zinc-400"></app-icon>
                    <span>{{ t('playtest.btn_restart') }}</span>
                    <kbd
                        class="text-[9px] bg-[#141517] px-1 rounded border border-[#2e3037] font-mono text-zinc-400"
                        >R</kbd
                    >
                </button>

                <button
                    id="btn-playtest-teleport-toggle"
                    type="button"
                    data-testid="btn-playtest-teleport"
                    class="px-2.5 py-1 rounded-lg border transition-colors cursor-pointer flex items-center gap-1.5"
                    :class="
                        isTeleportOpen
                            ? 'bg-[#313c4a] text-white border-[#536c88]'
                            : 'bg-[#262f3a] hover:bg-[#313c4a] text-[#c0d4ea] border-[#3d4e61] hover:border-[#536c88]'
                    "
                    title="Otwórz menu teleportacji i wyszukiwania (T)"
                    @click="toggleTeleportPanel"
                >
                    <app-icon name="flag" class="w-3.5 h-3.5 text-[#8fa8c2]"></app-icon>
                    <span class="font-medium">Teleportacja</span>
                    <kbd
                        class="text-[9px] bg-[#1a212a] px-1 rounded border border-[#3d4e61] font-mono text-[#9bb7d4]"
                        >T</kbd
                    >
                </button>

                <div
                    id="playtest-step-counter"
                    class="text-[11px] text-zinc-400 font-mono ml-auto"
                >
                    Krok: {{ stepCount }} · Odwiedzono: {{ visitedCount }}
                </div>
            </div>

            <!-- Clickable Breadcrumbs History Trail -->
            <div
                v-if="historyTrail.length > 0"
                id="playtest-breadcrumbs-bar"
                class="px-5 py-2 border-b border-[#2e3037] bg-[#18191d] flex items-center gap-2 overflow-x-auto text-xs"
            >
                <span
                    class="text-zinc-500 text-[10px] uppercase font-bold tracking-wider shrink-0 select-none"
                    >Ścieżka:</span
                >
                <div
                    id="playtest-breadcrumbs-container"
                    class="flex items-center gap-1.5 flex-nowrap"
                >
                    <div
                        v-for="(entry, idx) in historyTrail"
                        :key="`${entry.paragraphId}-${idx}`"
                        class="flex items-center shrink-0"
                    >
                        <button
                            type="button"
                            class="btn-playtest-breadcrumb px-2 py-0.5 rounded text-[11px] border transition-colors flex items-center gap-1 cursor-pointer"
                            :class="
                                idx === currentHistoryIndex
                                    ? 'bg-[#263545] text-[#b8d1ea] border-[#3d5269] font-semibold'
                                    : 'bg-[#212226] hover:bg-[#282a30] text-zinc-300 border-[#2e3037] hover:border-[#3e424c]'
                            "
                            :data-step-index="idx"
                            title="Kliknij, aby cofnąć się do tego kroku"
                            @click="rewindToStep(idx)"
                        >
                            <span v-if="entry.isTeleport" aria-hidden="true">🚀</span>
                            <span>§{{ entry.displayNumber }}: {{ entry.title.slice(0, 18) }}</span>
                        </button>
                        <span
                            v-if="idx < historyTrail.length - 1"
                            class="text-zinc-600 mx-1 text-xs select-none"
                            >→</span
                        >
                    </div>
                </div>
            </div>

            <!-- Collapsible Teleportation & Search Drawer -->
            <div
                v-if="isTeleportOpen"
                id="playtest-teleport-panel"
                class="px-5 py-3.5 border-b border-[#3b4c61]/40 bg-[#1c1d22] space-y-3"
            >
                <div class="flex items-center justify-between pb-1 border-b border-[#2e3037]">
                    <div class="flex items-center gap-2 text-[#9bb7d4] text-xs font-semibold">
                        <app-icon name="flag" class="w-4 h-4 text-[#8fa8c2]"></app-icon>
                        <span>Teleportacja w fabule — Wybierz Scenę, Lokację lub Paragraf</span>
                    </div>
                    <span class="text-[10px] text-zinc-400">
                        Skok nie usuwa poprzedniej historii kroków
                    </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                        <label
                            for="playtest-teleport-scene-select"
                            class="block text-zinc-400 font-medium mb-1"
                        >
                            1. Filtruj wg Sceny:
                        </label>
                        <select
                            id="playtest-teleport-scene-select"
                            v-model="teleportSceneId"
                            class="w-full px-2.5 py-1.5 rounded-lg bg-[#141517] border border-[#2e3037] text-zinc-200 focus:outline-none focus:border-[#4f6b8a]"
                        >
                            <option value="">-- {{ t('left_panel.all_scenes') }} --</option>
                            <option
                                v-for="scene in scenesList"
                                :key="scene.getId()"
                                :value="scene.getId()"
                            >
                                {{ scene.getName() }} ({{ scene.getParagraphs().length }})
                            </option>
                        </select>
                    </div>

                    <div>
                        <label
                            for="playtest-teleport-location-select"
                            class="block text-zinc-400 font-medium mb-1"
                        >
                            2. Filtruj wg Lokacji:
                        </label>
                        <select
                            id="playtest-teleport-location-select"
                            v-model="teleportLocationId"
                            class="w-full px-2.5 py-1.5 rounded-lg bg-[#141517] border border-[#2e3037] text-zinc-200 focus:outline-none focus:border-[#4f6b8a]"
                        >
                            <option value="">-- Wszystkie lokacje --</option>
                            <option
                                v-for="loc in locationsList"
                                :key="loc.getId()"
                                :value="loc.getId()"
                            >
                                {{ loc.getName() }}
                            </option>
                        </select>
                    </div>

                    <div>
                        <label
                            for="playtest-teleport-search-input"
                            class="block text-zinc-400 font-medium mb-1"
                        >
                            3. Szukaj paragrafu:
                        </label>
                        <input
                            id="playtest-teleport-search-input"
                            ref="teleportSearchInputRef"
                            v-model="teleportSearchQuery"
                            type="text"
                            placeholder="Numer, tytuł, scena, lokacja..."
                            class="w-full px-2.5 py-1.5 rounded-lg bg-[#141517] border border-[#2e3037] text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-[#4f6b8a]"
                        />
                    </div>
                </div>

                <div>
                    <label
                        for="playtest-teleport-paragraph-select"
                        class="block text-zinc-400 font-medium text-xs mb-1"
                    >
                        4. Punkt docelowy ({{ filteredTeleportCandidates.length }}):
                    </label>
                    <select
                        id="playtest-teleport-paragraph-select"
                        v-model="selectedTeleportParagraphId"
                        :disabled="filteredTeleportCandidates.length === 0"
                        class="w-full px-2.5 py-1.5 rounded-lg bg-[#141517] border border-[#2e3037] text-zinc-200 focus:outline-none focus:border-[#4f6b8a] text-xs disabled:opacity-50"
                    >
                        <option v-if="filteredTeleportCandidates.length === 0" value="">
                            Brak pasujących paragrafów
                        </option>
                        <option
                            v-for="cand in filteredTeleportCandidates"
                            :key="cand.id"
                            :value="cand.id"
                        >
                            § {{ cand.number }}: {{ cand.title
                            }}{{ cand.sceneName ? ` [${cand.sceneName}]` : ''
                            }}{{
                                cand.locationNames.length > 0
                                    ? ` · ${cand.locationNames.join(', ')}`
                                    : ''
                            }}{{ cand.isStart ? ` ★ [${t('graph.start_node')}]` : ''
                            }}{{ cand.isEnd ? ` 🏁 [${t('graph.end_node_badge')}]` : '' }}
                        </option>
                    </select>
                </div>

                <!-- Quick one-click jump pills when searching or browsing -->
                <div
                    v-if="filteredTeleportCandidates.length > 0"
                    class="max-h-28 overflow-y-auto space-y-1 pr-1"
                >
                    <button
                        v-for="cand in filteredTeleportCandidates.slice(0, 12)"
                        :key="`quick-${cand.id}`"
                        type="button"
                        class="w-full text-left px-2.5 py-1.5 rounded-md bg-[#16171b] hover:bg-[#232833] border border-[#282b33] hover:border-[#4a5e74] text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        @click="executeTeleport(cand.id)"
                    >
                        <span class="truncate text-zinc-200">
                            <span class="font-mono text-[#8ec8ad] mr-1">§ {{ cand.number }}</span>
                            {{ cand.title }}
                        </span>
                        <span class="flex items-center gap-1 shrink-0 text-[10px]">
                            <span
                                v-if="cand.sceneName"
                                class="px-1.5 py-0.5 rounded bg-[#202733] text-[#9bb7d4] border border-[#3b4c61]/60"
                            >
                                {{ cand.sceneName }}
                            </span>
                            <span
                                v-if="cand.locationNames.length > 0"
                                class="px-1.5 py-0.5 rounded bg-[#2e261a] text-[#d6b07c] border border-[#4f3d24]/60"
                            >
                                {{ cand.locationNames[0] }}
                            </span>
                            <span
                                v-if="cand.isStart"
                                class="px-1.5 py-0.5 rounded bg-[#1c2921] text-[#8ec8ad] font-semibold"
                            >
                                {{ t('graph.start_node') }}
                            </span>
                            <span
                                v-if="cand.isEnd"
                                class="px-1.5 py-0.5 rounded bg-[#282133] text-[#c4a8e6] font-semibold"
                            >
                                {{ t('graph.end_node_badge') }}
                            </span>
                        </span>
                    </button>
                </div>

                <div class="flex items-center justify-end gap-2 pt-1">
                    <button
                        id="btn-playtest-teleport-cancel"
                        type="button"
                        class="px-3 py-1.5 rounded-lg text-xs bg-[#212226] hover:bg-[#2a2c33] text-zinc-300 border border-[#2e3037] transition-colors cursor-pointer"
                        @click="isTeleportOpen = false"
                    >
                        {{ t('buttons.cancel') }}
                    </button>
                    <button
                        id="btn-playtest-teleport-submit"
                        type="button"
                        class="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#3d4e61] hover:bg-[#485c72] border border-[#4a5e74] text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                        @click="executeTeleport()"
                    >
                        <span>Teleportuj teraz</span>
                        <span class="text-xs">➔</span>
                    </button>
                </div>
            </div>

            <!-- Main Scrollable Body -->
            <div
                ref="bodyScrollRef"
                class="flex-1 overflow-y-auto p-6 space-y-6 bg-[#141517] text-sm"
            >
                <div v-if="currentParagraph" class="space-y-3">
                    <!-- Paragraph Metadata Bar -->
                    <div
                        v-if="
                            isCurrentStart ||
                            isCurrentEnd ||
                            hasCurrentCombat ||
                            currentLocations.length > 0 ||
                            currentCharacters.length > 0 ||
                            currentTags.length > 0
                        "
                        class="flex items-center flex-wrap gap-1.5 pb-2.5 border-b border-[#2e3037]"
                    >
                        <span
                            v-if="isCurrentStart"
                            class="px-2 py-0.5 rounded bg-[#1c2921] border border-[#2b4c39] text-[#8ec8ad] text-[11px] font-semibold flex items-center gap-1"
                        >
                            <app-icon name="play" class="w-3 h-3"></app-icon>
                            <span>Początek gry</span>
                        </span>
                        <span
                            v-if="isCurrentEnd"
                            class="px-2 py-0.5 rounded bg-[#282133] border border-[#4a365f] text-[#c4a8e6] text-[11px] font-semibold flex items-center gap-1"
                        >
                            <app-icon name="flag" class="w-3 h-3"></app-icon>
                            <span>{{ t('playtest.end_of_story') }}</span>
                        </span>
                        <span
                            v-if="hasCurrentCombat"
                            class="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-600/60 text-amber-300 text-[11px] font-semibold flex items-center gap-1"
                        >
                            <app-icon name="combat" class="w-3 h-3"></app-icon>
                            <span>{{ t('combat.badge') }}</span>
                        </span>
                        <span
                            v-for="loc in currentLocations"
                            :key="`loc-${loc.getId()}`"
                            class="px-2 py-0.5 rounded bg-[#2e261a] border border-[#4f3d24] text-[#d6b07c] text-[11px] flex items-center gap-1"
                        >
                            <app-icon name="location" class="w-3 h-3"></app-icon>
                            <span>{{ loc.getName() }}</span>
                        </span>
                        <span
                            v-for="char in currentCharacters"
                            :key="`char-${char.getId()}`"
                            class="px-2 py-0.5 rounded bg-[#1a2930] border border-[#274754] text-[#7ec6db] text-[11px] flex items-center gap-1"
                        >
                            <app-icon name="character" class="w-3 h-3"></app-icon>
                            <span>{{ char.getName() }}</span>
                        </span>
                        <span
                            v-for="tag in currentTags"
                            :key="`tag-${tag.getId() || tag.getName()}`"
                            class="px-2 py-0.5 rounded bg-[#1e2025] text-zinc-400 border border-[#2e3037] text-[10px]"
                        >
                            #{{ tag.getName() }}
                        </span>
                    </div>

                    <!-- Paragraph Title -->
                    <h2 class="text-base font-bold text-zinc-100 tracking-wide">
                        § {{ currentParagraphNumber }}: {{ currentParagraphTitle }}
                    </h2>

                    <!-- Narrative Markdown Content -->
                    <div
                        id="playtest-content"
                        class="text-sm leading-relaxed text-zinc-200 space-y-2 [&_strong]:font-bold [&_strong]:text-zinc-100 [&_em]:italic [&_em]:text-zinc-300"
                        @click="handleNarrativeClick"
                        v-html="renderedHtml"
                    ></div>

                    <!-- Inline Combat Card -->
                    <div
                        v-if="hasCurrentCombat"
                        class="my-4 p-3.5 rounded-xl bg-gradient-to-b from-[#241a1c]/80 to-[#18191d] border border-amber-600/40 shadow-sm space-y-2.5"
                    >
                        <div class="flex items-center justify-between">
                            <div class="flex items-center gap-2">
                                <app-icon name="combat" class="w-4 h-4 text-amber-400"></app-icon>
                                <span
                                    class="text-xs font-bold text-amber-200 uppercase tracking-wider"
                                >
                                    {{ t('combat.title') }}
                                </span>
                            </div>
                            <span
                                class="px-2 py-0.5 rounded text-[10px] bg-amber-950/80 text-amber-300 border border-amber-500/50 font-bold uppercase font-mono"
                            >
                                {{ combatOpponentsView.length }}
                                {{ combatOpponentsView.length === 1 ? 'Wróg' : 'Wrogów' }}
                            </span>
                        </div>

                        <div v-if="combatOpponentsView.length > 0" class="space-y-1.5">
                            <div
                                v-for="opp in combatOpponentsView"
                                :key="opp.id"
                                class="p-2.5 bg-[#1b1c20] border border-[#2e3037] rounded-lg flex items-center justify-between gap-3"
                            >
                                <div class="flex items-center gap-2.5 min-w-0">
                                    <div
                                        class="w-8 h-8 rounded-lg bg-zinc-800 p-1 border border-zinc-700/60 shrink-0 text-amber-400 flex items-center justify-center overflow-hidden"
                                        v-html="opp.avatarSvg"
                                    ></div>
                                    <div class="min-w-0">
                                        <div class="text-xs font-bold text-zinc-100 truncate">
                                            {{ opp.name }}
                                        </div>
                                        <div class="text-[10px] text-zinc-400">
                                            {{ t('combat.default_opponent_name') }}
                                        </div>
                                    </div>
                                </div>
                                <div class="flex items-center flex-wrap gap-1.5 justify-end">
                                    <div
                                        v-for="stat in opp.stats"
                                        :key="`${opp.id}-${stat.label}`"
                                        class="px-2 py-0.5 rounded bg-[#1e2025] border border-zinc-700/60 text-[11px] flex items-center gap-1.5 font-mono"
                                    >
                                        <span class="text-zinc-400 font-sans">{{ stat.label }}:</span>
                                        <span class="text-amber-300 font-bold">{{ stat.value }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <p v-else class="text-xs text-zinc-400 italic">
                            {{ t('combat.no_opponents_defined') }}
                        </p>
                    </div>
                </div>

                <div v-else class="p-8 text-center text-zinc-400">
                    <p class="font-medium text-base text-zinc-300">
                        {{ t('playtest.no_paragraphs') }}
                    </p>
                </div>

                <!-- Choices / End-of-story Container -->
                <div v-if="currentParagraph" class="pt-4 border-t border-[#2e3037] space-y-2.5">
                    <div v-if="!isEndOrDeadEnd" class="flex items-center justify-between">
                        <h4 class="text-xs uppercase font-bold tracking-wider text-zinc-400">
                            {{ t('playtest.choices_title') }}:
                        </h4>
                        <span class="text-[10px] text-zinc-500 font-mono">
                            Wybierz klikając lub klawiszami 1–9
                        </span>
                    </div>

                    <div id="playtest-choices-container" class="space-y-2">
                        <!-- End-of-story / Dead-end Card -->
                        <div
                            v-if="isEndOrDeadEnd"
                            class="p-6 rounded-xl bg-[#1b1c20] border text-center space-y-3"
                            :class="isCurrentEnd ? 'border-[#4a365f]' : 'border-amber-700/40'"
                        >
                            <div
                                class="w-10 h-10 rounded-full flex items-center justify-center mx-auto border"
                                :class="
                                    isCurrentEnd
                                        ? 'bg-[#282133] border-[#4a365f] text-[#c4a8e6]'
                                        : 'bg-amber-950/50 border-amber-600/50 text-amber-300'
                                "
                            >
                                <app-icon
                                    :name="isCurrentEnd ? 'flag' : 'alert-triangle'"
                                    class="w-5 h-5"
                                ></app-icon>
                            </div>
                            <h4 class="font-bold text-sm text-zinc-100">
                                Koniec ścieżki fabularnej
                            </h4>
                            <p class="text-xs text-zinc-400 max-w-md mx-auto">
                                {{
                                    isCurrentEnd
                                        ? 'Ten paragraf został oznaczony jako oficjalne zakończenie gry.'
                                        : 'Ten paragraf nie posiada zdefiniowanych dalszych wyborów (ślepy zaułek lub finał).'
                                }}
                            </p>
                            <div class="flex items-center justify-center gap-2 pt-2">
                                <button
                                    id="btn-playtest-end-back"
                                    type="button"
                                    :disabled="!canStepBack"
                                    class="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#212226] hover:bg-[#2a2c33] border border-[#2e3037] text-zinc-200 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                                    @click="goBack"
                                >
                                    <app-icon
                                        name="arrow-left"
                                        class="w-3.5 h-3.5 text-zinc-400"
                                    ></app-icon>
                                    <span>Cofnij o 1 krok</span>
                                </button>
                                <button
                                    id="btn-playtest-end-restart"
                                    type="button"
                                    class="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#245842] hover:bg-[#2e6d52] border border-[#357357] text-white transition-colors cursor-pointer flex items-center gap-1.5"
                                    @click="restartPlaytest"
                                >
                                    <app-icon name="undo" class="w-3.5 h-3.5"></app-icon>
                                    <span>Zacznij od początku</span>
                                </button>
                            </div>
                        </div>

                        <!-- Rich Numbered Choice Buttons -->
                        <template v-else>
                            <button
                                v-for="(ch, idx) in choices"
                                :key="ch.getId() || idx"
                                type="button"
                                class="btn-playtest-choice w-full text-left p-3 rounded-lg bg-[#1b1c20] hover:bg-[#22242a] border transition-all flex items-center justify-between group cursor-pointer shadow-xs"
                                :class="
                                    isChoiceCombatOutcome(ch)
                                        ? 'border-amber-600/40 hover:border-amber-500/70 bg-gradient-to-r from-amber-950/20 to-[#1b1c20]'
                                        : 'border-[#2e3037] hover:border-[#4a5e74]'
                                "
                                @click="selectChoice(ch)"
                            >
                                <div class="flex items-center gap-3 min-w-0 flex-1">
                                    <span
                                        class="w-6 h-6 rounded-md bg-[#24262c] border border-[#343740] flex items-center justify-center text-xs font-mono font-semibold text-zinc-300 group-hover:text-[#9bb7d4] group-hover:border-[#4a5e74] shrink-0"
                                    >
                                        {{ idx + 1 }}
                                    </span>
                                    <div class="min-w-0 flex-1">
                                        <div
                                            class="text-zinc-200 group-hover:text-white font-medium text-xs sm:text-sm flex items-center gap-2 flex-wrap"
                                        >
                                            <span>
                                                {{ ch.getName() || t('playtest.continue_label') }}
                                            </span>
                                            <span
                                                v-if="isChoiceCombatOutcome(ch)"
                                                class="px-1.5 py-0.5 rounded text-[10px] bg-amber-950/80 border border-amber-500/60 text-amber-300 font-bold uppercase tracking-wider font-mono flex items-center gap-1 shrink-0"
                                            >
                                                <app-icon name="combat" class="w-2.5 h-2.5"></app-icon>
                                                <span>{{ t('details.combat_outcome') }}</span>
                                            </span>
                                        </div>

                                        <div
                                            class="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 flex items-center gap-2 flex-wrap"
                                        >
                                            <span>(→ {{ getChoiceTargetLabel(ch) }})</span>

                                            <span
                                                v-if="ch.getCondition()"
                                                class="px-2 py-0.5 rounded text-[10px] bg-[#29241b] border border-[#4d3d25] text-[#d6b07c] flex items-center gap-1 font-mono"
                                            >
                                                <app-icon name="lock" class="w-3 h-3"></app-icon>
                                                <span>
                                                    {{
                                                        ch.getCondition()?.getSummary() ||
                                                        t('details.exit_badge_condition')
                                                    }}
                                                </span>
                                            </span>

                                            <span
                                                v-if="ch.getCosts().length > 0"
                                                class="px-2 py-0.5 rounded text-[10px] bg-red-950/70 border border-red-800/50 text-red-300 font-mono"
                                            >
                                                {{ t('details.exit_badge_cost') }}:
                                                {{
                                                    ch
                                                        .getCosts()
                                                        .map(c => `-${c.value || 1} ${c.name}`)
                                                        .join(', ')
                                                }}
                                            </span>

                                            <span
                                                v-if="ch.getRewards().length > 0"
                                                class="px-2 py-0.5 rounded text-[10px] bg-emerald-950/70 border border-emerald-800/50 text-emerald-300 font-mono"
                                            >
                                                {{ t('details.exit_badge_reward') }}:
                                                {{
                                                    ch
                                                        .getRewards()
                                                        .map(r => `+${r.value || 1} ${r.name}`)
                                                        .join(', ')
                                                }}
                                            </span>

                                            <span
                                                v-if="ch.hasDiceCheck() && ch.getDiceCheck()"
                                                class="px-2 py-0.5 rounded text-[10px] bg-purple-950/70 border border-purple-800/50 text-purple-300 font-mono flex items-center gap-1"
                                            >
                                                <app-icon name="dice" class="w-3 h-3"></app-icon>
                                                <span>
                                                    {{ t('details.exit_badge_dice') }}:
                                                    {{ formatDiceFormulaSummary(ch.getDiceCheck()!) }}
                                                    ({{ ch.getDiceCheck()!.branches.length }}
                                                    {{ t('details.exit_badge_targets') }})
                                                </span>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <span
                                    class="text-zinc-500 group-hover:text-[#9bb7d4] text-sm transition-transform group-hover:translate-x-1 pl-2 shrink-0"
                                >
                                    →
                                </span>
                            </button>
                        </template>
                    </div>
                </div>
            </div>

            <!-- Footer Keyboard Shortcuts Legend -->
            <div
                class="px-5 py-2.5 border-t border-[#2e3037] bg-[#18191d] flex items-center justify-between text-[11px] text-zinc-500"
            >
                <div class="flex items-center gap-3 flex-wrap">
                    <span>
                        <kbd
                            class="font-mono bg-[#212226] px-1.5 py-0.5 rounded border border-[#2e3037] text-zinc-300"
                            >1–9</kbd
                        >
                        {{ t('playtest.choices_title') }}
                    </span>
                    <span>
                        <kbd
                            class="font-mono bg-[#212226] px-1.5 py-0.5 rounded border border-[#2e3037] text-zinc-300"
                            >⌫</kbd
                        >
                        {{ t('playtest.btn_back') }}
                    </span>
                    <span>
                        <kbd
                            class="font-mono bg-[#212226] px-1.5 py-0.5 rounded border border-[#2e3037] text-zinc-300"
                            >T</kbd
                        >
                        Teleportacja
                    </span>
                    <span>
                        <kbd
                            class="font-mono bg-[#212226] px-1.5 py-0.5 rounded border border-[#2e3037] text-zinc-300"
                            >R</kbd
                        >
                        {{ t('playtest.btn_restart') }}
                    </span>
                </div>
                <span>
                    <kbd
                        class="font-mono bg-[#212226] px-1.5 py-0.5 rounded border border-[#2e3037] text-zinc-300"
                        >Esc</kbd
                    >
                    {{ t('buttons.close') }}
                </span>
            </div>
        </div>
    </div>
</template>
