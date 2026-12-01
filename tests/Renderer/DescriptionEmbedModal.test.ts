// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Item } from '../../Model/Item'
import DescriptionEmbedModal from '../../Renderer/components/modals/DescriptionEmbedModal.vue'
import { useEditorModalsState } from '../../Renderer/composables/useEditorModalsState'
import { resetProjectViewModel, useProjectViewModel } from '../../ViewModel'

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('DescriptionEmbedModal Vue Component', () => {
    beforeEach(() => {
        resetProjectViewModel()
        useEditorModalsState().closeDescriptionEmbedModal()
    })

    it('renders project entities and submits selected embed', async () => {
        const projectVm = useProjectViewModel()
        projectVm.addItem(new Item('it_1', 'Złoty Klucz'))

        const onInsert = vi.fn()
        const editorModals = useEditorModalsState()
        editorModals.openDescriptionEmbedModal(onInsert)

        const wrapper = mount(DescriptionEmbedModal, mountOptions)
        expect(wrapper.text()).toContain('Złoty Klucz')

        const itemBtn = wrapper.findAll('button').find(b => b.text().includes('Złoty Klucz'))
        await itemBtn!.trigger('click')

        expect(onInsert).toHaveBeenCalledWith({
            id: 'it_1',
            name: 'Złoty Klucz',
            type: 'item',
            variant: 'summary',
        })
    })
})
