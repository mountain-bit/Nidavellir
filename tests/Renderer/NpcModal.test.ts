// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import NpcFolioModal from '../../Renderer/components/modals/NpcFolioModal.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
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

describe('NpcFolioModal - create NPC and Template', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('creates a new NPC and adds it to projectVm.characters', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const wrapper = mount(NpcFolioModal, mountOptions)
        modalCoordinator.openNpcFolio({ mode: 'character' })
        await wrapper.vm.$nextTick()

        await wrapper.find(`input[placeholder="${t('npc.name_placeholder')}"]`).setValue('Kupiec')
        const saveBtn = wrapper.findAll('button').find(b => b.text().trim() === t('buttons.save'))
        await saveBtn!.trigger('click')

        expect(projectVm.characters.value).toHaveLength(1)
        expect(projectVm.characters.value[0].getName()).toBe('Kupiec')
    })

    it('creates a new NPC_Template when opened in template mode', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const wrapper = mount(NpcFolioModal, mountOptions)
        modalCoordinator.openNpcFolio({ mode: 'template' })
        await wrapper.vm.$nextTick()

        await wrapper
            .find(`input[placeholder="${t('npc.name_placeholder')}"]`)
            .setValue('Szablon Strażnika')
        const saveBtn = wrapper.findAll('button').find(b => b.text().trim() === t('buttons.save'))
        await saveBtn!.trigger('click')

        expect(projectVm.templates.value).toHaveLength(1)
        expect(projectVm.templates.value[0].getName()).toBe('Szablon Strażnika')
    })
})
