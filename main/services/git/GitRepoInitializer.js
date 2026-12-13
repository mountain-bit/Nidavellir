// @ts-check
const fs = require('fs')
const os = require('os')
const path = require('path')
const git = require('isomorphic-git')
const { atomicWriteJsonSync, atomicWriteStringSync } = require('../../../Utils/fs/fsSecurity')

const DEFAULT_GIT_SETTINGS = Object.freeze({
    enabled: true,
    commitMode: 'smart', // 'smart' | 'every_save' | 'checkpoints_and_autosave'
    trackAssets: true,
})

const VALID_COMMIT_MODES = new Set(['smart', 'every_save', 'checkpoints_and_autosave'])

const MANDATORY_GITIGNORE_RULES = [
    '*.tmp',
    '*.*.tmp',
    '*.bak',
    '*.swp',
    '*~',
    '.DS_Store',
    'Thumbs.db',
    'ehthumbs.db',
    'Desktop.ini',
]

const DEFAULT_GITIGNORE_CONTENT = `# Nidavellir temporary & atomic write files
*.tmp
*.*.tmp
*.bak
*.swp
*~

# Operating system metadata
.DS_Store
Thumbs.db
ehthumbs.db
Desktop.ini

# Exported publications & archives saved inside project folder
*.zip
*.pdf
*.docx
/Exports/
/Build/
/release/

# External editors & logs
.vscode/
.idea/
*.log
`

const DEFAULT_GITATTRIBUTES_CONTENT = `# Normalize text files to LF to avoid Windows CRLF noise in diffs
*.json text eol=lf
*.md text eol=lf
*.svg text eol=lf

# Treat raster images as binary
*.png binary
*.jpg binary
*.jpeg binary
*.webp binary
*.gif binary
`

const ASSETS_EXCLUDE_START = '# >>> nidavellir-assets-exclude'
const ASSETS_EXCLUDE_END = '# <<< nidavellir-assets-exclude'

/**
 * Resolves the global git preferences file path in Electron userData (or OS temp during tests).
 *
 * @returns {string}
 */
function getGlobalPreferencesPath() {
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
    return path.join(baseDir, 'git-preferences.json')
}

/**
 * Sanitizes a raw settings object into a valid GitSettings record.
 *
 * @param {Record<string, any> | null | undefined} raw
 * @param { { enabled: boolean, commitMode: string, trackAssets: boolean } } [fallback]
 * @returns {{ enabled: boolean, commitMode: 'smart' | 'every_save' | 'checkpoints_and_autosave', trackAssets: boolean }}
 */
function normalizeGitSettings(raw, fallback = DEFAULT_GIT_SETTINGS) {
    const obj = raw && typeof raw === 'object' ? raw : {}
    const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled
    const commitMode = VALID_COMMIT_MODES.has(obj.commitMode)
        ? obj.commitMode
        : /** @type {'smart' | 'every_save' | 'checkpoints_and_autosave'} */ (fallback.commitMode)
    const trackAssets =
        typeof obj.trackAssets === 'boolean' ? obj.trackAssets : fallback.trackAssets

    return {
        enabled,
        commitMode,
        trackAssets,
    }
}

/**
 * Reads effective Git settings for a project (per-project override merged over global defaults).
 *
 * @param {string | null | undefined} [projectDir]
 * @returns {{ enabled: boolean, commitMode: 'smart' | 'every_save' | 'checkpoints_and_autosave', trackAssets: boolean }}
 */
function getGitSettings(projectDir) {
    let globalSettings = { ...DEFAULT_GIT_SETTINGS }
    const globalPath = getGlobalPreferencesPath()
    if (fs.existsSync(globalPath)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(globalPath, 'utf8'))
            globalSettings = normalizeGitSettings(parsed, DEFAULT_GIT_SETTINGS)
        } catch {
            // use defaults
        }
    }

    if (projectDir) {
        const localSettingsPath = path.join(projectDir, '.git', 'nidavellir-settings.json')
        if (fs.existsSync(localSettingsPath)) {
            try {
                const localParsed = JSON.parse(fs.readFileSync(localSettingsPath, 'utf8'))
                return normalizeGitSettings(localParsed, globalSettings)
            } catch {
                // fallback to global
            }
        }
    }

    return globalSettings
}

/**
 * Persists Git settings globally and (if a project repository exists) locally, updating `.git/info/exclude`.
 *
 * @param {string | null | undefined} projectDir
 * @param {Record<string, any>} partialSettings
 * @returns {{ enabled: boolean, commitMode: 'smart' | 'every_save' | 'checkpoints_and_autosave', trackAssets: boolean }}
 */
function saveGitSettings(projectDir, partialSettings) {
    const current = getGitSettings(projectDir)
    const updated = normalizeGitSettings({ ...current, ...(partialSettings || {}) }, current)

    try {
        atomicWriteJsonSync(getGlobalPreferencesPath(), updated)
    } catch (err) {
        console.warn('Could not persist global git preferences:', err)
    }

    if (projectDir && isGitRepository(projectDir)) {
        try {
            const localSettingsPath = path.join(projectDir, '.git', 'nidavellir-settings.json')
            atomicWriteJsonSync(localSettingsPath, updated)
            syncAssetsExclude(projectDir, updated.trackAssets)
        } catch (err) {
            console.warn('Could not persist project git settings:', err)
        }
    }

    return updated
}

/**
 * Checks whether a project folder already contains an initialized `.git` directory.
 *
 * @param {string} projectDir
 * @returns {boolean}
 */
function isGitRepository(projectDir) {
    if (!projectDir || !fs.existsSync(projectDir)) return false
    return fs.existsSync(path.join(projectDir, '.git', 'HEAD'))
}

/**
 * Ensures `.gitignore` and `.gitattributes` exist and protect against temporary file clutter.
 *
 * @param {string} projectDir
 */
function ensureIgnoreAndAttributes(projectDir) {
    const gitignorePath = path.join(projectDir, '.gitignore')
    if (!fs.existsSync(gitignorePath)) {
        atomicWriteStringSync(gitignorePath, DEFAULT_GITIGNORE_CONTENT)
    } else {
        try {
            const existing = fs.readFileSync(gitignorePath, 'utf8')
            const lines = new Set(
                existing
                    .split(/\r?\n/)
                    .map(l => l.trim())
                    .filter(Boolean)
            )
            const missing = MANDATORY_GITIGNORE_RULES.filter(rule => !lines.has(rule))
            if (missing.length > 0) {
                const suffix = existing.endsWith('\n') ? '' : '\n'
                const addition = `${suffix}\n# Nidavellir mandatory temporary rules\n${missing.join('\n')}\n`
                atomicWriteStringSync(gitignorePath, existing + addition)
            }
        } catch {
            // keep existing .gitignore untouched on read error
        }
    }

    const gitattributesPath = path.join(projectDir, '.gitattributes')
    if (!fs.existsSync(gitattributesPath)) {
        atomicWriteStringSync(gitattributesPath, DEFAULT_GITATTRIBUTES_CONTENT)
    }
}

/**
 * Updates `.git/info/exclude` to optionally ignore `Assets/Images/` without dirtying tracked `.gitignore`.
 *
 * @param {string} projectDir
 * @param {boolean} trackAssets
 */
function syncAssetsExclude(projectDir, trackAssets) {
    const gitDir = path.join(projectDir, '.git')
    if (!fs.existsSync(gitDir)) return

    const infoDir = path.join(gitDir, 'info')
    if (!fs.existsSync(infoDir)) {
        fs.mkdirSync(infoDir, { recursive: true })
    }

    const excludePath = path.join(infoDir, 'exclude')
    let content = ''
    if (fs.existsSync(excludePath)) {
        try {
            content = fs.readFileSync(excludePath, 'utf8')
        } catch {
            content = ''
        }
    }

    const blockRegex = new RegExp(
        `\\n?${ASSETS_EXCLUDE_START}[\\s\\S]*?${ASSETS_EXCLUDE_END}\\n?`,
        'g'
    )
    const stripped = content.replace(blockRegex, '').trimEnd()

    if (trackAssets) {
        const next = stripped ? `${stripped}\n` : ''
        if (next !== content) {
            atomicWriteStringSync(excludePath, next)
        }
    } else {
        const block = `${ASSETS_EXCLUDE_START}\nAssets/Images/\nAssets/Images/**\n${ASSETS_EXCLUDE_END}\n`
        const next = stripped ? `${stripped}\n\n${block}` : block
        atomicWriteStringSync(excludePath, next)
    }
}

/**
 * Checks whether a project-relative POSIX path should ever be ignored by Nidavellir's safety filters
 * (defense-in-depth on top of `.gitignore`).
 *
 * @param {string} relPosixPath
 * @param {{ trackAssets?: boolean }} [settings]
 * @returns {boolean}
 */
function shouldIgnoreProjectPath(relPosixPath, settings) {
    if (!relPosixPath) return true
    const clean = relPosixPath.replace(/\\/g, '/').replace(/^\.\//, '')
    if (clean === '.git' || clean.startsWith('.git/')) return true

    const base = path.posix.basename(clean)
    const lowerBase = base.toLowerCase()

    if (
        lowerBase.endsWith('.tmp') ||
        lowerBase.endsWith('.bak') ||
        lowerBase.endsWith('.swp') ||
        lowerBase.endsWith('.log') ||
        lowerBase.endsWith('~') ||
        lowerBase === '.ds_store' ||
        lowerBase === 'thumbs.db' ||
        lowerBase === 'ehthumbs.db' ||
        lowerBase === 'desktop.ini'
    ) {
        return true
    }

    if (
        lowerBase.endsWith('.zip') ||
        lowerBase.endsWith('.pdf') ||
        lowerBase.endsWith('.docx') ||
        clean.startsWith('Exports/') ||
        clean.startsWith('Build/') ||
        clean.startsWith('release/') ||
        clean.startsWith('.vscode/') ||
        clean.startsWith('.idea/')
    ) {
        return true
    }

    if (settings && settings.trackAssets === false && clean.startsWith('Assets/Images/')) {
        return true
    }

    return false
}

/**
 * Resolves the Git commit author from local `.git/config`, `project.json`, or OS user info.
 *
 * @param {string} projectDir
 * @returns {Promise<{ name: string, email: string }>}
 */
async function resolveGitAuthor(projectDir) {
    let gitName = ''
    let gitEmail = ''

    if (isGitRepository(projectDir)) {
        try {
            const cfgName = await git.getConfig({ fs, dir: projectDir, path: 'user.name' })
            if (typeof cfgName === 'string' && cfgName.trim()) {
                gitName = cfgName.trim()
            }
            const cfgEmail = await git.getConfig({ fs, dir: projectDir, path: 'user.email' })
            if (typeof cfgEmail === 'string' && cfgEmail.trim()) {
                gitEmail = cfgEmail.trim()
            }
        } catch {
            // ignore config read error
        }
    }

    if (!gitName) {
        const projectFile = path.join(projectDir, 'project.json')
        if (fs.existsSync(projectFile)) {
            try {
                const proj = JSON.parse(fs.readFileSync(projectFile, 'utf8'))
                const rawAuthor = (proj.author || proj.autor || '').trim()
                if (rawAuthor) {
                    gitName = rawAuthor
                }
            } catch {
                // ignore malformed project.json
            }
        }
    }

    if (!gitName) {
        try {
            const sysUser = os.userInfo().username
            if (sysUser && sysUser.trim()) {
                gitName = sysUser.trim()
            }
        } catch {
            // ignore os.userInfo failure
        }
    }

    return {
        name: gitName || 'Autor Nidavellir',
        email: gitEmail || 'author@nidavellir.local',
    }
}

/**
 * Ensures the project directory has an initialized `.git` repository, `.gitignore`, and `.gitattributes`.
 *
 * @param {string} projectDir
 * @returns {Promise<{ wasInitialized: boolean, settings: { enabled: boolean, commitMode: 'smart' | 'every_save' | 'checkpoints_and_autosave', trackAssets: boolean } }>}
 */
async function ensureRepositoryInitialized(projectDir) {
    const alreadyRepo = isGitRepository(projectDir)
    if (!alreadyRepo) {
        await git.init({
            fs,
            dir: projectDir,
            defaultBranch: 'main',
        })
    }

    const settings = getGitSettings(projectDir)
    ensureIgnoreAndAttributes(projectDir)
    syncAssetsExclude(projectDir, settings.trackAssets)

    return {
        wasInitialized: !alreadyRepo,
        settings,
    }
}

module.exports = {
    DEFAULT_GIT_SETTINGS,
    getGitSettings,
    saveGitSettings,
    isGitRepository,
    ensureIgnoreAndAttributes,
    syncAssetsExclude,
    shouldIgnoreProjectPath,
    resolveGitAuthor,
    ensureRepositoryInitialized,
}
