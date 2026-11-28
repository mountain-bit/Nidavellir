// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Item } from '../../Model/Item'
import ItemInspector from '../../Renderer/components/inspector/item/ItemInspector.vue'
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

describe('ItemInspector - inventory & consumable flags', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('toggles consumable and starting inventory flags on item', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const item = new Item('it_1', 'Mikstura')
        projectVm.addItem(item)
        workspaceVm.coreVm.selection.selectElement(item, 'item')

        const wrapper = mount(ItemInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const checkboxes = wrapper.findAll('input[type="checkbox"]')
        expect(checkboxes).toHaveLength(2)
        await checkboxes[0].setValue(true)
        await checkboxes[1].setValue(true)

        expect(item.isConsumable()).toBe(true)
        expect(item.isInStartingInventory()).toBe(true)
    })
})
