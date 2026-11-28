// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import type { TextCondition } from '../../Model/Condition'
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

describe('ChoiceInspector - condition section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('switches condition type to text and updates condition description', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Brama')
        const p2 = new Paragraph('p2', 'Dziedziniec')
        const choice = new Choice('c1', 'Wejdź', p1.getId(), p2.getId())
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', p1)

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const addFeatureSelect = wrapper.find('#choice-add-feature-select')
        await addFeatureSelect.setValue('cond-text')

        expect(choice.getCondition()?.getType()).toBe('text')

        const textInput = wrapper.find('#details-condition-text')
        if (textInput.exists()) {
            await textInput.setValue('Posiada klucz')
            expect((choice.getCondition() as TextCondition)?.getText()).toContain('Posiada klucz')
        }
    })

    it('clears condition when switched back to none', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Brama')
        const choice = new Choice('c1', 'Wejdź', p1.getId(), '')
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice')

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const addFeatureSelect = wrapper.find('#choice-add-feature-select')
        await addFeatureSelect.setValue('cond-stat')
        expect(choice.getCondition()?.getType()).toBe('stat')

        await wrapper.find('#btn-remove-choice-condition').trigger('click')
        expect(choice.getCondition()).toBeNull()
    })
})
