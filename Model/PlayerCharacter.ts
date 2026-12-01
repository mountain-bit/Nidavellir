import { BaseCharacter, type IBaseCharacterProps, type ICustomAttribute } from './BaseCharacter'
import { CharacterClass } from './CharacterClass'
import { DEFAULT_INVENTORY_ID, DEFAULT_INVENTORY_NAME } from './constants'
import { Description, type IDescriptionJSON } from './Description'
import { Feature } from './Feature'
import { Inventory } from './Inventory'
import { Item } from './Item'
import { Parameter } from './Parameter'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { IPlayerCharacterJSON, RawJsonRecord } from './types/serialization'

export interface IPlayerCharacterProps extends IBaseCharacterProps {
    items?: Item[]
    inventories?: Inventory[]
    characterClass?: CharacterClass | null
}

export class PlayerCharacter extends BaseCharacter {
    private inventories: Inventory[] = []
    private characterClass: CharacterClass | null = null

    constructor(
        id: string = '',
        name: string = '',
        description: Description | IDescriptionJSON | string | null = new Description(),
        stats: Stat[] = [],
        skills: Skill[] = [],
        features: Feature[] = [],
        items: Item[] = [],
        characterClass: CharacterClass | null = null,
        avatar: string = 'warrior',
        parameters: Parameter[] = [],
        tags: Tag[] = [],
        customAttributes: ICustomAttribute[] = [],
        inventories: Inventory[] = []
    ) {
        super(
            id,
            name,
            description,
            stats,
            skills,
            features,
            tags,
            avatar,
            parameters,
            customAttributes
        )
        this.characterClass = characterClass
        if (Array.isArray(inventories) && inventories.length > 0) {
            this.inventories = inventories
        } else if (Array.isArray(items) && items.length > 0) {
            this.inventories = [
                new Inventory(DEFAULT_INVENTORY_ID, DEFAULT_INVENTORY_NAME, 0, [...items]),
            ]
        } else {
            this.inventories = []
        }
    }

    public static create(props: IPlayerCharacterProps = {}): PlayerCharacter {
        return new PlayerCharacter(
            props.id ?? '',
            props.name ?? '',
            props.description ?? new Description(),
            props.stats ?? [],
            props.skills ?? [],
            props.features ?? [],
            props.items ?? [],
            props.characterClass ?? null,
            props.avatar ?? 'warrior',
            props.parameters ?? [],
            props.tags ?? [],
            props.customAttributes ?? [],
            props.inventories ?? []
        )
    }

    public getInventories(): Inventory[] {
        return this.inventories
    }

    public setInventories(inventories: Inventory[]): void {
        this.inventories = Array.isArray(inventories) ? inventories : []
    }

    public addInventory(inventory: Inventory): void {
        if (!this.inventories.some(inv => inv.getId() === inventory.getId() && inv.hasId())) {
            this.inventories.push(inventory)
        }
    }

    public removeInventory(id: string): void {
        this.inventories = this.inventories.filter(
            inv => inv.getId() !== id && inv.getName() !== id
        )
    }

    public getInventory(id: string): Inventory | undefined {
        return this.inventories.find(inv => inv.getId() === id || inv.getName() === id)
    }

    public getItems(): Item[] {
        const allItems: Item[] = []
        this.inventories.forEach(inv => {
            if (inv && typeof inv.getItems === 'function') {
                allItems.push(...inv.getItems())
            }
        })
        return allItems
    }

    public setItems(items: Item[]): void {
        const cleanItems = Array.isArray(items) ? items : []
        if (this.inventories.length === 0) {
            if (cleanItems.length > 0) {
                this.inventories = [
                    new Inventory(DEFAULT_INVENTORY_ID, DEFAULT_INVENTORY_NAME, 0, cleanItems),
                ]
            }
            return
        }
        const defaultInv = this.getInventory(DEFAULT_INVENTORY_ID) ?? this.inventories[0]
        defaultInv.setItems(cleanItems)
    }

    public getItem(id: string): Item | undefined {
        return this.getItems().find(p => p.getId() === id || p.getName() === id)
    }

    public addItem(item: Item, inventoryId?: string): boolean {
        if (this.inventories.length === 0) {
            this.inventories.push(
                new Inventory(DEFAULT_INVENTORY_ID, DEFAULT_INVENTORY_NAME, 0, [item])
            )
            return true
        }
        const targetInv = inventoryId
            ? this.getInventory(inventoryId) || this.inventories[0]
            : this.inventories[0]
        return targetInv.addItem(item)
    }

    public removeItem(id: string): void {
        this.inventories.forEach(inv => inv.removeItem(id))
    }

    public hasItem(id: string): boolean {
        return this.getItems().some(p => p.getId() === id || p.getName() === id)
    }

    public getCharacterClass(): CharacterClass | undefined {
        return this.characterClass || undefined
    }

    public setCharacterClass(characterClass: CharacterClass | null): void {
        this.characterClass = characterClass
    }

    public static fromJSON(
        json: IPlayerCharacterJSON | RawJsonRecord | object | null | undefined
    ): PlayerCharacter {
        if (!json) return new PlayerCharacter()
        const raw = json as RawJsonRecord
        const parsed = BaseCharacter.parseBaseFields(raw)
        const itemsData = Array.isArray(raw.items) ? raw.items : []
        const parsedItems = itemsData.map(p => Item.fromJSON(p as RawJsonRecord))

        let inventories: Inventory[] = []
        if (Array.isArray(raw.inventories) && raw.inventories.length > 0) {
            inventories = raw.inventories.map(inv => Inventory.fromJSON(inv as RawJsonRecord))
        } else if (parsedItems.length > 0) {
            inventories = [
                new Inventory(DEFAULT_INVENTORY_ID, DEFAULT_INVENTORY_NAME, 0, parsedItems),
            ]
        }

        const classData = raw.characterClass as RawJsonRecord | null | undefined
        return new PlayerCharacter(
            parsed.id,
            parsed.name,
            parsed.description,
            parsed.stats,
            parsed.skills,
            parsed.features,
            [],
            classData ? CharacterClass.fromJSON(classData) : null,
            parsed.avatar,
            parsed.parameters,
            parsed.tags,
            parsed.customAttributes,
            inventories
        )
    }

    public toJSON(): IPlayerCharacterJSON {
        return {
            ...this.serializeBaseFields(),
            items: this.getItems().map(i => i.toJSON()),
            inventories: this.inventories.map(inv => inv.toJSON()),
            characterClass: this.characterClass ? this.characterClass.toJSON() : null,
        }
    }
}
