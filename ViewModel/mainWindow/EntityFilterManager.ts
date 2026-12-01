import { type Ref, ref } from 'vue'

import type { Choice } from '../../Model/Choice'
import type { Feature } from '../../Model/Feature'
import type { Item } from '../../Model/Item'
import type { Location } from '../../Model/Location'
import type { NPC } from '../../Model/NPC'
import type { NPC_Template } from '../../Model/NPC_Template'
import type { Paragraph } from '../../Model/Paragraph'
import type { Parameter } from '../../Model/Parameter'
import type { Scene } from '../../Model/Scene'
import type { Skill } from '../../Model/Skill'
import type { Stat } from '../../Model/Stat'
import type { Tag } from '../../Model/Tag'
import { lookupFileInCache } from '../../Utils/fs/pathSanitizer'

export class EntityFilterManager {
    public readonly paragraphSearchQueryRef: Ref<string> = ref<string>('')
    public readonly selectedFilterTagRef: Ref<string | null> = ref<string | null>(null)
    public readonly selectedFilterCharacterRef: Ref<string | null> = ref<string | null>(null)
    public readonly selectedFilterSceneRef: Ref<string | null> = ref<string | null>(null)

    public readonly characterSearchQueryRef: Ref<string> = ref<string>('')
    public readonly sceneSearchQueryRef: Ref<string> = ref<string>('')
    public readonly locationSearchQueryRef: Ref<string> = ref<string>('')
    public readonly statSearchQueryRef: Ref<string> = ref<string>('')
    public readonly skillSearchQueryRef: Ref<string> = ref<string>('')
    public readonly parameterSearchQueryRef: Ref<string> = ref<string>('')
    public readonly featureSearchQueryRef: Ref<string> = ref<string>('')
    public readonly tagSearchQueryRef: Ref<string> = ref<string>('')
    public readonly connectionSearchQueryRef: Ref<string> = ref<string>('')
    public readonly itemSearchQueryRef: Ref<string> = ref<string>('')

    public getParagraphSearchQuery(): string {
        return this.paragraphSearchQueryRef.value
    }

    public setParagraphSearchQuery(query: string): void {
        this.paragraphSearchQueryRef.value = query
    }

    public getSelectedFilterTag(): string | null {
        return this.selectedFilterTagRef.value
    }

    public setSelectedFilterTag(tag: string | null): void {
        this.selectedFilterTagRef.value = tag
    }

    public getSelectedFilterCharacter(): string | null {
        return this.selectedFilterCharacterRef.value
    }

    public setSelectedFilterCharacter(charId: string | null): void {
        this.selectedFilterCharacterRef.value = charId
    }

    public getSelectedFilterScene(): string | null {
        return this.selectedFilterSceneRef.value
    }

    public setSelectedFilterScene(sceneId: string | null): void {
        this.selectedFilterSceneRef.value = sceneId
    }

    public clearParagraphFilters(): void {
        this.paragraphSearchQueryRef.value = ''
        this.selectedFilterTagRef.value = null
        this.selectedFilterCharacterRef.value = null
        this.selectedFilterSceneRef.value = null
    }

    public getCharacterSearchQuery(): string {
        return this.characterSearchQueryRef.value
    }

    public setCharacterSearchQuery(query: string): void {
        this.characterSearchQueryRef.value = query
    }

    public getSceneSearchQuery(): string {
        return this.sceneSearchQueryRef.value
    }

    public setSceneSearchQuery(query: string): void {
        this.sceneSearchQueryRef.value = query
    }

    public getLocationSearchQuery(): string {
        return this.locationSearchQueryRef.value
    }

    public setLocationSearchQuery(query: string): void {
        this.locationSearchQueryRef.value = query
    }

    public getStatSearchQuery(): string {
        return this.statSearchQueryRef.value
    }

    public setStatSearchQuery(query: string): void {
        this.statSearchQueryRef.value = query
    }

    public getSkillSearchQuery(): string {
        return this.skillSearchQueryRef.value
    }

    public setSkillSearchQuery(query: string): void {
        this.skillSearchQueryRef.value = query
    }

    public getParameterSearchQuery(): string {
        return this.parameterSearchQueryRef.value
    }

    public setParameterSearchQuery(query: string): void {
        this.parameterSearchQueryRef.value = query
    }

    public getFeatureSearchQuery(): string {
        return this.featureSearchQueryRef.value
    }

    public setFeatureSearchQuery(query: string): void {
        this.featureSearchQueryRef.value = query
    }

    public getTagSearchQuery(): string {
        return this.tagSearchQueryRef.value
    }

    public setTagSearchQuery(query: string): void {
        this.tagSearchQueryRef.value = query
    }

    public getConnectionSearchQuery(): string {
        return this.connectionSearchQueryRef.value
    }

    public setConnectionSearchQuery(query: string): void {
        this.connectionSearchQueryRef.value = query
    }

    public getItemSearchQuery(): string {
        return this.itemSearchQueryRef.value
    }

    public setItemSearchQuery(query: string): void {
        this.itemSearchQueryRef.value = query
    }

    // Filtering logic
    public searchAndFilterChoices(choices: Choice[], paragraphs: Paragraph[]): Choice[] {
        const query = this.connectionSearchQueryRef.value.trim().toLowerCase()
        if (!query) return choices

        return choices.filter(c => {
            const nameMatch = c.getName().toLowerCase().includes(query)
            const condSummary = c.getCondition()?.getSummary().toLowerCase() || ''
            const condMatch = condSummary.includes(query)

            const fromP = paragraphs.find(p => p.getId() === c.getFromParagraphId())
            const toP = paragraphs.find(p => p.getId() === c.getToParagraphId())
            const fromMatch = fromP ? fromP.getTitle().toLowerCase().includes(query) : false
            const toMatch = toP ? toP.getTitle().toLowerCase().includes(query) : false

            const isCombat = Boolean(
                (typeof c.getIsCombatOutcome === 'function' && c.getIsCombatOutcome()) ||
                (c as unknown as { isCombatOutcome?: boolean }).isCombatOutcome
            )
            const combatMatch =
                isCombat &&
                ('walka'.includes(query) || 'po walce'.includes(query) || 'combat'.includes(query))

            return nameMatch || condMatch || fromMatch || toMatch || combatMatch
        })
    }

    public searchAndFilterParagraphs(
        paragraphs: Paragraph[],
        scenes?: Scene[],
        characters?: NPC[],
        filesCache?: Record<string, string>
    ): Paragraph[] {
        let result = [...paragraphs]

        if (this.selectedFilterTagRef.value) {
            const tagStr = this.selectedFilterTagRef.value.toLowerCase()
            result = result.filter(p =>
                p
                    .getTags()
                    .some(
                        t =>
                            t.getId().toLowerCase() === tagStr ||
                            t.getName().toLowerCase() === tagStr
                    )
            )
        }

        if (this.selectedFilterSceneRef.value && scenes && scenes.length > 0) {
            const sceneId = this.selectedFilterSceneRef.value
            const scene = scenes.find(s => s.getId() === sceneId)
            if (scene) {
                result = result.filter(p => scene.hasParagraph(p.getId()))
            }
        }

        if (this.selectedFilterCharacterRef.value && characters && characters.length > 0) {
            const charId = this.selectedFilterCharacterRef.value
            result = result.filter(p =>
                p.getTags().some(t => t.getId() === charId || t.getName() === charId)
            )
        }

        const query = this.paragraphSearchQueryRef.value.trim().toLowerCase()
        if (!query) {
            return result.sort((a, b) => {
                if (a.getIsNumberLocked() && !b.getIsNumberLocked()) return -1
                if (!a.getIsNumberLocked() && b.getIsNumberLocked()) return 1
                return 0
            })
        }

        result = result.filter(p => {
            const titleMatch = p.getTitle().toLowerCase().includes(query)
            const content = p.getContent()
            const summaryMatch = content.getSummary().toLowerCase().includes(query)
            const mdText = lookupFileInCache(filesCache, content.getFilePath()) || ''
            const fileMatch = mdText.toLowerCase().includes(query)
            const dispNum = (
                typeof p.getDisplayNumber === 'function' ? p.getDisplayNumber() : p.getNumber()
            ).toString()
            const numberMatch = dispNum.includes(query)
            return titleMatch || summaryMatch || fileMatch || numberMatch
        })

        return result.sort((a, b) => {
            const aLocked = a.getIsNumberLocked()
            const bLocked = b.getIsNumberLocked()
            if (aLocked && !bLocked) return -1
            if (!aLocked && bLocked) return 1

            const aTitleMatch = a.getTitle().toLowerCase().includes(query)
            const bTitleMatch = b.getTitle().toLowerCase().includes(query)
            if (aTitleMatch && !bTitleMatch) return -1
            if (!aTitleMatch && bTitleMatch) return 1

            return 0
        })
    }

    public searchAndFilterScenes(scenes: Scene[]): Scene[] {
        const query = this.sceneSearchQueryRef.value.trim().toLowerCase()
        if (!query) return scenes
        return scenes.filter(
            s =>
                s.getName().toLowerCase().includes(query) ||
                s.getTags().some(t => t.getName().toLowerCase().includes(query))
        )
    }

    public searchAndFilterCharacters(characters: NPC[]): NPC[] {
        const query = this.characterSearchQueryRef.value.trim().toLowerCase()
        if (!query) return characters
        return characters.filter(
            p =>
                p.getName().toLowerCase().includes(query) ||
                p.getTags().some(t => t.getName().toLowerCase().includes(query))
        )
    }

    public searchAndFilterTemplates(templates: NPC_Template[]): NPC_Template[] {
        const query = this.characterSearchQueryRef.value.trim().toLowerCase()
        if (!query) return templates
        return templates.filter(
            p =>
                p.getName().toLowerCase().includes(query) ||
                p.getTags().some(t => t.getName().toLowerCase().includes(query))
        )
    }

    public searchAndFilterLocations(locations: Location[]): Location[] {
        const query = this.locationSearchQueryRef.value.trim().toLowerCase()
        if (!query) return locations
        return locations.filter(
            l =>
                l.getName().toLowerCase().includes(query) ||
                l.getTags().some(t => t.getName().toLowerCase().includes(query))
        )
    }

    public searchAndFilterItems(items: Item[], filesCache?: Record<string, string>): Item[] {
        const query = this.itemSearchQueryRef.value.trim().toLowerCase()
        if (!query) return items
        return items.filter(it => {
            const desc = typeof it.getDescription === 'function' ? it.getDescription() : null
            const summaryMatch = Boolean(desc && desc.getSummary().toLowerCase().includes(query))
            const mdText = desc ? lookupFileInCache(filesCache, desc.getFilePath()) || '' : ''
            const fileMatch = mdText.toLowerCase().includes(query)
            return (
                it.getName().toLowerCase().includes(query) ||
                summaryMatch ||
                fileMatch ||
                (typeof it.getTags === 'function' &&
                    it.getTags().some((t: Tag) => t.getName().toLowerCase().includes(query)))
            )
        })
    }

    public searchAndFilterStats(stats: Stat[]): Stat[] {
        const query = this.statSearchQueryRef.value.trim().toLowerCase()
        if (!query) return stats
        return stats.filter(c => c.getName().toLowerCase().includes(query))
    }

    public searchAndFilterTags(tags: Tag[]): Tag[] {
        const query = this.tagSearchQueryRef.value.trim().toLowerCase()
        if (!query) return tags
        return tags.filter(t => t.getName().toLowerCase().includes(query))
    }

    public searchAndFilterSkills(skills: Skill[]): Skill[] {
        const query = this.skillSearchQueryRef.value.trim().toLowerCase()
        if (!query) return skills
        return skills.filter(u => u.getName().toLowerCase().includes(query))
    }

    public searchAndFilterParameters(parameters: Parameter[]): Parameter[] {
        const query = this.parameterSearchQueryRef.value.trim().toLowerCase()
        if (!query) return parameters
        return parameters.filter(p => p.getName().toLowerCase().includes(query))
    }

    public searchAndFilterFeatures(features: Feature[]): Feature[] {
        const query = this.featureSearchQueryRef.value.trim().toLowerCase()
        if (!query) return features
        return features.filter(f => f.getName().toLowerCase().includes(query))
    }

    public getSuggestedStats(existingStats: Stat[] = [], _characters: NPC[] = []): string[] {
        const set = new Set<string>()
        existingStats.forEach(s => {
            const n = (s.getName() || '').trim()
            if (n) set.add(n)
        })
        return Array.from(set)
    }

    public getSuggestedParameters(
        existingParameters: Parameter[] = [],
        _characters: NPC[] = []
    ): string[] {
        const set = new Set<string>()
        existingParameters.forEach(p => {
            const n = (p.getName() || '').trim()
            if (n) set.add(n)
        })
        return Array.from(set)
    }

    public getSuggestedSkills(existingSkills: Skill[] = [], _characters: NPC[] = []): string[] {
        const set = new Set<string>()
        existingSkills.forEach(s => {
            const n = (s.getName() || '').trim()
            if (n) set.add(n)
        })
        return Array.from(set)
    }

    public getSuggestedFeatures(
        existingFeatures: Feature[] = [],
        _characters: NPC[] = []
    ): string[] {
        const set = new Set<string>()
        existingFeatures.forEach(f => {
            const n = (f.getName() || '').trim()
            if (n) set.add(n)
        })
        return Array.from(set)
    }

    public getProjectTraitsCounts(
        stats: Stat[] = [],
        parameters: Parameter[] = [],
        skills: Skill[] = [],
        features: Feature[] = []
    ): { stats: number; parameters: number; skills: number; features: number; total: number } {
        return {
            stats: stats.length,
            parameters: parameters.length,
            skills: skills.length,
            features: features.length,
            total: stats.length + parameters.length + skills.length + features.length,
        }
    }

    public getSuggestedTags(existingTags: Tag[] = [], characters: NPC[] = []): string[] {
        const set = new Set<string>()
        existingTags.forEach(t => {
            const n = (t.getName() || '').trim()
            if (n) set.add(n)
        })
        characters.forEach(c => {
            const tags = typeof c.getTags === 'function' ? c.getTags() : []
            tags.forEach(t => {
                const n = (t.getName() || '').trim()
                if (n) set.add(n)
            })
        })
        return Array.from(set)
    }
}
