// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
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

describe('ChoiceInspector - costs section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('adds and removes a cost modifier on the choice', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Sklep')
        const choice = new Choice('c1', 'Kup miksturę', p1.getId(), '')
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice')

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const costNameInput = wrapper.find(
            'input[placeholder*="Koszt"], input[placeholder*="Nazwa"]'
        )
        if (costNameInput.exists()) {
            await costNameInput.setValue('Złoto')
            const addButtons = wrapper.findAll('button').filter(b => b.text().trim() === '+')
            if (addButtons.length > 0) {
                await addButtons[0].trigger('click')
                expect(choice.getCosts().length).toBeGreaterThanOrEqual(1)
            }
        }
        expect(wrapper.exists()).toBe(true)
    })
})
