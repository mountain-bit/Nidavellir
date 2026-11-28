// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Feature } from '../../Model/Feature'
import { Parameter } from '../../Model/Parameter'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import RpgTraitInspector from '../../Renderer/components/inspector/traits/RpgTraitInspector.vue'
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

describe('RpgTraitInspector - Stat, Skill, Parameter, Feature', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('edits Stat name and value', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const stat = new Stat('st_1', 'Siła')
        projectVm.project.value.addStat(stat)
        workspaceVm.coreVm.selection.selectElement(stat, 'stat')

        const wrapper = mount(RpgTraitInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        await wrapper.find('input[type="text"]').setValue('Krzepa')
        expect(stat.getName()).toBe('Krzepa')
    })

    it('edits Skill, Parameter, and Feature', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const skill = new Skill('sk_1', 'Skradanie')
        projectVm.project.value.addSkill(skill)
        workspaceVm.coreVm.selection.selectElement(skill, 'skill')
        const wSkill = mount(RpgTraitInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })
        await wSkill.find('input[type="text"]').setValue('Zwinność')
        expect(skill.getName()).toBe('Zwinność')

        const param = new Parameter('pr_1', 'Mana')
        projectVm.project.value.addParameter(param)
        workspaceVm.coreVm.selection.selectElement(param, 'parameter')
        const wParam = mount(RpgTraitInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })
        await wParam.find('input[type="text"]').setValue('Energia')
        expect(param.getName()).toBe('Energia')

        const feat = new Feature('ft_1', 'Widzenie w ciemności')
        projectVm.project.value.addFeature(feat)
        workspaceVm.coreVm.selection.selectElement(feat, 'feature')
        const wFeat = mount(RpgTraitInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })
        await wFeat.find('input[type="text"]').setValue('Noktowizja')
        expect(feat.getName()).toBe('Noktowizja')
    })
})
