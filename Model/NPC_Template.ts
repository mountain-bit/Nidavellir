import { Description, type IDescriptionJSON } from './Description'
import { Feature } from './Feature'
import { Parameter } from './Parameter'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { ICustomAttributeJSON, INpcTemplateJSON, RawJsonRecord } from './types/serialization'

// eslint-disable-next-line @typescript-eslint/naming-convention
export class NPC_Template {
    private id: string = ''
    private name: string = ''
    private description: Description = new Description()
    private stats: Stat[] = []
    private skills: Skill[] = []
    private features: Feature[] = []
    private tags: Tag[] = []
    private avatar: string = 'warrior'
    private parameters: Parameter[] = []
    private customAttributes: { name: string; value: string }[] = []

    constructor(
        id: string = '',
        name: string = '',
        description: Description = new Description(),
        stats: Stat[] = [],
        skills: Skill[] = [],
        features: Feature[] = [],
        tags: Tag[] = [],
        avatar: string = 'warrior',
        parameters: Parameter[] = [],
        customAttributes: { name: string; value: string }[] = []
    ) {
        this.id = id
        this.name = name
        this.description = description
        this.stats = stats
        this.skills = skills
        this.features = features
        this.tags = tags
        this.avatar = avatar
        this.parameters = parameters
        this.customAttributes = customAttributes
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
        return this.description.getSummary()
    }

    public setSummary(summary: string): void {
        this.description.setSummary(summary)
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
        this.stats = stats
    }

    public getStat(id: string): string | number | undefined {
        return this.stats.find(c => c.getId() === id || c.getName() === id)?.getValue()
    }

    public addStat(stat: Stat): void {
        if (!this.stats.some(c => c.getId() === stat.getId() || c.getName() === stat.getName())) {
            this.stats.push(stat)
        }
    }

    public removeStat(id: string): void {
        this.stats = this.stats.filter(c => c.getId() !== id && c.getName() !== id)
    }

    public hasStat(id: string): boolean {
        return this.stats.some(c => c.getId() === id || c.getName() === id)
    }

    public getSkills(): Skill[] {
        return this.skills
    }

    public setSkills(skills: Skill[]): void {
        this.skills = skills
    }

    public getSkill(id: string): Skill | undefined {
        return this.skills.find(u => u.getId() === id || u.getName() === id)
    }

    public addSkill(skill: Skill): void {
        if (
            !this.skills.some(u => u.getId() === skill.getId() || u.getName() === skill.getName())
        ) {
            this.skills.push(skill)
        }
    }

    public removeSkill(id: string): void {
        this.skills = this.skills.filter(u => u.getId() !== id && u.getName() !== id)
    }

    public hasSkill(id: string): boolean {
        return this.skills.some(u => u.getId() === id || u.getName() === id)
    }

    public getParameters(): Parameter[] {
        return this.parameters
    }

    public setParameters(parameters: Parameter[]): void {
        this.parameters = parameters
    }

    public getParameter(id: string): Parameter | undefined {
        return this.parameters.find(p => p.getId() === id || p.getName() === id)
    }

    public addParameter(parameter: Parameter): void {
        if (
            !this.parameters.some(
                p => p.getId() === parameter.getId() || p.getName() === parameter.getName()
            )
        ) {
            this.parameters.push(parameter)
        }
    }

    public removeParameter(id: string): void {
        this.parameters = this.parameters.filter(p => p.getId() !== id && p.getName() !== id)
    }

    public hasParameter(id: string): boolean {
        return this.parameters.some(p => p.getId() === id || p.getName() === id)
    }

    public getFeatures(): Feature[] {
        return this.features
    }

    public setFeatures(features: Feature[]): void {
        this.features = features
    }

    public getFeature(id: string): Feature | undefined {
        return this.features.find(p => p.getId() === id || p.getName() === id)
    }

    public addFeature(feature: Feature): void {
        if (
            !this.features.some(
                p => p.getId() === feature.getId() || p.getName() === feature.getName()
            )
        ) {
            this.features.push(feature)
        }
    }

    public removeFeature(id: string): void {
        this.features = this.features.filter(p => p.getId() !== id && p.getName() !== id)
    }

    public hasFeature(id: string): boolean {
        return this.features.some(p => p.getId() === id || p.getName() === id)
    }

    public getTags(): Tag[] {
        return this.tags
    }

    public setTags(tags: Tag[]): void {
        this.tags = tags
    }

    public addTag(tag: Tag): void {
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

    public getCustomAttributes(): { name: string; value: string }[] {
        return this.customAttributes
    }

    public setCustomAttributes(attrs: { name: string; value: string }[]): void {
        this.customAttributes = attrs
    }

    public static fromJSON(
        json: INpcTemplateJSON | RawJsonRecord | object | null | undefined
    ): NPC_Template {
        if (!json) return new NPC_Template('')
        const raw = json as RawJsonRecord
        const rawTags = Array.isArray(raw.tags) ? raw.tags : []
        const tagsParsed = rawTags.map(t => Tag.fromJSON(t as RawJsonRecord | string))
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
        const customAttrs = rawCustomAttrs.map(rawCa => {
            const ca = rawCa as ICustomAttributeJSON
            return {
                name: ca.name || ca.key || '',
                value: String(ca.value ?? ''),
            }
        })
        return new NPC_Template(
            typeof raw.id === 'string' ? raw.id : '',
            name,
            Description.fromJSON(descData),
            statsData.map(c => Stat.fromJSON(c as RawJsonRecord)),
            skillsData.map(u => Skill.fromJSON(u as RawJsonRecord)),
            featuresData.map(p => Feature.fromJSON(p as RawJsonRecord)),
            tagsParsed,
            avatar,
            paramsData.map(p => Parameter.fromJSON(p as RawJsonRecord)),
            customAttrs
        )
    }

    public toJSON(): INpcTemplateJSON {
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
