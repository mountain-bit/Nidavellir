import { describe, expect, it } from 'vitest'

import { Feature } from '../../Model/Feature'
import { NPC } from '../../Model/NPC'
import { NPC_Template } from '../../Model/NPC_Template'
import { Parameter } from '../../Model/Parameter'
import { Stat } from '../../Model/Stat'
import { mergeTemplateIntoNpc } from '../../Services/character/TemplateMergerService'

describe('TemplateMergerService', () => {
    it('merges stats, parameters, and features from template without duplicating existing names', () => {
        const tpl = new NPC_Template('tpl_1', 'Goblin')
        const s1 = new Stat('s1', 'Zręczność')
        s1.setValue(14)
        const s2 = new Stat('s2', 'Siła')
        s2.setValue(8)
        tpl.addStat(s1)
        tpl.addStat(s2)

        const p1 = new Parameter('p1', 'HP')
        p1.setValue(20)
        tpl.addParameter(p1)
        tpl.addFeature(new Feature('f1', 'Widzenie w ciemności'))

        const npc = new NPC('npc_1', 'Goblin Zwiadowca')
        const existingStat = new Stat('es1', 'Siła')
        existingStat.setValue(12)
        npc.addStat(existingStat)

        mergeTemplateIntoNpc(npc, tpl)

        expect(npc.getStats()).toHaveLength(2)
        expect(
            npc
                .getStats()
                .find(s => s.getName() === 'Siła')
                ?.getValue()
        ).toBe(12)
        expect(
            npc
                .getStats()
                .find(s => s.getName() === 'Zręczność')
                ?.getValue()
        ).toBe(14)
        expect(npc.getParameters()).toHaveLength(1)
        expect(npc.getFeatures()).toHaveLength(1)
    })
})
