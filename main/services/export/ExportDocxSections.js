// @ts-check
const fs = require('fs')
const path = require('path')
const {
    Paragraph,
    TextRun,
    HeadingLevel,
    PageBreak,
    Table,
    TableRow,
    TableCell,
    WidthType,
} = require('docx')
const { stripEmojis, parseInlineMarkdownToRuns } = require('./ExportDocxInlineParser')
const { parseMarkdownToDocxParagraphs } = require('./ExportDocxMarkdownParser')

/**
 * Renders entity sections (Locations, NPCs, Items, Glossary) with full Markdown descriptions into native docx elements.
 *
 * @param {Array<Record<string, any>>} sections
 * @param {Record<string, any>} styleConfig
 * @param {Record<string, any>} bookData
 * @param {string} [projectPath]
 * @returns {Array<any>} docx Paragraphs and elements
 */
function renderDocxEntitySections(sections, styleConfig, bookData, projectPath) {
    /** @type {Array<any>} */
    const elements = []
    if (!sections || sections.length === 0) return elements

    for (const section of sections) {
        elements.push(
            new Paragraph({
                text: section.title,
                style: 'GamebookSectionTitle',
                heading: HeadingLevel.HEADING_1,
            })
        )

        for (const item of section.items || []) {
            let descMarkdown = (item.description || '').trim()
            if (!descMarkdown && item.filePath && projectPath) {
                try {
                    const fullPath = path.resolve(projectPath, item.filePath)
                    if (fs.existsSync(fullPath)) {
                        descMarkdown = fs.readFileSync(fullPath, 'utf8').trim()
                    }
                } catch {
                    // ignore disk read errors
                }
            }

            if (section.type === 'glossary') {
                const descRuns = parseInlineMarkdownToRuns(
                    descMarkdown,
                    styleConfig,
                    bookData.paragraphMap || {}
                )
                elements.push(
                    new Paragraph({
                        style: 'GamebookEntityItem',
                        children: [
                            new TextRun({
                                text: item.name,
                                bold: true,
                            }),
                            ...(descRuns.length > 0
                                ? [new TextRun({ text: ' — ' }), ...descRuns]
                                : []),
                        ],
                    })
                )
            } else {
                elements.push(
                    new Paragraph({
                        text: item.name,
                        style: 'GamebookParagraphHeader',
                        heading: HeadingLevel.HEADING_2,
                    })
                )

                if (descMarkdown) {
                    const mdParagraphs = parseMarkdownToDocxParagraphs(
                        descMarkdown,
                        styleConfig,
                        bookData.paragraphMap || {}
                    )
                    elements.push(...mdParagraphs)
                } else {
                    elements.push(
                        new Paragraph({
                            style: 'GamebookParagraph',
                            children: [
                                new TextRun({
                                    text: '(Brak opisu)',
                                    italics: true,
                                    color: '888888',
                                }),
                            ],
                        })
                    )
                }
            }
        }

        elements.push(new Paragraph({ children: [new PageBreak()] }))
    }

    return elements
}

/**
 * Renders structured character sheet(s) into native docx elements.
 *
 * @param {Array<Record<string, any>>} sheets
 * @param {Record<string, any>} styleConfig
 * @returns {Array<any>} docx elements
 */
function renderDocxCharacterSheets(sheets, styleConfig) {
    /** @type {Array<any>} */
    const elements = []
    if (!sheets || sheets.length === 0) return elements

    const accentColor = styleConfig.accentColor
        ? styleConfig.accentColor.replace('#', '')
        : '8b1e1e'

    for (const sheet of sheets) {
        elements.push(
            new Paragraph({
                text: sheet.name ? `Karta Postaci: ${sheet.name}` : 'Karta Postaci',
                style: 'GamebookSectionTitle',
                heading: HeadingLevel.HEADING_1,
            })
        )

        const basicRuns = []
        if (sheet.name) {
            basicRuns.push(new TextRun({ text: 'Imię bohatera: ', bold: true }))
            basicRuns.push(new TextRun({ text: sheet.name }))
        }
        if (sheet.characterClass) {
            if (basicRuns.length > 0) {
                basicRuns.push(new TextRun({ text: '    |    ' }))
            }
            basicRuns.push(new TextRun({ text: 'Klasa: ', bold: true }))
            basicRuns.push(new TextRun({ text: sheet.characterClass }))
        }
        if (basicRuns.length > 0) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: basicRuns,
                })
            )
        }

        if (sheet.summary) {
            elements.push(
                new Paragraph({
                    style: 'GamebookQuote',
                    children: [
                        new TextRun({
                            text: stripEmojis(sheet.summary),
                            italics: true,
                        }),
                    ],
                })
            )
        }

        if (sheet.parameters && sheet.parameters.length > 0) {
            /** @type {Array<any>} */
            const paramRuns = []
            sheet.parameters.forEach(
                (/** @type {Record<string, any>} */ p, /** @type {number} */ idx) => {
                    if (idx > 0) paramRuns.push(new TextRun({ text: '   |   ' }))
                    paramRuns.push(new TextRun({ text: `${p.name}: `, bold: true }))
                    const cur =
                        p.currentValue !== undefined && p.currentValue !== ''
                            ? p.currentValue
                            : (p.value ?? '')
                    const max =
                        p.maxValue !== undefined && p.maxValue !== '' ? ` / ${p.maxValue}` : ''
                    const valStr = cur !== '' || max !== '' ? `[ ${cur}${max} ]` : ''
                    if (valStr) {
                        paramRuns.push(new TextRun({ text: valStr }))
                    }
                }
            )
            if (paramRuns.length > 0) {
                elements.push(
                    new Paragraph({
                        style: 'GamebookParagraph',
                        children: paramRuns,
                    })
                )
            }
        }

        if (sheet.stats && sheet.stats.length > 0) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: [
                        new TextRun({
                            text: 'Cechy i Statystyki:',
                            bold: true,
                            color: accentColor,
                        }),
                    ],
                    spacing: { before: 160, after: 80 },
                })
            )

            const tableRows = []
            for (let i = 0; i < sheet.stats.length; i += 2) {
                const s1 = sheet.stats[i]
                const s2 = sheet.stats[i + 1]

                const cells = [
                    new TableCell({
                        children: [
                            new Paragraph({
                                children: [
                                    new TextRun({ text: `${s1.name}: `, bold: true }),
                                    new TextRun({ text: String(s1.value ?? '') }),
                                ],
                            }),
                        ],
                        width: { size: s2 ? 50 : 100, type: WidthType.PERCENTAGE },
                    }),
                ]

                if (s2) {
                    cells.push(
                        new TableCell({
                            children: [
                                new Paragraph({
                                    children: [
                                        new TextRun({ text: `${s2.name}: `, bold: true }),
                                        new TextRun({ text: String(s2.value ?? '') }),
                                    ],
                                }),
                            ],
                            width: { size: 50, type: WidthType.PERCENTAGE },
                        })
                    )
                }

                tableRows.push(new TableRow({ children: cells }))
            }

            elements.push(
                new Table({
                    rows: tableRows,
                    width: { size: 100, type: WidthType.PERCENTAGE },
                })
            )
        }

        if (sheet.skills && sheet.skills.length > 0) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: [
                        new TextRun({
                            text: 'Umiejętności:',
                            bold: true,
                            color: accentColor,
                        }),
                    ],
                    spacing: { before: 160, after: 60 },
                })
            )
            for (const sk of sheet.skills) {
                const valStr = sk.value !== undefined && sk.value !== '' ? ` (${sk.value})` : ''
                elements.push(
                    new Paragraph({
                        style: 'GamebookList',
                        children: [new TextRun({ text: `• ${sk.name}${valStr}` })],
                    })
                )
            }
        }

        if (sheet.features && sheet.features.length > 0) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: [
                        new TextRun({
                            text: 'Zdolności i Atuty:',
                            bold: true,
                            color: accentColor,
                        }),
                    ],
                    spacing: { before: 160, after: 60 },
                })
            )
            for (const f of sheet.features) {
                const descStr = f.description ? `: ${f.description}` : ''
                elements.push(
                    new Paragraph({
                        style: 'GamebookList',
                        children: [
                            new TextRun({ text: `• ${f.name}`, bold: true }),
                            new TextRun({ text: descStr }),
                        ],
                    })
                )
            }
        }

        const inventories =
            sheet.inventories && sheet.inventories.length > 0 ? sheet.inventories : null
        if (inventories) {
            for (const inv of inventories) {
                const capText =
                    inv.capacity > 0
                        ? ` (Pojemność: ${inv.capacity} miejsc)`
                        : ' (Pojemność: bez limitu)'
                elements.push(
                    new Paragraph({
                        style: 'GamebookParagraph',
                        children: [
                            new TextRun({
                                text: `${inv.name || 'Ekwipunek'}${capText}:`,
                                bold: true,
                                color: accentColor,
                            }),
                        ],
                        spacing: { before: 160, after: 60 },
                    })
                )

                const invItems = inv.items || []
                for (let i = 0; i < invItems.length; i++) {
                    elements.push(
                        new Paragraph({
                            style: 'GamebookList',
                            children: [new TextRun({ text: `• ${invItems[i].name}` })],
                        })
                    )
                }
            }
        } else if (sheet.items && sheet.items.length > 0) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: [
                        new TextRun({
                            text: 'Ekwipunek i Wyposażenie:',
                            bold: true,
                            color: accentColor,
                        }),
                    ],
                    spacing: { before: 160, after: 60 },
                })
            )

            for (const it of sheet.items) {
                elements.push(
                    new Paragraph({
                        style: 'GamebookList',
                        children: [new TextRun({ text: `• ${it.name}` })],
                    })
                )
            }
        }

        if (sheet.tags && sheet.tags.length > 0) {
            elements.push(
                new Paragraph({
                    style: 'GamebookParagraph',
                    children: [
                        new TextRun({ text: 'Tagi: ', bold: true, color: '666666' }),
                        new TextRun({ text: sheet.tags.join(', '), color: '666666' }),
                    ],
                    spacing: { before: 120, after: 60 },
                })
            )
        }

        elements.push(new Paragraph({ children: [new PageBreak()] }))
    }

    return elements
}

module.exports = { renderDocxEntitySections, renderDocxCharacterSheets }
