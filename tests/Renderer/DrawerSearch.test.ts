// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Item } from '../../Model/Item'
import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import { Scene } from '../../Model/Scene'
import DrawerSystemPanes from '../../Renderer/components/drawer/DrawerSystemPanes.vue'
import {
    resetDrawerViewModel,
    resetProjectViewModel,
    resetQuickSearchViewModel,
    resetWorkspaceViewModel,
    useDrawerViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('DrawerSystemPanes & useDrawerViewModel Search', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetDrawerViewModel()
        resetQuickSearchViewModel()
    })

    it('filters global drawer search results by query and category', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setLeftTab('search')

        projectVm.addParagraph(new Paragraph('p1', 'Brama do lasu'))
        projectVm.addScene(new Scene('s1', 'Akt 1: Wyprawa'))
        projectVm.addCharacter(new NPC('c1', 'Geralt z Rivii'))
        projectVm.addLocation(new Location('loc1', 'Kaer Morhen'))
        projectVm.addItem(new Item('it1', 'Srebrny Miecz'))

        const wrapper = mount(DrawerSystemPanes, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        const resultsEl = wrapper.find('#drawer-search-results')
        expect(resultsEl.text()).toContain('Brama do lasu')
        expect(resultsEl.text()).toContain('Srebrny Miecz')

        await wrapper.find('#drawer-search-input').setValue('Miecz')
        expect(resultsEl.text()).toContain('Srebrny Miecz')
        expect(resultsEl.text()).not.toContain('Kaer Morhen')
    })

    it('filters section lists reactively via useDrawerViewModel', () => {
        const projectVm = useProjectViewModel()
        const drawerVm = useDrawerViewModel()

        projectVm.addParagraph(new Paragraph('p1', 'Brama do lasu'))
        projectVm.addParagraph(new Paragraph('p2', 'Jaskinia trolla'))

        drawerVm.paragraphSearch.value = 'trolla'
        expect(drawerVm.filteredParagraphs.value).toHaveLength(1)
        expect(drawerVm.filteredParagraphs.value[0].getId()).toBe('p2')
    })
})
