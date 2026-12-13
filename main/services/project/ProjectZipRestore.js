// @ts-check
const fs = require('fs')
const path = require('path')
const AdmZip = require('adm-zip')
const { isPathInsideBase } = require('../../../Utils/fs/fsSecurity')
const { t } = require('../../../Utils/i18n/i18n')
const { slugifyEntityName } = require('../../../Utils/fs/pathSanitizerCjs')
const GitProjectService = require('../GitProjectService')

/**
 * Restores a project from a .zip backup archive into a target directory.
 * Extracts files safely, validates project structure, and opens the restored project.
 *
 * @param {object} options
 * @param {string} options.zipFilePath - Path to the source .zip file
 * @param {string} options.targetDestinationDir - Directory where the project should be extracted
 * @param {(targetPath: string) => Promise<{ success: boolean, path?: string, project?: Record<string, any>, entities?: Record<string, Array<Record<string, any>>>, error?: string }>} openProjectFn
 * @returns {Promise<{ success: boolean, path?: string, project?: Record<string, any>, entities?: Record<string, Array<Record<string, any>>>, error?: string }>}
 */
async function restoreProjectFromZip({ zipFilePath, targetDestinationDir }, openProjectFn) {
    if (!zipFilePath || !fs.existsSync(zipFilePath)) {
        return {
            success: false,
            error: t('error.zip_file_not_found') || 'Nie znaleziono pliku ZIP.',
        }
    }

    if (!targetDestinationDir) {
        return {
            success: false,
            error: t('error.destination_folder_required') || 'Nie wybrano folderu docelowego.',
        }
    }

    try {
        const zip = new AdmZip(zipFilePath)
        const zipEntries = zip.getEntries()

        if (!zipEntries || zipEntries.length === 0) {
            return {
                success: false,
                error: t('error.zip_is_empty') || 'Archiwum ZIP jest puste.',
            }
        }

        let projectJsonEntry = zip.getEntry('project.json')
        if (!projectJsonEntry) {
            projectJsonEntry =
                zipEntries.find(
                    e => !e.isDirectory && /(?:^|[/\\])project\.json$/i.test(e.entryName)
                ) || null
        }

        if (!projectJsonEntry) {
            return {
                success: false,
                error:
                    t('error.zip_missing_project_json') ||
                    'Archiwum ZIP nie zawiera pliku project.json.',
            }
        }

        let projectName = 'RestoredProject'
        try {
            const manifestContent = zip.readAsText(projectJsonEntry)
            const manifest = JSON.parse(manifestContent)
            if (manifest && manifest.name) {
                projectName = manifest.name
            }
        } catch {
            // If reading manifest fails here, proceed and let full validation handle it
        }

        let finalTargetDir = path.resolve(targetDestinationDir)
        if (!fs.existsSync(finalTargetDir)) {
            fs.mkdirSync(finalTargetDir, { recursive: true })
        }

        const existingFiles = fs.readdirSync(finalTargetDir)
        if (existingFiles.length > 0) {
            const baseSlug = slugifyEntityName(projectName) || 'RestoredProject'
            let folderName = baseSlug
            let counter = 1
            while (fs.existsSync(path.join(finalTargetDir, folderName))) {
                folderName = `${baseSlug}_${counter++}`
            }
            finalTargetDir = path.join(finalTargetDir, folderName)
            fs.mkdirSync(finalTargetDir, { recursive: true })
        }

        for (const entry of zipEntries) {
            const normalizedEntry = entry.entryName.replace(/\\/g, '/')
            if (
                normalizedEntry.startsWith('../') ||
                normalizedEntry.startsWith('/') ||
                normalizedEntry.includes('/../')
            ) {
                return {
                    success: false,
                    error: `Wykryto niedozwoloną ścieżkę w pliku ZIP (Zip Slip): ${entry.entryName}`,
                }
            }

            const fullDestPath = path.resolve(finalTargetDir, entry.entryName)
            if (!isPathInsideBase(finalTargetDir, fullDestPath)) {
                return {
                    success: false,
                    error: `Wykryto niedozwoloną ścieżkę w pliku ZIP (Zip Slip): ${entry.entryName}`,
                }
            }
        }

        zip.extractAllTo(finalTargetDir, true)

        let projectDir = finalTargetDir
        if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
            const subdirs = fs
                .readdirSync(finalTargetDir, { withFileTypes: true })
                .filter(dirent => dirent.isDirectory())
                .map(dirent => path.join(finalTargetDir, dirent.name))

            for (const subdir of subdirs) {
                if (fs.existsSync(path.join(subdir, 'project.json'))) {
                    projectDir = subdir
                    break
                }
            }
        }

        if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
            return {
                success: false,
                error:
                    t('error.project_not_found_after_extraction') ||
                    'Nie znaleziono pliku project.json po wypakowaniu archiwum.',
            }
        }

        await GitProjectService.ensureRepository(projectDir, 'init_zip')

        return await openProjectFn(projectDir)
    } catch (err) {
        console.error('Error restoring project from zip:', err)
        return {
            success: false,
            error:
                err instanceof Error
                    ? err.message
                    : 'Wystąpił nieoczekiwany błąd podczas przywracania projektu z archiwum ZIP.',
        }
    }
}

module.exports = { restoreProjectFromZip }
