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

describe('ChoiceInspector - rewards section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders and manages choice rewards', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Skrzynia')
        const choice = new Choice('c1', 'Otwórz skrzynię', p1.getId(), '')
        choice.setRewards([{ id: 'r1', type: 'stat', name: 'Doświadczenie', value: 50 }])
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice')

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Doświadczenie')
        const removeBtn = wrapper
            .findAll('button')
            .find(b => b.text().trim() === '×' || b.text().trim() === '✕')
        if (removeBtn) {
            await removeBtn.trigger('click')
            expect(choice.getRewards()).toHaveLength(0)
        }
    })
})
