// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import UnsavedChangesModal from '../../Renderer/components/modals/UnsavedChangesModal.vue'
import { resetModalCoordinator, useModalCoordinator } from '../../ViewModel'

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('UnsavedChangesModal Vue Component', () => {
    beforeEach(() => {
        resetModalCoordinator()
    })

    it('resolves save, discard, and cancel decisions', async () => {
        const modalCoordinator = useModalCoordinator()
        const wrapper = mount(UnsavedChangesModal, mountOptions)

        const pSave = modalCoordinator.requestUnsavedConfirmation({
            title: 'Uwaga',
            message: 'Zapisać?',
        })
        await wrapper.vm.$nextTick()
        expect(wrapper.find('#unsaved-changes-modal').classes()).not.toContain('hidden')
        await wrapper.find('#btn-unsaved-save').trigger('click')
        expect(await pSave).toBe('save')

        const pDiscard = modalCoordinator.requestUnsavedConfirmation()
        await wrapper.vm.$nextTick()
        await wrapper.find('#btn-unsaved-dont-save').trigger('click')
        expect(await pDiscard).toBe('dont_save')

        const pCancel = modalCoordinator.requestUnsavedConfirmation()
        await wrapper.vm.$nextTick()
        await wrapper.find('#btn-unsaved-cancel').trigger('click')
        expect(await pCancel).toBe('cancel')
    })
})
