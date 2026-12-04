// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Tag } from '../../Model/Tag'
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

    it('changes NPC avatar via clickable avatar picker (SVG and custom project asset)', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const wrapper = mount(NpcFolioModal, mountOptions)
        modalCoordinator.openNpcFolio({ mode: 'character' })
        await wrapper.vm.$nextTick()

        await wrapper.find('#npc-name-input').setValue('Karczmarz')

        // Select SVG avatar
        await wrapper.find('#npc-avatar-trigger').trigger('click')
        expect(wrapper.find('#npc-avatar-picker-modal').exists()).toBe(true)
        await wrapper.find('button[data-avatar-id="merchant"]').trigger('click')
        expect(wrapper.find('#npc-avatar-picker-modal').exists()).toBe(false)

        // Select image from project assets
        await wrapper.find('#npc-avatar-trigger').trigger('click')
        await wrapper.find('#btn-pick-avatar-asset').trigger('click')
        expect(modalCoordinator.isAssetPickerOpen.value).toBe(true)

        modalCoordinator.resolveAssetPick({
            relativePath: 'Assets/Images/npc_innkeeper.png',
            fileName: 'npc_innkeeper.png',
            assetUrl: 'asset://project/Assets/Images/npc_innkeeper.png',
        })
        await Promise.resolve()
        await wrapper.vm.$nextTick()

        expect(wrapper.find('#npc-avatar-picker-modal').exists()).toBe(false)

        await wrapper.find('#btn-save-npc-modal').trigger('click')
        expect(projectVm.characters.value).toHaveLength(1)
        expect(projectVm.characters.value[0].getAvatar()).toBe('Assets/Images/npc_innkeeper.png')
    })

    it('searches existing tags, creates new tag, and registers it globally on NPC save', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()
        projectVm.addTag(new Tag('tag_npc_1', 'Gildia', '#6366f1'))

        const wrapper = mount(NpcFolioModal, mountOptions)
        modalCoordinator.openNpcFolio({ mode: 'character' })
        await wrapper.vm.$nextTick()

        await wrapper.find('#npc-name-input').setValue('Mistrz Gildii')

        // Pick existing tag from dropdown
        await wrapper.find('#npc-tag-list-picker').trigger('click')
        await wrapper.find('button[data-tag-picker-option="Gildia"]').trigger('click')

        // Create new tag
        await wrapper.find('#npc-tag-search-input').setValue('Zleceniodawca')
        await wrapper.find('#btn-create-new-hero-tag').trigger('click')

        await wrapper.find('#btn-save-npc-modal').trigger('click')

        expect(projectVm.characters.value[0].getTags().map(tg => tg.getName())).toEqual([
            'Gildia',
            'Zleceniodawca',
        ])
        expect(
            projectVm.project.value.getTagList().some(tg => tg.getName() === 'Zleceniodawca')
        ).toBe(true)
    })
})
