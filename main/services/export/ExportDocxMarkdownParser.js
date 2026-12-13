// @ts-check
const {
    Paragraph,
    TextRun,
    HeadingLevel,
    AlignmentType,
    Table,
    TableRow,
    TableCell,
    WidthType,
} = require('docx')
const { parseCombatBlock, parseInlineMarkdownToRuns } = require('./ExportDocxInlineParser')

/**
 * Renders a parsed combat block into native DOCX paragraphs and tables.
 *
 * @param {ReturnType<typeof parseCombatBlock>} cData
 * @param {string} accentColor
 * @param {Record<string, any>} styleConfig
 * @param {Record<string, any> | Map<string, any>} paragraphMap
 * @returns {Array<any>}
 */
function renderCombatBlockToDocx(cData, accentColor, styleConfig, paragraphMap) {
    const elements = []

    elements.push(
        new Paragraph({
            style: 'GamebookCombatHeader',
            children: [
                new TextRun({
                    text: `STARCIE: ${cData.title.toUpperCase()}`,
                }),
            ],
        })
    )

    if (cData.hasOpponents) {
        const tableRows = []

        tableRows.push(
            new TableRow({
                children: cData.headers.map(
                    (h, cIdx) =>
                        new TableCell({
                            children: [
                                new Paragraph({
                                    children: [
                                        new TextRun({
                                            text: h,
                                            bold: true,
                                        }),
                                    ],
                                    alignment:
                                        cIdx === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
                                }),
                            ],
                            shading: { fill: 'F4F2ED' },
                        })
                ),
            })
        )

        for (const r of cData.rows) {
            tableRows.push(
                new TableRow({
                    children: r.map(
                        (cellVal, cIdx) =>
                            new TableCell({
                                children: [
                                    new Paragraph({
                                        children: [
                                            new TextRun({
                                                text: cellVal,
                                                bold: cIdx === 0,
                                                font: cIdx === 0 ? undefined : 'Consolas',
                                            }),
                                        ],
                                        alignment:
                                            cIdx === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
                                    }),
                                ],
                            })
                    ),
                })
            )
        }

        elements.push(
            new Table({
                rows: tableRows,
                width: { size: 100, type: WidthType.PERCENTAGE },
            })
        )
    }

    if (cData.outcomes && cData.outcomes.length > 0) {
        elements.push(
            new Paragraph({
                style: 'GamebookParagraph',
                children: [
                    new TextRun({
                        text: 'Możliwe wyniki starcia:',
                        bold: true,
                        color: '555555',
                    }),
                ],
                spacing: { before: 140, after: 60 },
            })
        )

        for (const o of cData.outcomes) {
            elements.push(
                new Paragraph({
                    style: 'GamebookCombatOutcome',
                    children: [
                        new TextRun({
                            text: `→ ${o.name}: `,
                            bold: true,
                        }),
                        new TextRun({
                            text: o.targetText,
                            style: 'GamebookChoiceLink',
                            bold: true,
                            italics: true,
                            color: accentColor,
                        }),
                    ],
                })
            )
        }
    }

    if (!cData.hasOpponents && (!cData.outcomes || cData.outcomes.length === 0)) {
        const cleanPlain = cData.raw
            .replace(/###\s*[^\n\r]+/g, '')
            .replace(/---/g, '')
            .trim()
        if (cleanPlain) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: parseInlineMarkdownToRuns(cleanPlain, styleConfig, paragraphMap),
                })
            )
        }
    }

    return elements
}

/**
 * Resolves a paragraph target number from paragraphMap or link text.
 *
 * @param {string} rawLinkText
 * @param {string} targetUrl
 * @param {Record<string, any> | Map<string, any>} paragraphMap
 * @returns {string}
 */
function resolveExitsTargetText(rawLinkText, targetUrl, paragraphMap) {
    let targetNumber = null
    if (targetUrl) {
        const pMatch = targetUrl.match(/^entity:\/\/paragraph\/([^/?#]+)$/)
        if (pMatch) {
            const targetId = pMatch[1]
            const mapped =
                paragraphMap instanceof Map ? paragraphMap.get(targetId) : paragraphMap[targetId]
            if (typeof mapped === 'number') {
                targetNumber = mapped
            }
        }
    }
    if (!targetNumber) {
        const numMatch = rawLinkText.match(/§\s*(\d+)/) || rawLinkText.match(/(\d+)/)
        if (numMatch) {
            targetNumber = parseInt(numMatch[1], 10)
        }
    }
    if (targetNumber) {
        return `Przejdź do § ${targetNumber}`
    }
    return rawLinkText
        .replace(/entity:\/\/[^)]+/g, '')
        .replace(/[()[\]]/g, '')
        .trim()
}

/**
 * Parses an optional exits markdown block into structured jump entries for DOCX rendering.
 *
 * @param {string} exitsContent
 * @param {Record<string, any> | Map<string, any>} paragraphMap
 * @returns {{ items: Array<{ name: string, badges: string[], targetText: string, branches: Array<{ label: string, targetText: string }> }> }}
 */
function parseExitsBlockForDocx(exitsContent, paragraphMap) {
    /** @type {Array<{ name: string, badges: string[], targetText: string, branches: Array<{ label: string, targetText: string }> }>} */
    const items = []
    const lines = (exitsContent || '').split(/\r?\n/)

    /**
     * @param {string} meta
     * @returns {string[]}
     */
    const extractBadges = meta => {
        const out = []
        const rx = /\*\(([^)]+)\)\*/g
        let m
        while ((m = rx.exec(meta)) !== null) {
            if (m[1] && m[1].trim()) out.push(m[1].trim())
        }
        return out
    }

    for (const line of lines) {
        const branchMatch = line.match(
            /^\s{2,}-\s*(.+?)\s*(?:→|->)\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))$/
        )
        if (branchMatch && items.length > 0) {
            items[items.length - 1].branches.push({
                label: branchMatch[1].trim(),
                targetText: resolveExitsTargetText(
                    (branchMatch[2] || branchMatch[4] || '').trim(),
                    (branchMatch[3] || '').trim(),
                    paragraphMap
                ),
            })
            continue
        }

        const directMatch = line.match(
            /^-\s*\*\*([^*]+)\*\*(.*?)\s*(?:→|->)\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))$/
        )
        if (directMatch) {
            items.push({
                name: directMatch[1].trim(),
                badges: extractBadges(directMatch[2] || ''),
                targetText: resolveExitsTargetText(
                    (directMatch[3] || directMatch[5] || '').trim(),
                    (directMatch[4] || '').trim(),
                    paragraphMap
                ),
                branches: [],
            })
            continue
        }

        const groupMatch = line.match(/^-\s*\*\*([^*]+)\*\*(.*)$/)
        if (groupMatch) {
            items.push({
                name: groupMatch[1].trim(),
                badges: extractBadges(groupMatch[2] || ''),
                targetText: '',
                branches: [],
            })
        }
    }

    return { items }
}

/**
 * Renders parsed exits block into native DOCX paragraphs.
 *
 * @param {{ items: Array<{ name: string, badges: string[], targetText: string, branches: Array<{ label: string, targetText: string }> }> }} exitsData
 * @param {string} accentColor
 * @returns {Array<any>}
 */
function renderExitsBlockToDocx(exitsData, accentColor) {
    /** @type {Array<any>} */
    const elements = []
    if (!exitsData || !exitsData.items || exitsData.items.length === 0) return elements

    for (const item of exitsData.items) {
        const metaText = item.badges.length > 0 ? ` (${item.badges.join('; ')})` : ''
        /** @type {Array<any>} */
        const runs = [new TextRun({ text: `— ${item.name}`, bold: true })]
        if (metaText) {
            runs.push(new TextRun({ text: metaText, italics: true, color: '555555' }))
        }
        if (item.targetText) {
            runs.push(new TextRun({ text: ' → ' }))
            runs.push(
                new TextRun({
                    text: item.targetText,
                    style: 'GamebookChoiceLink',
                    bold: true,
                    italics: true,
                    color: accentColor,
                })
            )
        }
        elements.push(
            new Paragraph({
                style: 'GamebookCombatOutcome',
                children: runs,
            })
        )

        for (const br of item.branches) {
            elements.push(
                new Paragraph({
                    style: 'GamebookCombatOutcome',
                    indent: { left: 480 },
                    children: [
                        new TextRun({ text: `• ${br.label} → ` }),
                        new TextRun({
                            text: br.targetText,
                            style: 'GamebookChoiceLink',
                            bold: true,
                            italics: true,
                            color: accentColor,
                        }),
                    ],
                })
            )
        }
    }

    return elements
}

/**
 * Converts a Markdown block into docx elements (Paragraphs and native Tables).
 * Associates appropriate native Word styles to every paragraph block.
 *
 * @param {string} mdText
 * @param {Record<string, any>} [styleConfig={}]
 * @param {Record<string, any> | Map<string, any>} [paragraphMap={}]
 * @returns {Array<any>}
 */
function parseMarkdownToDocxParagraphs(mdText, styleConfig = {}, paragraphMap = {}) {
    /** @type {Array<any>} */
    const docxElements = []
    if (!mdText) return docxElements

    const accentColor = styleConfig.accentColor
        ? styleConfig.accentColor.replace('#', '')
        : '8b1e1e'

    let text = mdText.replace(/<p\s+class="gamebook-dialog"[^>]*>([\s\S]*?)<\/p>/gi, '\n\n— $1\n\n')

    const combatRegex =
        /(?:<!--\s*COMBAT_START\s*-->|\{\{combat:start\}\})([\s\S]*?)(?:<!--\s*COMBAT_END\s*-->|\{\{combat:end\}\})/gi
    /** @type {Array<ReturnType<typeof parseCombatBlock>>} */
    const combatDataList = []

    text = text.replace(combatRegex, (_match, combatContent) => {
        const cData = parseCombatBlock(combatContent, paragraphMap)
        const idx = combatDataList.length
        combatDataList.push(cData)
        return `\n\n___DOCX_COMBAT_${idx}___\n\n`
    })

    const exitsRegex =
        /(?:<!--\s*EXITS_START\s*-->|\{\{exits:start\}\})([\s\S]*?)(?:<!--\s*EXITS_END\s*-->|\{\{exits:end\}\})/gi
    /** @type {Array<ReturnType<typeof parseExitsBlockForDocx>>} */
    const exitsDataList = []

    text = text.replace(exitsRegex, (_match, exitsContent) => {
        const eData = parseExitsBlockForDocx(exitsContent, paragraphMap)
        const idx = exitsDataList.length
        exitsDataList.push(eData)
        return `\n\n___DOCX_EXITS_${idx}___\n\n`
    })

    const blocks = text.replace(/\r\n/g, '\n').split('\n\n')

    for (const block of blocks) {
        const trimmedBlock = block.trim()
        if (!trimmedBlock) continue

        const cMatch = trimmedBlock.match(/^___DOCX_COMBAT_(\d+)___$/)
        if (cMatch) {
            const idx = parseInt(cMatch[1], 10)
            const cData = combatDataList[idx]
            if (cData) {
                docxElements.push(
                    ...renderCombatBlockToDocx(cData, accentColor, styleConfig, paragraphMap)
                )
            }
            continue
        }

        const eMatch = trimmedBlock.match(/^___DOCX_EXITS_(\d+)___$/)
        if (eMatch) {
            const idx = parseInt(eMatch[1], 10)
            const eData = exitsDataList[idx]
            if (eData) {
                docxElements.push(...renderExitsBlockToDocx(eData, accentColor))
            }
            continue
        }

        if (/^[—–]\s+/.test(trimmedBlock)) {
            const dRuns = parseInlineMarkdownToRuns(trimmedBlock, styleConfig, paragraphMap)
            for (const r of dRuns) {
                r.italics = true
            }
            docxElements.push(
                new Paragraph({
                    style: 'GamebookDialogue',
                    children: dRuns,
                })
            )
            continue
        }

        if (trimmedBlock.startsWith('>')) {
            const quoteContent = trimmedBlock
                .split('\n')
                .map(l => l.replace(/^>\s?/, ''))
                .join(' ')
            const quoteRuns = parseInlineMarkdownToRuns(quoteContent, styleConfig, paragraphMap)
            for (const r of quoteRuns) {
                r.italics = true
            }
            docxElements.push(
                new Paragraph({
                    style: 'GamebookQuote',
                    children: quoteRuns,
                })
            )
            continue
        }

        if (trimmedBlock.startsWith('### ')) {
            const hRuns = parseInlineMarkdownToRuns(
                trimmedBlock.replace(/^###\s+/, ''),
                styleConfig,
                paragraphMap
            )
            for (const r of hRuns) {
                r.bold = true
            }
            docxElements.push(
                new Paragraph({
                    children: hRuns,
                    heading: HeadingLevel.HEADING_3,
                    style: 'Heading 3',
                })
            )
            continue
        }

        if (trimmedBlock.startsWith('## ')) {
            const hRuns = parseInlineMarkdownToRuns(
                trimmedBlock.replace(/^##\s+/, ''),
                styleConfig,
                paragraphMap
            )
            for (const r of hRuns) {
                r.bold = true
            }
            docxElements.push(
                new Paragraph({
                    children: hRuns,
                    heading: HeadingLevel.HEADING_2,
                    style: 'Heading 2',
                })
            )
            continue
        }

        if (trimmedBlock.startsWith('# ')) {
            const hRuns = parseInlineMarkdownToRuns(
                trimmedBlock.replace(/^#\s+/, ''),
                styleConfig,
                paragraphMap
            )
            for (const r of hRuns) {
                r.bold = true
            }
            docxElements.push(
                new Paragraph({
                    children: hRuns,
                    heading: HeadingLevel.HEADING_1,
                    style: 'Heading 1',
                })
            )
            continue
        }

        const lines = trimmedBlock.split('\n')
        const isList = lines.every(l => /^\s*([*\-+]|\d+\.)\s+/.test(l))
        if (isList) {
            for (const line of lines) {
                const bulletText = line.replace(/^\s*([*\-+]|\d+\.)\s+/, '')
                docxElements.push(
                    new Paragraph({
                        style: 'GamebookList',
                        children: [
                            new TextRun({
                                text: '• ',
                                bold: true,
                            }),
                            ...parseInlineMarkdownToRuns(bulletText, styleConfig, paragraphMap),
                        ],
                    })
                )
            }
            continue
        }

        const inlineRuns = []
        for (let idx = 0; idx < lines.length; idx++) {
            const lineRuns = parseInlineMarkdownToRuns(lines[idx], styleConfig, paragraphMap)
            inlineRuns.push(...lineRuns)
            if (idx < lines.length - 1) {
                inlineRuns.push(new TextRun({ text: ' ', break: 1 }))
            }
        }

        docxElements.push(
            new Paragraph({
                style: 'GamebookParagraph',
                children: inlineRuns,
            })
        )
    }

    return docxElements
}

module.exports = { parseMarkdownToDocxParagraphs }
