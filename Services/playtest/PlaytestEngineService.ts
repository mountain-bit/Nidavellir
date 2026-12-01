import type {
    Choice,
    DiceComparisonOperator,
    DiceFormulaMode,
    IChoiceDiceCheck,
    IChoiceModifier,
    IDiceBranch,
} from '../../Model/Choice'
import type { Paragraph } from '../../Model/Paragraph'
import type { PlayerCharacter } from '../../Model/PlayerCharacter'
import type { Scene } from '../../Model/Scene'
import { ParagraphNumberingService } from '../graph/ParagraphNumberingService'
import {
    formatInlineMarkdown,
    formatMarkdown,
    formatPlaytestMarkdown,
    type IPlaytestMarkdownContext,
    parseMarkdownTable,
    resolvePlaytestTransclusions,
    stripCombatBlocks,
} from './playtestMarkdown'

export {
    formatInlineMarkdown,
    formatMarkdown,
    formatPlaytestMarkdown,
    type IPlaytestMarkdownContext,
    parseMarkdownTable,
    resolvePlaytestTransclusions,
    stripCombatBlocks,
}

export interface IPlaytestHistoryEntry {
    paragraphId: string
    title: string
    displayNumber: number
    sceneId: string
    sceneName: string
    choiceText?: string
    isTeleport?: boolean
    timestamp: number
}

export interface IPlaytestState {
    currentParagraphId: string | null
    history: string[]
    stats: Record<string, number>
    inventory: Record<string, number>
    tags: Set<string>
    visited: Set<string>
}

export interface IDiceRollResult {
    dice: string
    rolls: number[]
    roll: number
    statName?: string
    statBonus: number
    modifier: number
    formulaMode: DiceFormulaMode
    total: number
    formulaText: string
    matchedBranch: IDiceBranch | null
}

export interface IPlaytestChooseResult {
    targetParagraph: Paragraph | null
    targetParagraphId: string
    diceResult?: IDiceRollResult
    appliedCosts: IChoiceModifier[]
    appliedRewards: IChoiceModifier[]
    error?: string
}

export interface IPlaytestEngineOptions {
    scenes?: Scene[]
    startParagraphId?: string
    autoStart?: boolean
    ensureNumbers?: boolean
}

function evaluateComparison(lhs: number, operator: DiceComparisonOperator, rhs: number): boolean {
    switch (operator) {
        case '>=':
            return lhs >= rhs
        case '<=':
            return lhs <= rhs
        case '>':
            return lhs > rhs
        case '<':
            return lhs < rhs
        case '==':
            return lhs === rhs
        case '!=':
            return lhs !== rhs
        default:
            return lhs >= rhs
    }
}

function resolveNumericStat(
    statName: string | undefined,
    statsMap: Record<string, number>
): number {
    if (!statName) return 0
    if (statsMap[statName] !== undefined) {
        const direct = Number(statsMap[statName])
        return Number.isNaN(direct) ? 0 : direct
    }
    const normalized = statName.trim().toLowerCase()
    for (const [k, v] of Object.entries(statsMap)) {
        if (k.trim().toLowerCase() === normalized) {
            const parsed = Number(v)
            return Number.isNaN(parsed) ? 0 : parsed
        }
    }
    return 0
}

function parseDiceNotation(diceStr: string): { count: number; sides: number } {
    const cleaned = (diceStr || '1k6').trim()
    const match = cleaned.match(/^(\d*)[kdKD](\d+)$/)
    if (!match) {
        return { count: 1, sides: 6 }
    }
    const count = Math.max(1, Math.min(100, parseInt(match[1] || '1', 10) || 1))
    const sides = Math.max(2, Math.min(10000, parseInt(match[2], 10) || 6))
    return { count, sides }
}

function formatModifierSuffix(modifier: number): string {
    if (!modifier) return ''
    return modifier > 0 ? ` + ${modifier}` : ` - ${Math.abs(modifier)}`
}

export class PlaytestEngine {
    private paragraphs: Paragraph[]
    private scenes: Scene[]
    private hero: PlayerCharacter | null
    private ensureNumbersOnStart: boolean

    public history: IPlaytestHistoryEntry[] = []
    public currentIndex: number = -1
    public visitedParagraphIds: Set<string> = new Set<string>()
    public state: IPlaytestState

    constructor(
        paragraphs: Paragraph[],
        hero?: PlayerCharacter | null,
        startParagraphIdOrOptions?: string | IPlaytestEngineOptions,
        scenes?: Scene[]
    ) {
        this.paragraphs = Array.isArray(paragraphs) ? paragraphs : []
        this.hero = hero || null

        let startParagraphId: string | undefined
        let resolvedScenes: Scene[] = Array.isArray(scenes) ? scenes : []
        let autoStart = true
        this.ensureNumbersOnStart = true

        if (typeof startParagraphIdOrOptions === 'string') {
            startParagraphId = startParagraphIdOrOptions || undefined
        } else if (startParagraphIdOrOptions && typeof startParagraphIdOrOptions === 'object') {
            startParagraphId = startParagraphIdOrOptions.startParagraphId
            if (Array.isArray(startParagraphIdOrOptions.scenes)) {
                resolvedScenes = startParagraphIdOrOptions.scenes
            }
            if (typeof startParagraphIdOrOptions.autoStart === 'boolean') {
                autoStart = startParagraphIdOrOptions.autoStart
            }
            if (typeof startParagraphIdOrOptions.ensureNumbers === 'boolean') {
                this.ensureNumbersOnStart = startParagraphIdOrOptions.ensureNumbers
            }
        }

        this.scenes = resolvedScenes
        this.state = this.buildInitialState()

        if (autoStart) {
            this.start(startParagraphId)
        }
    }

    private buildInitialState(): IPlaytestState {
        const stats: Record<string, number> = {}
        const inventory: Record<string, number> = {}
        const tags = new Set<string>()

        if (this.hero) {
            for (const s of this.hero.getStats()) {
                stats[s.getName()] = Number(s.getValue()) || 0
            }
            for (const p of this.hero.getParameters()) {
                stats[p.getName()] = Number(p.getValue()) || 0
            }
            for (const item of this.hero.getItems()) {
                const name = item.getName()
                if (name) {
                    inventory[name] = (inventory[name] ?? 0) + 1
                }
            }
            for (const tag of this.hero.getTags()) {
                const name = tag.getName()
                if (name) tags.add(name)
            }
        }

        return {
            currentParagraphId: null,
            history: [],
            stats,
            inventory,
            tags,
            visited: this.visitedParagraphIds,
        }
    }

    private syncStateFromCursor(): void {
        const activeTrail = this.history.slice(0, this.currentIndex + 1)
        const currentEntry = this.getCurrentEntry()
        this.state.currentParagraphId = currentEntry ? currentEntry.paragraphId : null
        this.state.history = activeTrail.map(e => e.paragraphId)
        this.state.visited = this.visitedParagraphIds
    }

    private createHistoryEntry(
        paragraph: Paragraph,
        choiceText?: string,
        isTeleport: boolean = false
    ): IPlaytestHistoryEntry {
        const id = paragraph.getId()
        const displayNumber = ParagraphNumberingService.getDisplayNumber(paragraph)
        const title = paragraph.getTitle() || `Paragraf ${displayNumber}`
        const scene = this.findSceneForParagraph(id)

        return {
            paragraphId: id,
            title,
            displayNumber,
            sceneId: scene ? scene.getId() : '',
            sceneName: scene ? scene.getName() : '',
            choiceText: choiceText || undefined,
            isTeleport,
            timestamp: Date.now(),
        }
    }

    public getParagraphs(): Paragraph[] {
        return this.paragraphs
    }

    public getScenes(): Scene[] {
        return this.scenes
    }

    public getHero(): PlayerCharacter | null {
        return this.hero
    }

    public findParagraph(paragraphId: string): Paragraph | null {
        if (!paragraphId) return null
        return this.paragraphs.find(p => p.getId() === paragraphId) || null
    }

    public findScene(sceneId: string): Scene | null {
        if (!sceneId) return null
        return this.scenes.find(s => s.getId() === sceneId) || null
    }

    public findSceneForParagraph(paragraphId: string): Scene | null {
        if (!paragraphId) return null
        for (const scene of this.scenes) {
            if (scene.getParagraphs().some(p => p.getId() === paragraphId)) {
                return scene
            }
        }
        return null
    }

    private resolveInitialStartParagraph(startParagraphId?: string): Paragraph | null {
        if (this.paragraphs.length === 0) return null

        // 1. Explicit startParagraphId
        if (startParagraphId) {
            const explicit = this.findParagraph(startParagraphId)
            if (explicit) return explicit
        }

        // 2. Paragraph marked with isStart
        const startMarked = this.paragraphs.find(p => p.getIsStart())
        if (startMarked) return startMarked

        // 3. First scene's initialParagraphId
        if (this.scenes.length > 0) {
            const initId = this.scenes[0].getInitialParagraphId()
            if (initId) {
                const sceneStart = this.findParagraph(initId)
                if (sceneStart) return sceneStart
            }
        }

        // 4. First paragraph fallback
        return this.paragraphs[0] || null
    }

    /**
     * Starts or restarts a playtest session.
     * Priority: startParagraphId -> isStart -> first scene initialParagraphId -> paragraphs[0].
     */
    public start(startParagraphId?: string): Paragraph | null {
        if (this.ensureNumbersOnStart && this.paragraphs.length > 0) {
            ParagraphNumberingService.ensureUniqueNumbers(this.paragraphs)
        }

        this.history = []
        this.currentIndex = -1
        this.visitedParagraphIds.clear()
        this.state = this.buildInitialState()

        const startP = this.resolveInitialStartParagraph(startParagraphId)
        if (!startP) {
            this.syncStateFromCursor()
            return null
        }

        const entry = this.createHistoryEntry(startP, undefined, false)
        this.history.push(entry)
        this.currentIndex = 0
        this.visitedParagraphIds.add(entry.paragraphId)
        this.syncStateFromCursor()
        return startP
    }

    public restart(startParagraphId?: string): Paragraph | null {
        return this.start(startParagraphId)
    }

    public goTo(paragraphId: string, choiceText?: string): Paragraph | null {
        const target = this.findParagraph(paragraphId)
        if (!target) return null

        if (this.currentIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.currentIndex + 1)
        }

        const entry = this.createHistoryEntry(target, choiceText, false)
        this.history.push(entry)
        this.currentIndex = this.history.length - 1
        this.visitedParagraphIds.add(entry.paragraphId)
        this.syncStateFromCursor()
        return target
    }

    public teleportTo(
        sceneId?: string,
        paragraphId?: string,
        resetHistory: boolean = false
    ): Paragraph | null {
        let target: Paragraph | null = null

        if (paragraphId) {
            target = this.findParagraph(paragraphId)
        } else if (sceneId) {
            const scene = this.findScene(sceneId)
            if (scene) {
                const initId = scene.getInitialParagraphId()
                if (initId) {
                    target = this.findParagraph(initId)
                }
                if (!target) {
                    const sceneParagraphs = scene.getParagraphs()
                    if (sceneParagraphs.length > 0) {
                        target =
                            this.findParagraph(sceneParagraphs[0].getId()) || sceneParagraphs[0]
                    }
                }
            }
        }

        if (!target) return null

        if (resetHistory) {
            return this.start(target.getId())
        }

        if (this.currentIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.currentIndex + 1)
        }

        const entry = this.createHistoryEntry(target, 'Teleportacja', true)
        this.history.push(entry)
        this.currentIndex = this.history.length - 1
        this.visitedParagraphIds.add(entry.paragraphId)
        this.syncStateFromCursor()
        return target
    }

    public canStepBack(): boolean {
        return this.currentIndex > 0
    }

    public stepBack(): Paragraph | null {
        if (!this.canStepBack()) return null
        this.currentIndex -= 1
        this.syncStateFromCursor()
        return this.getCurrentParagraph()
    }

    public goBack(): Paragraph | null {
        if (!this.canStepBack()) return this.getCurrentParagraph()
        return this.stepBack()
    }

    public stepToIndex(idx: number): Paragraph | null {
        if (idx < 0 || idx >= this.history.length) return null
        this.currentIndex = idx
        this.syncStateFromCursor()
        return this.getCurrentParagraph()
    }

    public getCurrentEntry(): IPlaytestHistoryEntry | null {
        if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
            return this.history[this.currentIndex]
        }
        return null
    }

    public getCurrentParagraph(): Paragraph | null {
        const entry = this.getCurrentEntry()
        return entry ? this.findParagraph(entry.paragraphId) : null
    }

    public getCurrentScene(): Scene | null {
        const entry = this.getCurrentEntry()
        return entry ? this.findSceneForParagraph(entry.paragraphId) : null
    }

    public getHistoryTrail(): IPlaytestHistoryEntry[] {
        return this.history.slice(0, this.currentIndex + 1)
    }

    public getVisitedCount(): number {
        return this.visitedParagraphIds.size
    }

    public getStepCount(): number {
        return Math.max(0, this.currentIndex + 1)
    }

    /**
     * Rolls a dice check with full support for formulaMode (dice_only, stat_plus_dice,
     * stat_minus_dice, dice_vs_stat), modifier, and both 'range' and 'comparison' branches.
     */
    public rollDiceCheck(
        diceCheck: IChoiceDiceCheck,
        heroStats?: Record<string, number>
    ): IDiceRollResult {
        const statsMap = heroStats ?? this.state.stats
        const diceNotation = (diceCheck.dice || '1k6').trim()
        const { count, sides } = parseDiceNotation(diceNotation)

        const rolls: number[] = []
        let rollSum = 0
        for (let i = 0; i < count; i++) {
            const r = Math.floor(Math.random() * sides) + 1
            rolls.push(r)
            rollSum += r
        }

        const statName = diceCheck.stat?.trim() || undefined
        const statBonus = resolveNumericStat(statName, statsMap)
        const modifier =
            typeof diceCheck.modifier === 'number' && !Number.isNaN(diceCheck.modifier)
                ? diceCheck.modifier
                : 0

        const formulaMode: DiceFormulaMode =
            diceCheck.formulaMode || (statName ? 'stat_plus_dice' : 'dice_only')

        let total = rollSum
        let formulaText = diceNotation

        switch (formulaMode) {
            case 'stat_plus_dice': {
                total = statBonus + rollSum + modifier
                const statPart = statName ? `${statName} (${statBonus}) + ` : ''
                formulaText = `${statPart}${diceNotation}${formatModifierSuffix(modifier)}`
                break
            }
            case 'stat_minus_dice': {
                total = statBonus - rollSum + modifier
                const statPart = statName ? `${statName} (${statBonus}) - ` : '-'
                formulaText = `${statPart}${diceNotation}${formatModifierSuffix(modifier)}`
                break
            }
            case 'dice_vs_stat': {
                total = rollSum + modifier
                const vsPart = statName ? ` vs ${statName} (${statBonus})` : ''
                formulaText = `${diceNotation}${formatModifierSuffix(modifier)}${vsPart}`
                break
            }
            case 'dice_only':
            default: {
                total = rollSum + modifier
                formulaText = `${diceNotation}${formatModifierSuffix(modifier)}`
                break
            }
        }

        const branches = Array.isArray(diceCheck.branches) ? diceCheck.branches : []
        let matchedBranch: IDiceBranch | null = null

        for (const branch of branches) {
            const effectiveMode = branch.mode || (branch.operator ? 'comparison' : 'range')
            if (effectiveMode === 'comparison') {
                const op: DiceComparisonOperator = branch.operator || '>='
                let rhs = 0
                if (branch.compareToStat && branch.compareToStat.trim()) {
                    rhs = resolveNumericStat(branch.compareToStat, statsMap)
                } else if (
                    typeof branch.threshold === 'number' &&
                    !Number.isNaN(branch.threshold)
                ) {
                    rhs = branch.threshold
                } else if (formulaMode === 'dice_vs_stat' && statName) {
                    rhs = statBonus
                }
                if (evaluateComparison(total, op, rhs)) {
                    matchedBranch = branch
                    break
                }
            } else {
                const min = typeof branch.min === 'number' ? branch.min : -Infinity
                const max = typeof branch.max === 'number' ? branch.max : Infinity
                if (total >= min && total <= max) {
                    matchedBranch = branch
                    break
                }
            }
        }

        if (!matchedBranch && branches.length > 0) {
            matchedBranch = branches[branches.length - 1]
        }

        return {
            dice: diceNotation,
            rolls,
            roll: rollSum,
            statName,
            statBonus,
            modifier,
            formulaMode,
            total,
            formulaText,
            matchedBranch,
        }
    }

    /**
     * Executes a choice: applies item/stat/parameter costs & rewards, evaluates dice checks,
     * and advances to the resolved target paragraph.
     */
    public choose(choice: Choice): IPlaytestChooseResult {
        const appliedCosts: IChoiceModifier[] = []
        const appliedRewards: IChoiceModifier[] = []

        for (const cost of choice.getCosts()) {
            const rawVal = Number(cost.value)
            const amount = Number.isNaN(rawVal) ? 1 : Math.abs(rawVal)
            if (cost.type === 'item') {
                const cur = this.state.inventory[cost.name] ?? 0
                this.state.inventory[cost.name] = cur - amount
            } else {
                const cur = this.state.stats[cost.name] ?? 0
                this.state.stats[cost.name] = cur - amount
            }
            appliedCosts.push(cost)
        }

        for (const reward of choice.getRewards()) {
            const rawVal = Number(reward.value)
            const amount = Number.isNaN(rawVal) ? 1 : Math.abs(rawVal)
            if (reward.type === 'item') {
                const cur = this.state.inventory[reward.name] ?? 0
                this.state.inventory[reward.name] = cur + amount
            } else {
                const cur = this.state.stats[reward.name] ?? 0
                this.state.stats[reward.name] = cur + amount
            }
            appliedRewards.push(reward)
        }

        let targetParagraphId = choice.getToParagraphId()
        let diceResult: IDiceRollResult | undefined

        const diceCheck = choice.getDiceCheck()
        if (diceCheck && Array.isArray(diceCheck.branches) && diceCheck.branches.length > 0) {
            diceResult = this.rollDiceCheck(diceCheck, this.state.stats)
            if (diceResult.matchedBranch?.targetParagraphId) {
                targetParagraphId = diceResult.matchedBranch.targetParagraphId
            }
        }

        if (!targetParagraphId) {
            return {
                targetParagraph: null,
                targetParagraphId: '',
                diceResult,
                appliedCosts,
                appliedRewards,
                error: 'NO_TARGET',
            }
        }

        const targetParagraph = this.goTo(targetParagraphId, choice.getName())
        if (!targetParagraph) {
            return {
                targetParagraph: null,
                targetParagraphId,
                diceResult,
                appliedCosts,
                appliedRewards,
                error: 'TARGET_NOT_FOUND',
            }
        }

        return {
            targetParagraph,
            targetParagraphId,
            diceResult,
            appliedCosts,
            appliedRewards,
        }
    }
}
