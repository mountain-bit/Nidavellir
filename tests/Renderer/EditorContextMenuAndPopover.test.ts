// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import MarkdownEditorWorkspace from '../../Renderer/components/canvas/MarkdownEditorWorkspace.vue'
import EntityLinkModal from '../../Renderer/components/modals/EntityLinkModal.vue'
import { useEditorModalsState } from '../../Renderer/composables/useEditorModalsState'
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

describe('MarkdownEditorWorkspace Mention Double-Click', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('opens entity properties in the right inspector panel on mention double-click', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const location = new Location('loc_wrota', 'Wrota świtu')
        projectVm.addLocation(location)

        workspaceVm.setFileContent(
            'Paragraphs/p1.md',
            'Otwierasz [Wrota](entity://location/loc_wrota) i wchodzisz.'
        )
        workspaceVm.coreVm.files.openFile('Paragraphs/p1.md')
        workspaceVm.setMainViewMode('markdown')
        workspaceVm.coreVm.layout.setRightSidebarCollapsed(true)

        const wrapper = mount(MarkdownEditorWorkspace, {
            ...mountOptions,
            attachTo: document.body,
        })

        const mentionEl = wrapper.element.querySelector(
            '.entity-mention-link'
        ) as HTMLElement | null
        expect(mentionEl).not.toBeNull()
        expect(mentionEl?.textContent).toBe('Wrota')

        mentionEl!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))

        expect(workspaceVm.isRightSidebarCollapsed.value).toBe(false)
        expect(workspaceVm.selectedItem.value?.id).toBe('loc_wrota')
        expect(workspaceVm.selectedItem.value?.type).toBe('location')

        wrapper.unmount()
    })
})
