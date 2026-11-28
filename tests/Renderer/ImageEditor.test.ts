// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { buildCssFilter, DEFAULT_ADJUSTMENTS } from '../../Modules/ImageEditor'
import ImageEditorModal from '../../Renderer/components/assets/ImageEditorModal.vue'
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

describe('ImageEditorModal & ImageProcessor', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('mounts ImageEditorModal when opened and builds filter strings', () => {
        expect(buildCssFilter({ ...DEFAULT_ADJUSTMENTS, brightness: 120 })).toContain(
            'brightness(120%)'
        )

        const modalCoordinator = useModalCoordinator()
        modalCoordinator.openImageEditor({ src: 'data:image/png;base64,AAAA' })

        const wrapper = mount(ImageEditorModal, mountOptions)
        expect(wrapper.find('#image-editor-modal').exists()).toBe(true)
    })
})
