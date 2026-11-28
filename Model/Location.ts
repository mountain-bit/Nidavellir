import { Description, type IDescriptionJSON } from './Description'
import { Tag } from './Tag'
import type { ILocationJSON, RawJsonRecord } from './types/serialization'

export class Location {
    private id: string = ''
    private name: string = ''
    private description: Description = new Description()
    private tags: Tag[] = []

    constructor(
        id: string = '',
        name: string = '',
        description: Description = new Description(),
        tags: Tag[] = []
    ) {
        this.id = id
        this.name = name
        this.description = description
        this.tags = tags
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

    public getTags(): Tag[] {
        return this.tags
    }

    public setTags(tags: Tag[]): void {
        this.tags = tags
    }

    public addTag(tag: Tag): void {
        if (!this.tags.some(t => t.getId() === tag.getId())) {
            this.tags.push(tag)
        }
    }

    public removeTag(tagIdOrName: string): void {
        this.tags = this.tags.filter(t => t.getId() !== tagIdOrName && t.getName() !== tagIdOrName)
    }

    public hasTag(tagIdOrName: string): boolean {
        return this.tags.some(t => t.getId() === tagIdOrName || t.getName() === tagIdOrName)
    }

    public static fromJSON(
        json: ILocationJSON | RawJsonRecord | object | null | undefined
    ): Location {
        if (!json) return new Location()
        const raw = json as RawJsonRecord
        const rawTags = Array.isArray(raw.tags) ? raw.tags : []
        const tagsParsed = rawTags.map(t => Tag.fromJSON(t as RawJsonRecord | string))
        const name = typeof raw.name === 'string' ? raw.name : ''
        const descData = raw.description as IDescriptionJSON | null | undefined
        return new Location(
            typeof raw.id === 'string' ? raw.id : '',
            name,
            Description.fromJSON(descData),
            tagsParsed
        )
    }

    public toJSON(): ILocationJSON {
        return {
            id: this.id,
            name: this.name,
            description: this.description.toJSON(),
            tags: this.tags.map(t => t.toJSON()),
        }
    }
}
