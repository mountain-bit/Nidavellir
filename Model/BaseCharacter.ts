import { Description, type IDescriptionJSON } from './Description'
import { Feature } from './Feature'
import { Parameter } from './Parameter'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { ICustomAttributeJSON, INpcJSON, RawJsonRecord } from './types/serialization'

export interface ICustomAttribute {
    name: string
    value: string
}

export interface IBaseCharacterProps {
    id?: string
    name?: string
    description?: Description
    avatar?: string
    stats?: Stat[]
    skills?: Skill[]
    parameters?: Parameter[]
    features?: Feature[]
    tags?: Tag[]
    customAttributes?: ICustomAttribute[]
}

export interface IParsedBaseCharacterFields {
    id: string
    name: string
    description: Description
    avatar: string
    stats: Stat[]
    skills: Skill[]
    parameters: Parameter[]
    features: Feature[]
    tags: Tag[]
    customAttributes: ICustomAttribute[]
}

export abstract class BaseCharacter {
    protected id: string = ''
    protected name: string = ''
    protected description: Description = new Description()
    protected avatar: string = 'warrior'
    protected stats: Stat[] = []
    protected skills: Skill[] = []
    protected parameters: Parameter[] = []
    protected features: Feature[] = []
    protected tags: Tag[] = []
    protected customAttributes: ICustomAttribute[] = []

    constructor(
        id: string = '',
        name: string = '',
        description: Description | IDescriptionJSON | string | null = new Description(),
        stats: Stat[] = [],
        skills: Skill[] = [],
        features: Feature[] = [],
        tags: Tag[] = [],
        avatar: string = 'warrior',
        parameters: Parameter[] = [],
        customAttributes: ICustomAttribute[] = []
    ) {
        this.id = id
        this.name = name
        if (description instanceof Description) {
            this.description = description
        } else if (typeof description === 'string') {
            this.description = new Description(description)
        } else if (description && typeof description === 'object') {
            this.description = Description.fromJSON(description)
        } else {
            this.description = new Description()
        }
        this.stats = Array.isArray(stats) ? stats : []
        this.skills = Array.isArray(skills) ? skills : []
        this.features = Array.isArray(features) ? features : []
        this.tags = Array.isArray(tags) ? tags : []
        this.avatar = avatar || 'warrior'
        this.parameters = Array.isArray(parameters) ? parameters : []
        this.customAttributes = Array.isArray(customAttributes) ? customAttributes : []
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

    public getSummary(): string {
        return this.description && typeof this.description.getSummary === 'function'
            ? this.description.getSummary()
            : ''
    }

    public setSummary(summary: string): void {
        if (!this.description || typeof this.description.setSummary !== 'function') {
            this.description = new Description(summary)
        } else {
            this.description.setSummary(summary)
        }
    }

    public getAvatar(): string {
        return this.avatar
    }

    public setAvatar(avatar: string): void {
        this.avatar = avatar
    }

    public getStats(): Stat[] {
        return this.stats
    }

    public setStats(stats: Stat[]): void {
        this.stats = Array.isArray(stats) ? stats : []
    }

    public getStatObject(idOrName: string): Stat | undefined {
        return this.stats.find(c => c.getId() === idOrName || c.getName() === idOrName)
    }

    public getStatValue(idOrName: string): string | number | undefined {
        return this.getStatObject(idOrName)?.getValue()
    }

    public getStat(idOrName: string): string | number | undefined {
        return this.getStatValue(idOrName)
    }

    public addStat(stat: Stat): void {
        const isDuplicate = this.stats.some(
            c =>
                (stat.getId() !== '' && c.getId() === stat.getId()) ||
                (stat.getName() !== '' && c.getName() === stat.getName())
        )
        if (!isDuplicate) {
            this.stats.push(stat)
        }
    }

    public removeStat(idOrName: string): void {
        this.stats = this.stats.filter(c => c.getId() !== idOrName && c.getName() !== idOrName)
    }

    public hasStat(idOrName: string): boolean {
        return this.stats.some(c => c.getId() === idOrName || c.getName() === idOrName)
    }

    public getSkills(): Skill[] {
        return this.skills
    }

    public setSkills(skills: Skill[]): void {
        this.skills = Array.isArray(skills) ? skills : []
    }

    public getSkill(idOrName: string): Skill | undefined {
        return this.skills.find(u => u.getId() === idOrName || u.getName() === idOrName)
    }

    public addSkill(skill: Skill): void {
        const isDuplicate = this.skills.some(
            u =>
                (skill.getId() !== '' && u.getId() === skill.getId()) ||
                (skill.getName() !== '' && u.getName() === skill.getName())
        )
        if (!isDuplicate) {
            this.skills.push(skill)
        }
    }

    public removeSkill(idOrName: string): void {
        this.skills = this.skills.filter(u => u.getId() !== idOrName && u.getName() !== idOrName)
    }

    public hasSkill(idOrName: string): boolean {
        return this.skills.some(u => u.getId() === idOrName || u.getName() === idOrName)
    }

    public getParameters(): Parameter[] {
        return this.parameters
    }

    public setParameters(parameters: Parameter[]): void {
        this.parameters = Array.isArray(parameters) ? parameters : []
    }

    public getParameter(idOrName: string): Parameter | undefined {
        return this.parameters.find(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    public addParameter(parameter: Parameter): void {
        const isDuplicate = this.parameters.some(
            p =>
                (parameter.getId() !== '' && p.getId() === parameter.getId()) ||
                (parameter.getName() !== '' && p.getName() === parameter.getName())
        )
        if (!isDuplicate) {
            this.parameters.push(parameter)
        }
    }

    public removeParameter(idOrName: string): void {
        this.parameters = this.parameters.filter(
            p => p.getId() !== idOrName && p.getName() !== idOrName
        )
    }

    public hasParameter(idOrName: string): boolean {
        return this.parameters.some(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    public getFeatures(): Feature[] {
        return this.features
    }

    public setFeatures(features: Feature[]): void {
        this.features = Array.isArray(features) ? features : []
    }

    public getFeature(idOrName: string): Feature | undefined {
        return this.features.find(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    public addFeature(feature: Feature): void {
        const isDuplicate = this.features.some(
            p =>
                (feature.getId() !== '' && p.getId() === feature.getId()) ||
                (feature.getName() !== '' && p.getName() === feature.getName())
        )
        if (!isDuplicate) {
            this.features.push(feature)
        }
    }

    public removeFeature(idOrName: string): void {
        this.features = this.features.filter(
            p => p.getId() !== idOrName && p.getName() !== idOrName
        )
    }

    public hasFeature(idOrName: string): boolean {
        return this.features.some(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    public getTags(): Tag[] {
        return this.tags
    }

    public setTags(tags: Tag[]): void {
        this.tags = Array.isArray(tags) ? tags : []
    }

    public addTag(tag: Tag): void {
        const isDuplicate = this.tags.some(
            t =>
                (tag.getId() !== '' && t.getId() === tag.getId()) ||
                (tag.getName() !== '' && t.getName() === tag.getName())
        )
        if (!isDuplicate) {
            this.tags.push(tag)
        }
    }

    public removeTag(tagIdOrName: string): void {
        this.tags = this.tags.filter(t => t.getId() !== tagIdOrName && t.getName() !== tagIdOrName)
    }

    public hasTag(tagIdOrName: string): boolean {
        return this.tags.some(t => t.getId() === tagIdOrName || t.getName() === tagIdOrName)
    }

    public getCustomAttributes(): ICustomAttribute[] {
        return this.customAttributes
    }

    public setCustomAttributes(attrs: ICustomAttribute[]): void {
        this.customAttributes = Array.isArray(attrs) ? attrs : []
    }

    protected static parseBaseFields(
        json: INpcJSON | RawJsonRecord | object | null | undefined
    ): IParsedBaseCharacterFields {
        if (!json) {
            return {
                id: '',
                name: '',
                description: new Description(),
                avatar: 'warrior',
                stats: [],
                skills: [],
                parameters: [],
                features: [],
                tags: [],
                customAttributes: [],
            }
        }
        const raw = json as RawJsonRecord
        const rawTags = Array.isArray(raw.tags) ? raw.tags : []
        const tags = rawTags.map(t => Tag.fromJSON(t as RawJsonRecord | string))
        const name = typeof raw.name === 'string' ? raw.name : ''
        const descData = raw.description as IDescriptionJSON | null | undefined
        const statsData = Array.isArray(raw.stats)
            ? raw.stats
            : Array.isArray(raw.traits)
              ? raw.traits
              : []
        const skillsData = Array.isArray(raw.skills) ? raw.skills : []
        const featuresData = Array.isArray(raw.features)
            ? raw.features
            : Array.isArray(raw.qualities)
              ? raw.qualities
              : []
        const paramsData = Array.isArray(raw.parameters)
            ? raw.parameters
            : Array.isArray(raw.vitals)
              ? raw.vitals
              : []
        const avatar = typeof raw.avatar === 'string' && raw.avatar ? raw.avatar : 'warrior'
        const rawCustomAttrs = Array.isArray(raw.customAttributes) ? raw.customAttributes : []
        const customAttributes = rawCustomAttrs.map(rawCa => {
            const ca = rawCa as ICustomAttributeJSON
            return {
                name: ca.name || ca.key || '',
                value: String(ca.value ?? ''),
            }
        })

        return {
            id: typeof raw.id === 'string' ? raw.id : '',
            name,
            description: Description.fromJSON(descData),
            avatar,
            stats: statsData.map(c => Stat.fromJSON(c as RawJsonRecord)),
            skills: skillsData.map(u => Skill.fromJSON(u as RawJsonRecord)),
            parameters: paramsData.map(p => Parameter.fromJSON(p as RawJsonRecord)),
            features: featuresData.map(p => Feature.fromJSON(p as RawJsonRecord)),
            tags,
            customAttributes,
        }
    }

    protected serializeBaseFields(): INpcJSON {
        return {
            id: this.id,
            name: this.name,
            avatar: this.avatar,
            description: this.description.toJSON(),
            stats: this.stats.map(s => s.toJSON()),
            skills: this.skills.map(s => s.toJSON()),
            parameters: this.parameters.map(p => p.toJSON()),
            features: this.features.map(f => f.toJSON()),
            tags: this.tags.map(t => t.toJSON()),
            customAttributes: this.customAttributes,
        }
    }
}
