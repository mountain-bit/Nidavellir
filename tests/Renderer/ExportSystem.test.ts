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

    it('resolves inline marked choices with target paragraph number and omits duplicate auto-generated choice entries', () => {
        const projectVm = useProjectViewModel()
        projectVm.setProjectName('Kronika')

        const p1 = new Paragraph('p1', 'Początek')
        p1.setNumber(1)
        p1.getContent().setFilePath('Paragraphs/p1/Description_Paragraph_Poczatek.md')

        const p2 = new Paragraph('p2', 'Korytarz')
        p2.setNumber(2)

        const p3 = new Paragraph('p3', 'Powrót')
        p3.setNumber(3)

        p1.addChoice(new Choice('c1', 'Otwórz drzwi', p1.getId(), p2.getId()))
        p1.addChoice(new Choice('c2', 'Zawróć na dziedziniec', p1.getId(), p3.getId()))

        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.addParagraph(p3)

        const compiled = compileGamebookHtml(projectVm.project.value, {
            'Paragraphs/p1/Description_Paragraph_Poczatek.md':
                'Stoisz przed bramą. Jeśli chcesz wejść, [otwórz ciężkie drzwi](entity://choice/c1).',
        })

        const compiledP1 = compiled.bookData.paragraphs.find(p => p.id === 'p1')!
        const p2Num = compiled.bookData.paragraphMap['p2']

        // Marked choice c1 is excluded from auto-generated choices; unmarked c2 stays
        expect(compiledP1.choices.map(c => c.id)).toEqual(['c2'])

        // HTML body renders inline jump with target paragraph number
        expect(compiled.html).toContain(`otwórz ciężkie drzwi (→ § ${p2Num})`)
        // Unmarked choice c2 is still rendered normally
        expect(compiled.html).toContain('Zawróć na dziedziniec')
        // Duplicate choice label from c1 is not rendered in the choices block
        expect(compiled.html).not.toContain('Otwórz drzwi')
    })

    it('uses final shuffled paragraph number for inline marked choices when antiSpoiler is enabled', () => {
        const projectVm = useProjectViewModel()
        projectVm.setProjectName('Kronika')

        const p1 = new Paragraph('p1', 'Start')
        p1.setIsStart(true)
        p1.getContent().setFilePath('Paragraphs/p1.md')
        const p2 = new Paragraph('p2', 'Komnata')
        const p3 = new Paragraph('p3', 'Wieża')
        const p4 = new Paragraph('p4', 'Loch')

        p1.addChoice(new Choice('c_komnata', 'Wejdź do komnaty', p1.getId(), p2.getId()))
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.addParagraph(p3)
        projectVm.addParagraph(p4)

        const compiled = compileGamebookHtml(
            projectVm.project.value,
            {
                'Paragraphs/p1.md': 'Możesz [wejść do komnaty](entity://choice/c_komnata).',
            },
            { antiSpoiler: true }
        )

        const p2FinalNum = compiled.bookData.paragraphMap['p2']
        expect(p2FinalNum).toBeGreaterThanOrEqual(2)
        expect(compiled.html).toContain(`wejść do komnaty (→ § ${p2FinalNum})`)
        expect(compiled.bookData.paragraphs.find(p => p.id === 'p1')?.choices).toEqual([])
    })

    it('renders only target paragraph number for inline marked choices when inlineChoiceFormat is number_only', () => {
        const projectVm = useProjectViewModel()
        projectVm.setProjectName('Kronika')

        const p1 = new Paragraph('p1', 'Start')
        p1.setNumber(1)
        p1.getContent().setFilePath('Paragraphs/p1.md')
        const p2 = new Paragraph('p2', 'Korytarz')
        p2.setNumber(2)

        p1.addChoice(new Choice('c1', 'Otwórz drzwi', p1.getId(), p2.getId()))
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)

        const compiled = compileGamebookHtml(
            projectVm.project.value,
            {
                'Paragraphs/p1.md':
                    'Jeśli chcesz wejść, przejdź do [otwórz ciężkie drzwi](entity://choice/c1).',
            },
            { inlineChoiceFormat: 'number_only' }
        )

        expect(compiled.html).toContain(
            'przejdź do <span class="gamebook-entity gamebook-entity-paragraph">§ 2</span>.'
        )
        expect(compiled.html).not.toContain('otwórz ciężkie drzwi')
        expect(compiled.html).not.toContain('Otwórz drzwi')
        expect(compiled.bookData.paragraphs.find(p => p.id === 'p1')?.choices).toEqual([])
    })

    it('resolves individual dice-check branch targets inline and omits duplicate dice choice when all branches are marked', () => {
        const projectVm = useProjectViewModel()
        projectVm.setProjectName('Kronika')

        const p1 = new Paragraph('p1', 'Krawędź')
        p1.setNumber(1)
        p1.getContent().setFilePath('Paragraphs/p1.md')
        const p2 = new Paragraph('p2', 'Druga strona')
        p2.setNumber(2)
        const p3 = new Paragraph('p3', 'Dno przepaści')
        p3.setNumber(3)

        const diceChoice = new Choice(
            'c_skok',
            'Przeskocz przepaść',
            p1.getId(),
            '',
            null,
            undefined,
            [],
            [],
            {
                dice: '2k6',
                stat: 'Zręczność',
                branches: [
                    {
                        id: 'b_ok',
                        mode: 'comparison',
                        min: 10,
                        max: 12,
                        operator: '>=',
                        threshold: 10,
                        targetParagraphId: 'p2',
                        description: 'Sukces',
                    },
                    {
                        id: 'b_fail',
                        mode: 'comparison',
                        min: 2,
                        max: 9,
                        operator: '<',
                        threshold: 10,
                        targetParagraphId: 'p3',
                        description: 'Porażka',
                    },
                ],
            }
        )
        p1.addChoice(diceChoice)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.addParagraph(p3)

        // Both branches marked inline -> both resolve to their exact target numbers, no duplicate choice block
        const compiledAll = compileGamebookHtml(projectVm.project.value, {
            'Paragraphs/p1.md':
                'Rzuć 2k6 + Zręczność. Przy 10+ [przeskakujesz na drugą stronę](entity://choice/c_skok:b_ok), w przeciwnym razie [spadasz w przepaść](entity://choice/c_skok:b_fail).',
        })
        expect(compiledAll.html).toContain('przeskakujesz na drugą stronę (→ § 2)')
        expect(compiledAll.html).toContain('spadasz w przepaść (→ § 3)')
        expect(compiledAll.bookData.paragraphs.find(p => p.id === 'p1')?.choices).toEqual([])

        // Only 1 branch marked inline -> only the unmarked branch stays in auto-generated choices
        const compiledPartial = compileGamebookHtml(projectVm.project.value, {
            'Paragraphs/p1.md':
                'Jeśli zdasz test, [przeskakujesz na drugą stronę](entity://choice/c_skok:b_ok).',
        })
        const remaining =
            compiledPartial.bookData.paragraphs.find(p => p.id === 'p1')?.choices || []
        expect(remaining).toHaveLength(1)
        expect(remaining[0].diceCheck?.branches).toHaveLength(1)
        expect(remaining[0].diceCheck?.branches[0].targetParagraphId).toBe('p3')
    })

    it('mounts ExportProjectModal when opened', () => {
        const modalCoordinator = useModalCoordinator()
        modalCoordinator.openExportModal()

        const wrapper = mount(ExportProjectModal, mountOptions)
        expect(wrapper.find('#export-modal').exists()).toBe(true)
        expect(wrapper.text()).toContain(t('export.modal_title'))
    })
})
