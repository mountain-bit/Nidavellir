// @ts-check
const fs = require('fs')
const path = require('path')
const git = require('isomorphic-git')
const { resolveHeadOid } = require('./GitDiffReader')
const { isGitRepository } = require('./GitRepoInitializer')

const HEX_DIR_RE = /^[0-9a-f]{2}$/i
const HEX_FILE_RE = /^[0-9a-f]{38}$/i

/**
 * Computes storage size and loose object count for `<projectDir>/.git`.
 *
 * @param {string} projectDir
 * @returns {{ gitSizeBytes: number, looseObjectsCount: number }}
 */
function getRepositoryStorageStats(projectDir) {
    const gitDir = path.join(projectDir, '.git')
    if (!fs.existsSync(gitDir)) {
        return { gitSizeBytes: 0, looseObjectsCount: 0 }
    }

    let gitSizeBytes = 0
    let looseObjectsCount = 0

    /**
     * @param {string} dir
     * @param {boolean} isObjectsRoot
     */
    function walkDir(dir, isObjectsRoot) {
        let entries
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true })
        } catch {
            return
        }

        for (const entry of entries) {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) {
                const isFanout = isObjectsRoot && HEX_DIR_RE.test(entry.name)
                walkDir(full, false)
                if (isFanout) {
                    try {
                        const fanoutFiles = fs.readdirSync(full)
                        looseObjectsCount += fanoutFiles.filter(f => HEX_FILE_RE.test(f)).length
                    } catch {
                        // ignore
                    }
                }
            } else if (entry.isFile()) {
                try {
                    gitSizeBytes += fs.statSync(full).size
                } catch {
                    // ignore
                }
            }
        }
    }

    const objectsDir = path.join(gitDir, 'objects')
    let entries
    try {
        entries = fs.readdirSync(gitDir, { withFileTypes: true })
    } catch {
        return { gitSizeBytes: 0, looseObjectsCount: 0 }
    }

    for (const entry of entries) {
        const full = path.join(gitDir, entry.name)
        if (entry.isDirectory()) {
            walkDir(full, full === objectsDir)
        } else if (entry.isFile()) {
            try {
                gitSizeBytes += fs.statSync(full).size
            } catch {
                // ignore
            }
        }
    }

    return { gitSizeBytes, looseObjectsCount }
}

/**
 * Recursively collects all tree and blob OIDs reachable from a given tree OID.
 *
 * @param {string} projectDir
 * @param {string} treeOid
 * @param {Set<string>} reachable
 */
async function collectTreeReachableOids(projectDir, treeOid, reachable) {
    if (!treeOid || reachable.has(treeOid)) return
    reachable.add(treeOid)

    try {
        const { tree } = await git.readTree({ fs, dir: projectDir, oid: treeOid })
        for (const entry of tree) {
            if (entry.type === 'tree') {
                await collectTreeReachableOids(projectDir, entry.oid, reachable)
            } else if (entry.oid) {
                reachable.add(entry.oid)
            }
        }
    } catch {
        // ignore unreadable object
    }
}

/**
 * Prunes unreachable loose Git objects left behind by amended/coalesced commits.
 * Protects all objects reachable from `HEAD`, all staged index entries, and recent objects younger than `minAgeMs`.
 *
 * @param {string} projectDir
 * @param {{ minAgeMs?: number }} [options]
 * @returns {Promise<{ removedObjects: number, freedBytes: number }>}
 */
async function pruneUnreachableLooseObjects(projectDir, options = {}) {
    const { minAgeMs = 60 * 60 * 1000 } = options
    if (!isGitRepository(projectDir)) {
        return { removedObjects: 0, freedBytes: 0 }
    }

    const headOid = await resolveHeadOid(projectDir)
    if (!headOid) {
        return { removedObjects: 0, freedBytes: 0 }
    }

    /** @type {Set<string>} */
    const reachable = new Set()

    // 1. Collect all commits, trees, and blobs reachable from HEAD
    const commits = await git.log({ fs, dir: projectDir, ref: 'HEAD' })
    for (const c of commits) {
        reachable.add(c.oid)
        if (c.commit.tree) {
            await collectTreeReachableOids(projectDir, c.commit.tree, reachable)
        }
    }

    // 2. Collect all blob OIDs currently staged in .git/index
    try {
        await git.walk({
            fs,
            dir: projectDir,
            trees: [git.STAGE()],
            map: async (filepath, [stageEntry]) => {
                if (filepath === '.' || !stageEntry) return undefined
                const oid = await stageEntry.oid()
                if (oid) reachable.add(oid)
                return undefined
            },
        })
    } catch {
        // ignore empty/absent index
    }

    const objectsDir = path.join(projectDir, '.git', 'objects')
    if (!fs.existsSync(objectsDir)) {
        return { removedObjects: 0, freedBytes: 0 }
    }

    const now = Date.now()
    let removedObjects = 0
    let freedBytes = 0

    let fanoutDirs = []
    try {
        fanoutDirs = fs.readdirSync(objectsDir, { withFileTypes: true })
    } catch {
        return { removedObjects: 0, freedBytes: 0 }
    }

    for (const fanout of fanoutDirs) {
        if (!fanout.isDirectory() || !HEX_DIR_RE.test(fanout.name)) continue
        const fanoutPath = path.join(objectsDir, fanout.name)
        let files = []
        try {
            files = fs.readdirSync(fanoutPath)
        } catch {
            continue
        }

        for (const file of files) {
            if (!HEX_FILE_RE.test(file)) continue
            const fullOid = `${fanout.name}${file}`.toLowerCase()
            if (reachable.has(fullOid)) continue

            const objPath = path.join(fanoutPath, file)
            try {
                const st = fs.statSync(objPath)
                if (minAgeMs > 0 && now - st.mtimeMs < minAgeMs) continue
                fs.unlinkSync(objPath)
                removedObjects += 1
                freedBytes += st.size
            } catch {
                // ignore locked/deleted file
            }
        }
    }

    return { removedObjects, freedBytes }
}

module.exports = {
    getRepositoryStorageStats,
    pruneUnreachableLooseObjects,
}
