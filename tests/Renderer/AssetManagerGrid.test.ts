// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AssetManagerModal from '../../Renderer/components/assets/AssetManagerModal.vue'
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

describe('AssetManagerModal - grid and search', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('renders loaded assets and filters by filename', async () => {
        const listImages = vi.fn().mockResolvedValue({
            success: true,
            assets: [
                {
                    relativePath: 'a.png',
                    fileName: 'forest.png',
                    assetUrl: 'asset://forest.png',
                    size: 500,
                },
                {
                    relativePath: 'b.png',
                    fileName: 'castle.png',
                    assetUrl: 'asset://castle.png',
                    size: 800,
                },
            ],
        })
        Object.assign(window, { electronAPI: { listImages } })

        const modalCoordinator = useModalCoordinator()
        const wrapper = mount(AssetManagerModal, mountOptions)
        modalCoordinator.openAssetManager()
        await new Promise(r => setTimeout(r, 10))
        await wrapper.vm.$nextTick()

        expect(wrapper.text()).toContain('forest.png')
        expect(wrapper.text()).toContain('castle.png')

        await wrapper.find('input[type="text"]').setValue('cast')
        expect(wrapper.text()).toContain('castle.png')
        expect(wrapper.text()).not.toContain('forest.png')
    })
})
