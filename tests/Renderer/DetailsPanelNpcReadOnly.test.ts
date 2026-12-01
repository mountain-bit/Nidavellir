// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC } from '../../Model/NPC'
import { NPC_Template } from '../../Model/NPC_Template'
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

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('CharacterReadOnlyInspector - NPC and Template read-only view', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetModalCoordinator()
    })

    it('renders NPC details and opens NpcFolio modal on edit click', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const modalCoordinator = useModalCoordinator()

        const npc = new NPC('npc_1', 'Bandyta')
        projectVm.addCharacter(npc)
        workspaceVm.coreVm.selection.selectElement(npc, 'character')

        const wrapper = mount(CharacterReadOnlyInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Bandyta')
        const editBtn = wrapper
            .findAll('button')
            .find(b => b.text().includes(t('details.edit_character')))
        await editBtn!.trigger('click')
        expect(modalCoordinator.isNpcModalOpen.value).toBe(true)
    })

    it('renders NPC template details cleanly', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const tpl = new NPC_Template('tpl_1', 'Szablon Wilka')
        projectVm.project.value.addTemplate(tpl)
        workspaceVm.coreVm.selection.selectElement(tpl, 'template')

        const wrapper = mount(CharacterReadOnlyInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Szablon Wilka')
    })
})
