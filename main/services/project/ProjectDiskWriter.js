// @ts-check
const fs = require('fs')
const path = require('path')
const {
    resolveProjectDir,
    isPathInsideBase,
    atomicWriteJsonSync,
    atomicWriteStringSync,
} = require('../../../Utils/fs/fsSecurity')
const {
    slugifyEntityName,
    generateUniqueSlug,
    formatDescriptionFileName,
} = require('../../../Utils/fs/pathSanitizerCjs')
const RecentProjectsService = require('../RecentProjectsService')
const GitProjectService = require('../GitProjectService')
const {
    DEFAULT_PROJECT_FOLDERS,
    ensureAssetsDirectory,
    setCurrentProjectDir,
} = require('./ProjectWorkspaceStore')

/**
 * Creates a new gamebook project directory structure with default folders and metadata.
 *
 * @param {Record<string, any>} projectDetails
 * @param {(dir: string | null) => void} [onSetDir=setCurrentProjectDir]
 * @returns {Promise<{ success: boolean, path?: string, error?: string }>}
 */
async function createProject(projectDetails, onSetDir = setCurrentProjectDir) {
    const { id, name, author, projectPath } = projectDetails || {}

    if (!projectPath) {
        return { success: false, error: 'No project path selected.' }
    }

    const projectFile = path.join(projectPath, 'project.json')

    try {
        const dataPaths = []

        for (const folder of DEFAULT_PROJECT_FOLDERS) {
            const dirPath = path.join(projectPath, folder)
            if (!fs.existsSync(dirPath)) {
                fs.mkdirSync(dirPath, { recursive: true })
            }

            const metaPath = path.join(dirPath, 'meta.json')
            const metaData = {
                description: `Folder for ${folder}`,
                path: `./${folder}`,
                descriptionPaths: [],
                imagePaths: [],
                elements: [],
            }
            fs.writeFileSync(metaPath, JSON.stringify(metaData, null, 2))
            dataPaths.push(`./${folder}/meta.json`)
        }

        const projectName = name || path.basename(projectPath)
        const projectAuthor = author || ''

        const projectData = {
            id: id || 'new_project',
            name: projectName,
            author: projectAuthor,
            version: '1.0.0',
            descriptionPaths: [],
            dataPaths,
        }

        ensureAssetsDirectory(projectPath)

        fs.writeFileSync(projectFile, JSON.stringify(projectData, null, 2))
        RecentProjectsService.saveRecentProject(projectFile, projectData.name)
        onSetDir(projectPath)

        await GitProjectService.ensureRepository(projectPath, 'init')

        return { success: true, path: projectFile }
    } catch (err) {
        console.error('Error creating project structure:', err)
        return {
            success: false,
            error:
                err instanceof Error
                    ? err.message
                    : 'An error occurred while saving the project structure.',
        }
    }
}

/**
 * Updates and saves project manifest (project.json).
 *
 * @param {string} projectPath - Path to project folder or project.json
 * @param {Record<string, any>} projectData - Project metadata to persist
 * @param {(dir: string | null) => void} [onSetDir=setCurrentProjectDir]
 * @returns {Promise<{ success: boolean, path?: string, error?: string }>}
 */
async function saveProject(projectPath, projectData, onSetDir = setCurrentProjectDir) {
    if (!projectPath) {
        return { success: false, error: 'No project path specified.' }
    }

    const projectDir = resolveProjectDir(projectPath)
    if (!projectDir) {
        return { success: false, error: 'Project folder not found.' }
    }

    const projectFile = path.join(projectDir, 'project.json')

    try {
        /** @type {Record<string, any>} */
        let existingData = {}
        if (fs.existsSync(projectFile)) {
            try {
                existingData = JSON.parse(fs.readFileSync(projectFile, 'utf8'))
            } catch {
                existingData = {}
            }
        }

        const incoming = projectData || {}
        /** @type {Record<string, any>} */
        const updatedData = {
            ...existingData,
            ...incoming,
            id: incoming.id || existingData.id || 'project',
            name: incoming.name || existingData.name || path.basename(projectDir),
            author: incoming.author ?? existingData.author ?? '',
            version: incoming.version ?? existingData.version ?? '1.0.0',
            descriptionPaths: incoming.descriptionPaths ?? existingData.descriptionPaths ?? [],
            dataPaths: incoming.dataPaths ?? existingData.dataPaths ?? [],
        }

        if (incoming.editor) {
            updatedData.editor = incoming.editor
        } else if (incoming.customStyles || incoming.customFonts) {
            updatedData.editor = {
                customStyles: incoming.customStyles || [],
                customFonts: incoming.customFonts || [],
            }
        }

        atomicWriteJsonSync(projectFile, updatedData)
        RecentProjectsService.saveRecentProject(projectFile, updatedData.name)
        onSetDir(projectDir)

        await GitProjectService.recordProjectCommit(projectDir, { trigger: 'manual_save' })

        return { success: true, path: projectFile }
    } catch (err) {
        console.error('Error saving project manifest:', err)
        return {
            success: false,
            error:
                err instanceof Error ? err.message : 'An error occurred while saving project.json.',
        }
    }
}

/**
 * Rounds finite numbers to at most 2 decimal places to prevent sub-pixel float jitter in JSON diffs.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
function roundCoord(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return value
    return Math.round(value * 100) / 100
}

/**
 * Normalizes position/size geometry fields in place on an entity or scene object.
 *
 * @param {Record<string, any>} obj
 */
function normalizeEntityGeometry(obj) {
    if (!obj || typeof obj !== 'object') return
    if (obj.position && typeof obj.position === 'object') {
        if (typeof obj.position.x === 'number') obj.position.x = roundCoord(obj.position.x)
        if (typeof obj.position.y === 'number') obj.position.y = roundCoord(obj.position.y)
    }
    if (typeof obj.width === 'number') obj.width = roundCoord(obj.width)
    if (typeof obj.height === 'number') obj.height = roundCoord(obj.height)
}

/**
 * Writes UTF-8 string content atomically only when the file does not exist or its content changed.
 * Preserves existing file mtimes so Git stat-cache checks stay fast on large projects.
 *
 * @param {string} targetPath
 * @param {string} content
 */
function writeStringIfChangedSync(targetPath, content) {
    const next = content ?? ''
    if (fs.existsSync(targetPath)) {
        try {
            if (fs.readFileSync(targetPath, 'utf8') === next) {
                return
            }
        } catch {
            // fall through to overwrite
        }
    }
    atomicWriteStringSync(targetPath, next)
}

/**
 * Writes JSON content atomically only when the serialized output differs from disk.
 *
 * @param {string} targetPath
 * @param {unknown} data
 */
function writeJsonIfChangedSync(targetPath, data) {
    writeStringIfChangedSync(targetPath, JSON.stringify(data, null, 2))
}

/**
 * Looks up a markdown string in payload.files using flexible relative path normalization.
 *
 * @param {Record<string, string> | undefined} filesMap
 * @param {...(string | undefined)} candidatePaths
 * @returns {string | undefined}
 */
function lookupPayloadFile(filesMap, ...candidatePaths) {
    if (!filesMap || typeof filesMap !== 'object') return undefined
    for (const raw of candidatePaths) {
        if (!raw || typeof raw !== 'string') continue
        if (typeof filesMap[raw] === 'string') return filesMap[raw]
        const norm = raw.replace(/\\/g, '/').replace(/^\.\//, '').trim()
        if (!norm) continue
        if (typeof filesMap[norm] === 'string') return filesMap[norm]
        if (typeof filesMap[`./${norm}`] === 'string') return filesMap[`./${norm}`]
    }
    return undefined
}

/**
 * Persists an array of entities into a category folder, updating meta.json and .md files.
 *
 * @param {string} projectDir
 * @param {string} category
 * @param {Array<Record<string, any>>} items
 * @param {Record<string, any>} updatedProject
 * @param {Record<string, string>} [filesMap]
 */
function persistCategoryEntities(projectDir, category, items, updatedProject, filesMap) {
    if (!Array.isArray(items)) return

    const categoryDir = path.join(projectDir, category)
    if (!isPathInsideBase(projectDir, categoryDir)) return
    if (!fs.existsSync(categoryDir)) {
        fs.mkdirSync(categoryDir, { recursive: true })
    }

    const metaPath = path.join(categoryDir, 'meta.json')
    /** @type {Record<string, any>} */
    let metaData = {
        description: `Folder for ${category}`,
        path: `./${category}`,
        descriptionPaths: [],
        imagePaths: [],
        elements: [],
    }

    if (fs.existsSync(metaPath)) {
        try {
            metaData = JSON.parse(fs.readFileSync(metaPath, 'utf8'))
            if (!Array.isArray(metaData.elements)) metaData.elements = []
        } catch {
            // ignore and use default
        }
    }

    const elementPaths = []
    const existingFolderNames = new Set()

    for (const item of items) {
        if (!item || typeof item !== 'object') continue

        let folderSlug = ''
        if (item.id) {
            folderSlug = slugifyEntityName(String(item.id))
        } else if (item.description && typeof item.description.filePath === 'string') {
            const parts = item.description.filePath.replace(/\\/g, '/').split('/')
            const catIdx = parts.findIndex(
                (/** @type {string} */ p) => p.toLowerCase() === category.toLowerCase()
            )
            if (catIdx !== -1 && parts[catIdx + 1]) {
                folderSlug = parts[catIdx + 1]
            }
        }

        if (!folderSlug) {
            const nameSource =
                item.id || item.title || item.name || `${category.toLowerCase()}_item`
            const base = slugifyEntityName(String(nameSource))
            folderSlug = generateUniqueSlug(base, cand => existingFolderNames.has(cand))
        }

        existingFolderNames.add(folderSlug)

        if (item.description && typeof item.description.filePath === 'string') {
            const parts = item.description.filePath.replace(/\\/g, '/').split('/')
            const catIdx = parts.findIndex(
                (/** @type {string} */ p) => p.toLowerCase() === category.toLowerCase()
            )
            if (catIdx !== -1 && parts[catIdx + 1] && parts[catIdx + 1] !== folderSlug) {
                const oldFolderSlug = parts[catIdx + 1]
                const oldDir = path.join(categoryDir, oldFolderSlug)
                if (isPathInsideBase(projectDir, oldDir) && fs.existsSync(oldDir)) {
                    try {
                        fs.rmSync(oldDir, { recursive: true, force: true })
                    } catch (e) {
                        console.warn(
                            `Could not remove obsolete duplicate entity folder ${oldDir}:`,
                            e
                        )
                    }
                }
            }
        }

        const entityDir = path.join(categoryDir, folderSlug)
        if (!isPathInsideBase(projectDir, entityDir)) continue
        const entityDirExisted = fs.existsSync(entityDir)
        if (!entityDirExisted) {
            fs.mkdirSync(entityDir, { recursive: true })
        }

        const entityTitle = item.title || item.name || folderSlug
        const descFileName = formatDescriptionFileName(category, entityTitle)
        const descRelPath = `./${category}/${folderSlug}/${descFileName}`
        const descFullPath = path.join(entityDir, descFileName)

        const previousFilePath =
            (item.description &&
                typeof item.description === 'object' &&
                (item.description.filePath || item.description.textPath)) ||
            (item.content &&
                typeof item.content === 'object' &&
                (item.content.filePath || item.content.textPath)) ||
            ''

        const fromFilesMap = lookupPayloadFile(filesMap, descRelPath, previousFilePath)

        let descText = ''
        if (typeof fromFilesMap === 'string') {
            descText = fromFilesMap
        } else if (typeof item.description === 'string') {
            descText = item.description
            item.description = { summary: '' }
        } else if (item.description && typeof item.description === 'object') {
            descText = item.description.text || ''
        } else if (item.content && typeof item.content === 'object') {
            descText = item.content.text || ''
            if (!item.description) item.description = { ...item.content }
        }

        if (!item.description || typeof item.description !== 'object') {
            item.description = {}
        }
        delete item.description.text
        item.description.filePath = descRelPath
        item.description.textPath = descRelPath

        if (item.content && typeof item.content === 'object') {
            delete item.content.text
            item.content.filePath = descRelPath
            item.content.textPath = descRelPath
        }

        if (typeof descText === 'string' && descText.length > 0) {
            writeStringIfChangedSync(descFullPath, descText)
        }

        // Remove stale Description_*.md files left behind after an entity title/name rename
        if (entityDirExisted) {
            try {
                const entriesInEntity = fs.readdirSync(entityDir, { withFileTypes: true })
                for (const entry of entriesInEntity) {
                    if (
                        entry.isFile() &&
                        entry.name !== descFileName &&
                        entry.name.startsWith('Description_') &&
                        entry.name.endsWith('.md')
                    ) {
                        const staleMdPath = path.join(entityDir, entry.name)
                        if (isPathInsideBase(entityDir, staleMdPath)) {
                            fs.unlinkSync(staleMdPath)
                        }
                    }
                }
            } catch {
                // ignore cleanup errors on non-critical stale markdown files
            }
        }

        normalizeEntityGeometry(item)

        const elementJsonPath = path.join(entityDir, 'element.json')
        writeJsonIfChangedSync(elementJsonPath, item)

        elementPaths.push(`./${folderSlug}/element.json`)
    }

    // Remove orphaned entity subdirectories that were deleted from the project
    try {
        const categoryEntries = fs.readdirSync(categoryDir, { withFileTypes: true })
        for (const dirent of categoryEntries) {
            if (!dirent.isDirectory()) continue
            if (existingFolderNames.has(dirent.name)) continue
            const candidateOrphanDir = path.join(categoryDir, dirent.name)
            const candidateElementJson = path.join(candidateOrphanDir, 'element.json')
            if (
                isPathInsideBase(categoryDir, candidateOrphanDir) &&
                fs.existsSync(candidateElementJson)
            ) {
                fs.rmSync(candidateOrphanDir, { recursive: true, force: true })
            }
        }
    } catch (err) {
        console.warn(`Could not clean orphaned folders in ${categoryDir}:`, err)
    }

    metaData.elements = elementPaths
    writeJsonIfChangedSync(metaPath, metaData)

    const relMetaPath = `./${category}/meta.json`
    if (!updatedProject.dataPaths.includes(relMetaPath)) {
        updatedProject.dataPaths.push(relMetaPath)
    }
}

/**
 * Atomically saves the entire project state including paragraphs, scenes,
 * worldbuilding entities, markdown files, and project.json manifest.
 *
 * @param {string} projectPath - Path to project folder or project.json
 * @param {Record<string, any>} payload - Complete project data payload to persist
 * @param {(dir: string | null) => void} [onSetDir=setCurrentProjectDir]
 * @returns {Promise<{ success: boolean, path?: string, error?: string }>}
 */
async function saveFullProject(projectPath, payload, onSetDir = setCurrentProjectDir) {
    if (!projectPath) {
        return { success: false, error: 'No project path specified.' }
    }

    if (!payload || typeof payload !== 'object') {
        return { success: false, error: 'Invalid project payload.' }
    }

    const projectDir = resolveProjectDir(projectPath)
    if (!projectDir) {
        return { success: false, error: 'Project folder not found.' }
    }

    try {
        const projectFile = path.join(projectDir, 'project.json')
        /** @type {Record<string, any>} */
        let existingProject = {}
        if (fs.existsSync(projectFile)) {
            try {
                existingProject = JSON.parse(fs.readFileSync(projectFile, 'utf8'))
            } catch {
                existingProject = {}
            }
        }

        const incomingProject = payload?.project || {}
        /** @type {Record<string, any>} */
        const updatedProject = {
            ...existingProject,
            ...incomingProject,
            id: incomingProject.id || existingProject.id || 'project',
            name: incomingProject.name || existingProject.name || path.basename(projectDir),
            author: incomingProject.author ?? existingProject.author ?? '',
            version: incomingProject.version ?? existingProject.version ?? '1.0.0',
            descriptionPaths:
                incomingProject.descriptionPaths ?? existingProject.descriptionPaths ?? [],
            dataPaths: [...(incomingProject.dataPaths ?? existingProject.dataPaths ?? [])],
        }

        if (incomingProject.editor) {
            updatedProject.editor = incomingProject.editor
        } else if (incomingProject.customStyles || incomingProject.customFonts) {
            updatedProject.editor = {
                customStyles: incomingProject.customStyles || [],
                customFonts: incomingProject.customFonts || [],
            }
        }

        const incomingScenes = payload?.scenes || incomingProject.scenes || []
        const incomingGraph = payload?.graph || incomingProject.graph || {}
        const normalizedScenes = Array.isArray(incomingScenes)
            ? incomingScenes
            : incomingGraph.scenes || []
        for (const sceneObj of normalizedScenes) {
            if (sceneObj && typeof sceneObj === 'object') {
                normalizeEntityGeometry(sceneObj)
            }
        }
        updatedProject.graph = {
            ...incomingGraph,
            scenes: normalizedScenes,
        }

        const incomingFiles =
            payload?.files && typeof payload.files === 'object' ? payload.files : undefined

        if (Array.isArray(payload?.paragraphs)) {
            persistCategoryEntities(
                projectDir,
                'Paragraphs',
                payload.paragraphs,
                updatedProject,
                incomingFiles
            )
        }

        if (payload?.entities && typeof payload.entities === 'object') {
            for (const [category, items] of Object.entries(payload.entities)) {
                persistCategoryEntities(projectDir, category, items, updatedProject, incomingFiles)
            }
        }

        if (payload?.files && typeof payload.files === 'object') {
            for (const [relPath, content] of Object.entries(payload.files)) {
                if (typeof relPath === 'string' && typeof content === 'string') {
                    const fullPath = path.resolve(projectDir, relPath)
                    if (isPathInsideBase(projectDir, fullPath)) {
                        writeStringIfChangedSync(fullPath, content)
                    }
                }
            }
        }

        writeJsonIfChangedSync(projectFile, updatedProject)
        RecentProjectsService.saveRecentProject(projectFile, updatedProject.name)
        onSetDir(projectDir)

        const gitOpts =
            payload?.gitOptions && typeof payload.gitOptions === 'object' ? payload.gitOptions : {}
        if (!gitOpts.skipCommit) {
            const commitTrigger =
                gitOpts.trigger || (gitOpts.isAutoSave ? 'auto_save' : 'manual_save')
            await GitProjectService.recordProjectCommit(projectDir, {
                trigger: commitTrigger,
                customTitle: gitOpts.customTitle,
                customDescription: gitOpts.customDescription,
            })
        }

        return { success: true, path: projectFile }
    } catch (err) {
        console.error('Error in saveFullProject:', err)
        return {
            success: false,
            error:
                err instanceof Error
                    ? err.message
                    : 'An error occurred while saving the full project.',
        }
    }
}

module.exports = {
    createProject,
    saveProject,
    saveFullProject,
}
