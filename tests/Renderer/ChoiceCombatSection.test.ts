// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Combat } from '../../Model/Combat'
import { Paragraph } from '../../Model/Paragraph'
import ChoiceInspector from '../../Renderer/components/inspector/choice/ChoiceInspector.vue'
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

describe('ChoiceInspector - combat outcome section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders combat outcome indicator when choice is linked to combat', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Arena')
        const p2 = new Paragraph('p2', 'Zwycięstwo')
        const combat = new Combat('cmb_1', 'Walka z Orkiem')
        p1.setHasCombat(true)
        p1.setCombat(combat)

        const choice = new Choice('c_win', 'Wygrana', p1.getId(), p2.getId())
        choice.setIsCombatOutcome(true)
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', p1)

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: {
                item: workspaceVm.selectedItem.value!,
            },
        })

        const titleInput = wrapper.find('textarea#details-choice-name-input')
        expect((titleInput.element as HTMLTextAreaElement).value).toBe('Wygrana')
        expect(wrapper.text()).toContain('Arena')
    })
})
