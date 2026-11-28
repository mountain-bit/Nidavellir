// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC } from '../../Model/NPC'
import { Stat } from '../../Model/Stat'
import CharacterReadOnlyInspector from '../../Renderer/components/inspector/character/CharacterReadOnlyInspector.vue'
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

describe('CharacterReadOnlyInspector - custom attributes & stats', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders character stats and attributes in read-only inspector', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const npc = new NPC('npc_1', 'Strażnik')
        npc.addStat(new Stat('st_hp', 'Zdrowie'))
        projectVm.addCharacter(npc)
        workspaceVm.coreVm.selection.selectElement(npc, 'character')

        const wrapper = mount(CharacterReadOnlyInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Strażnik')
        expect(wrapper.text()).toContain('Zdrowie')
    })
})
