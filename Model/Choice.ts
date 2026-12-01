import { Condition } from './Condition'
import { Description } from './Description'
import type { IChoiceJSON, RawJsonRecord } from './types/serialization'

export interface IChoiceModifier {
    id?: string
    type: 'item' | 'stat' | 'parameter' | 'custom'
    name: string
    value: number
    description?: string
}
export type ChoiceModifier = IChoiceModifier

export type DiceComparisonOperator = '>=' | '<=' | '>' | '<' | '==' | '!='
export type DiceBranchMode = 'range' | 'comparison'
export type DiceFormulaMode = 'dice_only' | 'stat_plus_dice' | 'stat_minus_dice' | 'dice_vs_stat'

export interface IDiceBranch {
    id?: string
    mode?: DiceBranchMode
    min: number
    max: number
    operator?: DiceComparisonOperator
    threshold?: number
    compareToStat?: string
    targetParagraphId: string
    description?: string
}
export type DiceBranch = IDiceBranch

export interface IChoiceDiceCheck {
    dice: string // e.g. '1k6', '2k6', '1k20', '1k100'
    stat?: string // optional stat modifier, e.g. 'Zręczność'
    formulaMode?: DiceFormulaMode
    modifier?: number
    description?: string
    branches: IDiceBranch[]
}
export type ChoiceDiceCheck = IChoiceDiceCheck

export interface IChoiceProps {
    id?: string
    name?: string
    fromParagraphId?: string
    toParagraphId?: string
    condition?: Condition | null
    description?: Description
    costs?: ChoiceModifier[]
    rewards?: ChoiceModifier[]
    diceCheck?: ChoiceDiceCheck | null
    isCombatOutcome?: boolean
}

export class Choice {
    private id: string = ''
    private name: string = ''
    private fromParagraphId: string = ''
    private toParagraphId: string = ''
    private condition: Condition | null = null
    private description: Description = new Description()
    private costs: ChoiceModifier[] = []
    private rewards: ChoiceModifier[] = []
    private diceCheck: ChoiceDiceCheck | null = null
    private isCombatOutcome: boolean = false

    constructor(
        id: string = '',
        name: string = '',
        fromParagraphId: string = '',
        toParagraphId: string = '',
        condition: Condition | null = null,
        description: Description = new Description(),
        costs: ChoiceModifier[] = [],
        rewards: ChoiceModifier[] = [],
        diceCheck: ChoiceDiceCheck | null = null,
        isCombatOutcome: boolean = false
    ) {
        this.id = id
        this.name = name
        this.fromParagraphId = fromParagraphId
        this.toParagraphId = toParagraphId
        this.condition = condition
        this.description = description
        this.costs = Array.isArray(costs) ? costs : []
        this.rewards = Array.isArray(rewards) ? rewards : []
        this.diceCheck = diceCheck || null
        this.isCombatOutcome = Boolean(isCombatOutcome)
    }

    public static create(props: IChoiceProps = {}): Choice {
        return new Choice(
            props.id ?? '',
            props.name ?? '',
            props.fromParagraphId ?? '',
            props.toParagraphId ?? '',
            props.condition ?? null,
            props.description ?? new Description(),
            props.costs ?? [],
            props.rewards ?? [],
            props.diceCheck ?? null,
            props.isCombatOutcome ?? false
        )
    }

    public getId(): string {
        return this.id
    }

    public setId(id: string): void {
        this.id = id
    }

    public hasId(): boolean {
        return this.id !== ''
    }

    public getName(): string {
        return this.name
    }

    public setName(name: string): void {
        this.name = name
    }

    public getFromParagraphId(): string {
        return this.fromParagraphId
    }

    public setFromParagraphId(id: string): void {
        this.fromParagraphId = id
    }

    public getToParagraphId(): string {
        return this.toParagraphId
    }

    public getTargetId(): string {
        return this.toParagraphId
    }

    public getTargetParagraphId(): string {
        return this.toParagraphId
    }

    public getTitle(): string {
        return this.name
    }

    public setToParagraphId(id: string): void {
        this.toParagraphId = id
    }

    public getCondition(): Condition | null {
        return this.condition
    }

    public hasCondition(): boolean {
        return this.condition !== null
    }

    public setCondition(condition: Condition | null): void {
        this.condition = condition
    }

    public getDescription(): Description {
        return this.description
    }

    public setDescription(description: Description): void {
        this.description = description
    }

    public getCosts(): ChoiceModifier[] {
        return this.costs
    }

    public setCosts(costs: ChoiceModifier[]): void {
        this.costs = Array.isArray(costs) ? costs : []
    }

    public addCost(cost: ChoiceModifier): void {
        this.costs.push(cost)
    }

    public removeCost(idOrName: string): void {
        this.costs = this.costs.filter(c => c.id !== idOrName && c.name !== idOrName)
    }

    public hasCosts(): boolean {
        return this.costs.length > 0
    }

    public getRewards(): ChoiceModifier[] {
        return this.rewards
    }

    public setRewards(rewards: ChoiceModifier[]): void {
        this.rewards = Array.isArray(rewards) ? rewards : []
    }

    public getIsCombatOutcome(): boolean {
        return this.isCombatOutcome
    }

    public setIsCombatOutcome(isCombatOutcome: boolean): void {
        this.isCombatOutcome = Boolean(isCombatOutcome)
    }

    public addReward(reward: ChoiceModifier): void {
        this.rewards.push(reward)
    }

    public removeReward(idOrName: string): void {
        this.rewards = this.rewards.filter(r => r.id !== idOrName && r.name !== idOrName)
    }

    public hasRewards(): boolean {
        return this.rewards.length > 0
    }

    public getDiceCheck(): ChoiceDiceCheck | null {
        return this.diceCheck
    }

    public setDiceCheck(diceCheck: ChoiceDiceCheck | null): void {
        this.diceCheck = diceCheck
    }

    public hasDiceCheck(): boolean {
        return Boolean(
            this.diceCheck && this.diceCheck.branches && this.diceCheck.branches.length > 0
        )
    }

    public static fromJSON(json: IChoiceJSON | RawJsonRecord | null | undefined): Choice {
        if (!json) return new Choice('')
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name = typeof raw.name === 'string' ? raw.name : ''
        const fromParagraphId =
            typeof raw.fromParagraphId === 'string'
                ? raw.fromParagraphId
                : typeof raw.sourceParagraphId === 'string'
                  ? raw.sourceParagraphId
                  : ''
        const toParagraphId =
            typeof raw.toParagraphId === 'string'
                ? raw.toParagraphId
                : typeof raw.targetParagraphId === 'string'
                  ? raw.targetParagraphId
                  : typeof raw.targetId === 'string'
                    ? raw.targetId
                    : !raw.diceCheck
                      ? id
                      : ''

        const choice = new Choice(id, name, fromParagraphId, toParagraphId)
        if (raw.condition && typeof raw.condition === 'object') {
            choice.setCondition(Condition.fromJSON(raw.condition as RawJsonRecord))
        }
        if (raw.description && typeof raw.description === 'object') {
            choice.setDescription(Description.fromJSON(raw.description as RawJsonRecord))
        }
        if (Array.isArray(raw.costs)) {
            choice.setCosts(
                raw.costs.map((rawC: unknown) => {
                    const c = (rawC && typeof rawC === 'object' ? rawC : {}) as RawJsonRecord
                    return {
                        id: typeof c.id === 'string' ? c.id : undefined,
                        type: (c.type as 'item' | 'stat' | 'parameter' | 'custom') || 'item',
                        name: typeof c.name === 'string' ? c.name : '',
                        value: typeof c.value === 'number' ? c.value : 1,
                        description: typeof c.description === 'string' ? c.description : undefined,
                    }
                })
            )
        }
        if (Array.isArray(raw.rewards)) {
            choice.setRewards(
                raw.rewards.map((rawR: unknown) => {
                    const r = (rawR && typeof rawR === 'object' ? rawR : {}) as RawJsonRecord
                    return {
                        id: typeof r.id === 'string' ? r.id : undefined,
                        type: (r.type as 'item' | 'stat' | 'parameter' | 'custom') || 'item',
                        name: typeof r.name === 'string' ? r.name : '',
                        value: typeof r.value === 'number' ? r.value : 1,
                        description: typeof r.description === 'string' ? r.description : undefined,
                    }
                })
            )
        }
        if (raw.diceCheck && typeof raw.diceCheck === 'object') {
            const rawDc = raw.diceCheck as RawJsonRecord
            const branches: DiceBranch[] = Array.isArray(rawDc.branches)
                ? rawDc.branches.map((rawB: unknown) => {
                      const b = (rawB && typeof rawB === 'object' ? rawB : {}) as RawJsonRecord
                      const validModes = ['range', 'comparison']
                      const mode: DiceBranchMode =
                          typeof b.mode === 'string' && validModes.includes(b.mode)
                              ? (b.mode as DiceBranchMode)
                              : 'range'
                      const validOps = ['>=', '<=', '>', '<', '==', '!=']
                      const operator: DiceComparisonOperator | undefined =
                          typeof b.operator === 'string' && validOps.includes(b.operator)
                              ? (b.operator as DiceComparisonOperator)
                              : undefined
                      return {
                          id: typeof b.id === 'string' ? b.id : undefined,
                          mode,
                          min: typeof b.min === 'number' ? b.min : 1,
                          max: typeof b.max === 'number' ? b.max : 6,
                          operator,
                          threshold: typeof b.threshold === 'number' ? b.threshold : undefined,
                          compareToStat:
                              typeof b.compareToStat === 'string' ? b.compareToStat : undefined,
                          targetParagraphId:
                              typeof b.targetParagraphId === 'string'
                                  ? b.targetParagraphId
                                  : typeof b.targetId === 'string'
                                    ? b.targetId
                                    : '',
                          description:
                              typeof b.description === 'string' ? b.description : undefined,
                      }
                  })
                : []
            const validFormulaModes = [
                'dice_only',
                'stat_plus_dice',
                'stat_minus_dice',
                'dice_vs_stat',
            ]
            const formulaMode: DiceFormulaMode | undefined =
                typeof rawDc.formulaMode === 'string' &&
                validFormulaModes.includes(rawDc.formulaMode)
                    ? (rawDc.formulaMode as DiceFormulaMode)
                    : undefined
            choice.setDiceCheck({
                dice: typeof rawDc.dice === 'string' ? rawDc.dice : '1k6',
                stat: typeof rawDc.stat === 'string' ? rawDc.stat : undefined,
                formulaMode,
                modifier: typeof rawDc.modifier === 'number' ? rawDc.modifier : undefined,
                description: typeof rawDc.description === 'string' ? rawDc.description : undefined,
                branches,
            })
        }
        if (typeof raw.isCombatOutcome === 'boolean') {
            choice.setIsCombatOutcome(raw.isCombatOutcome)
        }
        return choice
    }

    public toJSON(): IChoiceJSON {
        return {
            id: this.id,
            name: this.name,
            fromParagraphId: this.fromParagraphId,
            toParagraphId: this.toParagraphId,
            condition: this.condition ? this.condition.toJSON() : null,
            description: this.description ? this.description.toJSON() : null,
            costs: this.costs,
            rewards: this.rewards,
            diceCheck: this.diceCheck,
            isCombatOutcome: this.isCombatOutcome,
        }
    }
}
