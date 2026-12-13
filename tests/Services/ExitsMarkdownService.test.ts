// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Combat } from '../../Model/Combat'
import { TextCondition } from '../../Model/Condition'
import { Paragraph } from '../../Model/Paragraph'
import { MarkdownEditor } from '../../Modules/Editor'
import { compileGamebook, markdownToHtml } from '../../Services/export/GamebookCompilerService'
import { ExitsMarkdownService } from '../../Services/markdown/ExitsMarkdownService'
import { formatPlaytestMarkdown } from '../../Services/playtest/playtestMarkdown'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'

describe('ExitsMarkdownService, ExitsBlock & Export Pipeline', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
    })

    it('generates markdown for regular choices, metadata, and dice check branches while skipping combat outcomes when combat is active', () => {
        const p1 = new Paragraph('p_1', 'Korytarz')
        const p2 = new Paragraph('p_2', 'Komnata')
        p2.setRandomizedNumber(12)
        const p3 = new Paragraph('p_3', 'Pułapka')
        p3.setRandomizedNumber(15)
        const p4 = new Paragraph('p_4', 'Wygrana')
        p4.setRandomizedNumber(20)

        const c1 = new Choice(
            'ch_1',
            'Otwórz drzwi',
            'p_1',
            'p_2',
            new TextCondition('cond_1', 'posiadasz Klucz', 'posiadasz Klucz')
        )
        c1.setCosts([{ id: 'cost_1', type: 'stat', name: 'Wytrzymałość', value: 1 }])
        c1.setRewards([{ id: 'rew_1', type: 'item', name: 'Moneta', value: 2 }])

        const c2 = new Choice('ch_2', 'Przeskocz przepaść', 'p_1', 'p_2')
        c2.setDiceCheck({
            dice: '2k6',
            stat: 'Zręczność',
            formulaMode: 'stat_plus_dice',
            branches: [
                { id: 'b1', min: 2, max: 6, targetParagraphId: 'p_3', description: 'Upadek' },
                { id: 'b2', min: 7, max: 12, targetParagraphId: 'p_2', description: 'Sukces' },
            ],
        })

        const cCombat = new Choice(
            'ch_cmb',
            'Zwycięstwo',
            'p_1',
            'p_4',
            null,
            undefined,
            [],
            [],
            null,
            true
        )

        p1.addChoice(c1)
        p1.addChoice(c2)
        p1.addChoice(cCombat)
        p1.setCombat(new Combat('cmb_1', 'Strażnik'))
        p1.setHasCombat(true)

        const md = ExitsMarkdownService.generateMarkdown(p1, {
            projectParagraphs: [p1, p2, p3, p4],
        })

        expect(md).toContain(ExitsMarkdownService.EXITS_START_TAG)
        expect(md).toContain(ExitsMarkdownService.EXITS_END_TAG)
        expect(md).toContain('**Otwórz drzwi**')
        expect(md).toContain('*(Warunek: posiadasz Klucz)*')
        expect(md).toContain('*(Koszt: -1 Wytrzymałość)*')
        expect(md).toContain('*(Zysk: +2 Moneta)*')
        expect(md).toContain('[§ 12 Komnata](entity://paragraph/p_2)')
        expect(md).toContain('**Przeskocz przepaść**')
        expect(md).toContain('*(Rzut: Zręczność + 2k6)*')
        expect(md).toContain('Wynik 2–6 (Upadek) → [§ 15 Pułapka](entity://paragraph/p_3)')
        expect(md).toContain('Wynik 7–12 (Sukces) → [§ 12 Komnata](entity://paragraph/p_2)')
        // Combat outcome is skipped when combat is enabled
        expect(md).not.toContain('Zwycięstwo')
    })

    it('inserts, replaces in-place without duplication, and removes exits block cleanly', () => {
        const initial = '# Start\n\nStoisz na rozstaju dróg.\n\nDalszy tekst.\n'
        const block1 =
            '<!-- EXITS_START -->\n\n### Przeskoki\n\n- **Idź w lewo** → [§ 2 Las](entity://paragraph/p_2)\n\n<!-- EXITS_END -->'
        const block2 =
            '<!-- EXITS_START -->\n\n### Przeskoki\n\n- **Idź w prawo** → [§ 3 Góry](entity://paragraph/p_3)\n\n<!-- EXITS_END -->'

        const inserted = ExitsMarkdownService.updateContentWithExits(initial, block1, true)
        expect(ExitsMarkdownService.hasExitsBlock(inserted)).toBe(true)
        expect(inserted).toContain('Stoisz na rozstaju dróg.')
        expect(inserted).toContain('Idź w lewo')

        const replaced = ExitsMarkdownService.updateContentWithExits(inserted, block2, true)
        expect(replaced).toContain('Idź w prawo')
        expect(replaced).not.toContain('Idź w lewo')
        expect(replaced.match(/<!-- EXITS_START -->/g)?.length).toBe(1)

        const removed = ExitsMarkdownService.updateContentWithExits(replaced, '', false)
        expect(ExitsMarkdownService.hasExitsBlock(removed)).toBe(false)
        expect(removed).toContain('Stoisz na rozstaju dróg.')
        expect(removed).not.toContain('Idź w prawo')
    })

    it('renders non-editable ExitsBlock card in MarkdownEditor and preserves markdown on roundtrip', () => {
        const container = document.createElement('div')
        document.body.appendChild(container)

        const editor = new MarkdownEditor({
            element: container,
            initialContent: '',
            getProjectEntities: () => [],
        })

        const input = [
            '# Komnata',
            '',
            'Przed tobą dwoje drzwi.',
            '',
            '<!-- EXITS_START -->',
            '',
            '---',
            '',
            '### Przeskoki',
            '',
            '- **Lewe drzwi** *(Warunek: Klucz)* → [§ 4 Skarbiec](entity://paragraph/p_4)',
            '- **Prawe drzwi** → [§ 5 Loch](entity://paragraph/p_5)',
            '',
            '<!-- EXITS_END -->',
        ].join('\n')

        editor.setMarkdown(input)
        const card = container.querySelector('.exits-block-card')
        expect(card).not.toBeNull()
        expect(card?.getAttribute('contenteditable')).toBe('false')
        expect(card?.textContent).toContain('Lewe drzwi')
        expect(card?.textContent).toContain('Warunek: Klucz')
        expect(card?.textContent).toContain('§ 4 Skarbiec')

        const output = editor.getMarkdown()
        expect(output).toContain('<!-- EXITS_START -->')
        expect(output).toContain('<!-- EXITS_END -->')
        expect(output).toContain('**Lewe drzwi**')
        expect(output).toContain('[§ 4 Skarbiec](entity://paragraph/p_4)')

        editor.destroy()
        document.body.removeChild(container)
    })

    it('exports exits block with resolved paragraph numbers without duplicating remaining choices and strips it in playtest', () => {
        const p1 = new Paragraph('p_start', 'Początek')
        p1.setIsStart(true)
        p1.getContent().setFilePath('Paragraphs/p_start/start.md')

        const p2 = new Paragraph('p_forest', 'Las')
        p2.getContent().setFilePath('Paragraphs/p_forest/forest.md')

        const ch = new Choice('ch_go', 'Wejdź do lasu', 'p_start', 'p_forest')
        p1.addChoice(ch)

        const exitsMd = ExitsMarkdownService.generateMarkdown(p1, {
            projectParagraphs: [p1, p2],
        })
        const startContent = ExitsMarkdownService.updateContentWithExits(
            'Stoisz przed wejściem.\n',
            exitsMd,
            true
        )

        const compiled = compileGamebook(
            {
                name: 'Test Book',
                paragraphs: [p1, p2],
                files: {
                    'Paragraphs/p_start/start.md': startContent,
                    'Paragraphs/p_forest/forest.md': 'Ciemny las.',
                },
            },
            { shuffleParagraphs: false }
        )

        const compiledStart = compiled.paragraphs.find(p => p.id === 'p_start')
        expect(compiledStart).toBeDefined()
        // Choice was already rendered inside EXITS_START block, so it must NOT be duplicated in remaining choices
        expect(compiledStart!.choices).toHaveLength(0)

        const html = markdownToHtml(compiledStart!.text, compiled.paragraphMap)
        expect(html).toContain('gamebook-exits-block')
        expect(html).toContain('Wejdź do lasu')
        expect(html).toContain('Przejdź do § 2')

        // Playtest strips the exits block because choices are rendered as interactive buttons
        const playtestHtml = formatPlaytestMarkdown(startContent)
        expect(playtestHtml).toContain('Stoisz przed wejściem.')
        expect(playtestHtml).not.toContain('Wejdź do lasu')
    })
})
