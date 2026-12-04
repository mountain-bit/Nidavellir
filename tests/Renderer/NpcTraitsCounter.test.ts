// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { shallowReactive } from 'vue'

import { Feature } from '../../Model/Feature'
import { Parameter } from '../../Model/Parameter'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import FolioTraitsSection from '../../Renderer/components/modals/character/FolioTraitsSection.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
import { resetProjectViewModel, useProjectViewModel } from '../../ViewModel'

interface ITraitDraft {
    stats: Stat[]
    parameters: Parameter[]
    skills: Skill[]
    features: Feature[]
}

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('FolioTraitsSection - traits counter and mutations', () => {
    beforeEach(() => {
        resetProjectViewModel()
    })

    it('adds and removes stats, parameters, skills, and features', async () => {
        await initTranslationsWithLocale('pl')
        const draft = shallowReactive<ITraitDraft>({
            stats: [],
            parameters: [],
            skills: [],
            features: [],
        })

        const wrapper = mount(FolioTraitsSection, {
            ...mountOptions,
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

    it('allows searching and picking existing traits from list in every subgroup', async () => {
        await initTranslationsWithLocale('pl')
        const projectVm = useProjectViewModel()
        const stat1 = new Stat('st_1', 'Zręczność')
        stat1.setValue(12)
        const stat2 = new Stat('st_2', 'Charyzma')
        stat2.setValue(8)
        const param1 = new Parameter('pr_1', 'Mana')
        param1.setValue(50)
        const skill1 = new Skill('sk_1', 'Skradanie')
        skill1.setValue('+3')
        const feature1 = new Feature('ft_1', 'Widzenie w ciemności')

        projectVm.setStats([stat1, stat2])
        projectVm.setParameters([param1])
        projectVm.setSkills([skill1])
        projectVm.setFeatures([feature1])

        const draft = shallowReactive<ITraitDraft>({
            stats: [],
            parameters: [],
            skills: [],
            features: [],
        })

        const wrapper = mount(FolioTraitsSection, {
            ...mountOptions,
            props: { draft },
        })

        // Stats picker with search
        await wrapper.find('#stat-list-picker').trigger('click')
        const statSearch = wrapper.find('input[type="search"]')
        await statSearch.setValue('Zręcz')
        expect(wrapper.find('button[data-picker-option="Zręczność"]').exists()).toBe(true)
        expect(wrapper.find('button[data-picker-option="Charyzma"]').exists()).toBe(false)
        await wrapper.find('button[data-picker-option="Zręczność"]').trigger('click')
        expect(draft.stats.map(s => s.getName())).toEqual(['Zręczność'])

        // Parameters picker
        await wrapper.find('#parameter-list-picker').trigger('click')
        await wrapper.find('button[data-picker-option="Mana"]').trigger('click')
        expect(draft.parameters.map(p => p.getName())).toEqual(['Mana'])

        // Skills picker
        await wrapper.find('#skill-list-picker').trigger('click')
        await wrapper.find('button[data-picker-option="Skradanie"]').trigger('click')
        expect(draft.skills.map(sk => sk.getName())).toEqual(['Skradanie'])

        // Features picker
        await wrapper.find('#feature-list-picker').trigger('click')
        await wrapper.find('button[data-picker-option="Widzenie w ciemności"]').trigger('click')
        expect(draft.features.map(ft => ft.getName())).toEqual(['Widzenie w ciemności'])
    })
})
