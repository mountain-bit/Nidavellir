import { CharacterClass } from './CharacterClass'
import { Description } from './Description'
import { Feature } from './Feature'
import { Item } from './Item'
import { Location } from './Location'
import { NPC } from './NPC'
import { NPC_Template } from './NPC_Template'
import { Paragraph } from './Paragraph'
import { Parameter } from './Parameter'
import { PlayerCharacter } from './PlayerCharacter'
import { Scene } from './Scene'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { ICustomTextStyle, IFontDefinition } from './types/editorMetadata'
import type {
    IProjectEntitiesJSON,
    IProjectManifestJSON,
    IProjectSavePayloadJSON,
    RawJsonRecord,
} from './types/serialization'

export interface ISerializableProject {
    getId(): string
    getName(): string
    getAuthor(): string
    getVersion(): string
    getDescription(): Description
    getScenes(): Scene[]
    getParagraphs(): Paragraph[]
    getLocations(): Location[]
    getCharacters(): NPC[]
    getTemplates(): NPC_Template[]
    getItems(): Item[]
    getCharacterClasses(): CharacterClass[]
    getPlayerCharacters(): PlayerCharacter[]
    getGlobalStats(): Stat[]
    getGlobalSkills(): Skill[]
    getGlobalFeatures(): Feature[]
    getGlobalParameters(): Parameter[]
    getTagList(): Tag[]
    getCustomStyles(): ICustomTextStyle[]
    getCustomFonts(): Array<string | IFontDefinition>
}

export interface IParsedProjectSnapshot {
    id: string
    name: string
    author: string
    version: string
    description: Description
    scenes: Scene[]
    paragraphs: Paragraph[]
    locations: Location[]
    characters: NPC[]
    templates: NPC_Template[]
    items: Item[]
    characterClasses: CharacterClass[]
    playerCharacters: PlayerCharacter[]
    tagList: Tag[]
    globalStats: Stat[]
    globalSkills: Skill[]
    globalFeatures: Feature[]
    globalParameters: Parameter[]
    customStyles: ICustomTextStyle[]
    customFonts: Array<string | IFontDefinition>
}

function dedupeById<T extends { getId(): string }>(list: T[]): T[] {
    const seen = new Set<string>()
    return list.filter(item => {
        const id = typeof item.getId === 'function' ? item.getId() : ''
        if (!id) return true
        if (seen.has(id)) return false
        seen.add(id)
        return true
    })
}

function dedupeRules<T extends { getId(): string; getName(): string }>(items: T[]): T[] {
    const seenIds = new Set<string>()
    const seenNames = new Set<string>()
    return items.filter(item => {
        const id = (item.getId() || '').trim()
        const name = (item.getName() || '').trim().toLowerCase()
        if (id && seenIds.has(id)) return false
        if (name && seenNames.has(name)) return false
        if (id) seenIds.add(id)
        if (name) seenNames.add(name)
        return true
    })
}

function isStatRecord(z: RawJsonRecord): boolean {
    const t = String(z?.type || z?.typ || '').toLowerCase()
    if (t === 'stat' || t === 'trait' || t === 'cecha') return true
    if (t) return false
    if (z?.formula !== undefined || z?.calculatedValue !== undefined || z?.mode === 'formula') {
        return false
    }
    if (z?.statName !== undefined || z?.modifier !== undefined || z?.mode === 'stat_mod') {
        return false
    }
    return z?.value !== undefined && z?.value !== null
}

function isSkillRecord(z: RawJsonRecord): boolean {
    const t = String(z?.type || z?.typ || '').toLowerCase()
    if (t === 'skill' || t === 'umiejetnosc') return true
    if (t) return false
    return z?.statName !== undefined || z?.modifier !== undefined || z?.mode === 'stat_mod'
}

function isParameterRecord(z: RawJsonRecord): boolean {
    const t = String(z?.type || z?.typ || '').toLowerCase()
    if (t === 'parameter' || t === 'vital' || t === 'parametr') return true
    if (t) return false
    return z?.formula !== undefined || z?.calculatedValue !== undefined || z?.mode === 'formula'
}

function isFeatureRecord(z: RawJsonRecord): boolean {
    const t = String(z?.type || z?.typ || '').toLowerCase()
    if (t === 'feature' || t === 'quality' || t === 'przymiot') return true
    if (t) return false
    return !isParameterRecord(z) && !isSkillRecord(z) && !isStatRecord(z)
}

export function parseProjectSnapshot(
    projectData: IProjectManifestJSON,
    entities: IProjectEntitiesJSON = {}
): IParsedProjectSnapshot {
    const locations = dedupeById(
        (entities.Locations ?? entities.Lokacje ?? []).map(l => Location.fromJSON(l))
    )
    const characters = dedupeById(
        (entities.NPC ?? entities.Postacie ?? []).map(n => NPC.fromJSON(n))
    )
    const templates = dedupeById(
        (entities.Templates ?? entities.Szablony ?? []).map(t => NPC_Template.fromJSON(t))
    )
    const items = dedupeById(
        (entities.Items ?? entities.Przedmioty ?? []).map(p => Item.fromJSON(p))
    )
    const characterClasses = dedupeById(
        (entities.CharacterClasses ?? entities.KlasyPostaci ?? []).map(k =>
            CharacterClass.fromJSON(k)
        )
    )

    const rawProjectRecord = projectData as unknown as RawJsonRecord
    const projectDescription = Description.fromJSON(
        rawProjectRecord.description as Record<string, unknown> | undefined
    )
    const rawProjectTags = Array.isArray(rawProjectRecord.tags) ? rawProjectRecord.tags : []
    const parsedTagList = dedupeById(
        rawProjectTags.map(t => Tag.fromJSON(t as RawJsonRecord | string))
    )

    // Build canonical entity lookup maps by ID so nested references share a single instance
    const locationById = new Map<string, Location>()
    locations.forEach(l => {
        if (l.hasId()) locationById.set(l.getId(), l)
    })

    const characterById = new Map<string, NPC>()
    characters.forEach(c => {
        if (c.hasId()) characterById.set(c.getId(), c)
    })

    const tagById = new Map<string, Tag>()
    const registerCanonicalTags = (tags: Tag[]): Tag[] =>
        tags.map(t => {
            const key = t.getId() || t.getName()
            if (!key) return t
            const existing = tagById.get(key)
            if (existing) return existing
            tagById.set(key, t)
            return t
        })

    registerCanonicalTags(parsedTagList)
    locations.forEach(l => l.setTags(registerCanonicalTags(l.getTags())))
    characters.forEach(c => c.setTags(registerCanonicalTags(c.getTags())))
    templates.forEach(t => t.setTags(registerCanonicalTags(t.getTags())))
    items.forEach(i => i.setTags(registerCanonicalTags(i.getTags())))

    const rawParagraphEntities = entities.Paragraphs ?? entities.Paragrafy ?? []
    const parsedParagraphs: Paragraph[] = []
    const parsedScenes: Scene[] = []

    const graphData = projectData?.graph
    const scenesFromGraph = Array.isArray(graphData?.scenes) ? graphData.scenes : []
    if (scenesFromGraph.length > 0) {
        scenesFromGraph.forEach(s => {
            parsedScenes.push(Scene.fromJSON(s as RawJsonRecord))
        })
    }

    rawParagraphEntities.forEach(item => {
        const isLegacyScene = Array.isArray((item as { paragraphs?: unknown[] }).paragraphs)
        if (isLegacyScene) {
            parsedScenes.push(Scene.fromJSON(item as RawJsonRecord))
        } else {
            parsedParagraphs.push(Paragraph.fromJSON(item as RawJsonRecord))
        }
    })

    const paragraphById = new Map<string, Paragraph>()
    parsedParagraphs.forEach(p => {
        if (p.hasId() && !paragraphById.has(p.getId())) {
            paragraphById.set(p.getId(), p)
        }
    })

    // Include any legacy paragraphs embedded inside scenes that were missing from Paragraphs/
    parsedScenes.forEach(s => {
        s.getParagraphs().forEach(p => {
            const pId = p.getId()
            if (pId && !paragraphById.has(pId)) {
                parsedParagraphs.push(p)
                paragraphById.set(pId, p)
            } else if (!pId) {
                parsedParagraphs.push(p)
            }
        })
    })

    // Hydrate canonical NPC, Location, and Tag references inside every Paragraph
    parsedParagraphs.forEach(p => {
        if (p.getIsStart()) return
        p.setCharacters(p.getCharacters().map(c => characterById.get(c.getId()) ?? c))
        p.setLocations(p.getLocations().map(l => locationById.get(l.getId()) ?? l))
        p.setTags(registerCanonicalTags(p.getTags()))
    })

    // Hydrate canonical Paragraph, NPC, Location, and Tag references inside every Scene
    parsedScenes.forEach(s => {
        const resolvedSceneParagraphs: Paragraph[] = []
        const seenScenePIds = new Set<string>()

        const addCanonicalParagraph = (p: Paragraph | undefined): void => {
            if (!p) return
            const id = p.getId()
            if (id) {
                if (seenScenePIds.has(id)) return
                seenScenePIds.add(id)
                resolvedSceneParagraphs.push(paragraphById.get(id) ?? p)
            } else {
                resolvedSceneParagraphs.push(p)
            }
        }

        s.getParagraphIdsFromManifest().forEach(id => addCanonicalParagraph(paragraphById.get(id)))
        s.getParagraphs().forEach(p => addCanonicalParagraph(p))

        s.setParagraphs(resolvedSceneParagraphs)
        s.setCharacters(s.getCharacters().map(c => characterById.get(c.getId()) ?? c))
        s.setLocations(s.getLocations().map(l => locationById.get(l.getId()) ?? l))
        s.setTags(registerCanonicalTags(s.getTags()))

        parsedParagraphs.forEach(p => {
            if (s.intersectsParagraph(p) && !s.hasParagraph(p.getId())) {
                s.addParagraph(p)
            }
        })
    })

    const itemById = new Map<string, Item>()
    items.forEach(it => {
        if (it.hasId()) itemById.set(it.getId(), it)
    })

    const characterClassById = new Map<string, CharacterClass>()
    characterClasses.forEach(cc => {
        if (cc.hasId()) characterClassById.set(cc.getId(), cc)
    })

    const playerCharacterRawList = (entities.PlayerCharacter ??
        entities.PostacGracza ??
        []) as RawJsonRecord[]
    const playerCharacters = playerCharacterRawList.map(p => {
        const pc = PlayerCharacter.fromJSON(p)
        pc.setTags(registerCanonicalTags(pc.getTags()))

        const assignedClass = pc.getCharacterClass()
        if (assignedClass && assignedClass.hasId()) {
            const canonicalClass = characterClassById.get(assignedClass.getId())
            if (canonicalClass) {
                pc.setCharacterClass(canonicalClass)
            }
        }

        pc.getInventories().forEach(inv => {
            inv.setItems(inv.getItems().map(it => itemById.get(it.getId()) ?? it))
        })

        return pc
    })

    const rules = (entities.Rules ?? entities.Zasady ?? []) as RawJsonRecord[]

    const globalStats = dedupeRules(rules.filter(isStatRecord).map(z => Stat.fromJSON(z)))
    const globalSkills = dedupeRules(rules.filter(isSkillRecord).map(z => Skill.fromJSON(z)))
    const globalFeatures = dedupeRules(rules.filter(isFeatureRecord).map(z => Feature.fromJSON(z)))
    const globalParameters = dedupeRules(
        rules.filter(isParameterRecord).map(z => Parameter.fromJSON(z))
    )

    const editorData = projectData.editor || {}
    const customStyles = (projectData.customStyles ||
        editorData.customStyles ||
        []) as ICustomTextStyle[]
    const customFonts = (projectData.customFonts || editorData.customFonts || []) as Array<
        string | IFontDefinition
    >

    return {
        id: projectData.id ?? '',
        name: projectData.name ?? '',
        author: projectData.author ?? '',
        version: projectData.version ?? '1.0.0',
        description: projectDescription,
        scenes: parsedScenes,
        paragraphs: parsedParagraphs,
        locations,
        characters,
        templates,
        items,
        characterClasses,
        playerCharacters,
        tagList: parsedTagList,
        globalStats,
        globalSkills,
        globalFeatures,
        globalParameters,
        customStyles,
        customFonts,
    }
}

export function serializeProjectToJSON(project: ISerializableProject): IProjectManifestJSON {
    return {
        id: project.getId(),
        name: project.getName(),
        author: project.getAuthor(),
        version: project.getVersion(),
        description: project.getDescription().toJSON(),
        tags: project.getTagList().map(t => t.toJSON()),
        descriptionPaths: [],
        dataPaths: [],
        editor: {
            customStyles: project.getCustomStyles(),
            customFonts: project.getCustomFonts(),
        },
        customStyles: project.getCustomStyles(),
        customFonts: project.getCustomFonts(),
    }
}

export function serializeProjectToSavePayload(
    project: ISerializableProject,
    files: Record<string, string> = {}
): IProjectSavePayloadJSON {
    const serializedScenes = project.getScenes().map(s => s.toManifestJSON())
    const serializedParagraphs = project.getParagraphs().map(p => p.toJSON())
    const serializedCharacters = project.getCharacters().map(c => c.toJSON())
    const serializedTemplates = project.getTemplates().map(t => t.toJSON())
    const serializedLocations = project.getLocations().map(l => l.toJSON())
    const serializedItems = project.getItems().map(i => i.toJSON())
    const serializedCharacterClasses = project.getCharacterClasses().map(cc => cc.toJSON())
    const serializedPlayerCharacters = project.getPlayerCharacters().map(pc => pc.toJSON())
    const serializedTags = project.getTagList().map(t => t.toJSON())

    const allRules = [
        ...project.getGlobalStats().map(r => ({ ...r.toJSON(), type: 'stat' as const })),
        ...project.getGlobalSkills().map(r => ({ ...r.toJSON(), type: 'skill' as const })),
        ...project.getGlobalParameters().map(r => ({ ...r.toJSON(), type: 'parameter' as const })),
        ...project.getGlobalFeatures().map(r => ({ ...r.toJSON(), type: 'feature' as const })),
    ]

    return {
        project: {
            id: project.getId() || 'project',
            name: project.getName() || 'Projekt',
            author: project.getAuthor() || '',
            version: project.getVersion() || '1.0.0',
            description: project.getDescription().toJSON(),
            tags: serializedTags,
            editor: {
                customStyles: project.getCustomStyles(),
                customFonts: project.getCustomFonts(),
            },
            graph: {
                scenes: serializedScenes,
            },
        },
        paragraphs: serializedParagraphs,
        scenes: serializedScenes,
        entities: {
            NPC: serializedCharacters,
            Templates: serializedTemplates,
            Locations: serializedLocations,
            Items: serializedItems,
            CharacterClasses: serializedCharacterClasses,
            Rules: allRules,
            PlayerCharacter: serializedPlayerCharacters,
        },
        files: { ...files },
    }
}
