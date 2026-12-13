// @ts-check
const fs = require('fs')
const path = require('path')
const {
    resolveProjectDir,
    isPathInsideBase,
    validateProjectData,
} = require('../../../Utils/fs/fsSecurity')
const { t } = require('../../../Utils/i18n/i18n')
const RecentProjectsService = require('../RecentProjectsService')
const GitProjectService = require('../GitProjectService')
const {
    DEFAULT_PROJECT_FOLDERS,
    ensureAssetsDirectory,
    setCurrentProjectDir,
} = require('./ProjectWorkspaceStore')

/**
 * Opens and loads a project, validating files and loading all entity records.
 *
 * @param {string} targetPath
 * @param {(dir: string | null) => void} [onSetDir=setCurrentProjectDir]
 * @returns {Promise<{ success: boolean, path?: string, project?: Record<string, any>, entities?: Record<string, Array<Record<string, any>>>, files?: Record<string, string>, error?: string }>}
 */
async function openProject(targetPath, onSetDir = setCurrentProjectDir) {
    const defaultNotFoundError = 'Project not found.'

    if (!targetPath) {
        return { success: false, error: t('error.project_not_found') || defaultNotFoundError }
    }

    const projectDir = resolveProjectDir(targetPath)
    if (!projectDir) {
        return { success: false, error: t('error.project_not_found') || defaultNotFoundError }
    }

    let resolvedProjectFile = targetPath
    try {
        const stat = fs.statSync(targetPath)
        if (stat.isDirectory()) {
            resolvedProjectFile = path.join(targetPath, 'project.json')
        }
    } catch {
        return { success: false, error: t('error.project_not_found') || defaultNotFoundError }
    }

    if (!fs.existsSync(resolvedProjectFile)) {
        return { success: false, error: t('error.project_not_found') || defaultNotFoundError }
    }

    try {
        /** @type {Record<string, any>} */
        let projectData
        try {
            const fileContent = fs.readFileSync(resolvedProjectFile, 'utf8')
            projectData = JSON.parse(fileContent)
        } catch {
            return {
                success: false,
                error: 'Could not read or parse project.json file.',
            }
        }

        if (!validateProjectData(projectData)) {
            return {
                success: false,
                error: 'Invalid project file structure. The file must contain: name (string), descriptionPaths (array), dataPaths (array).',
            }
        }

        /** @type {Record<string, Array<Record<string, any>>>} */
        const entities = {}
        /** @type {Record<string, string>} */
        const files = {}
        const dataPaths = [...(projectData.dataPaths || projectData.sciezkiDanych || [])]

        for (const folder of DEFAULT_PROJECT_FOLDERS) {
            const relMeta = `./${folder}/meta.json`
            if (!dataPaths.includes(relMeta)) {
                const absMeta = path.join(projectDir, folder, 'meta.json')
                if (fs.existsSync(absMeta)) {
                    dataPaths.push(relMeta)
                }
            }
        }

        for (const sciezka of dataPaths) {
            const metaPath = path.resolve(projectDir, sciezka)
            if (!isPathInsideBase(projectDir, metaPath)) {
                return {
                    success: false,
                    error: `Unauthorized meta.json path: ${sciezka}`,
                }
            }

            if (!fs.existsSync(metaPath)) {
                return {
                    success: false,
                    error: `Missing meta.json file: ${metaPath}`,
                }
            }

            /** @type {Record<string, any>} */
            let metaData
            try {
                const metaContent = fs.readFileSync(metaPath, 'utf8')
                metaData = JSON.parse(metaContent)
            } catch {
                return {
                    success: false,
                    error: `Could not parse meta.json: ${metaPath}`,
                }
            }

            const metaDir = path.dirname(metaPath)
            const folderName = path.basename(metaDir)

            if (!entities[folderName]) {
                entities[folderName] = []
            }

            const elementList = Array.isArray(metaData.elements)
                ? metaData.elements
                : Array.isArray(metaData.elementy)
                  ? metaData.elementy
                  : []

            const seenElementIds = new Set()
            for (const element of elementList) {
                const elementPath = path.resolve(metaDir, element)
                if (!isPathInsideBase(projectDir, elementPath)) {
                    console.warn(`Skipped unauthorized element path: ${element}`)
                    continue
                }

                if (!fs.existsSync(elementPath)) {
                    console.warn(`Skipped missing element file: ${elementPath}`)
                    continue
                }

                /** @type {Record<string, any>} */
                let elementData
                try {
                    const elementContent = fs.readFileSync(elementPath, 'utf8')
                    elementData = JSON.parse(elementContent)
                } catch {
                    console.warn(`Could not parse element file: ${elementPath}`)
                    continue
                }

                if (typeof elementData !== 'object' || elementData === null) {
                    console.warn(`Invalid element data structure: ${elementPath}`)
                    continue
                }

                if (elementData.id) {
                    if (seenElementIds.has(elementData.id)) {
                        console.warn(
                            `Skipped duplicate element id ${elementData.id} from: ${elementPath}`
                        )
                        continue
                    }
                    seenElementIds.add(elementData.id)
                }

                // Load companion Markdown files from disk into the returned files map
                // (disk .md is authoritative; legacy inline block.text is migrated if .md is absent)
                const elementDir = path.dirname(elementPath)
                const descBlocks = [elementData.description, elementData.content].filter(
                    b => b && typeof b === 'object'
                )
                for (const block of descBlocks) {
                    const relMd =
                        typeof block.filePath === 'string' && block.filePath
                            ? block.filePath
                            : typeof block.textPath === 'string' && block.textPath
                              ? block.textPath
                              : ''
                    const legacyInlineText = typeof block.text === 'string' ? block.text : ''
                    delete block.text

                    if (!relMd) continue

                    const normalizedKey = relMd.replace(/\\/g, '/').replace(/^\.\//, '').trim()
                    const candidates = [
                        path.resolve(projectDir, relMd),
                        path.resolve(elementDir, path.basename(relMd)),
                    ]
                    let loadedFromDisk = false
                    for (const mdFullPath of candidates) {
                        if (isPathInsideBase(projectDir, mdFullPath) && fs.existsSync(mdFullPath)) {
                            try {
                                const diskKey = path
                                    .relative(projectDir, mdFullPath)
                                    .replace(/\\/g, '/')
                                files[diskKey || normalizedKey] = fs.readFileSync(
                                    mdFullPath,
                                    'utf8'
                                )
                                loadedFromDisk = true
                            } catch {
                                // ignore unreadable markdown
                            }
                            break
                        }
                    }

                    if (!loadedFromDisk && legacyInlineText && normalizedKey) {
                        files[normalizedKey] = legacyInlineText
                    }
                }

                entities[folderName].push(elementData)
            }
        }

        const projectName = projectData.name || path.basename(projectDir)
        RecentProjectsService.saveRecentProject(resolvedProjectFile, projectName)

        if (projectData.editor) {
            if (!projectData.customStyles && Array.isArray(projectData.editor.customStyles)) {
                projectData.customStyles = projectData.editor.customStyles
            }
            if (!projectData.customFonts && Array.isArray(projectData.editor.customFonts)) {
                projectData.customFonts = projectData.editor.customFonts
            }
        }

        ensureAssetsDirectory(projectDir)
        onSetDir(projectDir)

        await GitProjectService.ensureRepository(projectDir, 'init_legacy')

        return {
            success: true,
            path: resolvedProjectFile,
            project: projectData,
            entities,
            files,
        }
    } catch (err) {
        console.error('Unexpected error while opening project:', err)
        return {
            success: false,
            error: 'An unexpected error occurred while opening the project.',
        }
    }
}

module.exports = { openProject }
