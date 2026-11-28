// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import HeroFolioModal from '../../Renderer/components/modals/HeroFolioModal.vue'
import {
    isProjectDirty,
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

describe('HeroFolioModal Vue Component', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('edits hero name and saves changes to projectVm.playerCharacter', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const wrapper = mount(HeroFolioModal, mountOptions)
        modalCoordinator.openHeroFolio()
        await wrapper.vm.$nextTick()

        const nameInput = wrapper.find('input[type="text"]')
        await nameInput.setValue('Wiedźmin')

        const saveBtn = wrapper.findAll('button').find(b => b.text().includes('Zapisz bohatera'))
        await saveBtn!.trigger('click')

        expect(projectVm.playerCharacter.value.getName()).toBe('Wiedźmin')
        expect(isProjectDirty(projectVm)).toBe(true)
        expect(modalCoordinator.isHeroModalOpen.value).toBe(false)
    })
})
