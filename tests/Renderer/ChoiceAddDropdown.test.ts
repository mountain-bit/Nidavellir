// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Paragraph } from '../../Model/Paragraph'
import ParagraphExitsSection from '../../Renderer/components/inspector/paragraph/ParagraphExitsSection.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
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

describe('ParagraphExitsSection - add exit dropdown', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('toggles add panel and connects to an existing target paragraph', async () => {
        const projectVm = useProjectViewModel()
        const p1 = new Paragraph('p1', 'Start')
        const p2 = new Paragraph('p2', 'Las')
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)

        const wrapper = mount(ParagraphExitsSection, {
            ...mountOptions,
            props: { entity: p1 },
        })

        expect(wrapper.find('select').exists()).toBe(false)
        await wrapper.find('#btn-toggle-add-exit').trigger('click')

        const labelInput = wrapper.find(
            `input[placeholder="${t('details.choice_name_placeholder')}"]`
        )
        await labelInput.setValue('Wejdź do lasu')
        await wrapper.find('select').setValue('p2')

        const connectBtn = wrapper
            .findAll('button')
            .find(b => b.text().includes(t('common.connect')))
        await connectBtn!.trigger('click')

        expect(p1.getChoices()).toHaveLength(1)
        expect(p1.getChoices()[0].getName()).toBe('Wejdź do lasu')
        expect(p1.getChoices()[0].getToParagraphId()).toBe('p2')
    })

    it('creates a new target paragraph and connects exit to it', async () => {
        const projectVm = useProjectViewModel()
        const p1 = new Paragraph('p1', 'Start')
        projectVm.addParagraph(p1)

        const wrapper = mount(ParagraphExitsSection, {
            ...mountOptions,
            props: { entity: p1 },
        })

        await wrapper.find('#btn-toggle-add-exit').trigger('click')
        const newTitleInput = wrapper.find(
            `input[placeholder="${t('graph.add_paragraph_placeholder')}"]`
        )
        await newTitleInput.setValue('Jaskinia')

        const createBtn = wrapper
            .findAll('button')
            .find(b => b.text().includes(t('common.new_target')))
        await createBtn!.trigger('click')

        expect(projectVm.paragraphs.value).toHaveLength(2)
        expect(p1.getChoices()).toHaveLength(1)
        const targetId = p1.getChoices()[0].getToParagraphId()
        expect(projectVm.paragraphs.value.find(p => p.getId() === targetId)?.getTitle()).toBe(
            'Jaskinia'
        )
    })
})
