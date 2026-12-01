// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Combat } from '../../Model/Combat'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import CombatInspector from '../../Renderer/components/inspector/combat/CombatInspector.vue'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('CombatInspector - opponents section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('adds and removes opponents from project NPCs', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const npc = new NPC('npc_goblin', 'Goblin')
        projectVm.addCharacter(npc)

        const p = new Paragraph('p_1', 'Jaskinia')
        const combat = new Combat('cmb_1', 'Walka')
        p.setHasCombat(true)
        p.setCombat(combat)
        projectVm.addParagraph(p)
        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p)

        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const npcSelect = wrapper.findAll('select')[0]
        await npcSelect.setValue('npc_goblin')
        const addBtn = wrapper.findAll('button').find(b => b.text().trim() === '+')
        await addBtn!.trigger('click')

        expect(combat.getCombatOpponents()).toHaveLength(1)
        expect(combat.getCombatOpponents()[0].name).toBe('Goblin')
    })
})
