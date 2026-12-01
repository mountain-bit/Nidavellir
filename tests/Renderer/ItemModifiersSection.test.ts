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

describe('ItemInspector - modifiers section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('adds and removes stat modifiers on item', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const item = new Item('it_1', 'Pierścień Siły')
        projectVm.addItem(item)
        workspaceVm.coreVm.selection.selectElement(item, 'item')

        const wrapper = mount(ItemInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const modInput = wrapper.findAll('input[type="text"]')[1]
        if (modInput) {
            await modInput.setValue('Siła')
            const addBtn = wrapper.findAll('button').find(b => b.text().trim() === '+')
            await addBtn!.trigger('click')
            expect(item.getModifiers().length).toBe(1)

            const removeBtn = wrapper.findAll('button').find(b => b.text().trim() === '×')
            await removeBtn!.trigger('click')
            expect(item.getModifiers()).toHaveLength(0)
        }
    })
})
