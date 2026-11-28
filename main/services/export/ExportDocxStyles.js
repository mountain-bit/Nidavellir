// @ts-check
const { AlignmentType } = require('docx')

/**
 * Extracts a clean, single font family name suitable for WordprocessingML.
 * Strips CSS font fallback lists (e.g. 'Georgia, "Times New Roman", serif' -> 'Georgia')
 * and surrounding quotes so Word recognizes the font directly.
 *
 * @param {string} [fontFamily]
 * @param {string} [fallback='Georgia']
 * @returns {string}
 */
function extractDocxFontName(fontFamily, fallback = 'Georgia') {
    if (!fontFamily || typeof fontFamily !== 'string') return fallback
    const first = fontFamily.split(',')[0].trim()
    return first.replace(/^["']|["']$/g, '') || fallback
}

/**
 * Builds standardized Microsoft Word Styles configuration for DOCX export.
 * Maps typography and layout tokens to native Word paragraph and character styles
 * so that modifications made in Word apply consistently document-wide.
 *
 * @param {Record<string, any>} [styleConfig={}]
 * @returns {Record<string, any>} docx Document styles configuration
 */
function buildDocxStyles(styleConfig = {}) {
    const primaryFont = extractDocxFontName(styleConfig.fontFamily, 'Georgia')
    const headerFont = extractDocxFontName(styleConfig.headerFontFamily, primaryFont)
    const baseSizeHalfPt = (styleConfig.fontSize || 10) * 2
    const headerSizeHalfPt = (styleConfig.headerFontSize || 14) * 2
    const textColor = styleConfig.textColor ? styleConfig.textColor.replace('#', '') : '1a1a1a'
    const accentColor = styleConfig.accentColor
        ? styleConfig.accentColor.replace('#', '')
        : '8b1e1e'
    const isJustified = styleConfig.textAlign === 'justify'
    const lineSpacing = Math.round((styleConfig.lineHeight || 1.4) * 240)
    const isChoiceBold = styleConfig.choiceStyle === 'bold'

    return {
        default: {
            document: {
                run: {
                    font: primaryFont,
                    size: baseSizeHalfPt,
                    color: textColor,
                },
                paragraph: {
                    spacing: {
                        line: lineSpacing,
                        after: 120,
                    },
                    alignment: isJustified ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
                },
            },
            heading1: {
                run: {
                    font: headerFont,
                    size: headerSizeHalfPt + 4,
                    bold: true,
                    color: accentColor,
                },
                paragraph: {
                    spacing: { before: 360, after: 180 },
                    keepWithNext: true,
                },
            },
            heading2: {
                run: {
                    font: headerFont,
                    size: headerSizeHalfPt,
                    bold: true,
                    color: accentColor,
                },
                paragraph: {
                    spacing: { before: 240, after: 120 },
                    keepWithNext: true,
                },
            },
            heading3: {
                run: {
                    font: headerFont,
                    size: headerSizeHalfPt - 2,
                    bold: true,
                    color: accentColor,
                },
                paragraph: {
                    spacing: { before: 200, after: 100 },
                    keepWithNext: true,
                },
            },
        },
        paragraphStyles: [
            {
                id: 'GamebookParagraph',
                name: 'Paragraf Gry',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    font: primaryFont,
                    size: baseSizeHalfPt,
                    color: textColor,
                },
                paragraph: {
                    spacing: {
                        line: lineSpacing,
                        after: 120,
                    },
                    alignment: isJustified ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
                },
            },
            {
                id: 'GamebookParagraphHeader',
                name: 'Numer Paragrafu (§)',
                basedOn: 'Heading 2',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    font: headerFont,
                    size: headerSizeHalfPt,
                    bold: true,
                    color: accentColor,
                },
                paragraph: {
                    spacing: { before: 300, after: 120 },
                    keepWithNext: true,
                },
            },
            {
                id: 'GamebookChoice',
                name: 'Wybór Paragrafu',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    font: primaryFont,
                    size: baseSizeHalfPt,
                    italics: !isChoiceBold,
                    bold: isChoiceBold,
                },
                paragraph: {
                    indent: { left: 400 },
                    spacing: { after: 80 },
                },
            },
            {
                id: 'GamebookDialogue',
                name: 'Kwestia Dialogowa',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    italics: true,
                },
                paragraph: {
                    indent: { left: 400 },
                    spacing: { after: 100 },
                },
            },
            {
                id: 'GamebookQuote',
                name: 'Cytat',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    italics: true,
                },
                paragraph: {
                    indent: { left: 500 },
                    spacing: { before: 100, after: 120 },
                },
            },
            {
                id: 'GamebookSectionTitle',
                name: 'Tytuł Sekcji Książki',
                basedOn: 'Heading 1',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    font: headerFont,
                    size: headerSizeHalfPt + 4,
                    bold: true,
                    color: accentColor,
                },
                paragraph: {
                    spacing: { before: 400, after: 200 },
                    keepWithNext: true,
                },
            },
            {
                id: 'GamebookEntityItem',
                name: 'Wpis Encyklopedii',
                basedOn: 'Normal',
                next: 'GamebookEntityItem',
                quickFormat: true,
                paragraph: {
                    spacing: { after: 140 },
                },
            },
            {
                id: 'GamebookList',
                name: 'Lista Paragrafowa',
                basedOn: 'Normal',
                next: 'GamebookList',
                quickFormat: true,
                paragraph: {
                    indent: { left: 400 },
                    spacing: { after: 80 },
                },
            },
            {
                id: 'GamebookCombatHeader',
                name: 'Nagłówek Starcia',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    font: headerFont,
                    size: headerSizeHalfPt - 2,
                    bold: true,
                    color: accentColor,
                },
                paragraph: {
                    spacing: { before: 240, after: 120 },
                    keepWithNext: true,
                },
            },
            {
                id: 'GamebookCombatOutcome',
                name: 'Wynik Walki',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                paragraph: {
                    indent: { left: 400 },
                    spacing: { after: 60 },
                },
            },
            {
                id: 'GamebookSeparator',
                name: 'Separator Paragrafów',
                basedOn: 'Normal',
                next: 'GamebookParagraph',
                quickFormat: true,
                run: {
                    color: '777777',
                    size: 18,
                },
                paragraph: {
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 180, after: 240 },
                },
            },
        ],
        characterStyles: [
            {
                id: 'GamebookLocationLink',
                name: 'Odnośnik: Lokacja',
                basedOn: 'Default Paragraph Font',
                quickFormat: true,
                run: {
                    bold: true,
                    color: '8A5314',
                },
            },
            {
                id: 'GamebookCharacterLink',
                name: 'Odnośnik: Postać',
                basedOn: 'Default Paragraph Font',
                quickFormat: true,
                run: {
                    bold: true,
                    color: '1A5675',
                },
            },
            {
                id: 'GamebookItemLink',
                name: 'Odnośnik: Przedmiot',
                basedOn: 'Default Paragraph Font',
                quickFormat: true,
                run: {
                    bold: true,
                    color: '7B2929',
                },
            },
            {
                id: 'GamebookTagLink',
                name: 'Odnośnik: Cecha',
                basedOn: 'Default Paragraph Font',
                quickFormat: true,
                run: {
                    bold: true,
                    color: '555555',
                },
            },
            {
                id: 'GamebookChoiceLink',
                name: 'Odnośnik: Wybór',
                basedOn: 'Default Paragraph Font',
                quickFormat: true,
                run: {
                    bold: true,
                    italics: true,
                    color: accentColor,
                },
            },
            {
                id: 'GamebookCode',
                name: 'Kod źródłowy',
                basedOn: 'Default Paragraph Font',
                quickFormat: true,
                run: {
                    font: 'Consolas',
                    color: '222222',
                },
            },
        ],
    }
}

module.exports = { extractDocxFontName, buildDocxStyles }
