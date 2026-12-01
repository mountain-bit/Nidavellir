// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Paragraph } from '../../Model/Paragraph'
import ParagraphInspector from '../../Renderer/components/inspector/paragraph/ParagraphInspector.vue'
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

describe('ParagraphInspector - exits and quick actions', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders exits, deletes an exit, and switches to graph view on quick action', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setMainViewMode('markdown')

        const p1 = new Paragraph('p1', 'Wejście')
        const p2 = new Paragraph('p2', 'Hol')
        const ch = new Choice('c1', 'Idź dalej', p1.getId(), p2.getId())
        p1.addChoice(ch)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        workspaceVm.coreVm.selection.selectElement(p1, 'paragraph')

        const wrapper = mount(ParagraphInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Idź dalej')
        await wrapper.find('.btn-delete-exit').trigger('click')
        expect(p1.getChoices()).toHaveLength(0)

        await wrapper.find('#btn-details-show-graph').trigger('click')
        expect(workspaceVm.mainViewMode.value).toBe('graph')
    })
})
