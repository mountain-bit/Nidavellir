// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Item } from '../../Model/Item'
import { Paragraph } from '../../Model/Paragraph'
import ItemInspector from '../../Renderer/components/inspector/item/ItemInspector.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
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

describe('ItemInspector - markdown description trigger', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('opens markdown editor when clicking edit description button', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const item = new Item('it_1', 'Klucz')
        const p = new Paragraph('p_1', 'Drzwi')
        p.addItemAction({ id: 'ia_1', itemId: 'it_1', action: 'require', quantity: 1 })
        projectVm.addItem(item)
        projectVm.addParagraph(p)
        workspaceVm.coreVm.selection.selectElement(item, 'item')

        const wrapper = mount(ItemInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const mdBtn = wrapper
            .findAll('button')
            .find(b => b.text().includes(t('details.open_description_markdown')))
        expect(mdBtn).toBeDefined()
        await mdBtn!.trigger('click')
        expect(workspaceVm.mainViewMode.value).toBe('markdown')
    })
})
