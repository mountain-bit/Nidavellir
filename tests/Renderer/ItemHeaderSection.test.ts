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

describe('ItemInspector - header section', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('displays item ID badge in header', () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const item = new Item('it_sword_1', 'Miecz Świtu')
        projectVm.addItem(item)
        workspaceVm.coreVm.selection.selectElement(item, 'item')

        const wrapper = mount(ItemInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        expect(wrapper.text()).toContain('Przedmiot')
        expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe(
            'Miecz Świtu'
        )
    })
})
