// @ts-check
const fs = require('fs')
const electron = require('electron')
const dialog = electron?.dialog || electron?.remote?.dialog
const BrowserWindow = electron?.BrowserWindow || electron?.remote?.BrowserWindow

/**
 * Exports formatted gamebook to a print-ready PDF using Electron's native printToPDF.
 *
 * @param {object} payload
 * @param {string} [payload.defaultName='Gra_Paragrafowa']
 * @param {string} payload.htmlContent - Full HTML document with styled print layout
 * @param {Record<string, any>} [payload.styleConfig={}] - Page dimensions and print parameters
 * @returns {Promise<{success: boolean, canceled?: boolean, filePath?: string, bytes?: number, error?: string}>}
 */
async function exportProjectPdf({
    defaultName = 'Gra_Paragrafowa',
    htmlContent,
    styleConfig = {},
}) {
    /** @type {Electron.BrowserWindow | null} */
    let printWin = null
    try {
        const cleanName = defaultName.replace(/[^a-zA-Z0-9_\u00C0-\u017F-]/g, '_')
        const { canceled, filePath } = await dialog.showSaveDialog({
            title: 'Eksportuj książkę do pliku PDF',
            defaultPath: `${cleanName}.pdf`,
            filters: [{ name: 'Dokument PDF', extensions: ['pdf'] }],
        })

        if (canceled || !filePath) {
            return { success: false, canceled: true }
        }

        printWin = new BrowserWindow({
            show: false,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
            },
        })

        const base64Html = Buffer.from(htmlContent, 'utf-8').toString('base64')
        await printWin.loadURL(`data:text/html;charset=utf-8;base64,${base64Html}`)

        await new Promise(resolve => setTimeout(resolve, 600))

        const pageSize =
            styleConfig.pageFormat === 'A4' ? 'A4' : styleConfig.pageFormat === 'B5' ? 'B5' : 'A5'
        const isLandscape = styleConfig.pageOrientation === 'landscape'

        const pdfBuffer = await printWin.webContents.printToPDF({
            pageSize,
            landscape: isLandscape,
            printBackground: true,
            margins: {
                marginType: 'none',
            },
        })

        fs.writeFileSync(filePath, pdfBuffer)

        return { success: true, filePath, bytes: pdfBuffer.length }
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
        }
    } finally {
        if (printWin && !printWin.isDestroyed()) {
            printWin.destroy()
        }
    }
}

module.exports = { exportProjectPdf }
