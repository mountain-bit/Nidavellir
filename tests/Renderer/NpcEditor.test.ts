// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC } from '../../Model/NPC'
import NpcFolioModal from '../../Renderer/components/modals/NpcFolioModal.vue'
import {
    resetModalCoordinator,
    resetProjectViewModel,
    useModalCoordinator,
    useProjectViewModel,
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

describe('NpcFolioModal - editing existing NPC', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('loads existing NPC biogram and updates it on save', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const npc = new NPC('npc_1', 'Kowal')
        npc.getDescription().setSummary('Stary kowal')
        projectVm.addCharacter(npc)

        const wrapper = mount(NpcFolioModal, mountOptions)
        modalCoordinator.openNpcFolio({ mode: 'character', editEntity: npc })
        await wrapper.vm.$nextTick()

        const textarea = wrapper.find('textarea')
        expect((textarea.element as HTMLTextAreaElement).value).toBe('Stary kowal')
        await textarea.setValue('Mistrz kowalstwa')

        const saveBtn = wrapper.findAll('button').find(b => b.text().trim() === 'Zapisz')
        await saveBtn!.trigger('click')

        expect(npc.getDescription().getSummary()).toBe('Mistrz kowalstwa')
    })
})
