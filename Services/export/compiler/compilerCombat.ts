/**
 * Compiler Combat - Parses combat markdown and renders publication-ready combat boxes.
 */

import {
    escapeHtml,
    formatInlineMarkdown,
    type ParagraphNumberLookup,
    stripEmojis,
} from './compilerMarkdown'

export interface IParsedCombatOutcome {
    name: string
    targetNumber: number | null
    targetText: string
}

export interface IParsedCombatBlock {
    title: string
    headers: string[]
    rows: string[][]
    outcomes: IParsedCombatOutcome[]
    hasOpponents: boolean
    raw: string
}

function lookupParagraphNumber(
    paragraphMap: ParagraphNumberLookup,
    targetId: string
): number | null {
    if (paragraphMap instanceof Map) {
        const val = paragraphMap.get(targetId)
        return typeof val === 'number' ? val : null
    }
    const val = paragraphMap[targetId]
    return typeof val === 'number' ? val : null
}

/**
 * Parses raw combat markdown block into structured fields (opponents, headers, outcomes).
 */
export function parseCombatBlock(
    combatText: string,
    paragraphMap: ParagraphNumberLookup = {}
): IParsedCombatBlock {
    const raw = stripEmojis(combatText || '')
    const titleMatch = raw.match(/###\s*(?:Starcie:\s*)?([^\n\r]+)/i)
    const title = stripEmojis(titleMatch ? titleMatch[1].trim() : 'Starcie')

    const lines = raw.split(/\r?\n/)
    const tableLines = lines.filter(l => {
        const t = l.trim()
        return t.startsWith('|') && t.endsWith('|')
    })

    let headers: string[] = []
    const rows: string[][] = []

    if (tableLines.length >= 2) {
        headers = tableLines[0]
            .split('|')
            .map(c => stripEmojis(c.trim()))
            .filter((_c, i, a) => i > 0 && i < a.length - 1)

        for (let i = 2; i < tableLines.length; i++) {
            const cells = tableLines[i]
                .split('|')
                .map(c => stripEmojis(c.trim()))
                .filter((_c, idx, a) => idx > 0 && idx < a.length - 1)
            if (cells.length > 0) {
                rows.push(cells)
            }
        }
    }

    const outcomes: IParsedCombatOutcome[] = []
    const outcomeRegex = /-\s*\*\*([^*]+)\*\*\s*→\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))/g
    let match: RegExpExecArray | null
    while ((match = outcomeRegex.exec(raw)) !== null) {
        const name = stripEmojis(match[1].trim())
        const linkText = stripEmojis((match[2] || match[4] || '').trim())
        const targetUrl = (match[3] || '').trim()

        let targetNumber: number | null = null
        if (targetUrl) {
            const pMatch = targetUrl.match(/^entity:\/\/paragraph\/([^/?#]+)$/)
            if (pMatch) {
                targetNumber = lookupParagraphNumber(paragraphMap, pMatch[1])
            }
        }
        if (!targetNumber) {
            const numMatch = linkText.match(/§\s*(\d+)/) || linkText.match(/(\d+)/)
            if (numMatch) {
                targetNumber = parseInt(numMatch[1], 10)
            }
        }

        let cleanTarget = linkText
            .replace(/entity:\/\/[^)]+/g, '')
            .replace(/[()[\]]/g, '')
            .trim()

        if (targetNumber) {
            cleanTarget = `Przejdź do § ${targetNumber}`
        }

        outcomes.push({
            name,
            targetNumber,
            targetText:
                cleanTarget || (targetNumber ? `Przejdź do § ${targetNumber}` : 'Koniec starcia'),
        })
    }

    return {
        title,
        headers,
        rows,
        outcomes,
        hasOpponents: rows.length > 0,
        raw,
    }
}

/**
 * Renders parsed combat data into semantic, publication-styled HTML without emojis.
 */
export function renderCombatHtml(
    combatData: IParsedCombatBlock,
    paragraphMap: ParagraphNumberLookup = {}
): string {
    const oppTableHtml = combatData.hasOpponents
        ? `
        <table class="combat-opponents-table">
            <thead>
                <tr>
                    ${combatData.headers
                        .map(
                            (h, idx) =>
                                `<th class="${idx === 0 ? 'text-left' : 'text-center'}">${escapeHtml(h)}</th>`
                        )
                        .join('')}
                </tr>
            </thead>
            <tbody>
                ${combatData.rows
                    .map(
                        row => `
                    <tr>
                        ${row
                            .map(
                                (c, idx) =>
                                    `<td class="${idx === 0 ? 'opponent-name' : 'opponent-stat'}">${escapeHtml(c)}</td>`
                            )
                            .join('')}
                    </tr>
                `
                    )
                    .join('')}
            </tbody>
        </table>
        `
        : ''

    const outcomesHtml =
        combatData.outcomes && combatData.outcomes.length > 0
            ? `
        <div class="combat-outcomes">
            <div class="combat-outcomes-title">Możliwe wyniki walki:</div>
            <ul class="combat-outcomes-list">
                ${combatData.outcomes
                    .map(
                        o => `
                    <li>
                        <span class="outcome-marker">—</span>
                        <span class="outcome-name"><strong>${escapeHtml(o.name)}</strong>:</span>
                        <span class="outcome-target">${escapeHtml(o.targetText)}</span>
                    </li>
                `
                    )
                    .join('')}
            </ul>
        </div>
        `
            : ''

    let plainContentHtml = ''
    if (!combatData.hasOpponents && (!combatData.outcomes || combatData.outcomes.length === 0)) {
        const cleanBody = combatData.raw
            .replace(/###\s*[^\n\r]+/g, '')
            .replace(/---/g, '')
            .trim()
        if (cleanBody) {
            plainContentHtml = `<div class="combat-body">${formatInlineMarkdown(cleanBody, paragraphMap)}</div>`
        }
    }

    return `
    <div class="gamebook-combat-card gamebook-combat-box">
        <div class="combat-card-header">
            <span class="combat-badge">STARCIE: ${escapeHtml(combatData.title.toUpperCase())}</span>
        </div>
        ${oppTableHtml}
        ${outcomesHtml}
        ${plainContentHtml}
    </div>
    `
}
