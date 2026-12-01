// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Combat } from '../../Model/Combat'
import { Paragraph } from '../../Model/Paragraph'
import CombatInspector from '../../Renderer/components/inspector/combat/CombatInspector.vue'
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

describe('CombatInspector - header & toggle', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('renders combat title and toggles combat state on paragraph', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p = new Paragraph('p_1', 'Arena')
        const combat = new Combat('cmb_1', 'Starcie z Wilkiem')
        p.setHasCombat(true)
        p.setCombat(combat)
        projectVm.addParagraph(p)
        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p)

        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const nameInput = wrapper.find('input[type="text"]')
        expect((nameInput.element as HTMLInputElement).value).toBe('Starcie z Wilkiem')

        await nameInput.setValue('Walka ze Smokiem')
        expect(combat.getName()).toBe('Walka ze Smokiem')

        const toggleCheckbox = wrapper.find('input[type="checkbox"]')
        await toggleCheckbox.setValue(false)
        expect(p.getHasCombat()).toBe(false)
    })
})
