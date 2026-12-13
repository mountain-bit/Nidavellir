// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Paragraph } from '../../Model/Paragraph'
import ParagraphExitsSection from '../../Renderer/components/inspector/paragraph/ParagraphExitsSection.vue'
import { ExitsMarkdownService } from '../../Services/markdown/ExitsMarkdownService'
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

describe('ParagraphExitsSection - optional exits markdown block', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('is opt-in: does not modify .md until author clicks the toggle button, then auto-syncs and cleanly removes on second click', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p_1', 'Rozdroże')
        const p2 = new Paragraph('p_2', 'Wioska')
        p2.setRandomizedNumber(2)
        const p3 = new Paragraph('p_3', 'Zamek')
        p3.setRandomizedNumber(3)

        const mdPath = 'Paragraphs/p_1/Description_paragraph_Rozdroze.md'
        p1.getContent().setFilePath(mdPath)
        workspaceVm.setFileContent(mdPath, '# Rozdroże\n\nPrzed tobą rozchodzą się dwie ścieżki.\n')

        p1.addChoice(new Choice('ch_1', 'Idź do wioski', 'p_1', 'p_2'))
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.addParagraph(p3)

        const wrapper = mount(ParagraphExitsSection, {
            ...mountOptions,
            props: { entity: p1 },
        })

        // Before author clicks the button, .md must NOT have EXITS_START
        expect(ExitsMarkdownService.hasExitsBlock(workspaceVm.getFileContent(mdPath))).toBe(false)

        const toggleBtn = wrapper.find('#btn-toggle-exits-markdown-block')
        expect(toggleBtn.exists()).toBe(true)

        // Click to insert exits block into .md
        await toggleBtn.trigger('click')
        const mdAfterAdd = workspaceVm.getFileContent(mdPath) || ''
        expect(mdAfterAdd).toContain('Przed tobą rozchodzą się dwie ścieżki.')
        expect(mdAfterAdd).toContain(ExitsMarkdownService.EXITS_START_TAG)
        expect(mdAfterAdd).toContain('**Idź do wioski**')
        expect(mdAfterAdd).toContain('[§ 2 Wioska](entity://paragraph/p_2)')
        expect(mdAfterAdd).toContain(ExitsMarkdownService.EXITS_END_TAG)

        // Deleting an exit while the block is active auto-updates the .md block
        const deleteBtn = wrapper.find('.btn-delete-exit')
        expect(deleteBtn.exists()).toBe(true)
        await deleteBtn.trigger('click')

        const mdAfterDelete = workspaceVm.getFileContent(mdPath) || ''
        expect(mdAfterDelete).toContain(ExitsMarkdownService.EXITS_START_TAG)
        expect(mdAfterDelete).not.toContain('Idź do wioski')

        // Click again to remove exits block from .md
        await toggleBtn.trigger('click')
        const mdAfterRemove = workspaceVm.getFileContent(mdPath) || ''
        expect(mdAfterRemove).toContain('Przed tobą rozchodzą się dwie ścieżki.')
        expect(mdAfterRemove).not.toContain(ExitsMarkdownService.EXITS_START_TAG)
        expect(mdAfterRemove).not.toContain(ExitsMarkdownService.EXITS_END_TAG)
    })
})
