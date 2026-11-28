// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC } from '../../Model/NPC'
import { NPC_Template } from '../../Model/NPC_Template'
import DrawerWorldPanes from '../../Renderer/components/drawer/DrawerWorldPanes.vue'
import {
    resetDrawerViewModel,
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useModalCoordinator,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('DrawerWorldPanes - Characters and Templates', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetDrawerViewModel()
    })

    it('renders characters and templates lists and filters by search query', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setLeftTab('characters')

        projectVm.setCharacters([new NPC('char-1', 'Bohater Jan'), new NPC('char-2', 'Karczmarz')])
        projectVm.setTemplates([new NPC_Template('tpl-1', 'Szablon Bandyty')])

        const wrapper = mount(DrawerWorldPanes, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        const container = wrapper.find('#characters-list-container')
        expect(container.text()).toContain('Bohater Jan')
        expect(container.text()).toContain('Karczmarz')
        expect(container.text()).toContain('Szablon Bandyty')

        await wrapper.find('#character-search-input').setValue('Bandyty')
        expect(container.text()).toContain('Szablon Bandyty')
        expect(container.text()).not.toContain('Bohater Jan')
    })

    it('opens NPC Folio modal in character or template mode from action buttons', async () => {
        const modalCoordinator = useModalCoordinator()
        const wrapper = mount(DrawerWorldPanes, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        await wrapper.find('#btn-add-character').trigger('click')
        expect(modalCoordinator.isNpcModalOpen.value).toBe(true)
        expect(modalCoordinator.npcModalOptions.value.mode).toBe('character')

        await wrapper.find('#btn-add-template').trigger('click')
        expect(modalCoordinator.npcModalOptions.value.mode).toBe('template')
    })
})
