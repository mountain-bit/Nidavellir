import { Description, type IDescriptionJSON } from './Description'
import { Tag } from './Tag'
import type { IItemJSON, IItemModifierJSON, RawJsonRecord } from './types/serialization'

export interface IItemModifier {
    id: string
    targetType: 'stat' | 'parameter' | 'skill' | 'custom'
    targetName: string
    value: number | string
    operator?: '+' | '-' | '='
    description?: string
}
export type ItemModifier = IItemModifier

export interface IItemInventoryConfig {
    category: 'weapon' | 'armor' | 'consumable' | 'quest' | 'misc' | string
    slotSize: number
    weight: number
    isConsumable: boolean
    inStartingInventory: boolean
    targetInventoryId?: string
}
export type ItemInventoryConfig = IItemInventoryConfig

export const DEFAULT_ITEM_INVENTORY_CONFIG: IItemInventoryConfig = {
    category: 'misc',
    slotSize: 1,
    weight: 1,
    isConsumable: false,
    inStartingInventory: false,
    targetInventoryId: '',
}

export class Item {
    private id: string = ''
    private name: string = ''
    private description: Description = new Description()
    private tags: Tag[] = []
    private modifiers: IItemModifier[] = []
    private inventoryConfig: IItemInventoryConfig = { ...DEFAULT_ITEM_INVENTORY_CONFIG }

    constructor(
        id: string = '',
        name: string = '',
        description: Description = new Description(),
        tags: Tag[] = [],
        modifiers: IItemModifier[] = [],
        inventoryConfig: Partial<IItemInventoryConfig> = {}
    ) {
        this.id = id
        this.name = name
        this.description = description
        this.tags = Array.isArray(tags) ? tags : []
        this.modifiers = Array.isArray(modifiers) ? modifiers : []
        this.inventoryConfig = {
            ...DEFAULT_ITEM_INVENTORY_CONFIG,
            ...(inventoryConfig || {}),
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

    public getName(): string {
        return this.name
    }

    public setName(name: string): void {
        this.name = name
    }

    public getDescription(): Description {
        return this.description
    }

    public setDescription(description: Description): void {
        this.description = description
    }

    // --- TAGS ---
    public getTags(): Tag[] {
        return this.tags
    }

    public setTags(tags: Tag[]): void {
        this.tags = Array.isArray(tags) ? tags : []
    }

    public addTag(tag: Tag): void {
        if (!tag) return
        if (!this.tags.some(t => t.getId() === tag.getId() || t.getName() === tag.getName())) {
            this.tags.push(tag)
        }
    }

    public removeTag(tagIdOrName: string): void {
        this.tags = this.tags.filter(t => t.getId() !== tagIdOrName && t.getName() !== tagIdOrName)
    }

    public hasTag(tagIdOrName: string): boolean {
        return this.tags.some(t => t.getId() === tagIdOrName || t.getName() === tagIdOrName)
    }

    // --- MODIFIERS ---
    public getModifiers(): IItemModifier[] {
        return this.modifiers
    }

    public setModifiers(modifiers: IItemModifier[]): void {
        this.modifiers = Array.isArray(modifiers) ? modifiers : []
    }

    public addModifier(mod: IItemModifier): void {
        if (!mod) return
        const existingIdx = this.modifiers.findIndex(m => m.id === mod.id)
        if (existingIdx >= 0) {
            this.modifiers[existingIdx] = mod
        } else {
            this.modifiers.push(mod)
        }
    }

    public removeModifier(id: string): void {
        this.modifiers = this.modifiers.filter(m => m.id !== id)
    }

    public hasModifier(idOrTargetName: string): boolean {
        return this.modifiers.some(m => m.id === idOrTargetName || m.targetName === idOrTargetName)
    }

    // --- INVENTORY CONFIG ---
    public getInventoryConfig(): IItemInventoryConfig {
        return { ...this.inventoryConfig }
    }

    public setInventoryConfig(config: Partial<IItemInventoryConfig>): void {
        this.inventoryConfig = {
            ...this.inventoryConfig,
            ...(config || {}),
        }
    }

    public getCategory(): string {
        return this.inventoryConfig.category
    }

    public setCategory(category: string): void {
        this.inventoryConfig.category = category || 'misc'
    }

    public getSlotSize(): number {
        return typeof this.inventoryConfig.slotSize === 'number' &&
            this.inventoryConfig.slotSize >= 0
            ? this.inventoryConfig.slotSize
            : 1
    }

    public setSlotSize(size: number): void {
        this.inventoryConfig.slotSize = typeof size === 'number' && size >= 0 ? size : 1
    }

    public getWeight(): number {
        return typeof this.inventoryConfig.weight === 'number' && this.inventoryConfig.weight >= 0
            ? this.inventoryConfig.weight
            : 1
    }

    public setWeight(weight: number): void {
        this.inventoryConfig.weight = typeof weight === 'number' && weight >= 0 ? weight : 1
    }

    public isConsumable(): boolean {
        return Boolean(this.inventoryConfig.isConsumable)
    }

    public setIsConsumable(val: boolean): void {
        this.inventoryConfig.isConsumable = Boolean(val)
    }

    public isInStartingInventory(): boolean {
        return Boolean(this.inventoryConfig.inStartingInventory)
    }

    public setInStartingInventory(val: boolean): void {
        this.inventoryConfig.inStartingInventory = Boolean(val)
    }

    public getTargetInventoryId(): string {
        return this.inventoryConfig.targetInventoryId || ''
    }

    public setTargetInventoryId(id: string): void {
        this.inventoryConfig.targetInventoryId = id || ''
    }

    // --- SERIALIZATION ---
    public static fromJSON(json: IItemJSON | RawJsonRecord | object | null | undefined): Item {
        if (!json) return new Item('')
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name =
            typeof raw.name === 'string' ? raw.name : typeof raw.nazwa === 'string' ? raw.nazwa : ''
        const descData = (raw.description ?? raw.opis) as IDescriptionJSON | null | undefined
        const description = Description.fromJSON(descData)

        const rawTags = raw.tags ?? raw.tagi ?? []
        const tags = Array.isArray(rawTags)
            ? rawTags.map(t => Tag.fromJSON(t as RawJsonRecord | string))
            : []

        const rawModifiers = raw.modifiers ?? raw.modyfikatory ?? []
        const modifiers: IItemModifier[] = Array.isArray(rawModifiers)
            ? rawModifiers.map((rawMod, idx: number) => {
                  const m = rawMod as IItemModifierJSON
                  return {
                      id: m.id || `mod_${idx}_${Date.now()}`,
                      targetType: m.targetType || m.type || 'stat',
                      targetName: m.targetName || m.name || m.stat || '',
                      value: m.value !== undefined ? m.value : 0,
                      operator: m.operator || '+',
                      description: m.description || m.desc || '',
                  }
              })
            : []

        const rawConfig = ((raw.inventoryConfig ?? raw.inventory) ||
            {}) as Partial<IItemInventoryConfig>
        const inventoryConfig: Partial<IItemInventoryConfig> = {
            category:
                rawConfig.category ||
                (typeof raw.category === 'string' ? raw.category : undefined) ||
                (typeof raw.kategoria === 'string' ? raw.kategoria : undefined) ||
                'misc',
            slotSize:
                typeof rawConfig.slotSize === 'number'
                    ? rawConfig.slotSize
                    : typeof raw.slotSize === 'number'
                      ? raw.slotSize
                      : 1,
            weight:
                typeof rawConfig.weight === 'number'
                    ? rawConfig.weight
                    : typeof raw.weight === 'number'
                      ? raw.weight
                      : 1,
            isConsumable:
                typeof rawConfig.isConsumable === 'boolean'
                    ? rawConfig.isConsumable
                    : typeof raw.isConsumable === 'boolean'
                      ? raw.isConsumable
                      : false,
            inStartingInventory:
                typeof rawConfig.inStartingInventory === 'boolean'
                    ? rawConfig.inStartingInventory
                    : typeof raw.inStartingInventory === 'boolean'
                      ? raw.inStartingInventory
                      : false,
            targetInventoryId:
                rawConfig.targetInventoryId ||
                (typeof raw.targetInventoryId === 'string' ? raw.targetInventoryId : ''),
        }

        return new Item(id, name, description, tags, modifiers, inventoryConfig)
    }

    public toJSON(): IItemJSON {
        return {
            id: this.id,
            name: this.name,
            description: this.description ? this.description.toJSON() : null,
            tags: this.tags.map(t => t.toJSON()),
            modifiers: this.modifiers,
            inventoryConfig: this.inventoryConfig,
            category: this.inventoryConfig.category,
            slotSize: this.inventoryConfig.slotSize,
            weight: this.inventoryConfig.weight,
            isConsumable: this.inventoryConfig.isConsumable,
            inStartingInventory: this.inventoryConfig.inStartingInventory,
            targetInventoryId: this.inventoryConfig.targetInventoryId,
        }
    }
}
