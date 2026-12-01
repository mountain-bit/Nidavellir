// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Item } from '../../Model/Item'
import { Paragraph } from '../../Model/Paragraph'
import ParagraphAssociationsSection from '../../Renderer/components/inspector/paragraph/ParagraphAssociationsSection.vue'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    resetProjectViewModel,
    resetWorkspaceViewModel,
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

describe('ParagraphAssociationsSection - items module', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('adds and removes item actions on paragraph', async () => {
        const projectVm = useProjectViewModel()
        const p = new Paragraph('p1', 'Skarbiec')
        const item = new Item('it_gold', 'Złota Moneta')
        projectVm.addParagraph(p)
        projectVm.addItem(item)

        const wrapper = mount(ParagraphAssociationsSection, {
            ...mountOptions,
            props: { entity: p },
        })

        await wrapper.find('#btn-toggle-add-item-action').trigger('click')
        await wrapper.find('#details-add-item-select').setValue('it_gold')
        await wrapper.find('#btn-details-add-item').trigger('click')

        expect(p.getItemActions()).toHaveLength(1)
        expect(p.getItemActions()[0].itemId).toBe('it_gold')
    })
})
