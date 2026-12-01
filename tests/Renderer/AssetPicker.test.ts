// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AssetPickerModal from '../../Renderer/components/assets/AssetPickerModal.vue'
import { resetModalCoordinator, resetProjectViewModel, useModalCoordinator } from '../../ViewModel'

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('AssetPickerModal - picking flow', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('resolves requestAssetPick promise when user clicks an asset', async () => {
        const listImages = vi.fn().mockResolvedValue({
            success: true,
            assets: [
                { relativePath: 'img/map.png', fileName: 'map.png', assetUrl: 'asset://map.png' },
            ],
        })
        Object.assign(window, { electronAPI: { listImages } })

        const modalCoordinator = useModalCoordinator()
        const wrapper = mount(AssetPickerModal, mountOptions)

        const pickPromise = modalCoordinator.requestAssetPick({ title: 'Wybierz mapę' })
        await new Promise(r => setTimeout(r, 10))
        await wrapper.vm.$nextTick()

        const itemBtn = wrapper.findAll('button').find(b => b.text().includes('map.png'))
        expect(itemBtn).toBeDefined()
        await itemBtn!.trigger('click')

        const result = await pickPromise
        expect(result).toEqual({
            relativePath: 'img/map.png',
            fileName: 'map.png',
            assetUrl: 'asset://map.png',
        })
    })
})
