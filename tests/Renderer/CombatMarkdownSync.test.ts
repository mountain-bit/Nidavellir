// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Combat } from '../../Model/Combat'
import { Paragraph } from '../../Model/Paragraph'
import CombatInspector from '../../Renderer/components/inspector/combat/CombatInspector.vue'
import { CombatSyncService } from '../../Services/combat/CombatSyncService'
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

describe('CombatInspector - markdown & choice sync', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('synchronizes combat outcomes with paragraph choices', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p_1', 'Zasadzka')
        const p2 = new Paragraph('p_2', 'Wygrana')
        const combat = new Combat('cmb_1', 'Zasadzka')
        combat.setOutcomes([
            { id: 'out_win', name: 'Zwycięstwo', targetParagraphId: 'p_2', description: '' },
        ])
        p1.setHasCombat(true)
        p1.setCombat(combat)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        CombatSyncService.syncParagraphCombatChoices(p1)

        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p1)

        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const hasVictoryInput = wrapper
            .findAll('input[type="text"]')
            .some(i => (i.element as HTMLInputElement).value === 'Zwycięstwo')
        expect(hasVictoryInput).toBe(true)
        expect(p1.getChoices().some(c => c.getIsCombatOutcome())).toBe(true)
    })
})
