import { DEFAULT_INVENTORY_NAME } from './constants'
import { Item } from './Item'
import type { IInventoryJSON, IItemJSON, RawJsonRecord } from './types/serialization'

export class Inventory {
    private id: string = ''
    private name: string = ''
    private capacity: number = 0 // 0 means unlimited slots
    private items: Item[] = []

    constructor(
        id: string = '',
        name: string = DEFAULT_INVENTORY_NAME,
        capacity: number = 0,
        items: Item[] = []
    ) {
        this.id = id || `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        this.name = name || DEFAULT_INVENTORY_NAME
        this.capacity = typeof capacity === 'number' && capacity >= 0 ? capacity : 0
        this.items = Array.isArray(items) ? items : []
    }

    public getId(): string {
        return this.id
    }

    public setId(id: string): void {
        this.id = id
    }

    public hasId(): boolean {
        return Boolean(this.id)
    }

    public getName(): string {
        return this.name
    }

    public setName(name: string): void {
        this.name = name
    }

    public getCapacity(): number {
        return this.capacity
    }

    public setCapacity(capacity: number): void {
        this.capacity = typeof capacity === 'number' && capacity >= 0 ? capacity : 0
    }

    public isUnlimited(): boolean {
        return this.capacity === 0
    }

    public getItems(): Item[] {
        return this.items
    }

    public setItems(items: Item[]): void {
        this.items = Array.isArray(items) ? items : []
    }

    public getUsedSlots(): number {
        return this.items.reduce((acc, it) => {
            const size =
                typeof it.getSlotSize === 'function'
                    ? it.getSlotSize()
                    : typeof (it as { slotSize?: number }).slotSize === 'number'
                      ? (it as { slotSize?: number }).slotSize!
                      : 1
            return acc + (typeof size === 'number' && size >= 0 ? size : 1)
        }, 0)
    }

    public canAddItem(item: Item): boolean {
        if (this.isUnlimited()) return true
        const size =
            typeof item.getSlotSize === 'function'
                ? item.getSlotSize()
                : typeof (item as { slotSize?: number }).slotSize === 'number'
                  ? (item as { slotSize?: number }).slotSize!
                  : 1
        const needed = typeof size === 'number' && size >= 0 ? size : 1
        return this.getUsedSlots() + needed <= this.capacity
    }

    public addItem(item: Item): boolean {
        if (!this.canAddItem(item)) {
            return false
        }
        this.items.push(item)
        return true
    }

    public removeItem(id: string): void {
        this.items = this.items.filter(it => it.getId() !== id && it.getName() !== id)
    }

    public hasItem(id: string): boolean {
        return this.items.some(it => it.getId() === id || it.getName() === id)
    }

    public getFreeSlots(): number {
        if (this.isUnlimited()) return Infinity
        return Math.max(0, this.capacity - this.getUsedSlots())
    }

    public isFull(): boolean {
        if (this.isUnlimited()) return false
        return this.getUsedSlots() >= this.capacity
    }

    public toJSON(): IInventoryJSON {
        return {
            id: this.id,
            name: this.name,
            capacity: this.capacity,
            items: this.items.map(it =>
                typeof it.toJSON === 'function' ? it.toJSON() : (it as unknown as IItemJSON)
            ),
        }
    }

    public static fromJSON(
        json: IInventoryJSON | RawJsonRecord | object | null | undefined
    ): Inventory {
        if (!json) return new Inventory()
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name =
            typeof raw.name === 'string'
                ? raw.name
                : typeof raw.nazwa === 'string'
                  ? raw.nazwa
                  : DEFAULT_INVENTORY_NAME
        const capacity =
            typeof raw.capacity === 'number'
                ? raw.capacity
                : typeof raw.pojemnosc === 'number'
                  ? raw.pojemnosc
                  : typeof raw.maxSlots === 'number'
                    ? raw.maxSlots
                    : 0
        const rawItems = raw.items || raw.przedmioty || []
        const items = Array.isArray(rawItems)
            ? rawItems.map(it => Item.fromJSON(it as RawJsonRecord))
            : []
        return new Inventory(id, name, capacity, items)
    }
}
