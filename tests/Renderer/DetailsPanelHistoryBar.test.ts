// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Paragraph } from '../../Model/Paragraph'
import InspectorHistoryBar from '../../Renderer/components/inspector/InspectorHistoryBar.vue'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useInspectorViewModel,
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

describe('InspectorHistoryBar Vue Component', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders empty state when history is empty', () => {
        const wrapper = mount(InspectorHistoryBar, mountOptions)
        expect(wrapper.find('#history-tabs-container').exists()).toBe(true)
        expect(wrapper.find('#btn-close-all-history').exists()).toBe(false)
    })

    it('renders tabs, switches active selection, and closes items', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Wstęp')
        const p2 = new Paragraph('p2', 'Rozdział 1')
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)

        workspaceVm.coreVm.selection.selectElement(p1, 'paragraph')
        workspaceVm.coreVm.selection.selectElement(p2, 'paragraph')

        const wrapper = mount(InspectorHistoryBar, mountOptions)
        expect(wrapper.text()).toContain('Wstęp')
        expect(wrapper.text()).toContain('Rozdział 1')

        const closeAllBtn = wrapper.find('#btn-close-all-history')
        expect(closeAllBtn.exists()).toBe(true)
        await closeAllBtn.trigger('click')

        expect(useInspectorViewModel().history.value).toHaveLength(0)
    })
})
