// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Description } from '../../Model/Description'
import { Item } from '../../Model/Item'
import { Tag } from '../../Model/Tag'
import DrawerWorldPanes from '../../Renderer/components/drawer/DrawerWorldPanes.vue'
import {
    resetDrawerViewModel,
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('DrawerWorldPanes - Items & Inventory tab', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetDrawerViewModel()
    })

    it('renders empty message when no items exist', () => {
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setLeftTab('items')

        const wrapper = mount(DrawerWorldPanes, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        expect(wrapper.find('#items-list-container').text()).toContain(
            'Brak przedmiotów w projekcie'
        )
    })

    it('renders items with category and filters by search query', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        workspaceVm.setLeftTab('items')

        const item1 = new Item(
            'item_1',
            'Miecz ze stali',
            new Description('Ostry miecz stalowy'),
            [new Tag('tag_1', 'Rzadki', '#eab308')],
            [],
            { category: 'weapon', inStartingInventory: true }
        )
        const item2 = new Item(
            'item_2',
            'Mikstura leczenia',
            new Description('Przywraca siły'),
            [],
            [],
            { category: 'consumable', inStartingInventory: false }
        )
        projectVm.setItems([item1, item2])

        const wrapper = mount(DrawerWorldPanes, {
            global: {
                config: {
                    compilerOptions: {
                        isCustomElement: tag => tag === 'app-icon',
                    },
                },
            },
        })

        const container = wrapper.find('#items-list-container')
        expect(container.text()).toContain('Miecz ze stali')
        expect(container.text()).toContain('weapon')
        expect(container.text()).toContain('Mikstura leczenia')

        await wrapper.find('#item-search-input').setValue('Miecz')
        expect(container.text()).toContain('Miecz ze stali')
        expect(container.text()).not.toContain('Mikstura leczenia')
    })
})
