// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Combat } from '../../Model/Combat'
import { Paragraph } from '../../Model/Paragraph'
import CombatInspector from '../../Renderer/components/inspector/combat/CombatInspector.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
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

describe('CombatInspector - outcomes section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('adds and removes combat outcomes', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p_1', 'Walka')
        const combat = new Combat('cmb_1', 'Pojedynek')
        p1.setHasCombat(true)
        p1.setCombat(combat)
        projectVm.addParagraph(p1)
        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p1)

        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const outcomeInput = wrapper.find(
            `input[placeholder="${t('combat.outcome_name_placeholder')}"]`
        )
        expect(outcomeInput.exists()).toBe(true)
        await outcomeInput.setValue('Ucieczka')
        await wrapper.vm.$nextTick()
        const addButtons = wrapper.findAll('button').filter(b => b.text().trim() === '+')
        await addButtons[addButtons.length - 1].trigger('click')
        expect(
            p1
                .getCombat()
                .getOutcomes()
                .some(o => o.name === 'Ucieczka')
        ).toBe(true)
    })
})
