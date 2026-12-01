import { describe, expect, it } from 'vitest'

import { CharacterClass } from '../../Model/CharacterClass'
import { Item } from '../../Model/Item'
import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import { Project } from '../../Model/Project'
import { Scene } from '../../Model/Scene'
import type { EntitiesData, ProjectData } from '../../types/ipc'

const minimalProjectDataEN: ProjectData = {
    id: 'test-project',
    name: 'Test Project',
    author: 'John Tester',
    version: '2.0.0',
    descriptionPaths: [],
    dataPaths: [],
}

describe('Project.fromJSON()', () => {
    it('powinien zwrócić instancję Project dla formatu EN', () => {
        const project = Project.fromJSON(minimalProjectDataEN)
        expect(project).toBeInstanceOf(Project)
        expect(project.getId()).toBe('test-project')
        expect(project.getName()).toBe('Test Project')
        expect(project.getAuthor()).toBe('John Tester')
        expect(project.getVersion()).toBe('2.0.0')
    })

    it('powinien zwrócić pusty projekt gdy brak encji', () => {
        const project = Project.fromJSON(minimalProjectDataEN)
        expect(project.getLocations()).toHaveLength(0)
        expect(project.getCharacters()).toHaveLength(0)
        expect(project.getItems()).toHaveLength(0)
        expect(project.getCharacterClasses()).toHaveLength(0)
        expect(project.getScenes()).toHaveLength(0)
    })

    it('powinien deserializować Locations jako instancje Location', () => {
        const entities: EntitiesData = {
            Locations: [
                {
                    id: 'forest',
                    name: 'Forest',
                    description: { summary: 'Deep forest', filePath: 'Locations/forest/desc.md' },
                    tags: ['outside'],
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        const locations = project.getLocations()
        expect(locations).toHaveLength(1)
        locations.forEach(l => expect(l).toBeInstanceOf(Location))
        expect(locations[0].getId()).toBe('forest')
        expect(locations[0].getName()).toBe('Forest')
        expect(locations[0].getDescription().getSummary()).toBe('Deep forest')
        expect(locations[0].getTags().map(t => t.getId())).toEqual(['outside'])
    })

    it('powinien deserializować NPC jako instancje NPC', () => {
        const entities: EntitiesData = {
            NPC: [
                {
                    id: 'guard',
                    name: 'Guard',
                    description: { text: '', summary: '' },
                    traits: [],
                    skills: [],
                    qualities: [],
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        const characters = project.getCharacters()
        expect(characters).toHaveLength(1)
        expect(characters[0]).toBeInstanceOf(NPC)
        expect(characters[0].getId()).toBe('guard')
        expect(characters[0].getName()).toBe('Guard')
    })

    it('powinien deserializować Items jako instancje Item', () => {
        const entities: EntitiesData = {
            Items: [
                {
                    id: 'sword',
                    name: 'Sword',
                    description: { text: 'Steel sword', summary: '' },
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        const items = project.getItems()
        expect(items).toHaveLength(1)
        expect(items[0]).toBeInstanceOf(Item)
        expect(items[0].getId()).toBe('sword')
        expect(items[0].getName()).toBe('Sword')
    })

    it('powinien deserializować CharacterClasses jako instancje CharacterClass', () => {
        const entities: EntitiesData = {
            CharacterClasses: [
                {
                    id: 'warrior',
                    name: 'Warrior',
                    level: 1,
                    description: { text: '', summary: '' },
                    traits: [],
                    skills: [],
                    qualities: [],
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        const classes = project.getCharacterClasses()
        expect(classes).toHaveLength(1)
        expect(classes[0]).toBeInstanceOf(CharacterClass)
        expect(classes[0].getId()).toBe('warrior')
        expect(classes[0].getName()).toBe('Warrior')
    })

    it('powinien obsłużyć brakujące pola w projectData (wartości domyślne)', () => {
        const incomplete = {
            id: '',
            name: '',
            author: '',
            version: '',
            descriptionPaths: [],
            dataPaths: [],
        } as ProjectData
        const project = Project.fromJSON(incomplete)
        expect(project).toBeInstanceOf(Project)
        expect(project.getId()).toBe('')
        expect(project.getName()).toBe('')
    })

    it('powinien obsłużyć puste tablice encji', () => {
        const entities: EntitiesData = {
            Locations: [],
            NPC: [],
            Items: [],
            CharacterClasses: [],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        expect(project.getLocations()).toHaveLength(0)
        expect(project.getCharacters()).toHaveLength(0)
        expect(project.getItems()).toHaveLength(0)
        expect(project.getCharacterClasses()).toHaveLength(0)
    })

    it('powinien deserializować wiele lokacji z zagnieżdżonymi opisami', () => {
        const entities: EntitiesData = {
            Locations: [
                {
                    id: 'crypt',
                    name: 'Crypt',
                    description: {
                        summary: 'Location',
                        filePath: 'Locations/crypt/desc.md',
                    },
                    tags: ['underground', 'dark'],
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        const location = project.getLocation('crypt')
        expect(location).toBeInstanceOf(Location)
        expect(location?.getDescription().getFilePath()).toBe('Locations/crypt/desc.md')
        expect(location?.getDescription().getSummary()).toBe('Location')
        expect(location?.getTags().map(t => t.getId())).toEqual(['underground', 'dark'])
    })

    it('powinien deserializować Rules (Stat, Skill, Parameter, Feature) z różnymi typami i wielkością liter', () => {
        const entities: EntitiesData = {
            Rules: [
                { id: 'st1', name: 'Siła', value: 12, type: 'Stat' },
                { id: 'sk1', name: 'Miecze', value: '+2', statName: 'Siła', type: 'skill' },
                {
                    id: 'pm1',
                    name: 'Zdrowie',
                    mode: 'formula',
                    formula: 'Siła * 5',
                    type: 'Parameter',
                },
                {
                    id: 'ft1',
                    name: 'Widzenie w ciemności',
                    type: 'feature',
                    description: { text: 'Widzi w nocy' },
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        expect(project.getGlobalStats()).toHaveLength(1)
        expect(project.getStats()[0].getName()).toBe('Siła')
        expect(project.getStats()[0].getValue()).toBe(12)

        expect(project.getGlobalSkills()).toHaveLength(1)
        expect(project.getSkills()[0].getName()).toBe('Miecze')

        expect(project.getGlobalParameters()).toHaveLength(1)
        expect(project.getParameters()[0].getName()).toBe('Zdrowie')
        expect(project.getParameters()[0].getFormula()).toBe('Siła * 5')

        expect(project.getGlobalFeatures()).toHaveLength(1)
        expect(project.getFeatures()[0].getName()).toBe('Widzenie w ciemności')
    })

    it('powinien poprawnie wywnioskować typy reguł gdy brak pola type (fallback inference)', () => {
        const entities: EntitiesData = {
            Rules: [
                { id: 'st_fallback', name: 'Zręczność', value: 14 },
                { id: 'pm_fallback', name: 'Kondycja', formula: '100', mode: 'formula' },
                { id: 'sk_fallback', name: 'Łucznictwo', statName: 'Zręczność', modifier: '+1' },
                {
                    id: 'ft_fallback',
                    name: 'Szczęście',
                    description: { text: 'Rzadkie szczęście' },
                },
            ],
        }
        const project = Project.fromJSON(minimalProjectDataEN, entities)
        expect(project.getGlobalStats().map(s => s.getName())).toContain('Zręczność')
        expect(project.getGlobalParameters().map(p => p.getName())).toContain('Kondycja')
        expect(project.getGlobalSkills().map(sk => sk.getName())).toContain('Łucznictwo')
        expect(project.getGlobalFeatures().map(f => f.getName())).toContain('Szczęście')
    })

    it('zachowuje pełny round-trip dla CharacterClasses, description, tagList oraz znormalizowanych scen (paragraphIds) z hydracją referencji', () => {
        const project = Project.create({
            id: 'proj_roundtrip',
            name: 'Nidavellir Test',
            author: 'Autor',
            version: '1.5.0',
        })
        project.getDescription().setFilePath('Description_Project.md')
        project.getDescription().setSummary('Streszczenie kampanii')

        const sharedLocation = new Location('loc_inn', 'Karczma Pod Smokiem')
        const sharedNpc = NPC.create({ id: 'npc_innkeeper', name: 'Karczmarz' })
        project.addLocation(sharedLocation)
        project.addCharacter(sharedNpc)
        project.addCharacterClass(new CharacterClass('cc_paladin', 'Paladyn', 2))

        const p1 = Paragraph.create({
            id: 'p_inn_1',
            title: 'Wejście do karczmy',
            locations: [sharedLocation],
            characters: [sharedNpc],
        })
        project.addParagraph(p1)

        const scene = Scene.create({
            id: 'sc_act_1',
            name: 'Akt I',
            paragraphs: [p1],
            locations: [sharedLocation],
            characters: [sharedNpc],
        })
        project.addScene(scene)

        const payload = project.toSavePayload()
        expect(payload.entities?.CharacterClasses).toHaveLength(1)
        const manifestScene = (payload.scenes as Array<Record<string, unknown>>)[0]
        expect(manifestScene.paragraphIds).toEqual(['p_inn_1'])
        expect(manifestScene.paragraphs).toBeUndefined()

        const restored = Project.fromJSON(payload.project as unknown as ProjectData, {
            ...(payload.entities as EntitiesData),
            Paragraphs: payload.paragraphs as EntitiesData['Paragraphs'],
        })

        expect(restored.getDescription().getSummary()).toBe('Streszczenie kampanii')
        expect(restored.getDescription().getFilePath()).toBe('Description_Project.md')
        expect(restored.getCharacterClasses()).toHaveLength(1)
        expect(restored.getCharacterClasses()[0].getName()).toBe('Paladyn')
        expect(restored.getScenes()).toHaveLength(1)
        expect(restored.getScenes()[0].getParagraphs()).toHaveLength(1)

        // Kanoniczna referencja w pamięci (ten sam obiekt Paragraph, NPC i Location)
        const canonicalParagraph = restored.getParagraphs()[0]
        const canonicalNpc = restored.getCharacters()[0]
        const canonicalLocation = restored.getLocations()[0]
        expect(restored.getScenes()[0].getParagraphs()[0]).toBe(canonicalParagraph)
        expect(canonicalParagraph.getCharacters()[0]).toBe(canonicalNpc)
        expect(canonicalParagraph.getLocations()[0]).toBe(canonicalLocation)
        expect(restored.getScenes()[0].getCharacters()[0]).toBe(canonicalNpc)
        expect(restored.getScenes()[0].getLocations()[0]).toBe(canonicalLocation)
    })
})
