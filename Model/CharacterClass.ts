import { Description, type IDescriptionJSON } from './Description'
import { Feature } from './Feature'
import { Skill } from './Skill'
import { Stat } from './Stat'
import type { ICharacterClassJSON, RawJsonRecord } from './types/serialization'

export class CharacterClass {
    private id: string = ''
    private name: string = ''
    private level: number = 1
    private description: Description = new Description()
    private stats: Stat[] = []
    private skills: Skill[] = []
    private features: Feature[] = []

    constructor(
        id: string = '',
        name: string = '',
        level: number = 1,
        description: Description = new Description(),
        stats: Stat[] = [],
        skills: Skill[] = [],
        features: Feature[] = []
    ) {
        this.id = id
        this.name = name
        this.level = level
        this.description = description
        this.stats = stats
        this.skills = skills
        this.features = features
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

    public getLevel(): number {
        return this.level
    }

    public setLevel(level: number): void {
        this.level = level
    }

    public getDescription(): Description {
        return this.description
    }

    public setDescription(description: Description): void {
        this.description = description
    }

    public getStats(): Stat[] {
        return this.stats
    }

    public setStats(stats: Stat[]): void {
        this.stats = stats
    }

    public getStat(id: string): Stat | undefined {
        return this.stats.find(c => c.getId() === id || c.getName() === id)
    }

    public addStat(stat: Stat): void {
        if (!this.stats.some(c => c.getId() === stat.getId() && stat.getId() !== '')) {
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
        if (!this.skills.some(u => u.getId() === skill.getId() && skill.getId() !== '')) {
            this.skills.push(skill)
        }
    }

    public removeSkill(id: string): void {
        this.skills = this.skills.filter(u => u.getId() !== id && u.getName() !== id)
    }

    public hasSkill(id: string): boolean {
        return this.skills.some(u => u.getId() === id || u.getName() === id)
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
        if (!this.features.some(p => p.getId() === feature.getId() && feature.getId() !== '')) {
            this.features.push(feature)
        }
    }

    public removeFeature(id: string): void {
        this.features = this.features.filter(p => p.getId() !== id && p.getName() !== id)
    }

    public hasFeature(id: string): boolean {
        return this.features.some(p => p.getId() === id || p.getName() === id)
    }

    public static fromJSON(
        json: ICharacterClassJSON | RawJsonRecord | object | null | undefined
    ): CharacterClass {
        if (!json) return new CharacterClass()
        const raw = json as RawJsonRecord
        const name = typeof raw.name === 'string' ? raw.name : ''
        const level = typeof raw.level === 'number' ? raw.level : 1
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
        return new CharacterClass(
            typeof raw.id === 'string' ? raw.id : '',
            name,
            level,
            Description.fromJSON(descData),
            statsData.map(c => Stat.fromJSON(c as RawJsonRecord)),
            skillsData.map(u => Skill.fromJSON(u as RawJsonRecord)),
            featuresData.map(p => Feature.fromJSON(p as RawJsonRecord))
        )
    }

    public toJSON(): ICharacterClassJSON {
        return {
            id: this.id,
            name: this.name,
            level: this.level,
            description: this.description.toJSON(),
            stats: this.stats.map(s => s.toJSON()),
            skills: this.skills.map(s => s.toJSON()),
            features: this.features.map(f => f.toJSON()),
        }
    }
}
