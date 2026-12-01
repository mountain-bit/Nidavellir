// @ts-check
const { exportProjectZip } = require('./export/ExportZipArchiver')
const { exportProjectPdf } = require('./export/ExportPdfWriter')
const { exportProjectDocx } = require('./export/ExportDocxWriter')
const { extractDocxFontName, buildDocxStyles } = require('./export/ExportDocxStyles')
const { parseInlineMarkdownToRuns } = require('./export/ExportDocxInlineParser')
const { parseMarkdownToDocxParagraphs } = require('./export/ExportDocxMarkdownParser')

/**
 * Facade for main-process project and gamebook export operations (ZIP, DOCX, PDF).
 */
class ExportService {
    /**
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {boolean} [payload.includeImages=true]
     * @param {string} [payload.defaultName='Projekt_Gry']
     * @returns {Promise<{success: boolean, canceled?: boolean, filePath?: string, bytes?: number, error?: string}>}
     */
    static async exportProjectZip(payload) {
        return exportProjectZip(payload)
    }

    /**
     * @param {string} [fontFamily]
     * @param {string} [fallback='Georgia']
     * @returns {string}
     */
    static extractDocxFontName(fontFamily, fallback = 'Georgia') {
        return extractDocxFontName(fontFamily, fallback)
    }

    /**
     * @param {Record<string, any>} [styleConfig={}]
     * @returns {Record<string, any>}
     */
    static buildDocxStyles(styleConfig = {}) {
        return buildDocxStyles(styleConfig)
    }

    /**
     * @param {object} payload
     * @param {string} [payload.defaultName='Gra_Paragrafowa']
     * @param {Record<string, any>} payload.bookData
     * @param {Record<string, any>} [payload.styleConfig={}]
     * @param {string} [payload.projectPath]
     * @returns {Promise<{success: boolean, canceled?: boolean, filePath?: string, bytes?: number, error?: string}>}
     */
    static async exportProjectDocx(payload) {
        return exportProjectDocx(payload)
    }

    /**
     * @param {object} payload
     * @param {string} [payload.defaultName='Gra_Paragrafowa']
     * @param {string} payload.htmlContent
     * @param {Record<string, any>} [payload.styleConfig={}]
     * @returns {Promise<{success: boolean, canceled?: boolean, filePath?: string, bytes?: number, error?: string}>}
     */
    static async exportProjectPdf(payload) {
        return exportProjectPdf(payload)
    }
}

ExportService.parseMarkdownToDocxParagraphs = parseMarkdownToDocxParagraphs
ExportService.parseInlineMarkdownToRuns = parseInlineMarkdownToRuns

module.exports = ExportService
