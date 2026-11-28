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
