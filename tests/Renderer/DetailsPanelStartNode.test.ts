// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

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

describe('ParagraphInspector - Start Node', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders technical START badge and omits paragraph title/summary inputs for start node', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const startP = new Paragraph('start', 'Start')
        startP.setIsStart(true)
        projectVm.addParagraph(startP)
        workspaceVm.coreVm.selection.selectElement(startP, 'paragraph')

        const wrapper = mount(ParagraphInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('START')
        expect(wrapper.find('#details-paragraph-title').exists()).toBe(false)
        expect(wrapper.find('#btn-toggle-add-exit').exists()).toBe(true)
        expect(wrapper.find('#btn-details-show-graph').exists()).toBe(true)
    })
})
