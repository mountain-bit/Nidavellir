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

describe('AssetManagerModal - rename and delete actions', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('renames and deletes a selected asset via electronAPI', async () => {
        const renameAsset = vi.fn().mockResolvedValue({ success: true })
        const deleteAsset = vi.fn().mockResolvedValue({ success: true })
        const listImages = vi.fn().mockResolvedValue({
            success: true,
            assets: [
                {
                    relativePath: 'assets/hero.png',
                    fileName: 'hero.png',
                    assetUrl: 'asset://hero.png',
                    size: 1024,
                },
            ],
        })
        Object.assign(window, {
            electronAPI: { listImages, renameAsset, deleteAsset },
        })

        const modalCoordinator = useModalCoordinator()
        const wrapper = mount(AssetManagerModal, mountOptions)
        modalCoordinator.openAssetManager()
        await new Promise(r => setTimeout(r, 10))
        await wrapper.vm.$nextTick()

        const card = wrapper.findAll('button').find(b => b.text().includes('hero.png'))
        expect(card).toBeDefined()
        await card!.trigger('click')

        const renameBtn = wrapper.find('#btn-asset-action-rename')
        await renameBtn.trigger('click')
        const input = wrapper.find('#asset-rename-input')
        await input.setValue('knight.png')
        const saveBtn = wrapper.find('#btn-confirm-asset-rename')
        await saveBtn.trigger('click')
        expect(renameAsset).toHaveBeenCalled()

        const deleteBtn = wrapper.find('#btn-asset-action-delete')
        await deleteBtn.trigger('click')
        expect(wrapper.find('#asset-delete-dialog').exists()).toBe(true)
        const confirmDeleteBtn = wrapper.find('#btn-confirm-asset-delete')
        await confirmDeleteBtn.trigger('click')
        expect(deleteAsset).toHaveBeenCalled()
    })
})
