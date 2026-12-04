// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Tag } from '../../Model/Tag'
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

    it('changes avatar via clickable avatar picker (SVG and custom project asset)', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const wrapper = mount(HeroFolioModal, mountOptions)
        modalCoordinator.openHeroFolio()
        await wrapper.vm.$nextTick()

        // Click current avatar to open picker and select SVG avatar
        await wrapper.find('#hero-avatar-trigger').trigger('click')
        expect(wrapper.find('#hero-avatar-picker-modal').exists()).toBe(true)

        await wrapper.find('button[data-avatar-id="mage"]').trigger('click')
        expect(wrapper.find('#hero-avatar-picker-modal').exists()).toBe(false)

        // Open picker again and select an image from assets
        await wrapper.find('#hero-avatar-trigger').trigger('click')
        await wrapper.find('#btn-pick-avatar-asset').trigger('click')
        expect(modalCoordinator.isAssetPickerOpen.value).toBe(true)

        modalCoordinator.resolveAssetPick({
            relativePath: 'Assets/Images/hero_custom.png',
            fileName: 'hero_custom.png',
            assetUrl: 'asset://project/Assets/Images/hero_custom.png',
        })
        await Promise.resolve()
        await wrapper.vm.$nextTick()

        expect(wrapper.find('#hero-avatar-picker-modal').exists()).toBe(false)

        await wrapper.find('#btn-save-hero-modal').trigger('click')
        expect(projectVm.playerCharacter.value.getAvatar()).toBe('Assets/Images/hero_custom.png')
    })

    it('searches existing tags, assigns from list, and creates new tags', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()
        projectVm.addTag(new Tag('tag_1', 'Magia', '#7c3aed'))
        projectVm.addTag(new Tag('tag_2', 'Szlachcic', '#2563eb'))

        const wrapper = mount(HeroFolioModal, mountOptions)
        modalCoordinator.openHeroFolio()
        await wrapper.vm.$nextTick()

        const searchInput = wrapper.find('#hero-tag-search-input')
        await searchInput.setValue('Mag')

        expect(wrapper.find('button[data-available-tag="Magia"]').exists()).toBe(true)
        expect(wrapper.find('button[data-available-tag="Szlachcic"]').exists()).toBe(false)

        // Pick existing tag
        await wrapper.find('button[data-available-tag="Magia"]').trigger('click')
        expect(wrapper.find('span[data-assigned-tag="Magia"]').exists()).toBe(true)

        // Create a brand new tag
        await searchInput.setValue('Wygnaniec')
        await wrapper.find('#btn-create-new-hero-tag').trigger('click')
        expect(wrapper.find('span[data-assigned-tag="Wygnaniec"]').exists()).toBe(true)

        await wrapper.find('#btn-save-hero-modal').trigger('click')

        const savedTagNames = projectVm.playerCharacter.value.getTags().map(tg => tg.getName())
        expect(savedTagNames).toEqual(['Magia', 'Wygnaniec'])
        expect(projectVm.tags.value.some(tg => tg.getName() === 'Wygnaniec')).toBe(true)
        expect(projectVm.project.value.getTagList().some(tg => tg.getName() === 'Wygnaniec')).toBe(
            true
        )
    })

    it('picks existing tag from searchable dropdown list in hero modal', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()
        projectVm.addTag(new Tag('tag_10', 'Alchemik', '#10b981'))
        projectVm.addTag(new Tag('tag_11', 'Wojownik', '#ef4444'))

        const wrapper = mount(HeroFolioModal, mountOptions)
        modalCoordinator.openHeroFolio()
        await wrapper.vm.$nextTick()

        await wrapper.find('#hero-tag-list-picker').trigger('click')
        const dropdownOption = wrapper.find('button[data-tag-picker-option="Alchemik"]')
        expect(dropdownOption.exists()).toBe(true)
        await dropdownOption.trigger('click')

        expect(wrapper.find('span[data-assigned-tag="Alchemik"]').exists()).toBe(true)
    })
})
