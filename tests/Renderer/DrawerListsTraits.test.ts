// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Description } from '../../Model/Description'
import { Feature } from '../../Model/Feature'
import { Parameter } from '../../Model/Parameter'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import DrawerWorldPanes from '../../Renderer/components/drawer/DrawerWorldPanes.vue'
import {
    resetDrawerViewModel,
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('DrawerWorldPanes - Traits & Attributes (4 RPG categories)', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetDrawerViewModel()
    })

    it('renders all 4 trait categories and filters by search query', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setLeftTab('traits')

        projectVm.setStats([new Stat('stat-1', 'Siła', new Description(), '12')])
        projectVm.setParameters([
            new Parameter('param-1', 'Punkty Życia', new Description(), 'direct', 100),
        ])
        projectVm.setSkills([
            new Skill('skill-1', 'Walka mieczem', new Description(), 'direct', '+3'),
        ])
        projectVm.setFeatures([
            new Feature('feat-1', 'Widzenie w ciemności', new Description('Widzi w mroku')),
        ])

        const wrapper = mount(DrawerWorldPanes, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        const container = wrapper.find('#traits-list-container')
        expect(container.text()).toContain('Siła')
        expect(container.text()).toContain('Punkty Życia')
        expect(container.text()).toContain('Walka mieczem')
        expect(container.text()).toContain('Widzenie w ciemności')

        await wrapper.find('#traits-search-input').setValue('Mieczem')
        expect(container.text()).toContain('Walka mieczem')
        expect(container.text()).not.toContain('Siła')
    })
})
