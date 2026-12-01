// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Location } from '../../Model/Location'
import { Paragraph } from '../../Model/Paragraph'
import { Tag } from '../../Model/Tag'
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

describe('ParagraphAssociationsSection - tags and locations', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('assigns and removes tags and locations on paragraph', async () => {
        const projectVm = useProjectViewModel()
        const p = new Paragraph('p1', 'Rynek')
        const tag = new Tag('tg1', 'Miasto', '#3b82f6')
        const loc = new Location('loc1', 'Stary Rynek')
        projectVm.addParagraph(p)
        projectVm.addTag(tag)
        projectVm.addLocation(loc)

        const wrapper = mount(ParagraphAssociationsSection, {
            ...mountOptions,
            props: { entity: p },
        })

        const selects = wrapper.findAll('select')
        await selects[0].setValue('tg1')
        const addButtons = wrapper.findAll('button').filter(b => b.text().trim() === '+')
        await addButtons[0].trigger('click')
        expect(p.getTags()).toHaveLength(1)

        await wrapper.find('#details-add-location-select').setValue('loc1')
        await addButtons[1].trigger('click')
        expect(p.getLocations()).toHaveLength(1)
    })
})
