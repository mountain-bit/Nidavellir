// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC } from '../../Model/NPC'
import { Stat } from '../../Model/Stat'
import RightInspectorSidebar from '../../Renderer/components/inspector/RightInspectorSidebar.vue'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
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

describe('RightInspectorSidebar - NPC and RPG trait dispatch', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('dispatches CharacterReadOnlyInspector for NPC and RpgTraitInspector for Stat', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const npc = new NPC('npc_1', 'Alchemik')
        projectVm.addCharacter(npc)
        workspaceVm.coreVm.selection.selectElement(npc, 'character')

        const wrapper = mount(RightInspectorSidebar, mountOptions)
        expect(wrapper.text()).toContain('Alchemik')

        const stat = new Stat('st_int', 'Inteligencja')
        projectVm.project.value.addStat(stat)
        workspaceVm.coreVm.selection.selectElement(stat, 'stat')
        await wrapper.vm.$nextTick()

        const nameInput = wrapper.find('input[type="text"]')
        expect((nameInput.element as HTMLInputElement).value).toBe('Inteligencja')
    })
})
