// @ts-check
const fs = require('fs')
const path = require('path')
const git = require('isomorphic-git')
const { isPathInsideBase, atomicWriteJsonSync } = require('../../../Utils/fs/fsSecurity')
const { classifyProjectPath, parseCommitMessage } = require('./GitCommitMessageBuilder')
const { getWorkingChanges, readCommitFileBuffer } = require('./GitDiffReader')
const { getGitSettings, resolveGitAuthor } = require('./GitRepoInitializer')

/**
 * Lists all blob filepaths stored inside a commit's Git tree.
 *
 * @param {string} projectDir
 * @param {string} commitOid
 * @returns {Promise<string[]>}
 */
async function listCommitTreeFiles(projectDir, commitOid) {
    const files = await git.walk({
        fs,
        dir: projectDir,
        trees: [git.TREE({ ref: commitOid })],
        map: async (filepath, [entry]) => {
            if (filepath === '.' || !entry) return undefined
            const type = await entry.type()
            if (type === 'tree') return undefined
            return filepath
        },
    })
    return (files || []).filter(Boolean)
}

/**
 * Writes raw bytes atomically to a target path on disk via temp file rename.
 *
 * @param {string} fullPath
 * @param {Buffer} buffer
 */
function atomicWriteBufferSync(fullPath, buffer) {
    const parentDir = path.dirname(fullPath)
    if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true })
    }
    const tempPath = `${fullPath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
    try {
        fs.writeFileSync(tempPath, buffer)
        fs.renameSync(tempPath, fullPath)
    } catch (err) {
        if (fs.existsSync(tempPath)) {
            try {
                fs.unlinkSync(tempPath)
            } catch {
                // ignore
            }
        }
        throw err
    }
}

/**
 * Removes empty directories upwards stopping strictly inside `projectDir`.
 *
 * @param {string} projectDir
 * @param {string} startDir
 */
function removeEmptyParentDirs(projectDir, startDir) {
    let cur = path.resolve(startDir)
    const root = path.resolve(projectDir)
    while (cur !== root && isPathInsideBase(root, cur)) {
        if (!fs.existsSync(cur)) {
            cur = path.dirname(cur)
            continue
        }
        try {
            const entries = fs.readdirSync(cur)
            if (entries.length === 0) {
                fs.rmdirSync(cur)
                cur = path.dirname(cur)
            } else {
                break
            }
        } catch {
            break
        }
    }
}

/**
 * Stages a list of working-tree changes (`git.add` for added/modified, `git.remove` for deleted).
 *
 * @param {string} projectDir
 * @param {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} changes
 * @param {Record<string, unknown>} [cache]
 */
async function stageWorkingChanges(projectDir, changes, cache = {}) {
    const toAdd = changes.filter(c => c.status !== 'deleted').map(c => c.filepath)
    const toRemove = changes.filter(c => c.status === 'deleted').map(c => c.filepath)

    if (toAdd.length > 0) {
        await git.add({ fs, dir: projectDir, filepath: toAdd, force: true, parallel: true, cache })
    }
    for (const rel of toRemove) {
        await git.remove({ fs, dir: projectDir, filepath: rel, cache })
    }
}

/**
 * Formats a `Nidavellir-Summary` trailer from a working-tree change list.
 *
 * @param {Array<{ status: 'added' | 'modified' | 'deleted' }>} changes
 * @returns {string}
 */
function formatChangesSummaryTrailer(changes) {
    let added = 0
    let modified = 0
    let deleted = 0
    for (const c of changes) {
        if (c.status === 'added') added += 1
        else if (c.status === 'deleted') deleted += 1
        else modified += 1
    }
    return `Nidavellir-Summary: +${added}/~${modified}/-${deleted}`
}

/**
 * Stages all current working changes and creates a commit with accurate change stats.
 *
 * @param {string} projectDir
 * @param {string | ((changes: Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>) => string)} messageOrBuilder
 * @returns {Promise<string | null>} Created commit OID, or null if nothing changed
 */
async function stageAllAndCommit(projectDir, messageOrBuilder) {
    const settings = getGitSettings(projectDir)
    const cache = {}
    const changes = await getWorkingChanges(projectDir, settings, cache)
    if (changes.length === 0) return null

    await stageWorkingChanges(projectDir, changes, cache)

    const message =
        typeof messageOrBuilder === 'function' ? messageOrBuilder(changes) : messageOrBuilder
    const author = await resolveGitAuthor(projectDir)
    return git.commit({
        fs,
        dir: projectDir,
        message,
        author,
        cache,
    })
}

/**
 * Creates a safety backup commit of uncommitted working changes before destructive/restore actions.
 *
 * @param {string} projectDir
 * @param {string} targetLabel
 * @returns {Promise<string | null>} Safety commit OID if dirty changes existed, else null
 */
async function createSafetyBackupIfDirty(projectDir, targetLabel) {
    return stageAllAndCommit(projectDir, dirty =>
        [
            `[Bezpieczeństwo] Kopia robocza przed przywróceniem: ${targetLabel}`,
            '',
            'Nidavellir-Trigger: safety',
            'Nidavellir-Scope: project',
            formatChangesSummaryTrailer(dirty),
        ].join('\n')
    )
}

/**
 * Reconciles `<Category>/meta.json` `elements` array after selectively restoring or removing an entity folder.
 *
 * @param {string} projectDir
 * @param {string} categoryFolder
 * @param {string} entitySlug
 */
function reconcileCategoryMetaJson(projectDir, categoryFolder, entitySlug) {
    if (!categoryFolder || !entitySlug || categoryFolder === 'Assets/Images') return

    const categoryDir = path.join(projectDir, categoryFolder)
    if (!isPathInsideBase(projectDir, categoryDir)) return
    if (!fs.existsSync(categoryDir)) {
        fs.mkdirSync(categoryDir, { recursive: true })
    }

    const metaPath = path.join(categoryDir, 'meta.json')
    /** @type {{ description: string, path: string, descriptionPaths: string[], imagePaths: string[], elements: string[] }} */
    let metaData = {
        description: `Folder for ${categoryFolder}`,
        path: `./${categoryFolder}`,
        descriptionPaths: [],
        imagePaths: [],
        elements: [],
    }

    if (fs.existsSync(metaPath)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'))
            if (parsed && typeof parsed === 'object') {
                metaData = {
                    ...metaData,
                    ...parsed,
                    elements: Array.isArray(parsed.elements) ? [...parsed.elements] : [],
                }
            }
        } catch {
            // use default meta structure
        }
    }

    const relElementRef = `./${entitySlug}/element.json`
    const elementOnDisk = fs.existsSync(path.join(categoryDir, entitySlug, 'element.json'))

    if (elementOnDisk) {
        if (!metaData.elements.includes(relElementRef)) {
            metaData.elements.push(relElementRef)
            atomicWriteJsonSync(metaPath, metaData)
        }
    } else {
        const filtered = metaData.elements.filter(e => e !== relElementRef)
        if (filtered.length !== metaData.elements.length) {
            metaData.elements = filtered
            atomicWriteJsonSync(metaPath, metaData)
        }
    }
}

/**
 * Restores the entire project working tree to the exact snapshot of `targetOid`,
 * creating a forward-moving `[Przywrócenie]` commit (and a `[Bezpieczeństwo]` commit first if dirty).
 *
 * @param {string} projectDir
 * @param {string} targetOid
 * @returns {Promise<{ success: boolean, safetyCommitOid: string | null, restoreCommitOid: string | null, error?: string }>}
 */
async function restoreFullCommit(projectDir, targetOid) {
    const targetCommit = await git.readCommit({ fs, dir: projectDir, oid: targetOid })
    const parsedTarget = parseCommitMessage(targetCommit.commit.message)
    const shortHash = targetOid.slice(0, 7)
    const label = `„${parsedTarget.subject}” (${shortHash})`

    const safetyCommitOid = await createSafetyBackupIfDirty(projectDir, label)

    const headOid = await git.resolveRef({ fs, dir: projectDir, ref: 'HEAD' })
    const [headFiles, targetFiles] = await Promise.all([
        listCommitTreeFiles(projectDir, headOid),
        listCommitTreeFiles(projectDir, targetOid),
    ])

    const targetFileSet = new Set(targetFiles)

    // 1. Delete files tracked in HEAD that do not exist in targetOid
    for (const relPath of headFiles) {
        if (!targetFileSet.has(relPath)) {
            const fullPath = path.join(projectDir, ...relPath.split('/'))
            if (isPathInsideBase(projectDir, fullPath) && fs.existsSync(fullPath)) {
                fs.unlinkSync(fullPath)
                removeEmptyParentDirs(projectDir, path.dirname(fullPath))
            }
        }
    }

    // 2. Write all files from targetOid to disk
    for (const relPath of targetFiles) {
        const fullPath = path.join(projectDir, ...relPath.split('/'))
        if (!isPathInsideBase(projectDir, fullPath)) continue
        const buf = await readCommitFileBuffer(projectDir, targetOid, relPath)
        if (buf !== null) {
            atomicWriteBufferSync(fullPath, buf)
        }
    }

    const restoreCommitOid = await stageAllAndCommit(projectDir, changes =>
        [
            `[Przywrócenie] Przywrócono projekt do wersji ${label}`,
            '',
            'Nidavellir-Trigger: restore',
            'Nidavellir-Scope: project',
            formatChangesSummaryTrailer(changes),
        ].join('\n')
    )

    return {
        success: true,
        safetyCommitOid,
        restoreCommitOid,
    }
}

/**
 * Selectively restores a single entity or set of files from `sourceOid` (e.g. a past commit,
 * a parent commit for recovering a deleted entity, or `HEAD` to discard working changes),
 * keeping `<Category>/meta.json` consistent.
 *
 * @param {string} projectDir
 * @param {object} options
 * @param {string} options.sourceOid - Commit OID from which the entity/file state should be read
 * @param {string[]} options.paths - Project-relative paths belonging to the entity/file
 * @param {string} [options.entityName] - Human-readable entity display name for the commit message
 * @param {boolean} [options.commitRestore=true] - Whether to record a `[Przywrócenie]` commit (false when discarding uncommitted working changes back to HEAD)
 * @returns {Promise<{ success: boolean, safetyCommitOid: string | null, restoreCommitOid: string | null, error?: string }>}
 */
async function restoreSelectedEntity(projectDir, options) {
    const { sourceOid, paths, entityName, commitRestore = true } = options
    if (!sourceOid || !Array.isArray(paths) || paths.length === 0) {
        return {
            success: false,
            safetyCommitOid: null,
            restoreCommitOid: null,
            error: 'Missing source commit or target paths.',
        }
    }

    await git.readCommit({ fs, dir: projectDir, oid: sourceOid })
    const shortHash = sourceOid.slice(0, 7)
    const displayLabel = entityName ? `„${entityName}”` : paths[0]

    const safetyCommitOid = commitRestore
        ? await createSafetyBackupIfDirty(projectDir, `${displayLabel} (${shortHash})`)
        : null

    const sourceTreeFiles = await listCommitTreeFiles(projectDir, sourceOid)

    /** @type {Set<string>} */
    const expandedSourcePaths = new Set()
    /** @type {Array<{ categoryFolder: string, entitySlug: string }>} */
    const touchedEntities = []

    for (const rawRel of paths) {
        const clean = rawRel.replace(/\\/g, '/').replace(/^\.\//, '')
        if (!clean || clean.startsWith('.git')) continue
        const cls = classifyProjectPath(clean)

        if (cls.categoryFolder && cls.entitySlug && cls.categoryFolder !== 'Assets/Images') {
            const entityPrefix = `${cls.categoryFolder}/${cls.entitySlug}/`
            touchedEntities.push({
                categoryFolder: cls.categoryFolder,
                entitySlug: cls.entitySlug,
            })

            // Include all files inside this entity folder from sourceOid (handles renamed Description_*.md!)
            for (const tf of sourceTreeFiles) {
                if (tf.startsWith(entityPrefix)) {
                    expandedSourcePaths.add(tf)
                }
            }

            // Remove current entity folder contents on disk first so stale renamed files don't linger
            const entityDiskDir = path.join(projectDir, cls.categoryFolder, cls.entitySlug)
            if (isPathInsideBase(projectDir, entityDiskDir) && fs.existsSync(entityDiskDir)) {
                fs.rmSync(entityDiskDir, { recursive: true, force: true })
            }
        } else {
            if (sourceTreeFiles.includes(clean)) {
                expandedSourcePaths.add(clean)
            } else {
                const diskFile = path.join(projectDir, ...clean.split('/'))
                if (isPathInsideBase(projectDir, diskFile) && fs.existsSync(diskFile)) {
                    fs.unlinkSync(diskFile)
                    removeEmptyParentDirs(projectDir, path.dirname(diskFile))
                }
            }
        }
    }

    for (const relPath of expandedSourcePaths) {
        const fullPath = path.join(projectDir, ...relPath.split('/'))
        if (!isPathInsideBase(projectDir, fullPath)) continue
        const buf = await readCommitFileBuffer(projectDir, sourceOid, relPath)
        if (buf !== null) {
            atomicWriteBufferSync(fullPath, buf)
        }
    }

    for (const ent of touchedEntities) {
        reconcileCategoryMetaJson(projectDir, ent.categoryFolder, ent.entitySlug)
    }

    let restoreCommitOid = null
    if (commitRestore) {
        restoreCommitOid = await stageAllAndCommit(projectDir, changes =>
            [
                `[Przywrócenie] Przywrócono element ${displayLabel} z wersji #${shortHash}`,
                '',
                'Nidavellir-Trigger: restore',
                'Nidavellir-Scope: project',
                formatChangesSummaryTrailer(changes),
            ].join('\n')
        )
    }

    return {
        success: true,
        safetyCommitOid,
        restoreCommitOid,
    }
}

module.exports = {
    listCommitTreeFiles,
    stageWorkingChanges,
    stageAllAndCommit,
    restoreFullCommit,
    restoreSelectedEntity,
}
