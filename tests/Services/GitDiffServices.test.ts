import { describe, expect, it } from 'vitest'

import { computeEntitySemanticDiff } from '../../Services/git/EntitySemanticDiffService'
import {
    buildContextualDiffHunks,
    computeInlineWordDiff,
    computeLineDiff,
} from '../../Services/git/TextDiffService'

describe('TextDiffService & EntitySemanticDiffService', () => {
    it('oblicza diff liniowy oraz tokeny słowne dla zmodyfikowanych zdań Markdown', () => {
        const oldMd = '# Karczma\n\nWchodzisz do ciemnej izby.\nBarman milczy.'
        const newMd = '# Karczma\n\nWchodzisz do jasnej, gwarnej izby.\nBarman milczy.'

        const lines = computeLineDiff(oldMd, newMd, true)
        const removed = lines.filter(l => l.type === 'remove')
        const added = lines.filter(l => l.type === 'add')

        expect(removed).toHaveLength(1)
        expect(added).toHaveLength(1)
        expect(
            removed[0].tokens?.some(t => t.type === 'remove' && t.text.includes('ciemnej'))
        ).toBe(true)
        expect(added[0].tokens?.some(t => t.type === 'add' && t.text.includes('jasnej'))).toBe(true)
    })

    it('zwija długie niezmienione fragmenty tekstu do kontekstowych bloków', () => {
        const baseLines = Array.from({ length: 30 }, (_, i) => `Linia nr ${i + 1}`)
        const nextLines = [...baseLines]
        nextLines[15] = 'Zmieniona linia nr 16!'

        const diff = computeLineDiff(baseLines.join('\n'), nextLines.join('\n'))
        const hunks = buildContextualDiffHunks(diff, 2)

        expect(hunks.some(h => h.isCollapsedContext && h.hiddenLineCount > 5)).toBe(true)
        expect(
            hunks.some(
                h =>
                    !h.isCollapsedContext &&
                    h.lines.some(l => l.type === 'add' && l.text === 'Zmieniona linia nr 16!')
            )
        ).toBe(true)
    })

    it('computeInlineWordDiff wyodrębnia wspólny prefiks i zmienione słowa', () => {
        const { oldTokens, newTokens } = computeInlineWordDiff(
            'Bohater traci 5 punktów życia',
            'Bohater zyskuje 10 punktów życia'
        )
        expect(oldTokens.some(t => t.type === 'remove')).toBe(true)
        expect(newTokens.some(t => t.type === 'add')).toBe(true)
        expect(newTokens.some(t => t.type === 'equal' && t.text.includes('punktów'))).toBe(true)
    })

    it('tłumaczy różnice JSON paragrafu i NPC na czytelne zmiany autorskie', () => {
        const oldPara = JSON.stringify({
            id: 'p_1',
            title: 'Stara Karczma',
            number: 1,
            hasCombat: false,
            choices: [{ id: 'c_1', name: 'Wyjdź', toParagraphId: 'p_2' }],
            position: { x: 10, y: 20 },
        })
        const newPara = JSON.stringify({
            id: 'p_1',
            title: 'Karczma pod Gryfem',
            number: 1,
            hasCombat: true,
            choices: [
                { id: 'c_1', name: 'Wyjdź', toParagraphId: 'p_2' },
                { id: 'c_2', name: 'Zamów miód', toParagraphId: 'p_3' },
            ],
            position: { x: 150, y: 200 },
        })

        const paraChanges = computeEntitySemanticDiff(oldPara, newPara, 'paragraphs')
        expect(paraChanges.find(c => c.id === 'title')).toMatchObject({
            kind: 'changed',
            oldValue: 'Stara Karczma',
            newValue: 'Karczma pod Gryfem',
        })
        expect(paraChanges.find(c => c.id === 'choice:add:c_2')).toMatchObject({
            kind: 'added',
            newValue: 'Zamów miód → p_3',
        })
        expect(paraChanges.find(c => c.id === 'combat')?.kind).toBe('added')
        expect(paraChanges.find(c => c.id === 'position')?.kind).toBe('changed')

        const oldNpc = JSON.stringify({
            id: 'npc_1',
            name: 'Mag',
            stats: [{ id: 's_1', name: 'Moc', value: 10 }],
        })
        const newNpc = JSON.stringify({
            id: 'npc_1',
            name: 'Arcymag',
            stats: [{ id: 's_1', name: 'Moc', value: 18 }],
        })
        const npcChanges = computeEntitySemanticDiff(oldNpc, newNpc, 'npc')
        expect(npcChanges.find(c => c.id === 'title')?.newValue).toBe('Arcymag')
        expect(npcChanges.find(c => c.id === 'stat:chg:s_1')).toMatchObject({
            oldValue: 'Moc: 10',
            newValue: 'Moc: 18',
        })
    })
})
