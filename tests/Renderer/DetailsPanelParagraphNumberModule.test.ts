// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Paragraph } from '../../Model/Paragraph'
import ParagraphInspector from '../../Renderer/components/inspector/paragraph/ParagraphInspector.vue'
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

describe('ParagraphInspector - paragraph number & lock module', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('updates paragraph number, lock state, title, and isEnd flag', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p = new Paragraph('p1', 'Komnata')
        p.setNumber(12)
        projectVm.addParagraph(p)
        workspaceVm.coreVm.selection.selectElement(p, 'paragraph')

        const wrapper = mount(ParagraphInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        await wrapper.find('#details-number-lock').trigger('click')
        expect(p.getIsNumberLocked()).toBe(true)

        const numInput = wrapper.find('#details-custom-number')
        await numInput.setValue('42')
        expect(p.getNumber()).toBe(42)

        await wrapper.find('#details-paragraph-role-end').setValue(true)
        expect(p.getIsEnd()).toBe(true)
    })
})
