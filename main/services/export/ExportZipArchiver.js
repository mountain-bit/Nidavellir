// @ts-check
const fs = require('fs')
const path = require('path')
const electron = require('electron')
const dialog = electron?.dialog || electron?.remote?.dialog
const { resolveProjectDir } = require('../../../Utils/fs/fsSecurity')

/** @type {any} */
let _archiver = null

/**
 * Lazily loads the archiver module.
 *
 * @returns {Promise<any>}
 */
async function getArchiver() {
    if (!_archiver) {
        const mod = await import('archiver')
        _archiver = mod.default || mod
    }
    return _archiver
}

/**
 * Exports the entire project folder to a .zip archive.
 *
 * @param {object} payload
 * @param {string} payload.projectPath
 * @param {boolean} [payload.includeImages=true]
 * @param {string} [payload.defaultName='Projekt_Gry']
 * @returns {Promise<{success: boolean, canceled?: boolean, filePath?: string, bytes?: number, error?: string}>}
 */
async function exportProjectZip({
    projectPath,
    includeImages = true,
    defaultName = 'Projekt_Gry',
}) {
    try {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir || !fs.existsSync(projectDir)) {
            return { success: false, error: 'Nie znaleziono katalogu projektu' }
        }

        const cleanName = defaultName.replace(/[^a-zA-Z0-9_\u00C0-\u017F-]/g, '_')
        const { canceled, filePath } = await dialog.showSaveDialog({
            title: 'Eksportuj projekt do archiwum ZIP',
            defaultPath: `${cleanName}_backup.zip`,
            filters: [{ name: 'Archiwum ZIP', extensions: ['zip'] }],
        })

        if (canceled || !filePath) {
            return { success: false, canceled: true }
        }

        const archiverFn = await getArchiver()

        return await new Promise((resolve, reject) => {
            const output = fs.createWriteStream(filePath)
            const archive = archiverFn('zip', {
                zlib: { level: 9 },
            })

            output.on('close', () => {
                resolve({ success: true, filePath, bytes: archive.pointer() })
            })

            archive.on('error', (/** @type {Error} */ err) => {
                reject(err)
            })

            archive.pipe(output)

            const entityFolders = [
                'Paragraphs',
                'NPC',
                'Items',
                'Locations',
                'Templates',
                'CharacterClasses',
                'Rules',
                'PlayerCharacter',
            ]

            const projectJson = path.join(projectDir, 'project.json')
            if (fs.existsSync(projectJson)) {
                archive.file(projectJson, { name: 'project.json' })
            }

            for (const folder of entityFolders) {
                const fullFolder = path.join(projectDir, folder)
                if (fs.existsSync(fullFolder)) {
                    archive.directory(fullFolder, folder)
                }
            }

            if (includeImages) {
                const assetsDir = path.join(projectDir, 'Assets')
                if (fs.existsSync(assetsDir)) {
                    archive.directory(assetsDir, 'Assets')
                }
            }

            archive.finalize()
        })
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error),
        }
    }
}

module.exports = { exportProjectZip }
