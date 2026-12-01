import { describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Combat } from '../../Model/Combat'
import { TextCondition } from '../../Model/Condition'
import { Description } from '../../Model/Description'
import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import { Tag } from '../../Model/Tag'

describe('Paragraph Model', () => {
    it('initializes with correct default values', () => {
        const paragraph = new Paragraph()

        expect(paragraph.getId()).toBe('')
        expect(paragraph.hasId()).toBe(false)
        expect(paragraph.getTitle()).toBe('')
        expect(paragraph.getName()).toBe('')
        expect(paragraph.getContent()).toBeInstanceOf(Description)
        expect(paragraph.getChoices()).toEqual([])
        expect(paragraph.getHasCombat()).toBe(false)
        expect(paragraph.getCombat()).toBeInstanceOf(Combat)
        expect(paragraph.getTags()).toEqual([])
        expect(paragraph.getNumber()).toBe(0)
        expect(paragraph.getRandomizedNumber()).toBe(0)
        expect(paragraph.getIsNumberLocked()).toBe(false)
        expect(paragraph.getPosition()).toBeNull()
    })

    it('serializes to JSON with all expected English keys', () => {
        const paragraph = new Paragraph(
            'p1',
            'Crossroads',
            new Description('At the crossroads...', 'Crossroads summary'),
            [new Choice('c1', 'Go North', 'p1', 'p2')],
            false,
            new Combat('', ''),
            [new Tag('t1', 'Adventure', '#ff0000')]
        )
        paragraph.setNumber(42)
        paragraph.setRandomizedNumber(100)
        paragraph.setIsNumberLocked(true)
        paragraph.setPosition({ x: 150, y: 250 })

        const json = paragraph.toJSON()

        expect(json).toHaveProperty('id', 'p1')
        expect(json).toHaveProperty('title', 'Crossroads')
        expect(json).toHaveProperty('content')
        expect(json).toHaveProperty('choices')
        expect(json).toHaveProperty('hasCombat', false)
        expect(json).toHaveProperty('combat')
        expect(json).toHaveProperty('tags')
        expect(json).toHaveProperty('number', 42)
        expect(json).toHaveProperty('randomizedNumber', 100)
        expect(json).toHaveProperty('isNumberLocked', true)
        expect(json).toHaveProperty('position', { x: 150, y: 250 })

        // Ensure no legacy Polish keys exist
        expect(json).not.toHaveProperty('nazwa')
        expect(json).not.toHaveProperty('elementy')
        expect(json).not.toHaveProperty('jumps')
        expect(json).not.toHaveProperty('walka')
    })

    it('round-trips fromJSON -> toJSON without data loss', () => {
        const original = new Paragraph(
            'p_orig',
            'Dragon Lair',
            new Description('Lair brief', 'Paragraphs/p_orig/desc.md'),
            [
                new Choice(
                    'c_fight',
                    'Attack the dragon',
                    'p_orig',
                    'p_combat',
                    new TextCondition('tc1', 'Sword Check', 'Requires Dragon Slayer')
                ),
            ],
            true,
            new Combat(
                'combat_1',
                'Dragon Fight',
                new Description('Victory', 'Combats/combat_1/victory.md')
            ),
            [new Tag('t_boss', 'Boss Fight', '#990000')]
        )
        original.setNumber(99)
        original.setRandomizedNumber(333)
        original.setIsNumberLocked(true)
        original.setPosition({ x: 500, y: 600 })

        const json = original.toJSON()
        const restored = Paragraph.fromJSON(json)

        expect(restored.getId()).toBe('p_orig')
        expect(restored.hasId()).toBe(true)
        expect(restored.getTitle()).toBe('Dragon Lair')
        expect(restored.getContent().getFilePath()).toBe('Paragraphs/p_orig/desc.md')
        expect(restored.getContent().getSummary()).toBe('Lair brief')
        expect(restored.getHasCombat()).toBe(true)
        expect(restored.getCombat().getId()).toBe('combat_1')
        expect(restored.getCombat().getName()).toBe('Dragon Fight')
        expect(restored.getCombat().getVictoryDescription().getSummary()).toBe('Victory')
        expect(restored.getNumber()).toBe(99)
        expect(restored.getRandomizedNumber()).toBe(333)
        expect(restored.getIsNumberLocked()).toBe(true)
        expect(restored.getPosition()).toEqual({ x: 500, y: 600 })

        // Verify tags
        expect(restored.getTags()).toHaveLength(1)
        expect(restored.getTags()[0].getId()).toBe('t_boss')
        expect(restored.getTags()[0].getName()).toBe('Boss Fight')

        // Verify nested choices
        expect(restored.getChoices()).toHaveLength(1)
        const restoredChoice = restored.getChoices()[0]
        expect(restoredChoice.getId()).toBe('c_fight')
        expect(restoredChoice.getName()).toBe('Attack the dragon')
        expect(restoredChoice.getFromParagraphId()).toBe('p_orig')
        expect(restoredChoice.getToParagraphId()).toBe('p_combat')
        expect(restoredChoice.getCondition()?.getSummary()).toBe('Requires Dragon Slayer')
    })

    it('fromJSON deserializes nested choices with conditions and auto-assigns fromParagraphId', () => {
        const rawJson = {
            id: 'p_auto',
            title: 'Tavern',
            choices: [
                {
                    id: 'c_drink',
                    name: 'Order ale',
                    toParagraphId: 'p_ale',
                    // Note: fromParagraphId is intentionally missing
                },
            ],
        }

        const paragraph = Paragraph.fromJSON(rawJson)
        expect(paragraph.getChoices()).toHaveLength(1)
        expect(paragraph.getChoices()[0].getFromParagraphId()).toBe('p_auto')
        expect(paragraph.getChoices()[0].getToParagraphId()).toBe('p_ale')
    })

    it('fromJSON with null returns empty Paragraph', () => {
        const paragraph = Paragraph.fromJSON(null)
        expect(paragraph.getId()).toBe('')
        expect(paragraph.getTitle()).toBe('')
        expect(paragraph.getChoices()).toEqual([])
    })

    it('fromJSON with undefined returns empty Paragraph', () => {
        const paragraph = Paragraph.fromJSON(undefined)
        expect(paragraph.getId()).toBe('')
        expect(paragraph.getTitle()).toBe('')
        expect(paragraph.getChoices()).toEqual([])
    })

    it('fromJSON ignores unknown fields and does not throw', () => {
        const strangeJson = {
            id: 'p_weird',
            title: 'Strange Place',
            unknownProperty: 'ignored',
            legacyExtra: 12345,
        }

        expect(() => {
            const p = Paragraph.fromJSON(strangeJson)
            expect(p.getId()).toBe('p_weird')
            expect(p.getTitle()).toBe('Strange Place')
        }).not.toThrow()
    })

    it('manages choices via addChoice, removeChoice, getChoice, and hasChoice', () => {
        const p = new Paragraph('p_test', 'Test Paragraph')
        const choice1 = new Choice('c1', 'Choice 1', '', 'p_target_1')
        const choice2 = new Choice('c2', 'Choice 2', 'p_test', 'p_target_2')

        p.addChoice(choice1)
        // addChoice should auto-assign fromParagraphId if missing
        expect(choice1.getFromParagraphId()).toBe('p_test')

        p.addChoice(choice2)
        expect(p.getChoices()).toHaveLength(2)
        expect(p.hasChoice('c1')).toBe(true)
        expect(p.hasChoice('c2')).toBe(true)
        expect(p.hasChoice('c_nonexistent')).toBe(false)

        expect(p.getChoice('c1')?.getName()).toBe('Choice 1')
        expect(p.getChoice('p_target_2')?.getId()).toBe('c2')

        p.removeChoice('c1')
        expect(p.hasChoice('c1')).toBe(false)
        expect(p.getChoices()).toHaveLength(1)
    })

    it('manages tags via addTag, removeTag, and hasTag', () => {
        const p = new Paragraph('p_tags', 'Tag Test')
        const tag1 = new Tag('t1', 'Important', '#ff0000')
        const tag2 = new Tag('t2', 'Lore', '#00ff00')

        p.addTag(tag1)
        p.addTag(tag2)
        // Adding duplicate tag should be ignored
        p.addTag(new Tag('t1', 'Important Duplicate', '#ff0000'))

        expect(p.getTags()).toHaveLength(2)
        expect(p.hasTag('t1')).toBe(true)
        expect(p.hasTag('Important')).toBe(true)
        expect(p.hasTag('Lore')).toBe(true)
        expect(p.hasTag('Missing')).toBe(false)

        p.removeTag('Important')
        expect(p.hasTag('t1')).toBe(false)
        expect(p.getTags()).toHaveLength(1)

        p.removeTag('t2')
        expect(p.hasTag('t2')).toBe(false)
        expect(p.getTags()).toHaveLength(0)
    })

    it('manages characters via addCharacter, removeCharacter, getCharacters, and hasCharacter', () => {
        const p = new Paragraph('p_chars', 'Character Test')
        const npc1 = new NPC('npc1', 'Guard')
        const npc2 = new NPC('npc2', 'Merchant')

        expect(p.getCharacters()).toEqual([])
        p.addCharacter(npc1)
        p.addCharacter(npc2)
        // Adding duplicate NPC should be ignored
        p.addCharacter(new NPC('npc1', 'Guard Duplicate'))

        expect(p.getCharacters()).toHaveLength(2)
        expect(p.hasCharacter('npc1')).toBe(true)
        expect(p.hasCharacter('Guard')).toBe(true)
        expect(p.hasCharacter('Merchant')).toBe(true)
        expect(p.hasCharacter('Missing')).toBe(false)

        p.removeCharacter('Guard')
        expect(p.hasCharacter('npc1')).toBe(false)
        expect(p.getCharacters()).toHaveLength(1)

        p.removeCharacter('npc2')
        expect(p.hasCharacter('npc2')).toBe(false)
        expect(p.getCharacters()).toHaveLength(0)
    })

    it('manages locations via addLocation, removeLocation, getLocations, and hasLocation', () => {
        const p = new Paragraph('p_loc', 'Location Test')
        const loc1 = new Location('loc1', 'Tavern')
        const loc2 = new Location('loc2', 'Dark Forest')

        expect(p.getLocations()).toEqual([])
        expect(p.getLocation()).toBeNull()
        expect(p.hasLocation('loc1')).toBe(false)

        p.addLocation(loc1)
        p.addLocation(loc2)
        // Adding duplicate should be ignored
        p.addLocation(new Location('loc1', 'Tavern Duplicate'))

        expect(p.getLocations()).toHaveLength(2)
        expect(p.getLocation()?.getName()).toBe('Tavern')
        expect(p.hasLocation('loc1')).toBe(true)
        expect(p.hasLocation('Tavern')).toBe(true)
        expect(p.hasLocation('Dark Forest')).toBe(true)
        expect(p.hasLocation('Forest')).toBe(false)

        p.removeLocation('Tavern')
        expect(p.hasLocation('loc1')).toBe(false)
        expect(p.getLocations()).toHaveLength(1)

        p.removeLocation('loc2')
        expect(p.hasLocation('loc2')).toBe(false)
        expect(p.getLocations()).toHaveLength(0)
    })

    it('serializes characters and multiple locations to JSON and restores via fromJSON', () => {
        const loc1 = new Location('loc_castle', 'Royal Castle')
        const loc2 = new Location('loc_dungeon', 'Dungeon')
        const npc = new NPC('npc_king', 'King Arthur')
        const p = new Paragraph('p_royal', 'Throne Room')
        p.addLocation(loc1)
        p.addLocation(loc2)
        p.addCharacter(npc)

        const json = p.toJSON() as {
            locations: Array<{ id: string }>
            characters: Array<{ id: string }>
        }
        expect(json.locations).toBeDefined()
        expect(json.locations).toHaveLength(2)
        expect(json.locations[0].id).toBe('loc_castle')
        expect(json.locations[1].id).toBe('loc_dungeon')
        expect(json.characters).toHaveLength(1)
        expect(json.characters[0].id).toBe('npc_king')

        const restored = Paragraph.fromJSON(json as unknown as Record<string, unknown>)
        expect(restored.getLocations()).toHaveLength(2)
        expect(restored.getLocations()[0].getId()).toBe('loc_castle')
        expect(restored.getLocations()[1].getId()).toBe('loc_dungeon')
        expect(restored.getCharacters()).toHaveLength(1)
        expect(restored.getCharacters()[0].getId()).toBe('npc_king')
        expect(restored.getCharacters()[0].getName()).toBe('King Arthur')
    })

    it('manages isStart flag and serializes it correctly', () => {
        const p = new Paragraph('p_start', 'Start Paragraph')
        expect(p.getIsStart()).toBe(false)

        p.setIsStart(true)
        expect(p.getIsStart()).toBe(true)

        const json = p.toJSON() as { isStart?: boolean }
        expect(json.isStart).toBe(true)

        const restored = Paragraph.fromJSON(json as unknown as Record<string, unknown>)
        expect(restored.getIsStart()).toBe(true)

        p.setIsStart(false)
        expect(p.getIsStart()).toBe(false)
        expect((p.toJSON() as { isStart?: boolean }).isStart).toBe(false)
    })

    it('enforces that START paragraph has no tags, locations, characters or descriptions', () => {
        const p = new Paragraph('p_start', 'START')
        const tag = new Tag('t1', 'Epic', '#ff0000')
        const char = new NPC('c1', 'Hero')
        const loc = new Location('l1', 'Castle')

        p.addTag(tag)
        p.addCharacter(char)
        p.addLocation(loc)
        p.addItemAction({ id: 'act_start', itemId: 'it_1', action: 'give' })
        p.getContent().setSummary('Old summary')
        p.getContent().setFilePath('Paragraphs/p_start/old.md')
        expect(p.getTags()).toHaveLength(1)
        expect(p.getCharacters()).toHaveLength(1)
        expect(p.getLocations()).toHaveLength(1)
        expect(p.getItemActions()).toHaveLength(1)

        // Setting isStart = true strips them all
        p.setIsStart(true)
        expect(p.getTags()).toEqual([])
        expect(p.getCharacters()).toEqual([])
        expect(p.getLocations()).toEqual([])
        expect(p.getLocation()).toBeNull()
        expect(p.getItemActions()).toEqual([])
        expect(p.getContent().getSummary()).toBe('')
        expect(p.getContent().getFilePath()).toBe('')

        // Attempting to add tags, characters or locations to START node is ignored
        p.addTag(tag)
        p.addCharacter(char)
        p.addLocation(loc)
        expect(p.getTags()).toEqual([])
        expect(p.getCharacters()).toEqual([])
        expect(p.getLocations()).toEqual([])
        expect(p.hasTag('t1')).toBe(false)
        expect(p.hasCharacter('c1')).toBe(false)
        expect(p.hasLocation('l1')).toBe(false)

        // Deserializing JSON with isStart: true purges tags, characters, locations and descriptions
        const rawJsonWithData = {
            id: 'start',
            title: 'START',
            isStart: true,
            tags: [{ id: 't2', name: 'Magic' }],
            characters: [{ id: 'c2', name: 'Mage' }],
            locations: [{ id: 'l2', name: 'Tower' }],
            content: { summary: 'Should be cleared', filePath: 'Paragraphs/start/desc.md' },
        }
        const restored = Paragraph.fromJSON(rawJsonWithData as unknown as Record<string, unknown>)
        expect(restored.getIsStart()).toBe(true)
        expect(restored.getTags()).toEqual([])
        expect(restored.getCharacters()).toEqual([])
        expect(restored.getLocations()).toEqual([])
        expect(restored.getContent().getSummary()).toBe('')
        expect(restored.getContent().getFilePath()).toBe('')
    })

    it('manages isEnd flag and serializes it correctly with mutual exclusion', () => {
        const p = new Paragraph('p_end', 'End Paragraph')
        expect(p.getIsEnd()).toBe(false)

        p.setIsEnd(true)
        expect(p.getIsEnd()).toBe(true)
        expect(p.getIsStart()).toBe(false)

        const json = p.toJSON() as { isEnd?: boolean; isStart?: boolean }
        expect(json.isEnd).toBe(true)
        expect(json.isStart).toBe(false)

        const restored = Paragraph.fromJSON(json as unknown as Record<string, unknown>)
        expect(restored.getIsEnd()).toBe(true)
        expect(restored.getIsStart()).toBe(false)

        // Setting isStart = true resets isEnd = false
        p.setIsStart(true)
        expect(p.getIsStart()).toBe(true)
        expect(p.getIsEnd()).toBe(false)

        // Setting isEnd = true resets isStart = false
        p.setIsEnd(true)
        expect(p.getIsStart()).toBe(false)
        expect(p.getIsEnd()).toBe(true)
    })

    it('covers boundary branches, setters, and fallback parsers', () => {
        // Constructor with single Location object
        const singleLoc = new Location('loc_single', 'Single Location')
        const pWithLoc = new Paragraph(
            'p_loc',
            'With Single Loc',
            new Description(),
            [],
            false,
            new Combat('', ''),
            [],
            [],
            singleLoc as any
        )
        expect(pWithLoc.getLocations()).toHaveLength(1)
        expect(pWithLoc.getLocation()?.getId()).toBe('loc_single')

        // setContent
        const newDesc = new Description('Nowa zawartość')
        pWithLoc.setContent(newDesc)
        expect(pWithLoc.getContent().getSummary()).toBe('Nowa zawartość')

        // Start node setters clearing entities
        const startP = new Paragraph('start', 'Początek')
        startP.setIsStart(true)
        startP.setTags([new Tag('t1', 'Tag')])
        startP.setCharacters([new NPC('npc1', 'NPC')])
        startP.setLocations([singleLoc])
        startP.setItemActions([{ itemId: 'i1', action: 'give' }])

        expect(startP.getTags()).toEqual([])
        expect(startP.getCharacters()).toEqual([])
        expect(startP.getLocations()).toEqual([])
        expect(startP.getItemActions()).toEqual([])
        expect(startP.getCharacter('npc1')).toBeUndefined()

        // getDisplayNumber for start node when not locked and randomized <= 0
        expect(startP.getDisplayNumber()).toBe(1)

        // fromJSON edge cases
        const parsedEdge = Paragraph.fromJSON({
            id: 'START', // should trigger isStart = true
            name: 'Fallback Name', // tests json.name fallback
            choices: [
                { id: 'ch_dup', name: 'Wybór 1', targetParagraphId: 'p2' },
                { id: 'ch_dup', name: 'Duplikat wyboru', targetParagraphId: 'p3' },
            ],
            location: { id: 'loc_fallback', name: 'Fallback Loc' },
            itemActions: ['it_raw_string', { id: 'act_obj', itemId: 'it_obj', action: 'require' }],
        })

        expect(parsedEdge.getIsStart()).toBe(true)
        expect(parsedEdge.getTitle()).toBe('Fallback Name')
        expect(parsedEdge.getChoices()).toHaveLength(1)
        expect(parsedEdge.getChoices()[0].getFromParagraphId()).toBe('START')

        const parsedNonArrayItems = Paragraph.fromJSON({
            id: 'p_non_array_items',
            itemActions: 'not_an_array' as any,
        })
        expect(parsedNonArrayItems.getItemActions()).toEqual([])
    })
})
