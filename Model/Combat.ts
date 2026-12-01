import { Description, type IDescriptionJSON } from './Description'
import { NPC } from './NPC'
import type {
    ICombatJSON,
    ICombatOpponentJSON,
    ICombatOutcomeJSON,
    RawJsonRecord,
} from './types/serialization'

export interface ICombatOutcome {
    id: string
    name: string
    targetParagraphId: string
    description?: string
}
export type CombatOutcome = ICombatOutcome

export interface ICombatOpponent {
    id: string
    npcId: string
    name: string
    avatar: string
    overriddenStats: Record<string, string | number>
}
export type CombatOpponent = ICombatOpponent

export class Combat {
    private id: string = ''
    private name: string = ''
    private victoryDescription: Description = new Description()
    private defeatDescription: Description = new Description()
    private drawDescription: Description = new Description()
    private opponents: NPC[] = []
    private combatOpponents: ICombatOpponent[] = []
    private outcomes: ICombatOutcome[] = []
    private visibleStatIds: string[] = []

    constructor(
        id: string = '',
        name: string = '',
        victoryDescription: Description = new Description(),
        defeatDescription: Description = new Description(),
        drawDescription: Description = new Description(),
        opponents: NPC[] = [],
        combatOpponents: CombatOpponent[] = [],
        outcomes: CombatOutcome[] = [],
        visibleStatIds: string[] = []
    ) {
        this.id = id
        this.name = name
        this.victoryDescription = victoryDescription
        this.defeatDescription = defeatDescription
        this.drawDescription = drawDescription
        this.opponents = opponents
        this.combatOpponents = combatOpponents
        this.outcomes = outcomes
        this.visibleStatIds = visibleStatIds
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

    public getVictoryDescription(): Description {
        return this.victoryDescription
    }

    public setVictoryDescription(description: Description): void {
        this.victoryDescription = description
    }

    public getDefeatDescription(): Description {
        return this.defeatDescription
    }

    public setDefeatDescription(description: Description): void {
        this.defeatDescription = description
    }

    public getDrawDescription(): Description {
        return this.drawDescription
    }

    public setDrawDescription(description: Description): void {
        this.drawDescription = description
    }

    /** @deprecated Prefer getCombatOpponents() with npcId + overriddenStats. */
    public getOpponents(): NPC[] {
        return this.opponents
    }

    /** @deprecated Prefer setCombatOpponents() with npcId + overriddenStats. */
    public setOpponents(opponents: NPC[]): void {
        this.opponents = opponents
    }

    /** @deprecated Prefer addCombatOpponent() with npcId + overriddenStats. */
    public addOpponent(opponent: NPC): void {
        this.opponents.push(opponent)
    }

    /** @deprecated Prefer removeCombatOpponent(id). */
    public removeOpponent(opponent: NPC | string): void {
        const targetId =
            typeof opponent === 'string'
                ? opponent
                : typeof opponent?.getId === 'function'
                  ? opponent.getId()
                  : ((opponent as unknown as { id?: string })?.id ?? '')
        this.opponents = this.opponents.filter(p => {
            if (p === opponent) return false
            if (!targetId) return true
            const pId =
                typeof p?.getId === 'function'
                    ? p.getId()
                    : ((p as unknown as { id?: string })?.id ?? '')
            return pId !== targetId
        })
    }

    public getCombatOpponents(): CombatOpponent[] {
        return this.combatOpponents
    }

    public setCombatOpponents(opponents: CombatOpponent[]): void {
        this.combatOpponents = opponents
    }

    public addCombatOpponent(opponent: CombatOpponent): void {
        this.combatOpponents.push(opponent)
    }

    public removeCombatOpponent(id: string): void {
        this.combatOpponents = this.combatOpponents.filter(o => o.id !== id)
    }

    public updateCombatOpponent(id: string, updates: Partial<CombatOpponent>): void {
        const index = this.combatOpponents.findIndex(o => o.id === id)
        if (index !== -1) {
            this.combatOpponents[index] = {
                ...this.combatOpponents[index],
                ...updates,
                overriddenStats: {
                    ...this.combatOpponents[index].overriddenStats,
                    ...(updates.overriddenStats || {}),
                },
            }
        }
    }

    public getOutcomes(): CombatOutcome[] {
        return this.outcomes
    }

    public setOutcomes(outcomes: CombatOutcome[]): void {
        this.outcomes = outcomes
    }

    public addOutcome(outcome: CombatOutcome): void {
        const existingIdx = this.outcomes.findIndex(
            o =>
                (outcome.id && o.id === outcome.id) ||
                (o.targetParagraphId === outcome.targetParagraphId && o.name === outcome.name)
        )
        if (existingIdx !== -1) {
            this.outcomes[existingIdx] = {
                ...this.outcomes[existingIdx],
                ...outcome,
            }
            return
        }
        this.outcomes.push(outcome)
    }

    public removeOutcome(id: string): void {
        this.outcomes = this.outcomes.filter(o => o.id !== id)
    }

    public updateOutcome(id: string, updates: Partial<CombatOutcome>): void {
        const index = this.outcomes.findIndex(o => o.id === id)
        if (index !== -1) {
            this.outcomes[index] = {
                ...this.outcomes[index],
                ...updates,
            }
        }
    }

    public getVisibleStatIds(): string[] {
        return this.visibleStatIds
    }

    public setVisibleStatIds(ids: string[]): void {
        this.visibleStatIds = ids
    }

    public toggleVisibleStatId(id: string): void {
        if (this.visibleStatIds.includes(id)) {
            this.visibleStatIds = this.visibleStatIds.filter(i => i !== id)
        } else {
            this.visibleStatIds.push(id)
        }
    }

    public static fromJSON(json: ICombatJSON | RawJsonRecord | null | undefined): Combat {
        if (!json) return new Combat('', '')
        const name = typeof json.name === 'string' ? json.name : ''
        const w = new Combat(typeof json.id === 'string' ? json.id : '', name)
        if (json.victoryDescription) {
            w.setVictoryDescription(
                Description.fromJSON(json.victoryDescription as IDescriptionJSON)
            )
        }
        if (json.defeatDescription) {
            w.setDefeatDescription(Description.fromJSON(json.defeatDescription as IDescriptionJSON))
        }
        if (json.drawDescription) {
            w.setDrawDescription(Description.fromJSON(json.drawDescription as IDescriptionJSON))
        }
        if (Array.isArray(json.opponents)) {
            json.opponents.forEach(p => w.addOpponent(NPC.fromJSON(p as RawJsonRecord)))
        }
        if (Array.isArray(json.combatOpponents)) {
            w.setCombatOpponents(
                json.combatOpponents.map(rawOpp => {
                    const o = rawOpp as ICombatOpponentJSON
                    return {
                        id: String(o.id || ''),
                        npcId: String(o.npcId || ''),
                        name: String(o.name || ''),
                        avatar: String(o.avatar || 'warrior'),
                        overriddenStats:
                            typeof o.overriddenStats === 'object' && o.overriddenStats
                                ? { ...(o.overriddenStats as Record<string, string | number>) }
                                : {},
                    }
                })
            )
        }
        if (Array.isArray(json.outcomes)) {
            const seenOutcomeKeys = new Set<string>()
            const parsedOutcomes: CombatOutcome[] = []
            for (const rawOutcome of json.outcomes) {
                const o = rawOutcome as ICombatOutcomeJSON
                const id = String(o.id || '')
                const outName = String(o.name || '')
                const targetParagraphId = String(o.targetParagraphId || '')
                const key = id ? `id:${id}` : `target:${targetParagraphId}:${outName}`
                if (seenOutcomeKeys.has(key)) continue
                seenOutcomeKeys.add(key)
                parsedOutcomes.push({
                    id,
                    name: outName,
                    targetParagraphId,
                    description: typeof o.description === 'string' ? o.description : '',
                })
            }
            w.setOutcomes(parsedOutcomes)
        }
        if (Array.isArray(json.visibleStatIds)) {
            w.setVisibleStatIds(json.visibleStatIds.map(s => String(s)))
        }
        return w
    }

    public toJSON(): ICombatJSON {
        return {
            id: this.id,
            name: this.name,
            victoryDescription: this.victoryDescription.toJSON(),
            defeatDescription: this.defeatDescription.toJSON(),
            drawDescription: this.drawDescription.toJSON(),
            opponents: this.opponents.map(o => o.toJSON()),
            combatOpponents: this.combatOpponents,
            outcomes: this.outcomes,
            visibleStatIds: this.visibleStatIds,
        }
    }
}
