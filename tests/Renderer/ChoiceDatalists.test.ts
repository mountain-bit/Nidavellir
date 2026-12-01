// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Item } from '../../Model/Item'
import { Paragraph } from '../../Model/Paragraph'
import { Stat } from '../../Model/Stat'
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

describe('ChoiceInspector - project target options & RPG entities', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders available target paragraphs in target select', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Start')
        const p2 = new Paragraph('p2', 'Wieża')
        const choice = new Choice('c1', 'Idź do wieży', p1.getId(), p2.getId())
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.addItem(new Item('it1', 'Klucz'))
        projectVm.project.value.addStat(new Stat('st1', 'Siła'))
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', p1)

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const optionsText = wrapper.findAll('option').map(o => o.text())
        expect(optionsText.some(t => t.includes('Wieża'))).toBe(true)
    })
})
