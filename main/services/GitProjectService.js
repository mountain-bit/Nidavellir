// @ts-check
const fs = require('fs')
const path = require('path')
const git = require('isomorphic-git')
const { resolveProjectDir } = require('../../Utils/fs/fsSecurity')
const { buildCommitMessage, parseCommitMessage } = require('./git/GitCommitMessageBuilder')
const {
    compareCommitTrees,
    getCommitDetails,
    getCommitHistory,
    getWorkingChanges,
    readCommitFileText,
    resolveHeadOid,
} = require('./git/GitDiffReader')
const { getRepositoryStorageStats, pruneUnreachableLooseObjects } = require('./git/GitMaintenance')
const { BULK_COMMIT_THRESHOLD, tryNativeBulkCommit } = require('./git/GitNativeFastPath')
const gitQueue = require('./git/GitOperationQueue')
const {
    ensureRepositoryInitialized,
    getGitSettings,
    isGitRepository,
    resolveGitAuthor,
    saveGitSettings,
} = require('./git/GitRepoInitializer')
const {
    restoreFullCommit,
    restoreSelectedEntity,
    stageWorkingChanges,
} = require('./git/GitRestoreManager')

const COALESCE_MANUAL_SAVE_MS = 3 * 60 * 1000
const COALESCE_AUTO_OR_LAYOUT_MS = 10 * 60 * 1000
const ASSET_DEBOUNCE_MS = 15 * 1000

/** @type {Map<string, ReturnType<typeof setTimeout>>} */
const pendingAssetTimers = new Map()

/**
 * Merges `(HEAD~1 -> HEAD)` changes with `(HEAD -> WORKDIR)` changes into `(HEAD~1 -> WORKDIR)` net changes.
 *
 * @param {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} prevChanges
 * @param {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} nextChanges
 * @returns {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>}
 */
function mergeSequentialChanges(prevChanges, nextChanges) {
    /** @type {Map<string, 'added' | 'modified' | 'deleted'>} */
    const map = new Map()
    for (const c of prevChanges) {
        map.set(c.filepath, c.status)
    }

    for (const c of nextChanges) {
        const prev = map.get(c.filepath)
        if (!prev) {
            map.set(c.filepath, c.status)
        } else if (prev === 'added' && c.status === 'deleted') {
            map.delete(c.filepath)
        } else if (prev === 'added' && c.status === 'modified') {
            map.set(c.filepath, 'added')
        } else if (prev === 'deleted' && c.status === 'added') {
            map.set(c.filepath, 'modified')
        } else {
            map.set(c.filepath, c.status)
        }
    }

    return Array.from(map.entries()).map(([filepath, status]) => ({ filepath, status }))
}

/**
 * Determines whether a new commit should amend/coalesce into the current HEAD commit.
 *
 * @param {object} params
 * @param {string} params.trigger
 * @param {boolean} params.isLayoutOnly
 * @param {string[]} params.scopes
 * @param {'smart' | 'every_save' | 'checkpoints_and_autosave'} params.commitMode
 * @param {Record<string, any> | null} params.headCommitObj
 * @returns {boolean}
 */
function shouldCoalesceCommit({ trigger, isLayoutOnly, scopes, commitMode, headCommitObj }) {
    if (!headCommitObj || commitMode === 'every_save') return false
    if (trigger !== 'manual_save' && trigger !== 'auto_save' && trigger !== 'assets') {
        return false
    }

    const parsedHead = parseCommitMessage(headCommitObj.message)
    if (parsedHead.isProtected) return false

    const headTimeMs =
        (headCommitObj.committer?.timestamp || headCommitObj.author?.timestamp || 0) * 1000
    const elapsedMs = Math.max(0, Date.now() - headTimeMs)

    if (isLayoutOnly && parsedHead.trigger.endsWith('_layout')) {
        return elapsedMs <= COALESCE_AUTO_OR_LAYOUT_MS
    }

    if (trigger === 'auto_save' && parsedHead.trigger.startsWith('auto_save')) {
        return elapsedMs <= COALESCE_AUTO_OR_LAYOUT_MS
    }

    if (trigger === 'assets' && parsedHead.trigger === 'assets') {
        return elapsedMs <= COALESCE_MANUAL_SAVE_MS
    }

    if (trigger === 'manual_save' && parsedHead.trigger.startsWith('manual_save')) {
        if (elapsedMs > COALESCE_MANUAL_SAVE_MS) return false
        const headScopes = new Set(parsedHead.scopes)
        if (scopes.length === 0 || headScopes.size === 0) return true
        return scopes.every(s => headScopes.has(s))
    }

    return false
}

/**
 * Reads UTF-8 text of a file on disk inside `projectDir`.
 *
 * @param {string} projectDir
 * @param {string} relPath
 * @returns {Promise<string | null>}
 */
async function readDiskText(projectDir, relPath) {
    const fullPath = path.join(projectDir, ...relPath.replace(/\\/g, '/').split('/'))
    if (!fs.existsSync(fullPath)) return null
    try {
        return fs.readFileSync(fullPath, 'utf8')
    } catch {
        return null
    }
}

/**
 * Facade for embedded Git version control across gamebook projects.
 */
class GitProjectService {
    /**
     * Ensures a project folder has a valid `.git` repository and an initial baseline commit.
     * Safe to call on brand-new projects, legacy projects without `.git`, and restored ZIP projects.
     *
     * @param {string} projectPath
     * @param {'init' | 'init_legacy' | 'init_zip'} [initTrigger='init_legacy']
     * @returns {Promise<{ success: boolean, initialized?: boolean, commitOid?: string | null, error?: string }>}
     */
    static async ensureRepository(projectPath, initTrigger = 'init_legacy') {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) {
            return { success: false, error: 'Invalid project directory.' }
        }

        return gitQueue.enqueue(projectDir, async () => {
            try {
                const { wasInitialized, settings } = await ensureRepositoryInitialized(projectDir)
                if (!settings.enabled && !wasInitialized) {
                    return { success: true, initialized: false, commitOid: null }
                }

                const headOid = await resolveHeadOid(projectDir)
                if (headOid) {
                    return { success: true, initialized: wasInitialized, commitOid: headOid }
                }

                const cache = {}
                const changes = await getWorkingChanges(projectDir, settings, cache)
                if (changes.length === 0) {
                    return { success: true, initialized: wasInitialized, commitOid: null }
                }

                const { message } = await buildCommitMessage({
                    projectDir,
                    trigger: wasInitialized ? initTrigger : 'init_legacy',
                    changes,
                })
                const author = await resolveGitAuthor(projectDir)
                let commitOid = null
                if (changes.length >= BULK_COMMIT_THRESHOLD) {
                    commitOid = await tryNativeBulkCommit({
                        projectDir,
                        message,
                        author,
                        changes,
                        parentOid: null,
                        amend: false,
                    })
                }
                if (!commitOid) {
                    const toAdd = changes.filter(c => c.status !== 'deleted').map(c => c.filepath)
                    if (toAdd.length > 0) {
                        await git.add({
                            fs,
                            dir: projectDir,
                            filepath: toAdd,
                            force: true,
                            parallel: true,
                            cache,
                        })
                    }
                    commitOid = await git.commit({
                        fs,
                        dir: projectDir,
                        message,
                        author,
                        cache,
                    })
                }

                return {
                    success: true,
                    initialized: true,
                    commitOid,
                }
            } catch (err) {
                console.warn('GitProjectService.ensureRepository failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Records a commit after a project save or checkpoint if working files actually changed.
     * Applies zero-diff protection and smart commit coalescing according to user settings.
     *
     * @param {string} projectPath
     * @param {object} [options]
     * @param {'manual_save' | 'auto_save' | 'session_close' | 'checkpoint' | 'assets'} [options.trigger='manual_save']
     * @param {string} [options.customTitle]
     * @param {string} [options.customDescription]
     * @returns {Promise<{ success: boolean, skipped?: boolean, amended?: boolean, commitOid?: string | null, subject?: string, error?: string }>}
     */
    static async recordProjectCommit(projectPath, options = {}) {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) {
            return { success: false, error: 'Invalid project directory.' }
        }

        const trigger = options.trigger || 'manual_save'
        this.cancelPendingAssetTimer(projectDir)

        return gitQueue.enqueue(projectDir, async () => {
            try {
                const { settings } = await ensureRepositoryInitialized(projectDir)

                // Checkpoints always work even if automatic save commits are paused;
                // automatic triggers respect settings.enabled and settings.commitMode.
                if (trigger !== 'checkpoint') {
                    if (!settings.enabled) {
                        return { success: true, skipped: true, commitOid: null }
                    }
                    if (
                        settings.commitMode === 'checkpoints_and_autosave' &&
                        trigger === 'manual_save'
                    ) {
                        return { success: true, skipped: true, commitOid: null }
                    }
                }

                const cache = {}
                const headOid = await resolveHeadOid(projectDir)
                const workingChanges = await getWorkingChanges(projectDir, settings, cache)

                if (workingChanges.length === 0) {
                    // For explicit manual checkpoints with a custom title, allow tagging current clean state
                    // only if there is no commit yet; if clean and HEAD exists, allow creating a named checkpoint
                    // note commit if user explicitly named one!
                    if (trigger === 'checkpoint' && options.customTitle && headOid) {
                        const author = await resolveGitAuthor(projectDir)
                        const { message, subject } = await buildCommitMessage({
                            projectDir,
                            trigger: 'checkpoint',
                            changes: [],
                            customTitle: options.customTitle,
                            customDescription: options.customDescription,
                        })
                        const commitOid = await git.commit({
                            fs,
                            dir: projectDir,
                            message,
                            author,
                        })
                        return {
                            success: true,
                            skipped: false,
                            amended: false,
                            commitOid,
                            subject,
                        }
                    }
                    return { success: true, skipped: true, commitOid: headOid }
                }

                const effectiveInitialTrigger =
                    !headOid && trigger !== 'checkpoint' ? 'init' : trigger

                const draftMeta = await buildCommitMessage({
                    projectDir,
                    trigger: effectiveInitialTrigger,
                    changes: workingChanges,
                    customTitle: options.customTitle,
                    customDescription: options.customDescription,
                    readOldText: fp => readCommitFileText(projectDir, headOid, fp),
                    readNewText: fp => readDiskText(projectDir, fp),
                })

                let amend = false
                let finalMessage = draftMeta.message
                let finalSubject = draftMeta.subject
                let bulkChanges = workingChanges
                let bulkParentOid = headOid

                if (headOid && effectiveInitialTrigger !== 'checkpoint') {
                    const headRes = await git.readCommit({ fs, dir: projectDir, oid: headOid })
                    amend = shouldCoalesceCommit({
                        trigger: effectiveInitialTrigger,
                        isLayoutOnly: draftMeta.isLayoutOnly,
                        scopes: draftMeta.scopes,
                        commitMode: settings.commitMode,
                        headCommitObj: headRes.commit,
                    })

                    if (amend) {
                        const grandparentOid = headRes.commit.parent?.[0] || null
                        const prevChanges = await compareCommitTrees(
                            projectDir,
                            headOid,
                            grandparentOid
                        )
                        const combinedChanges = mergeSequentialChanges(
                            prevChanges.map(p => ({ filepath: p.filepath, status: p.status })),
                            workingChanges.map(w => ({ filepath: w.filepath, status: w.status }))
                        )
                        bulkChanges = combinedChanges
                        bulkParentOid = grandparentOid

                        if (combinedChanges.length > 0) {
                            const coalescedMeta = await buildCommitMessage({
                                projectDir,
                                trigger: effectiveInitialTrigger,
                                changes: combinedChanges,
                                readOldText: fp =>
                                    readCommitFileText(projectDir, grandparentOid, fp),
                                readNewText: fp => readDiskText(projectDir, fp),
                            })
                            finalMessage = coalescedMeta.message
                            finalSubject = coalescedMeta.subject
                        }
                    }
                }

                const author = await resolveGitAuthor(projectDir)
                let commitOid = null
                if (workingChanges.length >= BULK_COMMIT_THRESHOLD) {
                    commitOid = await tryNativeBulkCommit({
                        projectDir,
                        message: finalMessage,
                        author,
                        changes: bulkChanges,
                        parentOid: bulkParentOid,
                        amend,
                    })
                }
                if (!commitOid) {
                    await stageWorkingChanges(projectDir, workingChanges, cache)
                    commitOid = await git.commit({
                        fs,
                        dir: projectDir,
                        message: finalMessage,
                        author,
                        amend,
                        cache,
                    })
                }

                return {
                    success: true,
                    skipped: false,
                    amended: amend,
                    commitOid,
                    subject: finalSubject,
                }
            } catch (err) {
                console.warn('GitProjectService.recordProjectCommit failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Schedules a debounced `[Zasoby]` commit after asset operations (`import`, `delete`, `rename`, `edit`),
     * grouping rapid asset actions into a single clean commit.
     *
     * @param {string} projectPath
     * @param {number} [delayMs=ASSET_DEBOUNCE_MS]
     */
    static scheduleAssetCommit(projectPath, delayMs = ASSET_DEBOUNCE_MS) {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) return

        const settings = getGitSettings(projectDir)
        if (!settings.enabled || !settings.trackAssets) return

        const key = gitQueue.normalizeKey(projectDir)
        this.cancelPendingAssetTimer(projectDir)

        const timer = setTimeout(() => {
            pendingAssetTimers.delete(key)
            void this.recordProjectCommit(projectDir, { trigger: 'assets' })
        }, delayMs)

        if (typeof timer.unref === 'function') {
            timer.unref()
        }
        pendingAssetTimers.set(key, timer)
    }

    /**
     * Cancels a pending debounced asset timer for `projectDir` (e.g. when a full project save runs immediately).
     *
     * @param {string} projectPath
     */
    static cancelPendingAssetTimer(projectPath) {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) return
        const key = gitQueue.normalizeKey(projectDir)
        const existing = pendingAssetTimers.get(key)
        if (existing) {
            clearTimeout(existing)
            pendingAssetTimers.delete(key)
        }
    }

    /**
     * Flushes any pending asset commit immediately (used before closing project or opening history).
     *
     * @param {string} projectPath
     * @returns {Promise<void>}
     */
    static async flushPendingAssetCommit(projectPath) {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) return
        const key = gitQueue.normalizeKey(projectDir)
        if (pendingAssetTimers.has(key)) {
            this.cancelPendingAssetTimer(projectDir)
            await this.recordProjectCommit(projectDir, { trigger: 'assets' })
        }
    }

    /**
     * Returns repository status, settings, storage size, dirty count, and latest commit summary.
     *
     * @param {string} projectPath
     * @returns {Promise<{ success: boolean, status?: Record<string, any>, error?: string }>}
     */
    static async getStatus(projectPath) {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) {
            return { success: false, error: 'Project directory not found.' }
        }

        await this.flushPendingAssetCommit(projectDir)

        return gitQueue.enqueue(projectDir, async () => {
            try {
                const settings = getGitSettings(projectDir)
                const initialized = isGitRepository(projectDir)
                if (!initialized) {
                    return {
                        success: true,
                        status: {
                            initialized: false,
                            settings,
                            totalCommits: 0,
                            uncommittedCount: 0,
                            lastCommit: null,
                            gitSizeBytes: 0,
                            looseObjectsCount: 0,
                        },
                    }
                }

                const [workingChanges, historyRes] = await Promise.all([
                    getWorkingChanges(projectDir, settings),
                    getCommitHistory(projectDir, { limit: 1, skip: 0, filter: 'all' }),
                ])
                const storage = getRepositoryStorageStats(projectDir)

                return {
                    success: true,
                    status: {
                        initialized: true,
                        settings,
                        totalCommits: historyRes.total,
                        uncommittedCount: workingChanges.filter(
                            c => !c.filepath.endsWith('/meta.json')
                        ).length,
                        rawUncommittedCount: workingChanges.length,
                        lastCommit: historyRes.commits[0] || null,
                        gitSizeBytes: storage.gitSizeBytes,
                        looseObjectsCount: storage.looseObjectsCount,
                    },
                }
            } catch (err) {
                console.warn('GitProjectService.getStatus failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Retrieves paginated and filtered commit history for a project.
     *
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {number} [payload.limit=100]
     * @param {number} [payload.skip=0]
     * @param {'all' | 'checkpoint' | 'save' | 'auto_save' | 'restore'} [payload.filter='all']
     * @param {string} [payload.search='']
     * @returns {Promise<{ success: boolean, commits?: Array<Record<string, any>>, total?: number, hasMore?: boolean, uncommittedCount?: number, error?: string }>}
     */
    static async getHistory(payload) {
        const { projectPath, limit = 100, skip = 0, filter = 'all', search = '' } = payload || {}
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) {
            return { success: false, error: 'Project directory not found.' }
        }

        await this.flushPendingAssetCommit(projectDir)

        return gitQueue.enqueue(projectDir, async () => {
            try {
                if (!isGitRepository(projectDir)) {
                    await ensureRepositoryInitialized(projectDir)
                }
                const settings = getGitSettings(projectDir)
                const [history, workingChanges] = await Promise.all([
                    getCommitHistory(projectDir, { limit, skip, filter, search }),
                    getWorkingChanges(projectDir, settings),
                ])

                return {
                    success: true,
                    commits: history.commits,
                    total: history.total,
                    hasMore: history.hasMore,
                    uncommittedCount: workingChanges.length,
                }
            } catch (err) {
                console.warn('GitProjectService.getHistory failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Retrieves entity-grouped diffs and file contents for a specific commit OID or `'WORKING_TREE'`.
     *
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {string} payload.oid
     * @returns {Promise<{ success: boolean, details?: Record<string, any>, error?: string }>}
     */
    static async getCommitDetails(payload) {
        const { projectPath, oid } = payload || {}
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir || !oid) {
            return { success: false, error: 'Missing project path or commit identifier.' }
        }

        return gitQueue.enqueue(projectDir, async () => {
            try {
                const details = await getCommitDetails(projectDir, oid)
                return {
                    success: true,
                    details,
                }
            } catch (err) {
                console.warn('GitProjectService.getCommitDetails failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Creates a named, protected manual checkpoint commit.
     *
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {string} payload.title
     * @param {string} [payload.description]
     * @returns {Promise<{ success: boolean, commitOid?: string | null, subject?: string, error?: string }>}
     */
    static async createCheckpoint(payload) {
        const { projectPath, title, description } = payload || {}
        const cleanTitle = (title || '').trim()
        if (!cleanTitle) {
            return { success: false, error: 'Checkpoint title is required.' }
        }
        return this.recordProjectCommit(projectPath, {
            trigger: 'checkpoint',
            customTitle: cleanTitle,
            customDescription: description,
        })
    }

    /**
     * Restores the entire project on disk to a selected commit OID.
     *
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {string} payload.oid
     * @returns {Promise<{ success: boolean, safetyCommitOid?: string | null, restoreCommitOid?: string | null, error?: string }>}
     */
    static async restoreCommit(payload) {
        const { projectPath, oid } = payload || {}
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir || !oid) {
            return { success: false, error: 'Missing project path or target commit OID.' }
        }

        this.cancelPendingAssetTimer(projectDir)

        return gitQueue.enqueue(projectDir, async () => {
            try {
                return await restoreFullCommit(projectDir, oid)
            } catch (err) {
                console.error('GitProjectService.restoreCommit failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Selectively restores a single entity or file group from `sourceOid` (or `'HEAD'` to discard working changes).
     *
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {string} payload.sourceOid - Commit OID or `'HEAD'`
     * @param {string[]} payload.paths
     * @param {string} [payload.entityName]
     * @param {boolean} [payload.commitRestore=true]
     * @returns {Promise<{ success: boolean, safetyCommitOid?: string | null, restoreCommitOid?: string | null, error?: string }>}
     */
    static async restoreEntity(payload) {
        const { projectPath, sourceOid, paths, entityName, commitRestore = true } = payload || {}
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir || !sourceOid || !Array.isArray(paths) || paths.length === 0) {
            return {
                success: false,
                error: 'Missing project path, source commit, or entity paths.',
            }
        }

        this.cancelPendingAssetTimer(projectDir)

        return gitQueue.enqueue(projectDir, async () => {
            try {
                const resolvedOid =
                    sourceOid === 'HEAD' ? await resolveHeadOid(projectDir) : sourceOid
                if (!resolvedOid) {
                    return { success: false, error: 'Could not resolve target commit.' }
                }
                return await restoreSelectedEntity(projectDir, {
                    sourceOid: resolvedOid,
                    paths,
                    entityName,
                    commitRestore,
                })
            } catch (err) {
                console.error('GitProjectService.restoreEntity failed:', err)
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Updates Git preferences (enabled, commitMode, trackAssets).
     *
     * @param {object} payload
     * @param {string} [payload.projectPath]
     * @param {Record<string, any>} payload.settings
     * @returns {Promise<{ success: boolean, settings?: Record<string, any>, error?: string }>}
     */
    static async updateSettings(payload) {
        const { projectPath, settings } = payload || {}
        const projectDir = projectPath ? resolveProjectDir(projectPath) : null

        const runUpdate = async () => {
            try {
                const updated = saveGitSettings(projectDir, settings || {})
                return { success: true, settings: updated }
            } catch (err) {
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        }

        return projectDir ? gitQueue.enqueue(projectDir, runUpdate) : runUpdate()
    }

    /**
     * Cleans up unreachable loose Git objects in `.git/objects`.
     *
     * @param {object} payload
     * @param {string} payload.projectPath
     * @param {number} [payload.minAgeMs=0]
     * @returns {Promise<{ success: boolean, removedObjects?: number, freedBytes?: number, gitSizeBytes?: number, error?: string }>}
     */
    static async pruneRepository(payload) {
        const { projectPath, minAgeMs = 0 } = payload || {}
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) {
            return { success: false, error: 'Project directory not found.' }
        }

        return gitQueue.enqueue(projectDir, async () => {
            try {
                const pruned = await pruneUnreachableLooseObjects(projectDir, { minAgeMs })
                const storage = getRepositoryStorageStats(projectDir)
                return {
                    success: true,
                    removedObjects: pruned.removedObjects,
                    freedBytes: pruned.freedBytes,
                    gitSizeBytes: storage.gitSizeBytes,
                }
            } catch (err) {
                return {
                    success: false,
                    error: err instanceof Error ? err.message : String(err),
                }
            }
        })
    }

    /**
     * Waits for all queued operations on a project directory to settle.
     *
     * @param {string} projectPath
     * @returns {Promise<void>}
     */
    static async waitForIdle(projectPath) {
        const projectDir = resolveProjectDir(projectPath)
        if (!projectDir) return
        await gitQueue.waitForIdle(projectDir)
    }
}

module.exports = GitProjectService
