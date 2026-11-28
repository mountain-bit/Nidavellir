import { DEFAULT_TAG_COLOR } from './constants'
import type { ITagJSON, RawJsonRecord } from './types/serialization'

export class Tag {
    private id: string = ''
    private name: string = ''
    private color: string = DEFAULT_TAG_COLOR

    constructor(id: string = '', name: string = '', color: string = DEFAULT_TAG_COLOR) {
        this.id = id
        this.name = name || id
        this.color = color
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

    public getColor(): string {
        return this.color
    }

    public setColor(color: string): void {
        this.color = color
    }

    public static fromJSON(
        json: ITagJSON | RawJsonRecord | object | string | null | undefined
    ): Tag {
        if (!json) return new Tag()
        if (typeof json === 'string') return new Tag(json, json)
        const raw = json as RawJsonRecord
        const id =
            typeof raw.id === 'string' ? raw.id : typeof raw.name === 'string' ? raw.name : ''
        const name = typeof raw.name === 'string' ? raw.name : id
        const color = typeof raw.color === 'string' && raw.color ? raw.color : DEFAULT_TAG_COLOR
        return new Tag(id, name, color)
    }

    public toJSON(): ITagJSON {
        return {
            id: this.id,
            name: this.name,
            color: this.color,
        }
    }
}
