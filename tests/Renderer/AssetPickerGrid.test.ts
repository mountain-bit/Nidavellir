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

describe('AssetPickerModal - grid filtering', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('filters displayed assets by search input', async () => {
        const listImages = vi.fn().mockResolvedValue({
            success: true,
            assets: [
                { relativePath: 'a.png', fileName: 'sword.png', assetUrl: 'asset://sword.png' },
                { relativePath: 'b.png', fileName: 'shield.png', assetUrl: 'asset://shield.png' },
            ],
        })
        Object.assign(window, { electronAPI: { listImages } })

        const modalCoordinator = useModalCoordinator()
        const wrapper = mount(AssetPickerModal, mountOptions)
        void modalCoordinator.requestAssetPick()
        await new Promise(r => setTimeout(r, 10))
        await wrapper.vm.$nextTick()

        await wrapper.find('input[type="text"]').setValue('sword')
        expect(wrapper.text()).toContain('sword.png')
        expect(wrapper.text()).not.toContain('shield.png')
        modalCoordinator.resolveAssetPick(null)
    })
})
