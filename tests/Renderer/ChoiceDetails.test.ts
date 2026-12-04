// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Paragraph } from '../../Model/Paragraph'
import RightInspectorSidebar from '../../Renderer/components/inspector/RightInspectorSidebar.vue'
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

describe('RightInspectorSidebar - ChoiceInspector integration', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('dispatches ChoiceInspector when a choice is selected', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Korytarz')
        const p2 = new Paragraph('p2', 'Sala')
        const choice = new Choice('c1', 'Otwórz wrota', p1.getId(), p2.getId())
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', p1)

        const wrapper = mount(RightInspectorSidebar, mountOptions)

        const input = wrapper.find('textarea#details-choice-name-input')
        expect((input.element as HTMLTextAreaElement).value).toBe('Otwórz wrota')
        expect(wrapper.text()).toContain('Sala')
    })
})
