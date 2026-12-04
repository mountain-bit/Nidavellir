// @ts-check
const { TextRun } = require('docx')

/**
 * Strips emoji characters from text to ensure clean literary book typography.
 *
 * @param {string} text
 * @returns {string}
 */
function stripEmojis(text) {
    if (!text) return ''
    return String(text)
        .replace(
            /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F02F}\u{1F0A0}-\u{1F0FF}\u{1F100}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}]/gu,
            ''
        )
        .replace(/[ \t]{2,}/g, ' ')
        .trim()
}

/**
 * Resolves a paragraph number from either a plain object map or a Map instance.
 *
 * @param {Record<string, any> | Map<string, any>} paragraphMap
 * @param {string} targetId
 * @returns {number | null}
 */
function resolveParagraphNumber(paragraphMap, targetId) {
    if (!paragraphMap) return null
    if (typeof paragraphMap.get === 'function') {
        return paragraphMap.get(targetId) ?? null
    }
    return /** @type {Record<string, any>} */ (paragraphMap)[targetId] ?? null
}

/**
 * Parses raw combat markdown block into structured fields (opponents, headers, outcomes).
 *
 * @param {string} combatText
 * @param {Record<string, any> | Map<string, any>} [paragraphMap={}]
 * @returns {{title: string, headers: string[], rows: string[][], outcomes: Array<{name: string, targetNumber: number | null, targetText: string}>, hasOpponents: boolean, raw: string}}
 */
function parseCombatBlock(combatText, paragraphMap = {}) {
    const raw = stripEmojis(combatText || '')
    const titleMatch = raw.match(/###\s*(?:Starcie:\s*)?([^\n\r]+)/i)
    const title = stripEmojis(titleMatch ? titleMatch[1].trim() : 'Starcie')

    const lines = raw.split(/\r?\n/)
    const tableLines = lines.filter(l => {
        const t = l.trim()
        return t.startsWith('|') && t.endsWith('|')
    })

    /** @type {string[]} */
    let headers = []
    /** @type {string[][]} */
    const rows = []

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

    const outcomes = []
    const outcomeRegex = /-\s*\*\*([^*]+)\*\*\s*→\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))/g
    let match
    while ((match = outcomeRegex.exec(raw)) !== null) {
        const name = stripEmojis(match[1].trim())
        const linkText = stripEmojis((match[2] || match[4] || '').trim())
        const targetUrl = (match[3] || '').trim()

        let targetNumber = null
        if (targetUrl) {
            const pMatch = targetUrl.match(/^entity:\/\/paragraph\/([^/?#]+)$/)
            if (pMatch) {
                targetNumber = resolveParagraphNumber(paragraphMap, pMatch[1])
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
 * Splits text into docx TextRuns, resolving entity links, paragraph references, and styling without emojis.
 * Omits hardcoded run font/size overrides so that runs inherit from active Word paragraph/character styles.
 *
 * @param {string} text
 * @param {Record<string, any>} [options={}]
 * @param {Record<string, any> | Map<string, any>} [paragraphMap={}]
 * @returns {Array<any>}
 */
function parseInlineMarkdownToRuns(text, options = {}, paragraphMap = {}) {
    if (!text) return []
    const runs = []
    const accentColor = options.accentColor ? options.accentColor.replace('#', '') : '8b1e1e'

    const tokenRegex =
        /(\[[^\]]+\]\([^)]+\)|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|[^[*`]+)/g
    let match

    while ((match = tokenRegex.exec(text)) !== null) {
        const part = match[0]
        if (!part) continue

        const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
        if (linkMatch) {
            const rawLabel = stripEmojis(linkMatch[1].trim())
            const rawUrl = linkMatch[2].trim()

            const pMatch = rawUrl.match(/^entity:\/\/paragraph\/([^/?#]+)$/)
            if (pMatch) {
                const targetNum = resolveParagraphNumber(paragraphMap, pMatch[1])
                let displayText = rawLabel
                if (targetNum) {
                    if (/^§?\s*\d+/.test(rawLabel)) {
                        const clean = rawLabel.replace(/^§?\s*\d+\s*:?\s*/, '').trim()
                        displayText = clean ? `§ ${targetNum} (${clean})` : `§ ${targetNum}`
                    } else {
                        displayText = `${rawLabel} (→ § ${targetNum})`
                    }
                }
                runs.push(
                    new TextRun({
                        text: displayText,
                        style: 'GamebookChoiceLink',
                        bold: true,
                        italics: true,
                        color: accentColor,
                    })
                )
                continue
            }

            const chMatch = rawUrl.match(/^entity:\/\/choice\/([^/?#]+)$/)
            if (chMatch) {
                runs.push(
                    new TextRun({
                        text: rawLabel,
                        style: 'GamebookChoiceLink',
                        bold: true,
                        italics: true,
                        color: accentColor,
                    })
                )
                continue
            }

            const eMatch = rawUrl.match(
                /^entity:\/\/(location|character|npc|item|tag|trait)\/([^/?#]+)$/
            )
            if (eMatch) {
                const type =
                    eMatch[1] === 'npc' ? 'character' : eMatch[1] === 'trait' ? 'tag' : eMatch[1]
                const cleanLabel = rawLabel.replace(/^Opis:\s*/i, '').trim()
                let col = '8A5314'
                let charStyle = 'GamebookLocationLink'
                if (type === 'character') {
                    col = '1A5675'
                    charStyle = 'GamebookCharacterLink'
                } else if (type === 'item') {
                    col = '7B2929'
                    charStyle = 'GamebookItemLink'
                } else if (type === 'tag') {
                    col = '555555'
                    charStyle = 'GamebookTagLink'
                }
                runs.push(
                    new TextRun({
                        text: cleanLabel,
                        style: charStyle,
                        bold: true,
                        color: col,
                    })
                )
                continue
            }

            const embedMatch = rawUrl.match(/^embed:\/\/(location|character|npc|item)\/([^/?#]+)/)
            if (embedMatch) {
                const type = embedMatch[1] === 'npc' ? 'character' : embedMatch[1]
                const cleanLabel = rawLabel.replace(/^Opis:\s*/i, '').trim()
                let col = '8A5314'
                let charStyle = 'GamebookLocationLink'
                if (type === 'character') {
                    col = '1A5675'
                    charStyle = 'GamebookCharacterLink'
                } else if (type === 'item') {
                    col = '7B2929'
                    charStyle = 'GamebookItemLink'
                }
                runs.push(
                    new TextRun({
                        text: cleanLabel,
                        style: charStyle,
                        bold: true,
                        color: col,
                    })
                )
                continue
            }

            runs.push(
                new TextRun({
                    text: rawLabel,
                    italics: true,
                    color: accentColor,
                })
            )
            continue
        }

        if (part.startsWith('***') && part.endsWith('***') && part.length >= 6) {
            runs.push(
                new TextRun({
                    text: stripEmojis(part.slice(3, -3)),
                    bold: true,
                    italics: true,
                })
            )
            continue
        }

        if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
            runs.push(
                new TextRun({
                    text: stripEmojis(part.slice(2, -2)),
                    bold: true,
                })
            )
            continue
        }

        if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
            runs.push(
                new TextRun({
                    text: stripEmojis(part.slice(1, -1)),
                    italics: true,
                })
            )
            continue
        }

        if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
            runs.push(
                new TextRun({
                    text: stripEmojis(part.slice(1, -1)),
                    style: 'GamebookCode',
                    font: 'Consolas',
                })
            )
            continue
        }

        const cleanPlain = stripEmojis(
            part.replace(/\{\{embed:[^}]+\}\}/g, '').replace(/<[^>]+>/g, '')
        )
        if (cleanPlain) {
            runs.push(
                new TextRun({
                    text: cleanPlain,
                })
            )
        }
    }

    if (runs.length === 0) {
        runs.push(
            new TextRun({
                text: stripEmojis(text.replace(/<[^>]+>/g, '')),
            })
        )
    }

    return runs
}

module.exports = {
    stripEmojis,
    parseCombatBlock,
    parseInlineMarkdownToRuns,
}
