// @ts-check
const fs = require('fs')
const path = require('path')
const os = require('os')
const { resolveProjectDir } = require('../../../Utils/fs/fsSecurity')
const { ASSETS_IMAGES_DIR } = require('../../../Utils/assets/assetConstants')
const RecentProjectsService = require('../RecentProjectsService')

const DEFAULT_PROJECT_FOLDERS = [
    'NPC',
    'Paragraphs',
    'Items',
    'Locations',
    'Templates',
    'CharacterClasses',
    'Rules',
    'PlayerCharacter',
]

/** @type {string | null} */
let currentProjectDir = null

/**
 * Ensures the project's image assets directory exists (non-entity folder, no meta.json).
 *
 * @param {string} projectDir
 */
function ensureAssetsDirectory(projectDir) {
    const imagesDir = path.join(projectDir, ...ASSETS_IMAGES_DIR.split('/'))
    if (!fs.existsSync(imagesDir)) {
        fs.mkdirSync(imagesDir, { recursive: true })
    }
}

/**
 * Resolves the default workspace directory in Electron userData or temp.
 *
 * @returns {string}
 */
function getDefaultWorkspaceDir() {
    let baseDir = null
    try {
        const electron = require('electron')
        if (electron && electron.app && typeof electron.app.getPath === 'function') {
            baseDir = electron.app.getPath('userData')
        }
    } catch {
        baseDir = null
    }
    if (!baseDir) {
        baseDir = path.join(os.tmpdir(), 'sgp-workspace')
    }
    return path.join(baseDir, 'DefaultProject')
}

/**
 * Sets the currently active project directory path.
 *
 * @param {string | null} dir
 */
function setCurrentProjectDir(dir) {
    currentProjectDir = dir ? resolveProjectDir(dir) : null
}

/**
 * Returns the currently active project directory path.
 * If no active project is set, attempts to restore the most recent valid project
 * or ensures an initial default workspace directory.
 *
 * @param {(dir: string | null) => void} [onSetDir=setCurrentProjectDir]
 * @param {() => string} [getDefaultDir=getDefaultWorkspaceDir]
 * @returns {string | null}
 */
function getCurrentProjectDir(
    onSetDir = setCurrentProjectDir,
    getDefaultDir = getDefaultWorkspaceDir
) {
    if (currentProjectDir && fs.existsSync(currentProjectDir)) {
        return currentProjectDir
    }

    const recents = RecentProjectsService.getRecentProjects()
    for (const recent of recents) {
        if (recent && recent.path && fs.existsSync(recent.path)) {
            try {
                const stat = fs.statSync(recent.path)
                const dir = stat.isDirectory() ? recent.path : path.dirname(recent.path)
                if (fs.existsSync(dir)) {
                    onSetDir(dir)
                    return currentProjectDir
                }
            } catch {
                // ignore invalid path and check next
            }
        }
    }

    const defaultDir = getDefaultDir()
    if (defaultDir) {
        try {
            if (!fs.existsSync(defaultDir)) {
                fs.mkdirSync(defaultDir, { recursive: true })
            }
            const projectFile = path.join(defaultDir, 'project.json')
            if (!fs.existsSync(projectFile)) {
                const defaultProjectData = {
                    name: 'Domyślny Projekt',
                    descriptionPaths: [],
                    dataPaths: [],
                }
                fs.writeFileSync(projectFile, JSON.stringify(defaultProjectData, null, 2))
            }
            ensureAssetsDirectory(defaultDir)
            onSetDir(defaultDir)
            return currentProjectDir
        } catch (err) {
            console.error('Error initializing default project dir:', err)
        }
    }

    return currentProjectDir
}

module.exports = {
    DEFAULT_PROJECT_FOLDERS,
    ensureAssetsDirectory,
    getDefaultWorkspaceDir,
    getCurrentProjectDir,
    setCurrentProjectDir,
}
