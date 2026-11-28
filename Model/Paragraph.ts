import { Choice } from './Choice'
import { Combat } from './Combat'
import { Description } from './Description'
import { Location } from './Location'
import { NPC } from './NPC'
import { Tag } from './Tag'
import type { IParagraphItemActionJSON } from './types/serialization'

export interface IParagraphItemAction {
    id?: string
    itemId: string
    itemName?: string
    action: 'give' | 'require' | 'remove'
    quantity?: number
    targetInventoryId?: string
    description?: string
}
export type ParagraphItemAction = IParagraphItemAction

export class Paragraph {
    private id: string = ''
    private tags: Tag[] = []
    private characters: NPC[] = []
    private locations: Location[] = []
    private itemActions: IParagraphItemAction[] = []
    private number: number = 0
    private randomizedNumber: number = 0
    private isNumberLocked: boolean = false
    private title: string = ''
    private content: Description = new Description()
    private choices: Choice[] = []
    private hasCombat: boolean = false
    private combat: Combat = new Combat('', '')
    private position: { x: number; y: number } | null = null
    private isStart: boolean = false
    private isEnd: boolean = false

    constructor(
        id: string = '',
        title: string = '',
        content: Description = new Description(),
        choices: Choice[] = [],
        hasCombat: boolean = false,
        combat: Combat = new Combat('', ''),
        tags: Tag[] = [],
        characters: NPC[] = [],
        locations: Location[] | Location | null = [],
        itemActions: IParagraphItemAction[] = []
    ) {
        this.id = id
        this.title = title
        this.content = content
        this.choices = choices
        this.hasCombat = hasCombat
        this.combat = combat
        this.tags = tags
        this.characters = characters
        this.itemActions = Array.isArray(itemActions) ? itemActions : []
        if (Array.isArray(locations)) {
            this.locations = locations
        } else if (locations) {
            this.locations = [locations]
        } else {
            this.locations = []
        }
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

    public getTitle(): string {
        return this.title
    }

    public setTitle(title: string): void {
        this.title = title
    }

    public getName(): string {
        return this.title
    }

    public setName(name: string): void {
        this.title = name
    }

    public randomizeNumber(min: number = 1, max: number = 999): number {
        if (this.randomizedNumber === 0) {
            this.randomizedNumber = Math.floor(Math.random() * (max - min + 1)) + min
        }
        return this.randomizedNumber
    }

    public getContent(): Description {
        return this.content
    }

    public setContent(content: Description): void {
        this.content = content
    }

    public getTags(): Tag[] {
        return this.isStart ? [] : this.tags
    }

    public setTags(tags: Tag[]): void {
        if (this.isStart) {
            this.tags = []
            return
        }
        this.tags = tags
    }

    public addTag(tag: Tag): void {
        if (this.isStart) return
        if (!this.tags.some(t => t.getId() === tag.getId())) {
            this.tags.push(tag)
        }
    }

    public removeTag(tagIdOrName: string): void {
        this.tags = this.tags.filter(t => t.getId() !== tagIdOrName && t.getName() !== tagIdOrName)
    }

    public hasTag(tagIdOrName: string): boolean {
        return (
            !this.isStart &&
            this.tags.some(t => t.getId() === tagIdOrName || t.getName() === tagIdOrName)
        )
    }

    public getCharacters(): NPC[] {
        return this.isStart ? [] : this.characters
    }

    public setCharacters(characters: NPC[]): void {
        if (this.isStart) {
            this.characters = []
            return
        }
        this.characters = characters
    }

    public addCharacter(character: NPC): void {
        if (this.isStart) return
        if (!this.characters.some(c => c.getId() === character.getId())) {
            this.characters.push(character)
        }
    }

    public removeCharacter(idOrName: string): void {
        this.characters = this.characters.filter(
            c => c.getId() !== idOrName && c.getName() !== idOrName
        )
    }

    public getCharacter(idOrName: string): NPC | undefined {
        return this.isStart
            ? undefined
            : this.characters.find(c => c.getId() === idOrName || c.getName() === idOrName)
    }

    public hasCharacter(idOrName: string): boolean {
        return (
            !this.isStart &&
            this.characters.some(c => c.getId() === idOrName || c.getName() === idOrName)
        )
    }

    public getLocations(): Location[] {
        return this.isStart ? [] : this.locations
    }

    public setLocations(locations: Location[]): void {
        if (this.isStart) {
            this.locations = []
            return
        }
        this.locations = locations
    }

    public addLocation(location: Location): void {
        if (this.isStart) return
        if (!this.locations.some(l => l.getId() === location.getId())) {
            this.locations.push(location)
        }
    }

    public removeLocation(idOrName: string): void {
        this.locations = this.locations.filter(
            l => l.getId() !== idOrName && l.getName() !== idOrName
        )
    }

    public hasLocation(idOrName: string): boolean {
        return (
            !this.isStart &&
            this.locations.some(l => l.getId() === idOrName || l.getName() === idOrName)
        )
    }

    public getLocation(): Location | null {
        return this.locations.length > 0 ? this.locations[0] : null
    }

    public setLocation(location: Location | null): void {
        if (!location) {
            this.locations = []
        } else {
            this.locations = [location]
        }
    }

    public getItemActions(): IParagraphItemAction[] {
        return this.isStart ? [] : this.itemActions
    }

    public setItemActions(actions: IParagraphItemAction[]): void {
        if (this.isStart) {
            this.itemActions = []
            return
        }
        this.itemActions = Array.isArray(actions) ? actions : []
    }

    public addItemAction(action: IParagraphItemAction): void {
        if (this.isStart || !action) return
        const existingIdx = this.itemActions.findIndex(
            a =>
                (action.id && a.id === action.id) ||
                (a.itemId && a.itemId === action.itemId && a.action === action.action)
        )
        if (existingIdx >= 0) {
            this.itemActions[existingIdx] = action
        } else {
            this.itemActions.push(action)
        }
    }

    public removeItemAction(idOrItemId: string): void {
        this.itemActions = this.itemActions.filter(
            a => a.id !== idOrItemId && a.itemId !== idOrItemId && a.itemName !== idOrItemId
        )
    }

    public hasItemAction(idOrItemId: string): boolean {
        return (
            !this.isStart &&
            this.itemActions.some(
                a => a.id === idOrItemId || a.itemId === idOrItemId || a.itemName === idOrItemId
            )
        )
    }

    public getItems(): IParagraphItemAction[] {
        return this.getItemActions()
    }

    public getNumber(): number {
        return this.number
    }

    public setNumber(number: number): void {
        this.number = number
    }

    public getRandomizedNumber(): number {
        return this.randomizedNumber
    }

    public setRandomizedNumber(number: number): void {
        this.randomizedNumber = number
    }

    public getIsNumberLocked(): boolean {
        return this.isNumberLocked
    }

    public setIsNumberLocked(locked: boolean): void {
        this.isNumberLocked = locked
    }

    /**
     * Returns effective presentation number for the paragraph.
     * Prioritizes locked manual numbers, followed by randomized numbers,
     * defaulting to 1 for START or fallback. Never returns 0.
     */
    public getDisplayNumber(): number {
        if (this.isNumberLocked && this.number > 0) {
            return this.number
        }
        if (this.isStart && !this.isNumberLocked && this.randomizedNumber <= 0) {
            return 1
        }
        if (this.randomizedNumber > 0) {
            return this.randomizedNumber
        }
        return 1
    }

    public getChoices(): Choice[] {
        return this.choices
    }

    public setChoices(choices: Choice[]): void {
        this.choices = choices
    }

    public hasChoice(id: string): boolean {
        return this.choices.some(p => p.getId() === id)
    }

    public addChoice(choice: Choice): void {
        if (!choice.getFromParagraphId() && this.id) {
            choice.setFromParagraphId(this.id)
        }
        const existingIdx = this.choices.findIndex(p => p.getId() === choice.getId())
        if (existingIdx !== -1) {
            this.choices[existingIdx] = choice
            return
        }
        this.choices.push(choice)
    }

    public removeChoice(id: string): void {
        this.choices = this.choices.filter(p => p.getId() !== id && p.getToParagraphId() !== id)
    }

    public getChoice(id: string): Choice | undefined {
        return this.choices.find(p => p.getId() === id || p.getToParagraphId() === id)
    }

    public getHasCombat(): boolean {
        return this.hasCombat
    }

    public setHasCombat(hasCombat: boolean): void {
        this.hasCombat = hasCombat
    }

    public getCombat(): Combat {
        return this.combat
    }

    public setCombat(combat: Combat): void {
        this.combat = combat
    }

    public getPosition(): { x: number; y: number } | null {
        return this.position
    }

    public setPosition(pos: { x: number; y: number } | null): void {
        this.position = pos
    }

    public getIsStart(): boolean {
        return this.isStart
    }

    public setIsStart(isStart: boolean): void {
        this.isStart = Boolean(isStart)
        if (this.isStart) {
            this.isEnd = false
            this.tags = []
            this.characters = []
            this.locations = []
            if (this.content) {
                if (typeof this.content.setSummary === 'function') this.content.setSummary('')
                if (typeof this.content.setText === 'function') this.content.setText('')
                if (typeof this.content.setFilePath === 'function') this.content.setFilePath('')
            }
        }
    }

    public getIsEnd(): boolean {
        return this.isEnd
    }

    public setIsEnd(isEnd: boolean): void {
        this.isEnd = Boolean(isEnd)
        if (this.isEnd) {
            this.isStart = false
        }
    }

    public static fromJSON(json: Record<string, unknown> | null | undefined): Paragraph {
        if (!json) return new Paragraph('')
        const rawTags = Array.isArray(json.tags) ? json.tags : []
        const tagsParsed = rawTags.map(t => Tag.fromJSON(t as Record<string, unknown>))
        const title =
            typeof json.title === 'string'
                ? json.title
                : typeof json.name === 'string'
                  ? json.name
                  : ''
        const content = json.content as Record<string, unknown> | undefined
        const rawChoices = Array.isArray(json.choices) ? json.choices : []
        const paragraphId = typeof json.id === 'string' ? json.id : ''
        const seenChoiceIds = new Set<string>()
        const choices: Choice[] = []
        for (const rawChoice of rawChoices) {
            const ch = Choice.fromJSON(rawChoice as Record<string, unknown>)
            if (!ch.getFromParagraphId() && paragraphId) {
                ch.setFromParagraphId(paragraphId)
            }
            if (ch.getId() && seenChoiceIds.has(ch.getId())) {
                continue
            }
            if (ch.getId()) seenChoiceIds.add(ch.getId())
            choices.push(ch)
        }
        const hasCombat = typeof json.hasCombat === 'boolean' ? json.hasCombat : false
        const combatData = json.combat as Record<string, unknown> | undefined

        const rawCharacters = Array.isArray(json.characters) ? json.characters : []
        const charactersParsed = rawCharacters.map(c => NPC.fromJSON(c as Record<string, unknown>))
        const rawLocations = Array.isArray(json.locations) ? json.locations : []
        let locationsParsed: Location[] = rawLocations.map(l =>
            Location.fromJSON(l as Record<string, unknown>)
        )
        if (locationsParsed.length === 0) {
            const locationData = json.location as Record<string, unknown> | undefined
            if (locationData) {
                locationsParsed = [Location.fromJSON(locationData)]
            }
        }

        const rawItemActions = json.itemActions ?? json.items ?? json.przedmioty ?? []
        const itemActionsParsed: IParagraphItemAction[] = Array.isArray(rawItemActions)
            ? rawItemActions.map((rawIt, idx: number) => {
                  if (typeof rawIt === 'string') {
                      return {
                          id: `act_${idx}_${Date.now()}`,
                          itemId: rawIt,
                          itemName: rawIt,
                          action: 'give',
                          quantity: 1,
                      }
                  }
                  const it = rawIt as IParagraphItemActionJSON
                  return {
                      id: it.id || `act_${idx}_${Date.now()}`,
                      itemId: it.itemId || it.id || '',
                      itemName: it.itemName || it.name || '',
                      action:
                          it.action === 'require' || it.action === 'remove' ? it.action : 'give',
                      quantity: typeof it.quantity === 'number' ? it.quantity : 1,
                      targetInventoryId: it.targetInventoryId || '',
                      description: it.description || '',
                  }
              })
            : []

        const p = new Paragraph(
            paragraphId,
            title,
            Description.fromJSON(content),
            choices,
            hasCombat,
            combatData ? Combat.fromJSON(combatData) : new Combat('', ''),
            tagsParsed,
            charactersParsed,
            locationsParsed,
            itemActionsParsed
        )
        if (typeof json.number === 'number') p.number = json.number
        if (typeof json.randomizedNumber === 'number') p.randomizedNumber = json.randomizedNumber
        if (typeof json.isNumberLocked === 'boolean') p.isNumberLocked = json.isNumberLocked
        if (typeof json.isStart === 'boolean') {
            p.isStart = json.isStart
        } else if (p.id === 'start' || p.id === 'START') {
            p.isStart = true
        }
        if (typeof json.isEnd === 'boolean') {
            p.isEnd = json.isEnd
        }

        if (p.isStart) {
            p.isEnd = false
            p.tags = []
            p.characters = []
            p.locations = []
            p.itemActions = []
            if (p.content) {
                if (typeof p.content.setSummary === 'function') p.content.setSummary('')
                if (typeof p.content.setText === 'function') p.content.setText('')
                if (typeof p.content.setFilePath === 'function') p.content.setFilePath('')
            }
        }

        if (json.position && typeof json.position === 'object') {
            const pos = json.position as Record<string, unknown>
            if (typeof pos.x === 'number' && typeof pos.y === 'number') {
                p.position = { x: pos.x, y: pos.y }
            }
        }

        return p
    }

    public toJSON(): Record<string, unknown> {
        return {
            id: this.id,
            title: this.title,
            content: this.content ? this.content.toJSON() : null,
            choices: this.choices.map(c => c.toJSON()),
            hasCombat: this.hasCombat,
            combat: this.combat ? this.combat.toJSON() : null,
            tags: this.tags.map(t => t.toJSON()),
            characters: this.characters.map(c => c.toJSON()),
            locations: this.locations.map(l => l.toJSON()),
            location: this.locations.length > 0 ? this.locations[0].toJSON() : null,
            itemActions: this.itemActions,
            items: this.itemActions,
            number: this.number,
            randomizedNumber: this.randomizedNumber,
            isNumberLocked: this.isNumberLocked,
            position: this.position,
            isStart: this.isStart,
            isEnd: this.isEnd,
        }
    }
}
