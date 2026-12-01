import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CharacterClass } from '../../Model/CharacterClass'
import { Choice } from '../../Model/Choice'
import { Combat } from '../../Model/Combat'
import { ItemCondition, StatCondition, TagCondition } from '../../Model/Condition'
import { Description } from '../../Model/Description'
import { Item } from '../../Model/Item'
import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import { Parameter } from '../../Model/Parameter'
import { PlayerCharacter } from '../../Model/PlayerCharacter'
import { Project } from '../../Model/Project'
import { Scene } from '../../Model/Scene'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import { Tag } from '../../Model/Tag'
import { ProjectManager } from '../../Services/project/ProjectManager'
import { ProjectPersistenceService } from '../../Services/project/ProjectPersistenceService'
import { createProjectViewModel, resetProjectViewModel } from '../../ViewModel/useProjectViewModel'
import {
    createWorkspaceViewModel,
    resetWorkspaceViewModel,
} from '../../ViewModel/useWorkspaceViewModel'

describe('Project as DDD Aggregate Root & Single Source of Truth', () => {
    beforeEach(() => {
        ProjectManager.getInstance().clear()
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('encapsulates internal collections by returning shallow copies', () => {
        const project = Project.create({ id: 'p_encap', name: 'Encapsulation' })
        const p1 = Paragraph.create({ id: 'p_1', title: 'First' })
        const s1 = Scene.create({ id: 's_1', name: 'Scene 1' })
        const npc1 = NPC.create({ id: 'n_1', name: 'Guard' })
        project.addParagraph(p1)
        project.addScene(s1)
        project.addCharacter(npc1)

        // Mutating returned arrays must NOT mutate Project state
        project.getParagraphs().push(Paragraph.create({ id: 'p_rogue', title: 'Rogue' }))
        project.getParagraphs().splice(0, 1)
        project.getScenes().push(Scene.create({ id: 's_rogue', name: 'Rogue Scene' }))
        project.getCharacters().pop()

        expect(project.getParagraphs()).toHaveLength(1)
        expect(project.getParagraphs()[0]).toBe(p1)
        expect(project.getScenes()).toHaveLength(1)
        expect(project.getCharacters()).toHaveLength(1)
    })

    it('enforces single canonical START node invariant and protects START from deletion', () => {
        const project = Project.create({ id: 'p_start_inv', name: 'Start Invariant' })

        const createdStart = project.ensureStartParagraph({ x: 100, y: 200 })
        expect(createdStart.getIsStart()).toBe(true)
        expect(project.getParagraphs()).toHaveLength(1)
        expect(project.removeParagraph(createdStart.getId())).toBe(false)
        expect(project.getParagraphs()).toHaveLength(1)

        // Adding another node marked isStart demotes the duplicate flag
        const secondStart = Paragraph.create({
            id: 'p_dup_start',
            title: 'Fake Start',
            isStart: true,
        })
        project.addParagraph(secondStart)
        expect(secondStart.getIsStart()).toBe(false)
        expect(project.getParagraphs().filter(p => p.getIsStart())).toHaveLength(1)
    })

    it('cascades removeParagraph across scenes, incoming choices, dice branches, and combat outcomes', () => {
        const pSource = Paragraph.create({ id: 'p_src', title: 'Source', hasCombat: true })
        const pTarget = Paragraph.create({ id: 'p_target', title: 'Deleted Target' })
        const pSafe = Paragraph.create({ id: 'p_safe', title: 'Safe Target' })

        const directChoice = Choice.create({
            id: 'ch_direct',
            name: 'Go to target',
            fromParagraphId: 'p_src',
            toParagraphId: 'p_target',
        })
        const diceChoice = Choice.create({
            id: 'ch_dice',
            name: 'Roll dice',
            fromParagraphId: 'p_src',
            toParagraphId: 'p_safe',
            diceCheck: {
                dice: '1k6',
                branches: [
                    { min: 1, max: 3, targetParagraphId: 'p_target', description: 'Fail' },
                    { min: 4, max: 6, targetParagraphId: 'p_safe', description: 'Win' },
                ],
            },
        })
        pSource.addChoice(directChoice)
        pSource.addChoice(diceChoice)

        const combat = new Combat('cmb_1', 'Ambush')
        combat.setOutcomes([
            { id: 'out_dead', name: 'Defeat', targetParagraphId: 'p_target' },
            { id: 'out_win', name: 'Victory', targetParagraphId: 'p_safe' },
        ])
        pSource.setCombat(combat)

        const scene = Scene.create({
            id: 'sc_1',
            name: 'Act I',
            paragraphs: [pSource, pTarget],
            initialParagraphId: 'p_target',
        })

        const project = Project.create({
            id: 'proj_del_p',
            paragraphs: [pSource, pTarget, pSafe],
            scenes: [scene],
        })

        expect(project.removeParagraph('p_target')).toBe(true)
        expect(project.hasParagraph('p_target')).toBe(false)
        expect(scene.hasParagraph('p_target')).toBe(false)
        expect(scene.getInitialParagraphId()).toBe('')
        expect(pSource.getChoices().map(c => c.getId())).toEqual(['ch_dice'])
        expect(pSource.getChoices()[0].getDiceCheck()?.branches).toHaveLength(1)
        expect(pSource.getChoices()[0].getDiceCheck()?.branches[0].targetParagraphId).toBe('p_safe')
        expect(
            pSource
                .getCombat()
                .getOutcomes()
                .map(o => o.id)
        ).toEqual(['out_win'])
    })

    it('cascades removeCharacter, removeLocation, removeItem, removeTag, removeCharacterClass, and removeGlobalStat', () => {
        const tagDanger = new Tag('t_danger', 'Niebezpieczne')
        const locCrypt = new Location('loc_crypt', 'Krypta', new Description(), [tagDanger])
        const statStr = new Stat('st_str', 'Siła', new Description(), 12)
        const npcBoss = NPC.create({
            id: 'npc_boss',
            name: 'Nekromanta',
            stats: [Stat.fromJSON(statStr.toJSON())],
            tags: [tagDanger],
        })
        const itemKey = new Item('it_key', 'Rdzawy Klucz', new Description(), [tagDanger])
        const clsMage = new CharacterClass('cc_mage', 'Mag', 1, new Description(), [
            Stat.fromJSON(statStr.toJSON()),
        ])
        const hero = PlayerCharacter.create({
            id: 'hero_1',
            name: 'Bohater',
            stats: [Stat.fromJSON(statStr.toJSON())],
            items: [itemKey],
            characterClass: clsMage,
            tags: [tagDanger],
        })

        const combat = new Combat('cmb_boss', 'Finał')
        combat.addCombatOpponent({
            id: 'opp_1',
            npcId: 'npc_boss',
            name: 'Nekromanta',
            avatar: 'mage',
            overriddenStats: {},
        })
        combat.setVisibleStatIds(['st_str'])

        const itemCondChoice = Choice.create({
            id: 'ch_gate',
            name: 'Otwórz bramę',
            fromParagraphId: 'p_1',
            toParagraphId: 'p_2',
            condition: new ItemCondition('ic_1', 'Wymóg klucza', 'Rdzawy Klucz', 1),
        })

        const p1 = Paragraph.create({
            id: 'p_1',
            title: 'Wejście do krypty',
            hasCombat: true,
            combat,
            characters: [npcBoss],
            locations: [locCrypt],
            tags: [tagDanger],
            choices: [itemCondChoice],
            itemActions: [
                { id: 'act_1', itemId: 'it_key', itemName: 'Rdzawy Klucz', action: 'give' },
            ],
        })
        const scene = Scene.create({
            id: 'sc_crypt',
            name: 'Podziemia',
            paragraphs: [p1],
            characters: [npcBoss],
            locations: [locCrypt],
            tags: [tagDanger],
        })

        const project = Project.create({
            id: 'proj_cascades',
            paragraphs: [p1],
            scenes: [scene],
            characters: [npcBoss],
            locations: [locCrypt],
            items: [itemKey],
            characterClasses: [clsMage],
            playerCharacters: [hero],
            globalStats: [statStr],
            tagList: [tagDanger],
        })

        // 1. removeCharacter
        expect(project.removeCharacter('npc_boss')).toBe(true)
        expect(p1.getCharacters()).toEqual([])
        expect(scene.getCharacters()).toEqual([])
        expect(p1.getCombat().getCombatOpponents()).toEqual([])

        // 2. removeLocation
        expect(project.removeLocation('loc_crypt')).toBe(true)
        expect(p1.getLocations()).toEqual([])
        expect(scene.getLocations()).toEqual([])

        // 3. removeItem cleans inventories and itemActions, but preserves ItemCondition for validation
        expect(project.removeItem('it_key')).toBe(true)
        expect(hero.getItems()).toEqual([])
        expect(p1.getItemActions()).toEqual([])
        expect(p1.getChoices()[0].getCondition()).toBeInstanceOf(ItemCondition)

        // 4. removeTag strips tag from all entities so getAllTags() becomes empty
        expect(project.removeTag('t_danger')).toBe(true)
        expect(project.getAllTags()).toEqual([])
        expect(p1.getTags()).toEqual([])
        expect(scene.getTags()).toEqual([])
        expect(hero.getTags()).toEqual([])

        // 5. removeCharacterClass detaches class from PlayerCharacter
        expect(project.removeCharacterClass('cc_mage')).toBe(true)
        expect(hero.getCharacterClass()).toBeUndefined()

        // 6. removeGlobalStat cleans character sheets and combat visibleStatIds
        expect(project.removeGlobalStat('st_str')).toBe(true)
        expect(hero.hasStat('st_str')).toBe(false)
        expect(p1.getCombat().getVisibleStatIds()).toEqual([])
    })

    it('propagates renameGlobalRule, renameItem, and renameTag across conditions, modifiers, and sheets', () => {
        const stat = new Stat('st_agility', 'Zręczność', new Description(), 14)
        const skill = new Skill(
            'sk_bow',
            'Łuk',
            new Description(),
            'stat_mod',
            '',
            'Zręczność',
            '+2'
        )
        const tag = new Tag('tg_secret', 'Sekret')
        const item = new Item(
            'it_boots',
            'Buty Zwinności',
            new Description(),
            [tag],
            [{ id: 'm1', targetType: 'stat', targetName: 'Zręczność', value: 2, operator: '+' }]
        )
        const hero = PlayerCharacter.create({
            id: 'pc_1',
            name: 'Łowca',
            stats: [Stat.fromJSON(stat.toJSON())],
            skills: [Skill.fromJSON(skill.toJSON())],
            items: [Item.fromJSON(item.toJSON())],
            tags: [tag],
        })

        const chStat = Choice.create({
            id: 'ch_1',
            name: 'Skocz',
            fromParagraphId: 'p_1',
            toParagraphId: 'p_2',
            condition: new StatCondition('sc_1', 'Test', 'Zręczność', '>=', 12),
            costs: [{ type: 'item', name: 'Buty Zwinności', value: 1 }],
            diceCheck: {
                dice: '1k20',
                stat: 'Zręczność',
                branches: [
                    { min: 1, max: 20, compareToStat: 'Zręczność', targetParagraphId: 'p_2' },
                ],
            },
        })
        const chTag = Choice.create({
            id: 'ch_2',
            name: 'Tajne przejście',
            fromParagraphId: 'p_1',
            toParagraphId: 'p_2',
            condition: new TagCondition('tc_1', 'Sekret', 'Sekret', false),
        })
        const p1 = Paragraph.create({
            id: 'p_1',
            title: 'Most',
            choices: [chStat, chTag],
            itemActions: [
                { id: 'a1', itemId: 'it_boots', itemName: 'Buty Zwinności', action: 'give' },
            ],
        })

        const project = Project.create({
            id: 'proj_rename',
            paragraphs: [p1],
            items: [item],
            playerCharacters: [hero],
            globalStats: [stat],
            globalSkills: [skill],
            tagList: [tag],
        })

        expect(project.renameGlobalRule('st_agility', 'Zwinność')).toBe(true)
        expect(skill.getStatName()).toBe('Zwinność')
        expect(hero.getStatObject('st_agility')?.getName()).toBe('Zwinność')
        expect(hero.getSkill('sk_bow')?.getStatName()).toBe('Zwinność')
        expect(item.getModifiers()[0].targetName).toBe('Zwinność')
        expect((chStat.getCondition() as StatCondition).getStatName()).toBe('Zwinność')
        expect(chStat.getDiceCheck()?.stat).toBe('Zwinność')
        expect(chStat.getDiceCheck()?.branches[0].compareToStat).toBe('Zwinność')

        expect(project.renameItem('it_boots', 'Siedmiomilowe Buty')).toBe(true)
        expect(hero.getItem('it_boots')?.getName()).toBe('Siedmiomilowe Buty')
        expect(p1.getItemActions()[0].itemName).toBe('Siedmiomilowe Buty')
        expect(chStat.getCosts()[0].name).toBe('Siedmiomilowe Buty')

        expect(project.renameTag('tg_secret', 'Ukryte')).toBe(true)
        expect((chTag.getCondition() as TagCondition).getTagName()).toBe('Ukryte')
        expect(hero.hasTag('Ukryte')).toBe(true)
    })

    it('keeps ProjectManager, useProjectViewModel, MainWindowViewModel.project, and filesCache in 100% SSOT sync', async () => {
        const p1 = Paragraph.create({
            id: 'p_inn',
            title: 'Gospoda',
            content: new Description(
                'Streszczenie',
                './Paragraphs/p_inn/Description_Paragraph_Gospoda.md'
            ),
        })
        const initialProject = Project.create({
            id: 'proj_ssot',
            name: 'SSOT Test',
            paragraphs: [p1],
        })

        const projectVm = createProjectViewModel(initialProject)
        const workspaceVm = createWorkspaceViewModel()

        expect(workspaceVm.coreVm.project).toBe(initialProject)
        expect(projectVm.project.value).toBe(initialProject)
        expect(ProjectManager.getInstance().getProject()).toBe(initialProject)

        // Editing markdown in workspaceVm stores content in filesCache (single source of truth)
        workspaceVm.setFileContent(
            'Paragraphs/p_inn/Description_Paragraph_Gospoda.md',
            'Nowy tekst z edytora Tiptap'
        )
        expect(
            workspaceVm.getFileContent('./Paragraphs/p_inn/Description_Paragraph_Gospoda.md')
        ).toBe('Nowy tekst z edytora Tiptap')
        expect(
            workspaceVm.coreVm.files.getFileDisplayName('Description_Paragraph_Gospoda.md')
        ).toBe('Gospoda')

        // Opening another project via ProjectPersistenceService updates ALL pointers including coreVm.project
        const globalObj = globalThis as unknown as { window?: Record<string, unknown> }
        const prevWindow = globalObj.window
        globalObj.window = {
            electronAPI: {
                openProject: vi.fn().mockResolvedValue({
                    success: true,
                    path: 'C:/NowyProjekt/project.json',
                    project: {
                        id: 'proj_reloaded',
                        name: 'Nowy Projekt z Dysku',
                        descriptionPaths: [],
                        dataPaths: [],
                    },
                    entities: {},
                }),
            },
        }

        try {
            await ProjectPersistenceService.openProjectFromDisk(projectVm, workspaceVm)
            const active = ProjectManager.getInstance().getProject()
            expect(active?.getId()).toBe('proj_reloaded')
            expect(projectVm.project.value).toBe(active)
            expect(workspaceVm.coreVm.project).toBe(active)
            // START node invariant initialized automatically
            expect(active?.getStartParagraph()?.getIsStart()).toBe(true)
        } finally {
            globalObj.window = prevWindow
        }
    })

    it('synchronizes ProjectManager.load() and setProjectPath() bidirectionally into useProjectViewModel', () => {
        const projectVm = createProjectViewModel()
        const loaded = ProjectManager.getInstance().load(
            { id: 'proj_direct', name: 'Bezpośredni Odczyt' },
            {},
            'C:/Bezposredni'
        )

        expect(projectVm.project.value).toBe(loaded)
        expect(projectVm.projectName.value).toBe('Bezpośredni Odczyt')
        expect(projectVm.projectPath.value).toBe('C:/Bezposredni')

        ProjectManager.getInstance().setProjectPath('C:/NowaSciezka')
        expect(projectVm.projectPath.value).toBe('C:/NowaSciezka')
    })

    it('propagates formula identifiers on renameGlobalRule and syncs schema via syncGlobalRuleSchema', () => {
        const statStr = new Stat('st_str', 'Siła', new Description(), 10, 'numeric', 1, 20)
        const paramHp = new Parameter(
            'pm_hp',
            'Zdrowie',
            new Description(),
            'formula',
            '',
            'Siła * 5 + 10'
        )
        const hero = PlayerCharacter.create({
            id: 'hero_schema',
            name: 'Rycerz',
            stats: [Stat.fromJSON(statStr.toJSON())],
            parameters: [Parameter.fromJSON(paramHp.toJSON())],
        })
        hero.getStatObject('st_str')?.setValue(16)

        const project = Project.create({
            id: 'proj_schema',
            globalStats: [statStr],
            globalParameters: [paramHp],
            playerCharacters: [hero],
        })

        // Schema update propagates min/max without wiping hero's individual value
        statStr.setMax(30)
        project.syncGlobalRuleSchema(statStr)
        expect(hero.getStatObject('st_str')?.getMax()).toBe(30)
        expect(hero.getStat('st_str')).toBe(16)

        // Renaming global stat updates Parameter.formula both globally and on character sheets
        expect(project.renameGlobalRule('st_str', 'Krzepa')).toBe(true)
        expect(paramHp.getFormula()).toBe('Krzepa * 5 + 10')
        expect(hero.getParameter('pm_hp')?.getFormula()).toBe('Krzepa * 5 + 10')
    })

    it('hydrates canonical Item and CharacterClass references on PlayerCharacter during Project.fromJSON', () => {
        const sword = new Item('it_sword', 'Miecz Stalowy')
        const knightClass = new CharacterClass('cc_knight', 'Rycerz')
        const hero = PlayerCharacter.create({
            id: 'hero_canon',
            name: 'Artur',
            items: [sword],
            characterClass: knightClass,
        })
        const project = Project.create({
            id: 'proj_canon_hero',
            items: [sword],
            characterClasses: [knightClass],
            playerCharacters: [hero],
        })

        const payload = project.toSavePayload()
        const restored = Project.fromJSON(
            payload.project as unknown as Parameters<typeof Project.fromJSON>[0],
            payload.entities as Parameters<typeof Project.fromJSON>[1]
        )

        const restoredHero = restored.getPlayerCharacter()
        expect(restoredHero.getItems()[0]).toBe(restored.getItems()[0])
        expect(restoredHero.getCharacterClass()).toBe(restored.getCharacterClasses()[0])
    })

    it('preserves Description.filePath when updating summary via SelectionHistoryManager', () => {
        const workspaceVm = createWorkspaceViewModel()
        const p = Paragraph.create({
            id: 'p_sum',
            title: 'Komnata',
            content: new Description('Stare streszczenie', 'Paragraphs/p_sum/desc.md'),
        })
        workspaceVm.coreVm.selection.selectElement(p, 'paragraph')
        workspaceVm.coreVm.selection.updateSummary('Nowe streszczenie')

        expect(p.getContent().getSummary()).toBe('Nowe streszczenie')
        expect(p.getContent().getFilePath()).toBe('Paragraphs/p_sum/desc.md')
    })
})
