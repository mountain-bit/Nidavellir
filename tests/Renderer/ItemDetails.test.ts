// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Item } from '../../Model/Item'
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

describe('RightInspectorSidebar - ItemInspector integration', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders ItemInspector when an item is selected', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const item = new Item('it_sword', 'Miecz Świtu')
        projectVm.addItem(item)
        workspaceVm.coreVm.selection.selectElement(item, 'item')

        const wrapper = mount(RightInspectorSidebar, mountOptions)

        expect(wrapper.text()).toContain('Przedmiot')
        const nameInput = wrapper.find('input[type="text"]')
        expect((nameInput.element as HTMLInputElement).value).toBe('Miecz Świtu')
    })
})
