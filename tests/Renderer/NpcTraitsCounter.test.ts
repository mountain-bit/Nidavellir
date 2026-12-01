// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { shallowReactive } from 'vue'

import { Feature } from '../../Model/Feature'
import { Parameter } from '../../Model/Parameter'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import FolioTraitsSection from '../../Renderer/components/modals/character/FolioTraitsSection.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'

interface ITraitDraft {
    stats: Stat[]
    parameters: Parameter[]
    skills: Skill[]
    features: Feature[]
}

describe('FolioTraitsSection - traits counter and mutations', () => {
    it('adds and removes stats, parameters, skills, and features', async () => {
        await initTranslationsWithLocale('pl')
        const draft = shallowReactive<ITraitDraft>({
            stats: [],
            parameters: [],
            skills: [],
            features: [],
        })

        const wrapper = mount(FolioTraitsSection, {
            props: { draft },
        })

        await wrapper
            .find(`input[placeholder="${t('left_panel.trait_name_placeholder')}"]`)
            .setValue('Siła')
        await wrapper
            .findAll('button')
            .find(b => b.text().trim() === `+ ${t('buttons.add')}`)!
            .trigger('click')

        expect(draft.stats).toHaveLength(1)
        expect(wrapper.text()).toContain(`${t('hero.stats_title')} (1)`)

        await wrapper.find(`input[placeholder="${t('npc.vital_name_placeholder')}"]`).setValue('HP')
        await wrapper
            .findAll('button')
            .filter(b => b.text().trim() === `+ ${t('buttons.add')}`)[1]
            .trigger('click')
        expect(draft.parameters).toHaveLength(1)
        expect(wrapper.text()).toContain(`${t('hero.vitals_title')} (1)`)
    })
})
