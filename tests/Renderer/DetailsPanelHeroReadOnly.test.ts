// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Stat } from '../../Model/Stat'
import CharacterReadOnlyInspector from '../../Renderer/components/inspector/character/CharacterReadOnlyInspector.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
import {
    resetModalCoordinator,
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useModalCoordinator,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'
import type { IIdentifiableEntity } from '../../ViewModel/mainWindow/types'

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('CharacterReadOnlyInspector - Hero read-only view', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetModalCoordinator()
    })

    it('renders hero details and opens HeroFolio modal on edit button click', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const modalCoordinator = useModalCoordinator()

        const hero = projectVm.playerCharacter.value
        hero.setName('Geralt')
        hero.addStat(new Stat('st_1', 'Walka'))
        workspaceVm.coreVm.selection.selectElement(
            hero as unknown as IIdentifiableEntity,
            'player_character'
        )

        const wrapper = mount(CharacterReadOnlyInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Geralt')
        expect(wrapper.text()).toContain('Walka')

        const editBtn = wrapper
            .findAll('button')
            .find(b => b.text().includes(t('details.edit_hero')))
        expect(editBtn).toBeDefined()
        await editBtn!.trigger('click')
        expect(modalCoordinator.isHeroModalOpen.value).toBe(true)
    })
})
