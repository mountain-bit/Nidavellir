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

describe('ChoiceInspector - header & target updates', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('updates choice text and target paragraph reactively', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Komnata')
        const p2 = new Paragraph('p2', 'Ołtarz')
        const p3 = new Paragraph('p3', 'Wyjście')
        const choice = new Choice('c1', 'Zbadaj ołtarz', p1.getId(), p2.getId())
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.addParagraph(p3)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', p1)

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const titleInput = wrapper.find('textarea#details-choice-name-input')
        expect(titleInput.exists()).toBe(true)
        await titleInput.setValue('Ucieknij')
        expect(choice.getName()).toBe('Ucieknij')

        const targetSelect = wrapper.findAll('select')[0]
        await targetSelect.setValue('p3')
        expect(choice.getToParagraphId()).toBe('p3')
    })
})
