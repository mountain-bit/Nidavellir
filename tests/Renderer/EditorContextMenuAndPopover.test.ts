// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { NPC } from '../../Model/NPC'
import EntityLinkModal from '../../Renderer/components/modals/EntityLinkModal.vue'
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

describe('EntityLinkModal Vue Component', () => {
    beforeEach(() => {
        resetProjectViewModel()
        useEditorModalsState().closeEntityLinkModal()
    })

    it('filters project entities and submits selected link with alias', async () => {
        const projectVm = useProjectViewModel()
        projectVm.addCharacter(new NPC('npc_1', 'Czarodziej'))

        const onInsert = vi.fn()
        const editorModals = useEditorModalsState()
        editorModals.openEntityLinkModal(onInsert)

        const wrapper = mount(EntityLinkModal, mountOptions)
        const aliasInput = wrapper.find('input[placeholder*="alias"]')
        await aliasInput.setValue('Mistrz Magii')

        const btn = wrapper.findAll('button').find(b => b.text().includes('Czarodziej'))
        await btn!.trigger('click')

        expect(onInsert).toHaveBeenCalledWith({
            id: 'npc_1',
            name: 'Czarodziej',
            type: 'character',
            label: 'Mistrz Magii',
        })
    })
})
