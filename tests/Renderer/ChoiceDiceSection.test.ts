// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Paragraph } from '../../Model/Paragraph'
import ChoiceInspector from '../../Renderer/components/inspector/choice/ChoiceInspector.vue'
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

describe('ChoiceInspector - dice check section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('enables dice check and adds/removes branches', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p1', 'Przepaść')
        const p2 = new Paragraph('p2', 'Drugi brzeg')
        const choice = new Choice('c1', 'Skocz', p1.getId(), p2.getId())
        p1.addChoice(choice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        workspaceVm.coreVm.selection.selectElement(choice, 'choice', p1)

        const wrapper = mount(ChoiceInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(choice.hasDiceCheck()).toBe(false)
        const addFeatureSelect = wrapper.find('#choice-add-feature-select')
        expect(addFeatureSelect.exists()).toBe(true)
        await addFeatureSelect.setValue('dice')

        expect(choice.hasDiceCheck()).toBe(true)

        const addBranchBtn = wrapper.find('#btn-add-dice-branch')
        expect(addBranchBtn.exists()).toBe(true)
        const before = choice.getDiceCheck()?.branches.length || 0
        await addBranchBtn.trigger('click')
        expect(choice.getDiceCheck()?.branches.length).toBe(before + 1)
    })
})
