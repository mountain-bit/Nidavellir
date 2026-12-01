// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Paragraph } from '../../Model/Paragraph'
import ExportProjectModal from '../../Renderer/components/modals/ExportProjectModal.vue'
import { compileGamebookHtml } from '../../Services/export/GamebookCompilerService'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
import {
    resetModalCoordinator,
    resetProjectViewModel,
    useModalCoordinator,
    useProjectViewModel,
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

describe('ExportSystem & ExportProjectModal', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('compiles project paragraphs into gamebook HTML', () => {
        const projectVm = useProjectViewModel()
        projectVm.setProjectName('Kronika')
        const p1 = new Paragraph('p1', 'Początek')
        p1.setNumber(1)
        p1.getContent().setFilePath('Paragraphs/p1/Description_Paragraph_Poczatek.md')
        const p2 = new Paragraph('p2', 'Koniec')
        p2.setNumber(2)
        p1.addChoice(new Choice('c1', 'Idź dalej', p1.getId(), p2.getId()))
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)

        const compiled = compileGamebookHtml(projectVm.project.value, {
            'Paragraphs/p1/Description_Paragraph_Poczatek.md': 'Witaj w grze.',
        })
        expect(compiled.title).toBe('Kronika')
        expect(compiled.paragraphCount).toBe(2)
        expect(compiled.html).toContain('Witaj w grze.')
        expect(compiled.html).toContain('Idź dalej')
    })

    it('mounts ExportProjectModal when opened', () => {
        const modalCoordinator = useModalCoordinator()
        modalCoordinator.openExportModal()

        const wrapper = mount(ExportProjectModal, mountOptions)
        expect(wrapper.find('#export-modal').exists()).toBe(true)
        expect(wrapper.text()).toContain(t('export.modal_title'))
    })
})
