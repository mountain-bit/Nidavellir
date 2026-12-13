// @ts-check
const fs = require('fs')
const path = require('path')
const git = require('isomorphic-git')
const { classifyProjectPath, parseCommitMessage } = require('./GitCommitMessageBuilder')
const { getGitSettings, isGitRepository, shouldIgnoreProjectPath } = require('./GitRepoInitializer')

const MAX_DIFF_TEXT_BYTES = 512 * 1024
const MAX_IMAGE_PREVIEW_BYTES = 8 * 1024 * 1024

const IMAGE_MIME_BY_EXT = Object.freeze({
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
})

/**
 * Safely resolves the current HEAD commit OID, or returns null if the repository has no commits yet.
 *
 * @param {string} projectDir
 * @returns {Promise<string | null>}
 */
async function resolveHeadOid(projectDir) {
    if (!isGitRepository(projectDir)) return null
    try {
        return await git.resolveRef({ fs, dir: projectDir, ref: 'HEAD' })
    } catch {
        return null
    }
}

/**
 * Checks whether a file extension is a binary raster image.
 *
 * @param {string} filepath
 * @returns {boolean}
 */
function isBinaryImagePath(filepath) {
    const ext = path.posix.extname(filepath.replace(/\\/g, '/')).toLowerCase()
    return ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp' || ext === '.gif'
}

/**
 * Computes changed files between `HEAD` and the current working directory on disk.
 *
 * @param {string} projectDir
 * @param {{ trackAssets?: boolean }} [customSettings]
 * @returns {Promise<Array<{ filepath: string, status: 'added' | 'modified' | 'deleted', headStatus: number, workdirStatus: number, stageStatus: number }>>}
 */
async function getWorkingChanges(projectDir, customSettings, cache = {}) {
    if (!isGitRepository(projectDir)) return []
    const settings = customSettings || getGitSettings(projectDir)

    const matrix = await git.statusMatrix({
        fs,
        dir: projectDir,
        cache,
        filter: filepath => !shouldIgnoreProjectPath(filepath, settings),
    })

    /** @type {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted', headStatus: number, workdirStatus: number, stageStatus: number }>} */
    const changes = []

    for (const [filepath, headStatus, workdirStatus, stageStatus] of matrix) {
        if (shouldIgnoreProjectPath(filepath, settings)) continue
        if (headStatus === 1 && workdirStatus === 1) continue
        if (headStatus === 0 && workdirStatus === 0) continue

        /** @type {'added' | 'modified' | 'deleted'} */
        let status = 'modified'
        if (headStatus === 0 && workdirStatus === 2) {
            status = 'added'
        } else if (headStatus === 1 && workdirStatus === 0) {
            status = 'deleted'
        }

        changes.push({
            filepath,
            status,
            headStatus,
            workdirStatus,
            stageStatus,
        })
    }

    return changes
}

/**
 * Compares two commit trees (or root commit tree when `parentOid` is null) using fast subtree OID skipping.
 *
 * @param {string} projectDir
 * @param {string} commitOid
 * @param {string | null} parentOid
 * @returns {Promise<Array<{ filepath: string, status: 'added' | 'modified' | 'deleted', oldOid: string | null, newOid: string | null }>>}
 */
async function compareCommitTrees(projectDir, commitOid, parentOid) {
    if (!parentOid) {
        const entries = await git.walk({
            fs,
            dir: projectDir,
            trees: [git.TREE({ ref: commitOid })],
            map: async (filepath, [newEntry]) => {
                if (filepath === '.' || !newEntry) return undefined
                const type = await newEntry.type()
                if (type === 'tree') return undefined
                return {
                    filepath,
                    status: /** @type {'added'} */ ('added'),
                    oldOid: null,
                    newOid: await newEntry.oid(),
                }
            },
        })
        return (entries || []).filter(Boolean)
    }

    const entries = await git.walk({
        fs,
        dir: projectDir,
        trees: [git.TREE({ ref: parentOid }), git.TREE({ ref: commitOid })],
        map: async (filepath, [oldEntry, newEntry]) => {
            if (filepath === '.') return undefined

            const oldType = oldEntry ? await oldEntry.type() : null
            const newType = newEntry ? await newEntry.type() : null

            if (oldType === 'tree' || newType === 'tree') {
                if (oldType === 'tree' && newType === 'tree' && oldEntry && newEntry) {
                    const [oId, nId] = await Promise.all([oldEntry.oid(), newEntry.oid()])
                    if (oId === nId) {
                        return null // prune unchanged subtree traversal
                    }
                }
                return undefined
            }

            const oldOid = oldEntry ? await oldEntry.oid() : null
            const newOid = newEntry ? await newEntry.oid() : null
            if (oldOid === newOid) return undefined

            /** @type {'added' | 'modified' | 'deleted'} */
            const status = !oldOid ? 'added' : !newOid ? 'deleted' : 'modified'
            return {
                filepath,
                status,
                oldOid,
                newOid,
            }
        },
    })

    return (entries || []).filter(Boolean)
}

/**
 * Reads a file's raw bytes from a commit tree, returning null if absent.
 *
 * @param {string} projectDir
 * @param {string | null} commitOid
 * @param {string} filepath
 * @returns {Promise<Buffer | null>}
 */
async function readCommitFileBuffer(projectDir, commitOid, filepath) {
    if (!commitOid) return null
    try {
        const { blob } = await git.readBlob({
            fs,
            dir: projectDir,
            oid: commitOid,
            filepath: filepath.replace(/\\/g, '/').replace(/^\.\//, ''),
        })
        return Buffer.from(blob)
    } catch {
        return null
    }
}

/**
 * Reads a file's UTF-8 text from a commit tree, returning null if absent.
 *
 * @param {string} projectDir
 * @param {string | null} commitOid
 * @param {string} filepath
 * @returns {Promise<string | null>}
 */
async function readCommitFileText(projectDir, commitOid, filepath) {
    const buf = await readCommitFileBuffer(projectDir, commitOid, filepath)
    return buf ? buf.toString('utf8') : null
}

/**
 * Reads a file's raw bytes from the working directory on disk, returning null if absent.
 *
 * @param {string} projectDir
 * @param {string} filepath
 * @returns {Buffer | null}
 */
function readDiskFileBuffer(projectDir, filepath) {
    const fullPath = path.join(projectDir, ...filepath.replace(/\\/g, '/').split('/'))
    if (!fs.existsSync(fullPath)) return null
    try {
        const stat = fs.statSync(fullPath)
        if (!stat.isFile()) return null
        return fs.readFileSync(fullPath)
    } catch {
        return null
    }
}

/**
 * Converts an image buffer into a data URL if within preview limits.
 *
 * @param {Buffer | null} buffer
 * @param {string} filepath
 * @returns {string | null}
 */
function bufferToImageDataUrl(buffer, filepath) {
    if (!buffer || buffer.length > MAX_IMAGE_PREVIEW_BYTES) return null
    const ext = path.posix.extname(filepath.replace(/\\/g, '/')).toLowerCase()
    const mime = IMAGE_MIME_BY_EXT[ext]
    if (!mime) return null
    return `data:${mime};base64,${buffer.toString('base64')}`
}

/**
 * Extracts a human-readable entity name from an `element.json` or `project.json` text string.
 *
 * @param {string | null} jsonText
 * @returns {string | null}
 */
function extractNameFromJsonText(jsonText) {
    if (!jsonText) return null
    try {
        const parsed = JSON.parse(jsonText)
        const name = parsed?.title || parsed?.name || parsed?.tytul || parsed?.nazwa
        return typeof name === 'string' && name.trim() ? name.trim() : null
    } catch {
        return null
    }
}

/**
 * Lists commit history entries with parsed metadata, filtering, search, and pagination.
 *
 * @param {string} projectDir
 * @param {object} [options]
 * @param {number} [options.limit=100]
 * @param {number} [options.skip=0]
 * @param {'all' | 'checkpoint' | 'save' | 'auto_save' | 'restore'} [options.filter='all']
 * @param {string} [options.search='']
 * @returns {Promise<{ commits: Array<Record<string, any>>, total: number, hasMore: boolean }>}
 */
async function getCommitHistory(projectDir, options = {}) {
    const { limit = 100, skip = 0, filter = 'all', search = '' } = options
    const headOid = await resolveHeadOid(projectDir)
    if (!headOid) {
        return { commits: [], total: 0, hasMore: false }
    }

    const rawCommits = await git.log({
        fs,
        dir: projectDir,
        ref: 'HEAD',
    })

    const query = (search || '').trim().toLowerCase()
    const matched = []

    for (const entry of rawCommits) {
        const parsed = parseCommitMessage(entry.commit.message)
        const baseTrigger = parsed.trigger.replace(/_layout$/, '')

        if (filter === 'checkpoint' && !parsed.isCheckpoint) continue
        if (
            filter === 'save' &&
            baseTrigger !== 'manual_save' &&
            baseTrigger !== 'session_close' &&
            baseTrigger !== 'assets'
        ) {
            continue
        }
        if (filter === 'auto_save' && baseTrigger !== 'auto_save') continue
        if (filter === 'restore' && baseTrigger !== 'restore' && baseTrigger !== 'safety') continue

        const authorName = entry.commit.author?.name || 'Autor'
        const shortOid = entry.oid.slice(0, 7)

        if (query) {
            const haystack =
                `${parsed.subject} ${parsed.description} ${authorName} ${shortOid} ${parsed.scopes.join(' ')}`.toLowerCase()
            if (!haystack.includes(query)) continue
        }

        matched.push({
            oid: entry.oid,
            shortOid,
            parentOid: entry.commit.parent?.[0] || null,
            subject: parsed.subject,
            cleanTitle: parsed.cleanTitle,
            tag: parsed.tag,
            description: parsed.description,
            trigger: parsed.trigger,
            scopes: parsed.scopes,
            stats: parsed.stats,
            isCheckpoint: parsed.isCheckpoint,
            isProtected: parsed.isProtected,
            timestamp:
                (entry.commit.committer?.timestamp || entry.commit.author?.timestamp || 0) * 1000,
            authorName,
            authorEmail: entry.commit.author?.email || '',
        })
    }

    const paged = matched.slice(skip, skip + limit)
    return {
        commits: paged,
        total: matched.length,
        hasMore: skip + limit < matched.length,
    }
}

/**
 * Loads detailed entity-grouped changes and file diffs for a commit OID or `'WORKING_TREE'`.
 *
 * @param {string} projectDir
 * @param {string} targetOid - Commit SHA-1 OID or `'WORKING_TREE'`
 * @returns {Promise<{ oid: string, parentOid: string | null, isWorkingTree: boolean, commitInfo: Record<string, any> | null, entityGroups: Array<Record<string, any>>, rawFiles: Array<Record<string, any>> }>}
 */
async function getCommitDetails(projectDir, targetOid) {
    const isWorkingTree = targetOid === 'WORKING_TREE'
    const headOid = await resolveHeadOid(projectDir)

    /** @type {string | null} */
    let baseOid = null
    /** @type {Record<string, any> | null} */
    let commitInfo = null
    /** @type {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} */
    let changeList = []

    if (isWorkingTree) {
        baseOid = headOid
        const working = await getWorkingChanges(projectDir)
        changeList = working.map(w => ({ filepath: w.filepath, status: w.status }))
    } else {
        const commitRes = await git.readCommit({ fs, dir: projectDir, oid: targetOid })
        baseOid = commitRes.commit.parent?.[0] || null
        const parsed = parseCommitMessage(commitRes.commit.message)
        commitInfo = {
            oid: commitRes.oid,
            shortOid: commitRes.oid.slice(0, 7),
            parentOid: baseOid,
            subject: parsed.subject,
            cleanTitle: parsed.cleanTitle,
            tag: parsed.tag,
            description: parsed.description,
            trigger: parsed.trigger,
            scopes: parsed.scopes,
            stats: parsed.stats,
            isCheckpoint: parsed.isCheckpoint,
            isProtected: parsed.isProtected,
            timestamp:
                (commitRes.commit.committer?.timestamp || commitRes.commit.author?.timestamp || 0) *
                1000,
            authorName: commitRes.commit.author?.name || 'Autor',
        }
        const treeDiffs = await compareCommitTrees(projectDir, targetOid, baseOid)
        changeList = treeDiffs.map(d => ({ filepath: d.filepath, status: d.status }))
    }

    /** @type {Array<Record<string, any>>} */
    const rawFiles = []
    /** @type {Map<string, Record<string, any>>} */
    const groupsMap = new Map()

    for (const item of changeList) {
        const cls = classifyProjectPath(item.filepath)
        const isBinary = isBinaryImagePath(item.filepath)

        const oldBuf =
            item.status === 'added'
                ? null
                : await readCommitFileBuffer(projectDir, baseOid, item.filepath)
        const newBuf =
            item.status === 'deleted'
                ? null
                : isWorkingTree
                  ? readDiskFileBuffer(projectDir, item.filepath)
                  : await readCommitFileBuffer(projectDir, targetOid, item.filepath)

        const oldSize = oldBuf ? oldBuf.length : 0
        const newSize = newBuf ? newBuf.length : 0

        let oldText = null
        let newText = null
        let truncated = false
        let oldImageDataUrl = null
        let newImageDataUrl = null

        if (isBinary) {
            oldImageDataUrl = bufferToImageDataUrl(oldBuf, item.filepath)
            newImageDataUrl = bufferToImageDataUrl(newBuf, item.filepath)
        } else {
            if (oldBuf) {
                if (oldBuf.length > MAX_DIFF_TEXT_BYTES) {
                    oldText = oldBuf.subarray(0, MAX_DIFF_TEXT_BYTES).toString('utf8')
                    truncated = true
                } else {
                    oldText = oldBuf.toString('utf8')
                }
            }
            if (newBuf) {
                if (newBuf.length > MAX_DIFF_TEXT_BYTES) {
                    newText = newBuf.subarray(0, MAX_DIFF_TEXT_BYTES).toString('utf8')
                    truncated = true
                } else {
                    newText = newBuf.toString('utf8')
                }
            }
            // SVG assets also support visual preview
            if (item.filepath.toLowerCase().endsWith('.svg')) {
                oldImageDataUrl = bufferToImageDataUrl(oldBuf, item.filepath)
                newImageDataUrl = bufferToImageDataUrl(newBuf, item.filepath)
            }
        }

        const fileEntry = {
            filepath: item.filepath,
            status: item.status,
            scope: cls.scope,
            categoryFolder: cls.categoryFolder,
            entitySlug: cls.entitySlug,
            fileKind: cls.fileKind,
            isBinary,
            isTechnicalFile: cls.fileKind === 'meta_json' || cls.fileKind === 'config',
            oldSize,
            newSize,
            oldText,
            newText,
            oldImageDataUrl,
            newImageDataUrl,
            truncated,
        }
        rawFiles.push(fileEntry)

        if (fileEntry.isTechnicalFile) {
            continue
        }

        const groupKey = cls.entitySlug
            ? `${cls.scope}:${cls.entitySlug}`
            : `${cls.scope}:${item.filepath}`

        let group = groupsMap.get(groupKey)
        if (!group) {
            group = {
                groupKey,
                scope: cls.scope,
                categoryFolder: cls.categoryFolder,
                entitySlug: cls.entitySlug,
                displayName: cls.entitySlug || item.filepath,
                statuses: new Set(),
                restorePaths: [],
                files: [],
            }
            groupsMap.set(groupKey, group)
        }

        group.statuses.add(item.status)
        group.restorePaths.push(item.filepath)
        group.files.push(fileEntry)

        if (cls.fileKind === 'element_json' || cls.fileKind === 'project_json') {
            const parsedName = extractNameFromJsonText(newText) || extractNameFromJsonText(oldText)
            if (parsedName) {
                group.displayName = parsedName
            }
        }
    }

    // Resolve display names for entities where ONLY the `.md` file changed (so `element.json` wasn't in `changeList`)
    for (const group of groupsMap.values()) {
        if (
            group.categoryFolder &&
            group.entitySlug &&
            group.categoryFolder !== 'Assets/Images' &&
            group.displayName === group.entitySlug
        ) {
            const elementRelPath = `${group.categoryFolder}/${group.entitySlug}/element.json`
            const jsonText = isWorkingTree
                ? (readDiskFileBuffer(projectDir, elementRelPath)?.toString('utf8') ?? null)
                : (await readCommitFileText(projectDir, targetOid, elementRelPath)) ||
                  (await readCommitFileText(projectDir, baseOid, elementRelPath))
            const resolvedName = extractNameFromJsonText(jsonText)
            if (resolvedName) {
                group.displayName = resolvedName
            }
            if (!group.restorePaths.includes(elementRelPath)) {
                group.restorePaths.push(elementRelPath)
            }
        }
    }

    const entityGroups = Array.from(groupsMap.values()).map(g => {
        const statuses = Array.from(g.statuses)
        const status =
            statuses.length === 1 && statuses[0] === 'added'
                ? 'added'
                : statuses.length === 1 && statuses[0] === 'deleted'
                  ? 'deleted'
                  : 'modified'
        return {
            groupKey: g.groupKey,
            scope: g.scope,
            categoryFolder: g.categoryFolder,
            entitySlug: g.entitySlug,
            displayName: g.displayName,
            status,
            restorePaths: g.restorePaths,
            files: g.files,
        }
    })

    return {
        oid: targetOid,
        parentOid: baseOid,
        isWorkingTree,
        commitInfo,
        entityGroups,
        rawFiles,
    }
}

module.exports = {
    resolveHeadOid,
    getWorkingChanges,
    compareCommitTrees,
    readCommitFileBuffer,
    readCommitFileText,
    getCommitHistory,
    getCommitDetails,
}
