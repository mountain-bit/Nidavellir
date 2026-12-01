// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import ParagraphAssociationsSection from '../../Renderer/components/inspector/paragraph/ParagraphAssociationsSection.vue'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useProjectViewModel,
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

describe('ParagraphAssociationsSection - characters and combat toggle', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('assigns characters and toggles combat state on paragraph', async () => {
        const projectVm = useProjectViewModel()
        const p = new Paragraph('p1', 'Karczma')
        const npc = new NPC('npc1', 'Karczmarz')
        projectVm.addParagraph(p)
        projectVm.addCharacter(npc)

        const wrapper = mount(ParagraphAssociationsSection, {
            ...mountOptions,
            props: { entity: p },
        })

        const charSelect = wrapper.findAll('select')[2]
        await charSelect.setValue('npc1')
        const addButtons = wrapper.findAll('button').filter(b => b.text().trim() === '+')
        await addButtons[2].trigger('click')
        expect(p.getCharacters()).toHaveLength(1)

        const combatCheckbox = wrapper.find('input[type="checkbox"]')
        await combatCheckbox.setValue(true)
        expect(p.getHasCombat()).toBe(true)
    })
})
