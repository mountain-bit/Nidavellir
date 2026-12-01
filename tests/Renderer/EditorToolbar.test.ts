// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import MarkdownEditorWorkspace from '../../Renderer/components/canvas/MarkdownEditorWorkspace.vue'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    resetProjectViewModel,
    resetWorkspaceViewModel,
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

describe('MarkdownEditorWorkspace Vue Component', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('shows empty state when no file is active and switches to graph on click', async () => {
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setMainViewMode('markdown')

        const wrapper = mount(MarkdownEditorWorkspace, mountOptions)
        expect(wrapper.find('#editor-empty-state').exists()).toBe(true)

        await wrapper.find('#btn-empty-state-open-graph').trigger('click')
        expect(workspaceVm.mainViewMode.value).toBe('graph')
    })
})
