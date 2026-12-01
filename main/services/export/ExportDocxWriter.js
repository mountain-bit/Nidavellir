// @ts-check
const fs = require('fs')
const path = require('path')
const electron = require('electron')
const dialog = electron?.dialog || electron?.remote?.dialog
const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    AlignmentType,
    PageBreak,
    BorderStyle,
} = require('docx')
const { buildDocxStyles } = require('./ExportDocxStyles')
const { parseMarkdownToDocxParagraphs } = require('./ExportDocxMarkdownParser')
const { renderDocxEntitySections, renderDocxCharacterSheets } = require('./ExportDocxSections')

/**
 * Appends a single paragraph's choices to docChildren.
 *
 * @param {Array<any>} docChildren
 * @param {Array<Record<string, any>>} choices
 * @param {Record<string, any>} styleConfig
 */
function appendParagraphChoices(docChildren, choices, styleConfig) {
    if (!choices || choices.length === 0) return
    const choicePrefix = styleConfig.choicePrefix || '→ '

    for (const ch of choices) {
        let prefixTags = ''
        if (ch.conditionSummary) {
            prefixTags += `[Jeżeli: ${ch.conditionSummary}] `
        }
        if (ch.costs && ch.costs.length > 0) {
            const costsStr = ch.costs
                .map((/** @type {Record<string, any>} */ c) => `${c.value || 1} ${c.name}`)
                .join(', ')
            prefixTags += `[Tracisz: ${costsStr}] `
        }
        if (ch.rewards && ch.rewards.length > 0) {
            const rewardsStr = ch.rewards
                .map((/** @type {Record<string, any>} */ r) => `${r.value || 1} ${r.name}`)
                .join(', ')
            prefixTags += `[Zyskujesz: ${rewardsStr}] `
        }

        if (
            ch.diceCheck &&
            Array.isArray(ch.diceCheck.branches) &&
            ch.diceCheck.branches.length > 0
        ) {
            const dc = ch.diceCheck
            const statPart = dc.stat ? ` + ${dc.stat}` : ''
            const descPart = dc.description ? ` (${dc.description})` : ''
            docChildren.push(
                new Paragraph({
                    style: 'GamebookChoice',
                    children: [
                        new TextRun({
                            text: `${choicePrefix}${prefixTags}${ch.text}`,
                            bold: true,
                        }),
                    ],
                }),
                new Paragraph({
                    style: 'GamebookChoice',
                    indent: { left: 360 },
                    children: [
                        new TextRun({
                            text: `Rzuć kośćmi (${dc.dice}${statPart})${descPart}:`,
                            italics: true,
                        }),
                    ],
                })
            )
            for (const b of dc.branches) {
                const bTarget = b.targetNumber ? `idź do ${b.targetNumber}` : 'pozostań'
                const bDesc = b.description ? ` — ${b.description}` : ''
                docChildren.push(
                    new Paragraph({
                        style: 'GamebookList',
                        indent: { left: 720 },
                        children: [
                            new TextRun({
                                text: `• Wynik ${b.min}–${b.max}: ${bTarget}${bDesc}`,
                            }),
                        ],
                    })
                )
            }
        } else {
            const targetText = ch.targetNumber ? ` (Idź do ${ch.targetNumber})` : ''
            docChildren.push(
                new Paragraph({
                    style: 'GamebookChoice',
                    children: [
                        new TextRun({
                            text: `${choicePrefix}${prefixTags}${ch.text}${targetText}`,
                        }),
                    ],
                })
            )
        }
    }
}

/**
 * Appends a paragraph separator element to docChildren.
 *
 * @param {Array<any>} docChildren
 * @param {string} separatorType
 * @param {string} separatorText
 */
function appendParagraphSeparator(docChildren, separatorType, separatorText) {
    if (separatorType === 'page-break') {
        docChildren.push(new Paragraph({ children: [new PageBreak()] }))
    } else if (separatorType === 'line') {
        docChildren.push(
            new Paragraph({
                style: 'GamebookSeparator',
                border: {
                    bottom: {
                        color: 'CCCCCC',
                        space: 1,
                        style: BorderStyle.SINGLE,
                        size: 6,
                    },
                },
            })
        )
    } else if (separatorType === 'ornament') {
        docChildren.push(
            new Paragraph({
                style: 'GamebookSeparator',
                children: [new TextRun({ text: separatorText })],
            })
        )
    } else {
        docChildren.push(
            new Paragraph({
                style: 'GamebookSeparator',
                spacing: { before: 200, after: 200 },
            })
        )
    }
}

/**
 * Exports formatted gamebook to a native Microsoft Word (.docx) document.
 *
 * @param {object} payload
 * @param {string} [payload.defaultName='Gra_Paragrafowa']
 * @param {Record<string, any>} payload.bookData - Compiled book model
 * @param {Record<string, any>} [payload.styleConfig={}] - Typography and layout settings
 * @param {string} [payload.projectPath] - Absolute path to project folder
 * @returns {Promise<{success: boolean, canceled?: boolean, filePath?: string, bytes?: number, error?: string}>}
 */
async function exportProjectDocx({
    defaultName = 'Gra_Paragrafowa',
    bookData,
    styleConfig = {},
    projectPath,
}) {
    try {
        const cleanName = defaultName.replace(/[^a-zA-Z0-9_\u00C0-\u017F-]/g, '_')
        const { canceled, filePath } = await dialog.showSaveDialog({
            title: 'Eksportuj książkę do dokumentu Word (.docx)',
            defaultPath: `${cleanName}.docx`,
            filters: [{ name: 'Dokument programu Word', extensions: ['docx'] }],
        })

        if (canceled || !filePath) {
            return { success: false, canceled: true }
        }

        /** @type {Array<any>} */
        const docChildren = []
        const title = bookData.title || defaultName
        const author = bookData.author || 'Autor'

        if (bookData.includeCoverPage !== false) {
            docChildren.push(
                new Paragraph({
                    text: title,
                    heading: HeadingLevel.TITLE,
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 2400, after: 400 },
                }),
                new Paragraph({
                    text: `Autor: ${author}`,
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 200 },
                }),
                new Paragraph({
                    text: `Wygenerowano: ${new Date().toLocaleDateString('pl-PL')}`,
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 2400 },
                }),
                new Paragraph({
                    children: [new PageBreak()],
                })
            )
        }

        if (bookData.rulesContent) {
            docChildren.push(
                new Paragraph({
                    text: 'Zasady Gry i Wprowadzenie',
                    style: 'GamebookSectionTitle',
                    heading: HeadingLevel.HEADING_1,
                }),
                ...parseMarkdownToDocxParagraphs(
                    bookData.rulesContent,
                    styleConfig,
                    bookData.paragraphMap || {}
                ),
                new Paragraph({
                    children: [new PageBreak()],
                })
            )
        }

        const sheets =
            bookData.characterSheets && bookData.characterSheets.length > 0
                ? bookData.characterSheets
                : bookData.characterSheet
                  ? [bookData.characterSheet]
                  : []
        if (sheets.length > 0) {
            docChildren.push(...renderDocxCharacterSheets(sheets, styleConfig))
        }

        if (bookData.startSections && bookData.startSections.length > 0) {
            docChildren.push(
                ...renderDocxEntitySections(
                    bookData.startSections,
                    styleConfig,
                    bookData,
                    projectPath
                )
            )
        }

        const separatorType = styleConfig.separatorType || 'ornament'
        const separatorText = styleConfig.customSeparator || '❖ ❖ ❖'
        const paragraphs = bookData.paragraphs || []

        for (let i = 0; i < paragraphs.length; i++) {
            const p = paragraphs[i]
            const pNum = p.displayNumber || i + 1

            docChildren.push(
                new Paragraph({
                    text: `§ ${pNum}`,
                    style: 'GamebookParagraphHeader',
                    heading: HeadingLevel.HEADING_2,
                })
            )

            let cleanText = (p.text || '').trim()
            if (!cleanText && p.filePath && projectPath) {
                try {
                    const fullPath = path.resolve(projectPath, p.filePath)
                    if (fs.existsSync(fullPath)) {
                        cleanText = fs.readFileSync(fullPath, 'utf8')
                    }
                } catch {
                    // ignore read error
                }
            }

            docChildren.push(
                ...parseMarkdownToDocxParagraphs(
                    cleanText,
                    styleConfig,
                    bookData.paragraphMap || {}
                )
            )

            appendParagraphChoices(docChildren, p.choices, styleConfig)

            if (i < paragraphs.length - 1) {
                appendParagraphSeparator(docChildren, separatorType, separatorText)
            }
        }

        if (bookData.endSections && bookData.endSections.length > 0) {
            docChildren.push(
                ...renderDocxEntitySections(
                    bookData.endSections,
                    styleConfig,
                    bookData,
                    projectPath
                )
            )
        }

        const doc = new Document({
            styles: /** @type {any} */ (buildDocxStyles(styleConfig)),
            sections: [
                {
                    properties: {
                        page: {
                            size: {
                                orientation:
                                    styleConfig.pageOrientation === 'landscape'
                                        ? 'landscape'
                                        : 'portrait',
                            },
                            margin: {
                                top: (styleConfig.margins?.top || 15) * 56.7,
                                bottom: (styleConfig.margins?.bottom || 15) * 56.7,
                                left: (styleConfig.margins?.left || 18) * 56.7,
                                right: (styleConfig.margins?.right || 15) * 56.7,
                            },
                        },
                    },
                    children: docChildren,
                },
            ],
        })

        const buffer = await Packer.toBuffer(doc)
        fs.writeFileSync(filePath, buffer)

        return { success: true, filePath, bytes: buffer.length }
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
        }
    }
}

module.exports = { exportProjectDocx }
