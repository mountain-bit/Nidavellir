// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import TopBar from '../../Renderer/components/layout/TopBar.vue'
import {
    resetProjectViewModel,
    resetQuickSearchViewModel,
    resetValidationModalViewModel,
    resetWorkspaceViewModel,
    useProjectViewModel,
    useQuickSearchViewModel,
    useValidationModalViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('TopBar Vue Component', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetQuickSearchViewModel()
        resetValidationModalViewModel()
    })

    it('renders project name and switches active main view mode', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        projectVm.setProjectName('Kroniki Nidavelliru')

        const wrapper = mount(TopBar, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        expect(wrapper.find('#project-name-display').text()).toBe('Kroniki Nidavelliru')

        const btnGraph = wrapper.find('[data-action="show-graph"]')
        const btnEditor = wrapper.find('[data-action="switch-markdown"]')

        expect(btnGraph.classes()).toContain('active')
        expect(btnEditor.classes()).not.toContain('active')

        await btnEditor.trigger('click')
        expect(workspaceVm.mainViewMode.value).toBe('markdown')
        expect(btnEditor.classes()).toContain('active')
        expect(btnGraph.classes()).not.toContain('active')
    })

    it('toggles left drawer and right sidebar active states', async () => {
        const workspaceVm = useWorkspaceViewModel()
        const wrapper = mount(TopBar, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        const btnLeft = wrapper.find('[data-action="toggle-left-drawer"]')
        const btnRight = wrapper.find('[data-action="toggle-right-sidebar"]')

        expect(btnLeft.classes()).toContain('active')
        await btnLeft.trigger('click')
        expect(workspaceVm.activeLeftTab.value).toBeNull()
        expect(btnLeft.classes()).not.toContain('active')

        await btnRight.trigger('click')
        expect(workspaceVm.isRightSidebarCollapsed.value).toBe(true)
        expect(btnRight.classes()).not.toContain('active')
    })

    it('opens quick search and validation report modal on button click', async () => {
        const quickSearchVm = useQuickSearchViewModel()
        const validationVm = useValidationModalViewModel()

        const wrapper = mount(TopBar, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        await wrapper.find('[data-action="quick-search"]').trigger('click')
        expect(quickSearchVm.isOpen.value).toBe(true)

        await wrapper.find('[data-action="validate-graph"]').trigger('click')
        expect(validationVm.isOpen.value).toBe(true)
        expect(validationVm.hasRun.value).toBe(true)
    })
})
