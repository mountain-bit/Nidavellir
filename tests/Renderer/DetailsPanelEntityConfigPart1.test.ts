// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Location } from '../../Model/Location'
import { Scene } from '../../Model/Scene'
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

describe('EntityConfigInspector - scene and location', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('edits scene name and summary', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const scene = new Scene('sc_1', 'Akt I')
        projectVm.addScene(scene)
        workspaceVm.coreVm.selection.selectElement(scene, 'scene')

        const wrapper = mount(EntityConfigInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const nameInput = wrapper.find('input[type="text"]')
        await nameInput.setValue('Akt II')
        expect(scene.getName()).toBe('Akt II')
    })

    it('edits location name and summary', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const loc = new Location('loc_1', 'Port')
        projectVm.addLocation(loc)
        workspaceVm.coreVm.selection.selectElement(loc, 'location')

        const wrapper = mount(EntityConfigInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const nameInput = wrapper.find('input[type="text"]')
        await nameInput.setValue('Stary Port')
        expect(loc.getName()).toBe('Stary Port')
    })
})
