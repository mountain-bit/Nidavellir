import type { EntitiesData, ISaveFullProjectPayload, ProjectData } from '../types/ipc'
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
import type { Project } from './Project'
import { Scene } from './Scene'
import { Skill } from './Skill'
import { Stat } from './Stat'
import type { ICustomTextStyle, IFontDefinition } from './types/editorMetadata'
import type { RawJsonRecord } from './types/serialization'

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

export function deserializeProjectFromJSON(
    ProjectCtor: typeof Project,
    projectData: ProjectData,
    entities: EntitiesData = {}
): Project {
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

    const rawParagraphEntities = entities.Paragraphs ?? entities.Paragrafy ?? []
    const parsedParagraphs: Paragraph[] = []
    const parsedScenes: Scene[] = []

    const graphData = (projectData as { graph?: { scenes?: unknown[] } })?.graph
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

    parsedScenes.forEach(s => {
        s.getParagraphs().forEach(p => {
            if (!parsedParagraphs.some(existing => existing.getId() === p.getId())) {
                parsedParagraphs.push(p)
            }
        })
    })

    parsedScenes.forEach(s => {
        parsedParagraphs.forEach(p => {
            if (s.intersectsParagraph(p) && !s.hasParagraph(p.getId())) {
                s.addParagraph(p)
            }
        })
    })

    const playerCharacterRawList = (entities.PlayerCharacter ??
        entities.PostacGracza ??
        []) as RawJsonRecord[]
    const playerCharacters = playerCharacterRawList.map(p => PlayerCharacter.fromJSON(p))
    const playerCharacter =
        playerCharacters.length > 0 ? playerCharacters[0] : new PlayerCharacter()

    const rules = (entities.Rules ?? entities.Zasady ?? []) as RawJsonRecord[]

    const globalStats = dedupeRules(rules.filter(isStatRecord).map(z => Stat.fromJSON(z)))
    const globalSkills = dedupeRules(rules.filter(isSkillRecord).map(z => Skill.fromJSON(z)))
    const globalFeatures = dedupeRules(rules.filter(isFeatureRecord).map(z => Feature.fromJSON(z)))
    const globalParameters = dedupeRules(
        rules.filter(isParameterRecord).map(z => Parameter.fromJSON(z))
    )

    const name = projectData.name ?? ''
    const author = projectData.author ?? ''
    const version = projectData.version ?? '1.0.0'

    const project = new ProjectCtor(
        projectData.id ?? '',
        name,
        author,
        version,
        new Description(),
        parsedScenes,
        locations,
        characters,
        items,
        characterClasses,
        playerCharacter,
        globalStats,
        globalSkills,
        globalFeatures,
        globalParameters,
        templates,
        parsedParagraphs
    )

    const editorData = projectData.editor || {}
    const customStyles = (projectData.customStyles ||
        editorData.customStyles ||
        []) as ICustomTextStyle[]
    const customFonts = (projectData.customFonts || editorData.customFonts || []) as Array<
        string | IFontDefinition
    >

    project.setCustomStyles(customStyles)
    project.setCustomFonts(customFonts)
    project.setPlayerCharacters(playerCharacters)

    return project
}

export function serializeProjectToJSON(project: Project): ProjectData {
    return {
        id: project.getId(),
        name: project.getName(),
        author: project.getAuthor(),
        version: project.getVersion(),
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
    project: Project,
    files: Record<string, string> = {}
): ISaveFullProjectPayload {
    const serializedScenes = project.getScenes().map(s => s.toJSON())
    const serializedParagraphs = project.getParagraphs().map(p => p.toJSON())
    const serializedCharacters = project.getCharacters().map(c => c.toJSON())
    const serializedTemplates = project.getTemplates().map(t => t.toJSON())
    const serializedLocations = project.getLocations().map(l => l.toJSON())
    const serializedItems = project.getItems().map(i => i.toJSON())
    const serializedPlayerCharacters = project.getPlayerCharacters().map(pc => pc.toJSON())

    const allRules = [
        ...project.getGlobalStats().map(r => ({ ...r.toJSON(), type: 'stat' })),
        ...project.getGlobalSkills().map(r => ({ ...r.toJSON(), type: 'skill' })),
        ...project.getGlobalParameters().map(r => ({ ...r.toJSON(), type: 'parameter' })),
        ...project.getGlobalFeatures().map(r => ({ ...r.toJSON(), type: 'feature' })),
    ]

    return {
        project: {
            id: project.getId() || 'project',
            name: project.getName() || 'Projekt',
            author: project.getAuthor() || '',
            version: project.getVersion() || '1.0.0',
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
            Rules: allRules,
            PlayerCharacter: serializedPlayerCharacters,
        },
        files: { ...files },
    }
}
