// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Description } from '../../Model/Description'
import { Item } from '../../Model/Item'
import { Tag } from '../../Model/Tag'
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

describe('ItemInspector - tags & metadata', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('mounts ItemInspector cleanly with tagged item', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const item = new Item('it_1', 'Amulet', new Description('Magiczny'), [
            new Tag('tg_1', 'Artefakt', '#eab308'),
        ])
        projectVm.addItem(item)
        workspaceVm.coreVm.selection.selectElement(item, 'item')

        const wrapper = mount(ItemInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.find('input[type="text"]').exists()).toBe(true)
        expect(item.getTags()).toHaveLength(1)
    })
})
