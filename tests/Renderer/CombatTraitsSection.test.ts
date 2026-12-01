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

describe('CombatInspector - opponent display & traits', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders assigned opponent details inside CombatInspector', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const npc = new NPC('npc_orc', 'Ork Wojownik')
        projectVm.addCharacter(npc)

        const p = new Paragraph('p_1', 'Most')
        const combat = new Combat('cmb_1', 'Obrona mostu')
        combat.setCombatOpponents([
            {
                id: 'opp_1',
                npcId: 'npc_orc',
                name: 'Ork Wojownik',
                avatar: '',
                overriddenStats: {},
            },
        ])
        p.setHasCombat(true)
        p.setCombat(combat)
        projectVm.addParagraph(p)
        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p)

        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const inputValues = wrapper.findAll('input').map(i => (i.element as HTMLInputElement).value)
        expect(
            wrapper.text().includes('Ork Wojownik') || inputValues.includes('Ork Wojownik')
        ).toBe(true)
    })
})
