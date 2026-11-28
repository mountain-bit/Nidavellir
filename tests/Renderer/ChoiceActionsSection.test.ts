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

describe('ChoiceInspector - actions & deletion', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('deletes choice from source paragraph and clears inspector selection', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const fromP = new Paragraph('p_from', 'Komnata')
        const toP = new Paragraph('p_to', 'Korytarz')
        const choice = new Choice('c_1', 'Otwórz drzwi', fromP.getId(), toP.getId())
        fromP.addChoice(choice)
        projectVm.addParagraph(fromP)
        projectVm.addParagraph(toP)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', fromP)

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: {
                item: workspaceVm.selectedItem.value!,
            },
        })

        const deleteBtn = wrapper.findAll('button').find(b => b.text().includes('Usuń'))
        expect(deleteBtn).toBeDefined()
        await deleteBtn!.trigger('click')

        expect(fromP.getChoices()).toHaveLength(0)
        expect(workspaceVm.selectedItem.value).toBeNull()
    })
})
