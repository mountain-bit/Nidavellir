import { CharacterClass } from './CharacterClass'
import { ItemCondition, StatCondition, TagCondition } from './Condition'
import { Description } from './Description'
import { Feature } from './Feature'
import { Item } from './Item'
import { Location } from './Location'
import { NPC } from './NPC'
import { NPC_Template } from './NPC_Template'
import { Paragraph } from './Paragraph'
import { Parameter } from './Parameter'
import { PlayerCharacter } from './PlayerCharacter'
import {
    parseProjectSnapshot,
    serializeProjectToJSON,
    serializeProjectToSavePayload,
} from './projectSerializer'
import { Scene } from './Scene'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { ICustomTextStyle, IFontDefinition } from './types/editorMetadata'
import type {
    IProjectEntitiesJSON,
    IProjectManifestJSON,
    IProjectSavePayloadJSON,
} from './types/serialization'

export interface IProjectProps {
    id?: string
    name?: string
    author?: string
    version?: string
    description?: Description
    scenes?: Scene[]
    paragraphs?: Paragraph[]
    locations?: Location[]
    characters?: NPC[]
    templates?: NPC_Template[]
    items?: Item[]
    characterClasses?: CharacterClass[]
    playerCharacter?: PlayerCharacter
    playerCharacters?: PlayerCharacter[]
    tagList?: Tag[]
    globalStats?: Stat[]
    globalSkills?: Skill[]
    globalFeatures?: Feature[]
    globalParameters?: Parameter[]
    customStyles?: ICustomTextStyle[]
    customFonts?: Array<string | IFontDefinition>
}

export interface IProjectFileEntityMatch {
    entity: object
    name: string
    description: Description
}

function normalizeFilePath(raw: string): string {
    return raw.replace(/\\/g, '/').replace(/^\.\//, '').trim()
}

function replaceFormulaIdentifier(formula: string, oldName: string, newName: string): string {
    if (!formula || !oldName || oldName === newName) return formula
    const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'gu')
    return formula.replace(regex, newName)
}

function filePathsMatch(candidateRaw: string, queryRaw: string): boolean {
    const cand = normalizeFilePath(candidateRaw)
    const query = normalizeFilePath(queryRaw)
    if (!cand || !query) return false
    if (cand === query || cand.endsWith('/' + query) || query.endsWith('/' + cand)) {
        return true
    }
    const candBase = cand.split('/').pop() || cand
    const queryBase = query.split('/').pop() || query
    if (!query.includes('/')) {
        const candNoExt = candBase.replace(/\.md$/i, '')
        const queryNoExt = queryBase.replace(/\.md$/i, '')
        return candBase === queryBase || candNoExt === queryNoExt
    }
    return false
}

export class Project {
    private id: string = ''
    private name: string = ''
    private author: string = ''
    private version: string = '1.0.0'
    private description: Description = new Description()

    private scenes: Scene[] = []
    private paragraphs: Paragraph[] = []
    private locations: Location[] = []
    private characters: NPC[] = []
    private templates: NPC_Template[] = []
    private items: Item[] = []
    private characterClasses: CharacterClass[] = []
    private playerCharacters: PlayerCharacter[] = []
    private fallbackPlayerCharacter: PlayerCharacter = new PlayerCharacter()
    private tagList: Tag[] = []

    private globalStats: Stat[] = []
    private globalSkills: Skill[] = []
    private globalFeatures: Feature[] = []
    private globalParameters: Parameter[] = []

    private customStyles: ICustomTextStyle[] = []
    private customFonts: Array<string | IFontDefinition> = []

    constructor(
        id: string = '',
        name: string = '',
        author: string = '',
        version: string = '1.0.0',
        description: Description = new Description(),
        scenes: Scene[] = [],
        locations: Location[] = [],
        characters: NPC[] = [],
        items: Item[] = [],
        characterClasses: CharacterClass[] = [],
        playerCharacter?: PlayerCharacter,
        globalStats: Stat[] = [],
        globalSkills: Skill[] = [],
        globalFeatures: Feature[] = [],
        globalParameters: Parameter[] = [],
        templates: NPC_Template[] = [],
        paragraphs: Paragraph[] = []
    ) {
        this.id = id
        this.name = name
        this.author = author
        this.version = version
        this.description = description
        this.scenes = Array.isArray(scenes) ? [...scenes] : []
        this.setParagraphs(paragraphs)
        this.locations = Array.isArray(locations) ? [...locations] : []
        this.characters = Array.isArray(characters) ? [...characters] : []
        this.items = Array.isArray(items) ? [...items] : []
        this.characterClasses = Array.isArray(characterClasses) ? [...characterClasses] : []
        if (playerCharacter) {
            if (playerCharacter.hasId?.() || playerCharacter.getName?.()) {
                this.playerCharacters = [playerCharacter]
            } else {
                this.fallbackPlayerCharacter = playerCharacter
            }
        }
        this.globalStats = Array.isArray(globalStats) ? [...globalStats] : []
        this.globalSkills = Array.isArray(globalSkills) ? [...globalSkills] : []
        this.globalFeatures = Array.isArray(globalFeatures) ? [...globalFeatures] : []
        this.globalParameters = Array.isArray(globalParameters) ? [...globalParameters] : []
        this.templates = Array.isArray(templates) ? [...templates] : []
    }

    public static create(props: IProjectProps = {}): Project {
        const project = new Project(
            props.id ?? '',
            props.name ?? '',
            props.author ?? '',
            props.version ?? '1.0.0',
            props.description ?? new Description(),
            props.scenes ?? [],
            props.locations ?? [],
            props.characters ?? [],
            props.items ?? [],
            props.characterClasses ?? [],
            props.playerCharacter,
            props.globalStats ?? [],
            props.globalSkills ?? [],
            props.globalFeatures ?? [],
            props.globalParameters ?? [],
            props.templates ?? [],
            props.paragraphs ?? []
        )
        if (props.playerCharacters) {
            project.setPlayerCharacters(props.playerCharacters)
        }
        if (props.tagList) {
            project.setTagList(props.tagList)
        }
        if (props.customStyles) {
            project.setCustomStyles(props.customStyles)
        }
        if (props.customFonts) {
            project.setCustomFonts(props.customFonts)
        }
        return project
    }

    private collectAllUniqueParagraphs(): Paragraph[] {
        const map = new Map<string, Paragraph>()
        const extras: Paragraph[] = []
        const visit = (p: Paragraph | undefined): void => {
            if (!p) return
            const pId = p.getId()
            if (pId) {
                if (!map.has(pId)) map.set(pId, p)
            } else if (!extras.includes(p)) {
                extras.push(p)
            }
        }
        this.paragraphs.forEach(visit)
        this.scenes.forEach(s => s.getParagraphs().forEach(visit))
        return [...map.values(), ...extras]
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

    public getAuthor(): string {
        return this.author
    }

    public setAuthor(author: string): void {
        this.author = author
    }

    public getVersion(): string {
        return this.version
    }

    public setVersion(version: string): void {
        this.version = version
    }

    public getDescription(): Description {
        return this.description
    }

    public setDescription(description: Description): void {
        this.description = description
    }

    // --- SCENES ---
    public getScenes(): Scene[] {
        return [...this.scenes]
    }

    public setScenes(scenes: Scene[]): void {
        this.scenes = Array.isArray(scenes) ? [...scenes] : []
    }

    public addScene(scene: Scene): void {
        if (!scene) return
        if (!scene.hasId() || !this.hasScene(scene.getId())) {
            this.scenes.push(scene)
        }
    }

    public removeScene(id: string): boolean {
        const before = this.scenes.length
        this.scenes = this.scenes.filter(s => s.getId() !== id)
        return this.scenes.length < before
    }

    public getScene(id: string): Scene | undefined {
        return this.scenes.find(s => s.getId() === id)
    }

    public hasScene(id: string): boolean {
        return this.scenes.some(s => s.getId() === id)
    }

    // --- PARAGRAPHS & GRAPH INVARIANTS ---
    public getParagraphs(): Paragraph[] {
        return [...this.paragraphs]
    }

    public setParagraphs(paragraphs: Paragraph[]): void {
        const next = Array.isArray(paragraphs) ? [...paragraphs] : []
        let startFound = false
        next.forEach(p => {
            if (!p) return
            if (p.getIsStart()) {
                if (!startFound) {
                    startFound = true
                } else {
                    p.setIsStart(false)
                }
            }
        })
        this.paragraphs = next
    }

    public getParagraph(id: string): Paragraph | undefined {
        return this.paragraphs.find(p => p.getId() === id)
    }

    public hasParagraph(id: string): boolean {
        return this.paragraphs.some(p => p.getId() === id)
    }

    public getStartParagraph(): Paragraph | undefined {
        return this.paragraphs.find(p => p && (p.getIsStart() || p.getId() === 'start'))
    }

    /**
     * Enforces the aggregate invariant that the story graph has a single canonical START paragraph.
     */
    public ensureStartParagraph(
        defaultPosition: { x: number; y: number } = { x: 180, y: 140 }
    ): Paragraph {
        const existingIdx = this.paragraphs.findIndex(
            p => p && (p.getIsStart() || p.getId() === 'start' || p.getId() === 'START')
        )

        if (existingIdx !== -1) {
            const startNode = this.paragraphs[existingIdx]
            startNode.setIsStart(true)
            if (!startNode.getTitle()) {
                startNode.setTitle('START')
            }
            this.paragraphs.forEach((p, idx) => {
                if (idx !== existingIdx && p && p.getIsStart()) {
                    p.setIsStart(false)
                }
            })
            return startNode
        }

        const newStart = new Paragraph('start', 'START')
        newStart.setIsStart(true)
        newStart.setPosition(defaultPosition)
        this.paragraphs.unshift(newStart)
        return newStart
    }

    public addParagraph(paragraph: Paragraph): void {
        if (!paragraph) return
        if (paragraph.hasId() && this.paragraphs.some(p => p.getId() === paragraph.getId())) {
            return
        }
        if (paragraph.getIsStart()) {
            const existingStart = this.getStartParagraph()
            if (existingStart && existingStart.getId() !== paragraph.getId()) {
                paragraph.setIsStart(false)
            }
        }
        this.paragraphs.push(paragraph)
    }

    public removeParagraph(id: string): boolean {
        const target = this.paragraphs.find(p => p && p.getId() === id)
        if (target && target.getIsStart()) {
            return false
        }

        const beforeLen = this.paragraphs.length
        this.paragraphs = this.paragraphs.filter(p => p.getId() !== id)
        let removedFromScene = false

        this.scenes.forEach(scene => {
            if (scene.hasParagraph(id)) {
                scene.removeParagraph(id)
                removedFromScene = true
            }
            if (scene.getInitialParagraphId() === id) {
                scene.setInitialParagraphId('')
            }
        })

        const removed = this.paragraphs.length < beforeLen || removedFromScene
        if (!removed) return false

        // Cascade cleanup of incoming choices, dice check branches, and combat outcomes
        this.collectAllUniqueParagraphs().forEach(sourceP => {
            const nextChoices = sourceP
                .getChoices()
                .filter(c => c.getToParagraphId() !== id)
                .map(c => {
                    const dc = c.getDiceCheck()
                    if (dc && Array.isArray(dc.branches)) {
                        const filteredBranches = dc.branches.filter(b => b.targetParagraphId !== id)
                        if (filteredBranches.length !== dc.branches.length) {
                            c.setDiceCheck({ ...dc, branches: filteredBranches })
                        }
                    }
                    return c
                })
            sourceP.setChoices(nextChoices)

            if (sourceP.getHasCombat()) {
                const combat = sourceP.getCombat()
                const outcomes = combat.getOutcomes()
                const filteredOutcomes = outcomes.filter(o => o.targetParagraphId !== id)
                if (filteredOutcomes.length !== outcomes.length) {
                    combat.setOutcomes(filteredOutcomes)
                }
            }
        })

        return true
    }

    // --- LOCATIONS ---
    public getLocations(): Location[] {
        return [...this.locations]
    }

    public setLocations(locations: Location[]): void {
        this.locations = Array.isArray(locations) ? [...locations] : []
    }

    public addLocation(location: Location): void {
        if (!this.hasLocation(location.getId())) {
            this.locations.push(location)
        }
    }

    public removeLocation(id: string): boolean {
        const target = this.locations.find(l => l.getId() === id || l.getName() === id)
        const targetId = target?.getId() || id
        const targetName = target?.getName() || ''
        const before = this.locations.length
        this.locations = this.locations.filter(l => l.getId() !== targetId && l.getId() !== id)

        this.collectAllUniqueParagraphs().forEach(p => {
            p.removeLocation(targetId)
            if (targetName) p.removeLocation(targetName)
        })
        this.scenes.forEach(s => {
            s.removeLocation(targetId)
            if (targetName) s.removeLocation(targetName)
        })

        return this.locations.length < before
    }

    public getLocation(id: string): Location | undefined {
        return this.locations.find(l => l.getId() === id)
    }

    public hasLocation(id: string): boolean {
        return this.locations.some(l => l.getId() === id)
    }

    // --- CHARACTERS (NPC) ---
    public getCharacters(): NPC[] {
        return [...this.characters]
    }

    public setCharacters(characters: NPC[]): void {
        this.characters = Array.isArray(characters) ? [...characters] : []
    }

    public addCharacter(character: NPC): void {
        if (!this.hasCharacter(character.getId())) {
            this.characters.push(character)
        }
    }

    public removeCharacter(id: string): boolean {
        const target = this.characters.find(c => c.getId() === id || c.getName() === id)
        const targetId = target?.getId() || id
        const targetName = target?.getName() || ''
        const before = this.characters.length
        this.characters = this.characters.filter(p => p.getId() !== targetId && p.getId() !== id)

        this.collectAllUniqueParagraphs().forEach(p => {
            p.removeCharacter(targetId)
            if (targetName) p.removeCharacter(targetName)

            const combat = p.getCombat()
            if (combat) {
                combat.setCombatOpponents(
                    combat
                        .getCombatOpponents()
                        .filter(o => o.npcId !== targetId && o.id !== targetId)
                )
                combat.removeOpponent(targetId)
            }
        })

        this.scenes.forEach(s => {
            s.removeCharacter(targetId)
        })

        return this.characters.length < before
    }

    public getCharacter(id: string): NPC | undefined {
        return this.characters.find(p => p.getId() === id)
    }

    public hasCharacter(id: string): boolean {
        return this.characters.some(p => p.getId() === id)
    }

    // --- TEMPLATES ---
    public getTemplates(): NPC_Template[] {
        return [...this.templates]
    }

    public setTemplates(templates: NPC_Template[]): void {
        this.templates = Array.isArray(templates) ? [...templates] : []
    }

    public addTemplate(template: NPC_Template): void {
        if (!this.hasTemplate(template.getId())) {
            this.templates.push(template)
        }
    }

    public removeTemplate(idOrName: string): boolean {
        const before = this.templates.length
        this.templates = this.templates.filter(
            p => p.getId() !== idOrName && p.getName() !== idOrName
        )
        return this.templates.length < before
    }

    public getTemplate(idOrName: string): NPC_Template | undefined {
        return this.templates.find(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    public hasTemplate(idOrName: string): boolean {
        return this.templates.some(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    // --- ITEMS ---
    public getItems(): Item[] {
        return [...this.items]
    }

    public setItems(items: Item[]): void {
        this.items = Array.isArray(items) ? [...items] : []
    }

    public addItem(item: Item): void {
        if (!this.hasItem(item.getId())) {
            this.items.push(item)
        }
    }

    public removeItem(id: string): boolean {
        const target = this.items.find(i => i.getId() === id || i.getName() === id)
        const targetId = target?.getId() || id
        const targetName = target?.getName() || ''
        const before = this.items.length
        this.items = this.items.filter(p => p.getId() !== targetId && p.getId() !== id)

        this.getPlayerCharacters().forEach(pc => {
            pc.removeItem(targetId)
            if (targetName) pc.removeItem(targetName)
        })

        this.collectAllUniqueParagraphs().forEach(p => {
            p.removeItemAction(targetId)
            if (targetName) p.removeItemAction(targetName)
        })

        return this.items.length < before
    }

    public getItem(idOrName: string): Item | undefined {
        return this.items.find(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    public hasItem(idOrName: string): boolean {
        return this.items.some(p => p.getId() === idOrName || p.getName() === idOrName)
    }

    // --- CHARACTER CLASSES ---
    public getCharacterClasses(): CharacterClass[] {
        return [...this.characterClasses]
    }

    public setCharacterClasses(characterClasses: CharacterClass[]): void {
        this.characterClasses = Array.isArray(characterClasses) ? [...characterClasses] : []
    }

    public addCharacterClass(characterClass: CharacterClass): void {
        if (!this.characterClasses.some(k => k.getId() === characterClass.getId())) {
            this.characterClasses.push(characterClass)
        }
    }

    public removeCharacterClass(id: string): boolean {
        const target = this.characterClasses.find(k => k.getId() === id || k.getName() === id)
        const targetId = target?.getId() || id
        const targetName = target?.getName() || ''
        const before = this.characterClasses.length
        this.characterClasses = this.characterClasses.filter(
            k => k.getId() !== targetId && k.getId() !== id
        )

        this.getPlayerCharacters().forEach(pc => {
            const assigned = pc.getCharacterClass()
            if (
                assigned &&
                (assigned.getId() === targetId ||
                    (targetName !== '' && assigned.getName() === targetName))
            ) {
                pc.setCharacterClass(null)
            }
        })

        return this.characterClasses.length < before
    }

    public getCharacterClass(id: string): CharacterClass | undefined {
        return this.characterClasses.find(k => k.getId() === id)
    }

    public hasCharacterClass(id: string): boolean {
        return this.characterClasses.some(k => k.getId() === id)
    }

    // --- PLAYER CHARACTERS ---
    public getPlayerCharacter(): PlayerCharacter {
        if (this.playerCharacters.length > 0) {
            return this.playerCharacters[0]
        }
        return this.fallbackPlayerCharacter
    }

    public setPlayerCharacter(playerCharacter: PlayerCharacter): void {
        const pcId = playerCharacter.getId?.() || ''
        const pcName = playerCharacter.getName?.() || ''
        if (!pcId && !pcName) {
            this.fallbackPlayerCharacter = playerCharacter
            return
        }
        const existingIdx = this.playerCharacters.findIndex(
            p =>
                (pcId !== '' && p.getId?.() === pcId) || (pcName !== '' && p.getName?.() === pcName)
        )
        if (existingIdx >= 0) {
            this.playerCharacters[existingIdx] = playerCharacter
            if (existingIdx > 0) {
                const [updated] = this.playerCharacters.splice(existingIdx, 1)
                this.playerCharacters.unshift(updated)
            }
        } else {
            this.playerCharacters.unshift(playerCharacter)
        }
    }

    public getPlayerCharacters(): PlayerCharacter[] {
        if (this.playerCharacters.length > 0) {
            return [...this.playerCharacters]
        }
        if (
            this.fallbackPlayerCharacter &&
            (this.fallbackPlayerCharacter.getName?.() || this.fallbackPlayerCharacter.hasId?.())
        ) {
            return [this.fallbackPlayerCharacter]
        }
        return []
    }

    public setPlayerCharacters(pcs: PlayerCharacter[]): void {
        this.playerCharacters = Array.isArray(pcs) ? [...pcs] : []
    }

    // --- GLOBAL RPG RULES ---
    private cleanupCombatVisibleStatIds(targetId: string, targetName: string): void {
        this.collectAllUniqueParagraphs().forEach(p => {
            const combat = p.getCombat()
            if (!combat) return
            const visible = combat.getVisibleStatIds()
            const filtered = visible.filter(
                vid => vid !== targetId && (targetName === '' || vid !== targetName)
            )
            if (filtered.length !== visible.length) {
                combat.setVisibleStatIds(filtered)
            }
        })
    }

    public getGlobalStats(): Stat[] {
        return [...this.globalStats]
    }

    public setGlobalStats(stats: Stat[]): void {
        this.globalStats = Array.isArray(stats) ? [...stats] : []
    }

    public addGlobalStat(stat: Stat): void {
        if (
            !this.globalStats.some(
                s =>
                    s.getId() === stat.getId() ||
                    s.getName().toLowerCase() === stat.getName().toLowerCase()
            )
        ) {
            this.globalStats.push(stat)
        }
    }

    public getStats(): Stat[] {
        return this.getGlobalStats()
    }

    public addStat(stat: Stat): void {
        this.addGlobalStat(stat)
    }

    public removeStat(idOrName: string): boolean {
        return this.removeGlobalStat(idOrName)
    }

    public removeGlobalStat(idOrName: string): boolean {
        const target = this.globalStats.find(
            s => s.getId() === idOrName || s.getName() === idOrName
        )
        const targetId = target?.getId() || idOrName
        const targetName = target?.getName() || ''
        const before = this.globalStats.length
        this.globalStats = this.globalStats.filter(
            s => s.getId() !== idOrName && s.getName() !== idOrName
        )

        this.characters.forEach(c => {
            c.removeStat(targetId)
            if (targetName) c.removeStat(targetName)
        })
        this.templates.forEach(t => {
            t.removeStat(targetId)
            if (targetName) t.removeStat(targetName)
        })
        this.getPlayerCharacters().forEach(pc => {
            pc.removeStat(targetId)
            if (targetName) pc.removeStat(targetName)
        })
        this.characterClasses.forEach(cc => {
            cc.removeStat(targetId)
            if (targetName) cc.removeStat(targetName)
        })
        this.cleanupCombatVisibleStatIds(targetId, targetName)

        return this.globalStats.length < before
    }

    public getGlobalSkills(): Skill[] {
        return [...this.globalSkills]
    }

    public setGlobalSkills(skills: Skill[]): void {
        this.globalSkills = Array.isArray(skills) ? [...skills] : []
    }

    public addGlobalSkill(skill: Skill): void {
        if (
            !this.globalSkills.some(
                s =>
                    s.getId() === skill.getId() ||
                    s.getName().toLowerCase() === skill.getName().toLowerCase()
            )
        ) {
            this.globalSkills.push(skill)
        }
    }

    public getSkills(): Skill[] {
        return this.getGlobalSkills()
    }

    public addSkill(skill: Skill): void {
        this.addGlobalSkill(skill)
    }

    public removeSkill(idOrName: string): boolean {
        return this.removeGlobalSkill(idOrName)
    }

    public removeGlobalSkill(idOrName: string): boolean {
        const target = this.globalSkills.find(
            s => s.getId() === idOrName || s.getName() === idOrName
        )
        const targetId = target?.getId() || idOrName
        const targetName = target?.getName() || ''
        const before = this.globalSkills.length
        this.globalSkills = this.globalSkills.filter(
            s => s.getId() !== idOrName && s.getName() !== idOrName
        )

        this.characters.forEach(c => {
            c.removeSkill(targetId)
            if (targetName) c.removeSkill(targetName)
        })
        this.templates.forEach(t => {
            t.removeSkill(targetId)
            if (targetName) t.removeSkill(targetName)
        })
        this.getPlayerCharacters().forEach(pc => {
            pc.removeSkill(targetId)
            if (targetName) pc.removeSkill(targetName)
        })
        this.characterClasses.forEach(cc => {
            cc.removeSkill(targetId)
            if (targetName) cc.removeSkill(targetName)
        })
        this.cleanupCombatVisibleStatIds(targetId, targetName)

        return this.globalSkills.length < before
    }

    public getGlobalFeatures(): Feature[] {
        return [...this.globalFeatures]
    }

    public setGlobalFeatures(features: Feature[]): void {
        this.globalFeatures = Array.isArray(features) ? [...features] : []
    }

    public addGlobalFeature(feature: Feature): void {
        if (
            !this.globalFeatures.some(
                f =>
                    f.getId() === feature.getId() ||
                    f.getName().toLowerCase() === feature.getName().toLowerCase()
            )
        ) {
            this.globalFeatures.push(feature)
        }
    }

    public getFeatures(): Feature[] {
        return this.getGlobalFeatures()
    }

    public addFeature(feature: Feature): void {
        this.addGlobalFeature(feature)
    }

    public removeFeature(idOrName: string): boolean {
        return this.removeGlobalFeature(idOrName)
    }

    public removeGlobalFeature(idOrName: string): boolean {
        const target = this.globalFeatures.find(
            f => f.getId() === idOrName || f.getName() === idOrName
        )
        const targetId = target?.getId() || idOrName
        const targetName = target?.getName() || ''
        const before = this.globalFeatures.length
        this.globalFeatures = this.globalFeatures.filter(
            f => f.getId() !== idOrName && f.getName() !== idOrName
        )

        this.characters.forEach(c => {
            c.removeFeature(targetId)
            if (targetName) c.removeFeature(targetName)
        })
        this.templates.forEach(t => {
            t.removeFeature(targetId)
            if (targetName) t.removeFeature(targetName)
        })
        this.getPlayerCharacters().forEach(pc => {
            pc.removeFeature(targetId)
            if (targetName) pc.removeFeature(targetName)
        })
        this.characterClasses.forEach(cc => {
            cc.removeFeature(targetId)
            if (targetName) cc.removeFeature(targetName)
        })

        return this.globalFeatures.length < before
    }

    public getGlobalParameters(): Parameter[] {
        return [...this.globalParameters]
    }

    public setGlobalParameters(parameters: Parameter[]): void {
        this.globalParameters = Array.isArray(parameters) ? [...parameters] : []
    }

    public addGlobalParameter(parameter: Parameter): void {
        if (
            !this.globalParameters.some(
                p =>
                    p.getId() === parameter.getId() ||
                    p.getName().toLowerCase() === parameter.getName().toLowerCase()
            )
        ) {
            this.globalParameters.push(parameter)
        }
    }

    public getParameters(): Parameter[] {
        return this.getGlobalParameters()
    }

    public addParameter(parameter: Parameter): void {
        this.addGlobalParameter(parameter)
    }

    public removeParameter(idOrName: string): boolean {
        return this.removeGlobalParameter(idOrName)
    }

    public removeGlobalParameter(idOrName: string): boolean {
        const target = this.globalParameters.find(
            p => p.getId() === idOrName || p.getName() === idOrName
        )
        const targetId = target?.getId() || idOrName
        const targetName = target?.getName() || ''
        const before = this.globalParameters.length
        this.globalParameters = this.globalParameters.filter(
            p => p.getId() !== idOrName && p.getName() !== idOrName
        )

        this.characters.forEach(c => {
            c.removeParameter(targetId)
            if (targetName) c.removeParameter(targetName)
        })
        this.templates.forEach(t => {
            t.removeParameter(targetId)
            if (targetName) t.removeParameter(targetName)
        })
        this.getPlayerCharacters().forEach(pc => {
            pc.removeParameter(targetId)
            if (targetName) pc.removeParameter(targetName)
        })
        this.cleanupCombatVisibleStatIds(targetId, targetName)

        return this.globalParameters.length < before
    }

    // --- TAGS ---
    public getAllTags(): Tag[] {
        const tagMap = new Map<string, Tag>()
        const collectTags = (tags: Tag[] | undefined): void => {
            if (!Array.isArray(tags)) return
            tags.forEach(t => {
                if (!t) return
                const key = t.getId() || t.getName()
                if (key && !tagMap.has(key)) {
                    tagMap.set(key, t)
                }
            })
        }

        collectTags(this.tagList)

        this.scenes.forEach(s => {
            collectTags(s.getTags())
            s.getParagraphs().forEach(p => collectTags(p.getTags()))
        })

        this.paragraphs.forEach(p => collectTags(p.getTags()))
        this.locations.forEach(l => collectTags(l.getTags()))
        this.characters.forEach(c => collectTags(c.getTags()))
        this.templates.forEach(t => collectTags(t.getTags()))
        this.items.forEach(i => collectTags(i.getTags()))
        this.getPlayerCharacters().forEach(pc => collectTags(pc.getTags()))

        return Array.from(tagMap.values())
    }

    public addTag(tag: Tag): void {
        if (!this.tagList.some(t => t.getId() === tag.getId())) {
            this.tagList.push(tag)
        }
    }

    public getTagList(): Tag[] {
        return [...this.tagList]
    }

    public setTagList(tags: Tag[]): void {
        this.tagList = Array.isArray(tags) ? [...tags] : []
    }

    public removeTag(idOrName: string): boolean {
        const existing = this.getAllTags().find(
            t => t.getId() === idOrName || t.getName() === idOrName
        )
        const targetId = existing?.getId() || idOrName
        const targetName = existing?.getName() || idOrName
        const before = this.getAllTags().length

        this.tagList = this.tagList.filter(
            t => t.getId() !== targetId && t.getName() !== targetName && t.getId() !== idOrName
        )

        const stripFrom = (holder: { removeTag: (k: string) => void }): void => {
            holder.removeTag(idOrName)
            if (targetId) holder.removeTag(targetId)
            if (targetName) holder.removeTag(targetName)
        }

        this.collectAllUniqueParagraphs().forEach(stripFrom)
        this.scenes.forEach(stripFrom)
        this.locations.forEach(stripFrom)
        this.characters.forEach(stripFrom)
        this.templates.forEach(stripFrom)
        this.items.forEach(stripFrom)
        this.getPlayerCharacters().forEach(stripFrom)

        return this.getAllTags().length < before
    }

    // --- AGGREGATE RENAME PROPAGATION ---
    public renameTag(idOrOldName: string, newName: string): boolean {
        const cleanName = newName.trim()
        if (!cleanName) return false

        const matchingTags = this.getAllTags().filter(
            t => t.getId() === idOrOldName || t.getName() === idOrOldName
        )
        if (matchingTags.length === 0) return false

        const oldNames = new Set<string>(matchingTags.map(t => t.getName()).filter(Boolean))
        const tagIds = new Set<string>(matchingTags.map(t => t.getId()).filter(Boolean))

        const updateTagsOn = (tags: Tag[]): void => {
            tags.forEach(t => {
                if (tagIds.has(t.getId()) || oldNames.has(t.getName())) {
                    t.setName(cleanName)
                }
            })
        }

        updateTagsOn(this.tagList)
        this.collectAllUniqueParagraphs().forEach(p => {
            updateTagsOn(p.getTags())
            p.getChoices().forEach(ch => {
                const cond = ch.getCondition()
                if (cond instanceof TagCondition && oldNames.has(cond.getTagName())) {
                    cond.setTagName(cleanName)
                }
            })
        })
        this.scenes.forEach(s => updateTagsOn(s.getTags()))
        this.locations.forEach(l => updateTagsOn(l.getTags()))
        this.characters.forEach(c => updateTagsOn(c.getTags()))
        this.templates.forEach(t => updateTagsOn(t.getTags()))
        this.items.forEach(i => updateTagsOn(i.getTags()))
        this.getPlayerCharacters().forEach(pc => updateTagsOn(pc.getTags()))

        return true
    }

    public renameItem(id: string, newName: string): boolean {
        const cleanName = newName.trim()
        if (!cleanName) return false
        const target = this.items.find(i => i.getId() === id)
        if (!target) return false
        const oldName = target.getName()
        target.setName(cleanName)

        this.getPlayerCharacters().forEach(pc => {
            pc.getInventories().forEach(inv => {
                inv.getItems().forEach(it => {
                    if (it.getId() === id || (oldName && it.getName() === oldName)) {
                        it.setName(cleanName)
                    }
                })
            })
        })

        this.collectAllUniqueParagraphs().forEach(p => {
            const updatedActions = p.getItemActions().map(act => {
                if (act.itemId === id || (oldName && act.itemName === oldName)) {
                    return { ...act, itemName: cleanName }
                }
                return act
            })
            p.setItemActions(updatedActions)

            p.getChoices().forEach(ch => {
                ch.setCosts(
                    ch
                        .getCosts()
                        .map(c =>
                            c.type === 'item' && (c.id === id || (oldName && c.name === oldName))
                                ? { ...c, name: cleanName }
                                : c
                        )
                )
                ch.setRewards(
                    ch
                        .getRewards()
                        .map(r =>
                            r.type === 'item' && (r.id === id || (oldName && r.name === oldName))
                                ? { ...r, name: cleanName }
                                : r
                        )
                )
                const cond = ch.getCondition()
                if (cond instanceof ItemCondition && oldName && cond.getItemName() === oldName) {
                    cond.setItemName(cleanName)
                }
            })
        })

        return true
    }

    public renameGlobalRule(id: string, newName: string): boolean {
        const cleanName = newName.trim()
        if (!cleanName) return false

        const rule: Stat | Skill | Parameter | Feature | undefined =
            this.globalStats.find(r => r.getId() === id) ??
            this.globalSkills.find(r => r.getId() === id) ??
            this.globalParameters.find(r => r.getId() === id) ??
            this.globalFeatures.find(r => r.getId() === id)

        if (!rule) return false
        const oldName = rule.getName()
        rule.setName(cleanName)

        const syncRuleHolders = (
            holders: Array<{
                getStats: () => Stat[]
                getSkills: () => Skill[]
                getFeatures: () => Feature[]
                getParameters?: () => Parameter[]
            }>
        ): void => {
            holders.forEach(h => {
                h.getStats().forEach(s => {
                    if (s.getId() === id || (oldName && s.getName() === oldName)) {
                        s.setName(cleanName)
                    }
                })
                h.getSkills().forEach(sk => {
                    if (sk.getId() === id || (oldName && sk.getName() === oldName)) {
                        sk.setName(cleanName)
                    }
                    if (oldName && sk.getStatName() === oldName) {
                        sk.setStatName(cleanName)
                    }
                })
                h.getFeatures().forEach(f => {
                    if (f.getId() === id || (oldName && f.getName() === oldName)) {
                        f.setName(cleanName)
                    }
                })
                h.getParameters?.().forEach(pm => {
                    if (pm.getId() === id || (oldName && pm.getName() === oldName)) {
                        pm.setName(cleanName)
                    }
                    if (oldName && pm.getFormula()) {
                        const updatedFormula = replaceFormulaIdentifier(
                            pm.getFormula(),
                            oldName,
                            cleanName
                        )
                        if (updatedFormula !== pm.getFormula()) {
                            pm.setFormula(updatedFormula)
                        }
                    }
                })
            })
        }

        this.globalSkills.forEach(sk => {
            if (oldName && sk.getStatName() === oldName) {
                sk.setStatName(cleanName)
            }
        })

        this.globalParameters.forEach(pm => {
            if (oldName && pm.getFormula()) {
                const updatedFormula = replaceFormulaIdentifier(pm.getFormula(), oldName, cleanName)
                if (updatedFormula !== pm.getFormula()) {
                    pm.setFormula(updatedFormula)
                }
            }
        })

        syncRuleHolders([
            ...this.characters,
            ...this.templates,
            ...this.getPlayerCharacters(),
            ...this.characterClasses,
        ])

        if (oldName) {
            this.items.forEach(item => {
                item.setModifiers(
                    item
                        .getModifiers()
                        .map(m => (m.targetName === oldName ? { ...m, targetName: cleanName } : m))
                )
            })

            this.collectAllUniqueParagraphs().forEach(p => {
                p.getChoices().forEach(ch => {
                    ch.setCosts(
                        ch
                            .getCosts()
                            .map(c =>
                                (c.type === 'stat' || c.type === 'parameter') && c.name === oldName
                                    ? { ...c, name: cleanName }
                                    : c
                            )
                    )
                    ch.setRewards(
                        ch
                            .getRewards()
                            .map(r =>
                                (r.type === 'stat' || r.type === 'parameter') && r.name === oldName
                                    ? { ...r, name: cleanName }
                                    : r
                            )
                    )
                    const dc = ch.getDiceCheck()
                    if (dc) {
                        const updatedBranches = dc.branches.map(b =>
                            b.compareToStat === oldName ? { ...b, compareToStat: cleanName } : b
                        )
                        ch.setDiceCheck({
                            ...dc,
                            stat: dc.stat === oldName ? cleanName : dc.stat,
                            branches: updatedBranches,
                        })
                    }
                    const cond = ch.getCondition()
                    if (cond instanceof StatCondition && cond.getStatName() === oldName) {
                        cond.setStatName(cleanName)
                    }
                })
            })
        }

        return true
    }

    /**
     * Propagates schema-level edits of a global RPG rule (bounds, options, kind, mode, formula)
     * to all matching rule instances on NPC, NPC_Template, PlayerCharacter, and CharacterClass
     * while preserving each character's individual value.
     */
    public syncGlobalRuleSchema(rule: Stat | Skill | Parameter | Feature): void {
        if (!rule) return
        const id = rule.getId()
        const name = rule.getName()
        const matches = (candidate: { getId: () => string; getName: () => string }): boolean =>
            (id !== '' && candidate.getId() === id) || (name !== '' && candidate.getName() === name)

        const holders = [
            ...this.characters,
            ...this.templates,
            ...this.getPlayerCharacters(),
            ...this.characterClasses,
        ]

        if (rule instanceof Stat) {
            holders.forEach(h => {
                h.getStats().forEach(s => {
                    if (!matches(s)) return
                    s.setStatKind(rule.getStatKind())
                    s.setMin(rule.getMin())
                    s.setMax(rule.getMax())
                    s.setOptions(rule.getOptions())
                })
            })
        } else if (rule instanceof Skill) {
            holders.forEach(h => {
                h.getSkills().forEach(sk => {
                    if (!matches(sk)) return
                    sk.setMode(rule.getMode())
                    sk.setStatName(rule.getStatName())
                    sk.setMin(rule.getMin())
                    sk.setMax(rule.getMax())
                })
            })
        } else if (rule instanceof Parameter) {
            const paramHolders = [
                ...this.characters,
                ...this.templates,
                ...this.getPlayerCharacters(),
            ]
            paramHolders.forEach(h => {
                h.getParameters().forEach(pm => {
                    if (!matches(pm)) return
                    pm.setMode(rule.getMode())
                    pm.setFormula(rule.getFormula())
                    pm.setMin(rule.getMin())
                    pm.setMax(rule.getMax())
                })
            })
        } else if (rule instanceof Feature) {
            holders.forEach(h => {
                h.getFeatures().forEach(ft => {
                    if (!matches(ft)) return
                    ft.setFeatureKind(rule.getFeatureKind())
                    ft.setOptions(rule.getOptions())
                })
            })
        }
    }

    // --- MARKDOWN & FILE PATH RESOLUTION (SSOT) ---
    private collectFileBearingEntries(): IProjectFileEntityMatch[] {
        const entries: IProjectFileEntityMatch[] = []

        if (this.description) {
            entries.push({
                entity: this,
                name: this.name,
                description: this.description,
            })
        }

        this.collectAllUniqueParagraphs().forEach(p => {
            entries.push({
                entity: p,
                name: p.getTitle(),
                description: p.getContent(),
            })
        })

        this.scenes.forEach(s => {
            entries.push({ entity: s, name: s.getName(), description: s.getDescription() })
        })
        this.characters.forEach(c => {
            entries.push({ entity: c, name: c.getName(), description: c.getDescription() })
        })
        this.templates.forEach(t => {
            entries.push({ entity: t, name: t.getName(), description: t.getDescription() })
        })
        this.locations.forEach(l => {
            entries.push({ entity: l, name: l.getName(), description: l.getDescription() })
        })
        this.items.forEach(i => {
            entries.push({ entity: i, name: i.getName(), description: i.getDescription() })
        })
        this.characterClasses.forEach(cc => {
            entries.push({ entity: cc, name: cc.getName(), description: cc.getDescription() })
        })
        this.getPlayerCharacters().forEach(pc => {
            entries.push({ entity: pc, name: pc.getName(), description: pc.getDescription() })
        })
        this.globalStats.forEach(r => {
            entries.push({ entity: r, name: r.getName(), description: r.getDescription() })
        })
        this.globalSkills.forEach(r => {
            entries.push({ entity: r, name: r.getName(), description: r.getDescription() })
        })
        this.globalParameters.forEach(r => {
            entries.push({ entity: r, name: r.getName(), description: r.getDescription() })
        })
        this.globalFeatures.forEach(r => {
            entries.push({ entity: r, name: r.getName(), description: r.getDescription() })
        })

        return entries
    }

    public findEntityByFilePath(filePath: string): IProjectFileEntityMatch | undefined {
        if (!filePath) return undefined
        const entries = this.collectFileBearingEntries()
        // Prefer exact/suffix path match first
        const normQuery = normalizeFilePath(filePath)
        const exact = entries.find(e => {
            const fp = normalizeFilePath(e.description?.getFilePath() || '')
            return (
                fp !== '' &&
                (fp === normQuery || fp.endsWith('/' + normQuery) || normQuery.endsWith('/' + fp))
            )
        })
        if (exact) return exact
        return entries.find(e => filePathsMatch(e.description?.getFilePath() || '', filePath))
    }

    // --- EDITOR METADATA ---
    public getCustomStyles(): ICustomTextStyle[] {
        return [...this.customStyles]
    }

    public setCustomStyles(styles: ICustomTextStyle[]): void {
        this.customStyles = Array.isArray(styles) ? [...styles] : []
    }

    public getCustomFonts(): Array<string | IFontDefinition> {
        return [...this.customFonts]
    }

    public setCustomFonts(fonts: Array<string | IFontDefinition>): void {
        this.customFonts = Array.isArray(fonts) ? [...fonts] : []
    }

    // --- SERIALIZATION ---
    public static fromJSON(
        projectData: IProjectManifestJSON,
        entities: IProjectEntitiesJSON = {}
    ): Project {
        return Project.create(parseProjectSnapshot(projectData, entities))
    }

    public toJSON(): IProjectManifestJSON {
        return serializeProjectToJSON(this)
    }

    public toSavePayload(files: Record<string, string> = {}): IProjectSavePayloadJSON {
        return serializeProjectToSavePayload(this, files)
    }
}
