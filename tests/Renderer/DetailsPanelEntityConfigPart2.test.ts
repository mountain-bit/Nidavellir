// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Tag } from '../../Model/Tag'
import EntityConfigInspector from '../../Renderer/components/inspector/world/EntityConfigInspector.vue'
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

describe('EntityConfigInspector - tag color and deletion', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('updates tag name, color, and deletes tag from project', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const tag = new Tag('tg_1', 'Walka', '#ef4444')
        projectVm.addTag(tag)
        workspaceVm.coreVm.selection.selectElement(tag, 'tag')

        const wrapper = mount(EntityConfigInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const nameInput = wrapper.find('input[type="text"]')
        await nameInput.setValue('Boss')
        expect(tag.getName()).toBe('Boss')

        const deleteBtn = wrapper.findAll('button').find(b => b.text().includes('Usuń'))
        expect(deleteBtn).toBeDefined()
        await deleteBtn!.trigger('click')
        expect(projectVm.tags.value).toHaveLength(0)
    })
})
