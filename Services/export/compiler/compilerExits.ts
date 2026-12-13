/**
 * Compiler Exits - Parses optional exits markdown blocks and renders publication-ready jump lists.
 */

import { escapeHtml, type ParagraphNumberLookup, stripEmojis } from './compilerMarkdown'

export interface IParsedExportExitBranch {
    label: string
    targetNumber: number | null
    targetText: string
}

export interface IParsedExportExitItem {
    name: string
    badges: string[]
    targetNumber: number | null
    targetText: string
    branches: IParsedExportExitBranch[]
}

export interface IParsedExitsBlock {
    title: string
    items: IParsedExportExitItem[]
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

function resolveTarget(
    rawLinkText: string,
    targetUrl: string,
    paragraphMap: ParagraphNumberLookup
): { targetNumber: number | null; targetText: string } {
    const linkText = stripEmojis(rawLinkText.trim())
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

    if (targetNumber) {
        return { targetNumber, targetText: `Przejdź do § ${targetNumber}` }
    }

    const cleanTarget = linkText
        .replace(/entity:\/\/[^)]+/g, '')
        .replace(/[()[\]]/g, '')
        .trim()
    return { targetNumber: null, targetText: cleanTarget }
}

function parseMetaBadges(metaSection: string): string[] {
    const badges: string[] = []
    const regex = /\*\(([^)]+)\)\*/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(metaSection)) !== null) {
        const text = stripEmojis(match[1].trim())
        if (text) badges.push(text)
    }
    return badges
}

/**
 * Parses raw exits markdown block into structured jumps with resolved paragraph numbers.
 */
export function parseExitsBlock(
    exitsText: string,
    paragraphMap: ParagraphNumberLookup = {}
): IParsedExitsBlock {
    const raw = stripEmojis(exitsText || '')
    const titleMatch = raw.match(/###\s*([^\n\r]+)/)
    const title = stripEmojis(titleMatch ? titleMatch[1].trim() : 'Przeskoki')

    const items: IParsedExportExitItem[] = []
    const lines = raw.split(/\r?\n/)

    for (const line of lines) {
        const branchMatch = line.match(
            /^\s{2,}-\s*(.+?)\s*(?:→|->)\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))$/
        )
        if (branchMatch && items.length > 0) {
            const label = stripEmojis(branchMatch[1].trim())
            const resolved = resolveTarget(
                branchMatch[2] || branchMatch[4] || '',
                (branchMatch[3] || '').trim(),
                paragraphMap
            )
            items[items.length - 1].branches.push({
                label,
                targetNumber: resolved.targetNumber,
                targetText: resolved.targetText,
            })
            continue
        }

        const directMatch = line.match(
            /^-\s*\*\*([^*]+)\*\*(.*?)\s*(?:→|->)\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))$/
        )
        if (directMatch) {
            const name = stripEmojis(directMatch[1].trim())
            const badges = parseMetaBadges(directMatch[2] || '')
            const resolved = resolveTarget(
                directMatch[3] || directMatch[5] || '',
                (directMatch[4] || '').trim(),
                paragraphMap
            )
            items.push({
                name,
                badges,
                targetNumber: resolved.targetNumber,
                targetText: resolved.targetText,
                branches: [],
            })
            continue
        }

        const groupMatch = line.match(/^-\s*\*\*([^*]+)\*\*(.*)$/)
        if (groupMatch) {
            const name = stripEmojis(groupMatch[1].trim())
            const badges = parseMetaBadges(groupMatch[2] || '')
            items.push({
                name,
                badges,
                targetNumber: null,
                targetText: '',
                branches: [],
            })
        }
    }

    return { title, items, raw }
}

/**
 * Renders parsed exits block into clean, print-safe HTML matching gamebook choice typography.
 */
export function renderExitsHtml(exitsData: IParsedExitsBlock): string {
    if (!exitsData.items || exitsData.items.length === 0) {
        return ''
    }

    const itemsHtml = exitsData.items
        .map(item => {
            const metaHtml =
                item.badges.length > 0
                    ? ` <span class="choice-meta">(${escapeHtml(item.badges.join('; '))})</span>`
                    : ''

            if (item.branches.length > 0) {
                const branchesHtml = item.branches
                    .map(
                        br => `
                        <li class="choice-dice-branch">
                            <span class="choice-branch-rule">${escapeHtml(br.label)}</span>
                            <span class="choice-arrow">→</span>
                            <span class="choice-target"><strong>${escapeHtml(br.targetText)}</strong></span>
                        </li>
                    `
                    )
                    .join('')

                return `
                <div class="choice-item choice-item-dice">
                    <div class="choice-header">
                        <span class="choice-marker">—</span>
                        <span class="choice-text"><strong>${escapeHtml(item.name)}</strong>${metaHtml}</span>
                    </div>
                    <ul class="choice-dice-branches">${branchesHtml}</ul>
                </div>
                `
            }

            return `
            <div class="choice-item">
                <span class="choice-marker">—</span>
                <span class="choice-text"><strong>${escapeHtml(item.name)}</strong>${metaHtml}</span>
                ${item.targetText ? `<span class="choice-arrow">→</span> <span class="choice-target"><strong>${escapeHtml(item.targetText)}</strong></span>` : ''}
            </div>
            `
        })
        .join('')

    return `<div class="paragraph-choices gamebook-exits-block">${itemsHtml}</div>`
}
