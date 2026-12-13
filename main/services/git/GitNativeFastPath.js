// @ts-check
const fs = require('fs')
const path = require('path')
const { execFile, spawn } = require('child_process')

const BULK_COMMIT_THRESHOLD = 50

/** @type {boolean | null} */
let nativeGitAvailable = null

/**
 * Executes `git` directly without a shell (`windowsHide: true`).
 *
 * @param {string[]} args
 * @param {string} cwd
 * @param {NodeJS.ProcessEnv} [extraEnv]
 * @returns {Promise<string>}
 */
function runGitCli(args, cwd, extraEnv) {
    return new Promise((resolve, reject) => {
        execFile(
            'git',
            args,
            {
                cwd,
                windowsHide: true,
                maxBuffer: 16 * 1024 * 1024,
                env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
            },
            (err, stdout) => {
                if (err) {
                    reject(err)
                } else {
                    resolve(String(stdout || '').trim())
                }
            }
        )
    })
}

/**
 * Checks once per process whether a native `git` binary is available on PATH.
 *
 * @returns {Promise<boolean>}
 */
async function isNativeGitAvailable() {
    if (nativeGitAvailable !== null) {
        return nativeGitAvailable
    }
    try {
        await runGitCli(['--version'], process.cwd())
        nativeGitAvailable = true
    } catch {
        nativeGitAvailable = false
    }
    return nativeGitAvailable
}

/**
 * Escapes a POSIX relative path for `git fast-import` C-style quoting.
 *
 * @param {string} relPath
 * @returns {string}
 */
function quoteFastImportPath(relPath) {
    const clean = relPath.replace(/\\/g, '/').replace(/^\.\//, '')
    const escaped = clean.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')
    return `"${escaped}"`
}

/**
 * Formats timezone offset in Git fast-import `±HHMM` format.
 *
 * @returns {string}
 */
function formatGitTimezoneOffset() {
    const offsetMin = -new Date().getTimezoneOffset()
    const sign = offsetMin >= 0 ? '+' : '-'
    const abs = Math.abs(offsetMin)
    const hh = String(Math.floor(abs / 60)).padStart(2, '0')
    const mm = String(abs % 60).padStart(2, '0')
    return `${sign}${hh}${mm}`
}

/**
 * Streams a bulk commit directly into a single Git packfile via `git fast-import`
 * (~150x faster than creating thousands of individual loose files on Windows NTFS),
 * then syncs `.git/index` via `git reset --mixed --quiet HEAD`.
 * Returns `null` if native `git` is unavailable or fails, allowing callers to fall back to `isomorphic-git`.
 *
 * @param {object} options
 * @param {string} options.projectDir
 * @param {string} options.message
 * @param {{ name: string, email: string }} options.author
 * @param {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} options.changes
 * @param {string | null} [options.parentOid=null]
 * @param {boolean} [options.amend=false]
 * @returns {Promise<string | null>} Commit OID on success, or null to trigger isomorphic-git fallback
 */
async function tryNativeBulkCommit({
    projectDir,
    message,
    author,
    changes,
    parentOid = null,
    amend = false,
}) {
    if (!(await isNativeGitAvailable())) {
        return null
    }
    if (!Array.isArray(changes) || changes.length === 0) {
        return null
    }

    try {
        const branchRef =
            (await runGitCli(['symbolic-ref', 'HEAD'], projectDir).catch(
                () => 'refs/heads/main'
            )) || 'refs/heads/main'

        const ts = Math.floor(Date.now() / 1000)
        const tz = formatGitTimezoneOffset()
        const safeName = (author.name || 'Autor Nidavellir').replace(/[<>:\r\n]/g, ' ').trim()
        const safeEmail = (author.email || 'author@nidavellir.local')
            .replace(/[<>:\r\n]/g, '')
            .trim()
        const msgBuf = Buffer.from(message.endsWith('\n') ? message : `${message}\n`, 'utf8')

        const fastImportArgs = ['fast-import', '--quiet']
        if (amend) {
            fastImportArgs.push('--force')
        }

        await new Promise((resolve, reject) => {
            const proc = spawn('git', fastImportArgs, {
                cwd: projectDir,
                windowsHide: true,
                stdio: ['pipe', 'ignore', 'pipe'],
            })

            let stderr = ''
            proc.stderr.on('data', chunk => {
                stderr += chunk.toString()
            })
            proc.on('error', reject)
            proc.on('close', code => {
                if (code === 0) {
                    resolve(undefined)
                } else {
                    reject(new Error(`git fast-import exited with code ${code}: ${stderr}`))
                }
            })

            proc.stdin.write(`commit ${branchRef}\n`)
            proc.stdin.write(`author ${safeName} <${safeEmail}> ${ts} ${tz}\n`)
            proc.stdin.write(`committer ${safeName} <${safeEmail}> ${ts} ${tz}\n`)
            proc.stdin.write(`data ${msgBuf.length}\n`)
            proc.stdin.write(msgBuf)
            proc.stdin.write('\n')

            if (parentOid) {
                proc.stdin.write(`from ${parentOid}\n`)
            }

            for (const change of changes) {
                const quoted = quoteFastImportPath(change.filepath)
                if (change.status === 'deleted') {
                    proc.stdin.write(`D ${quoted}\n`)
                } else {
                    const diskPath = path.join(
                        projectDir,
                        ...change.filepath.replace(/\\/g, '/').split('/')
                    )
                    if (!fs.existsSync(diskPath)) {
                        proc.stdin.write(`D ${quoted}\n`)
                        continue
                    }
                    const contentBuf = fs.readFileSync(diskPath)
                    proc.stdin.write(`M 100644 inline ${quoted}\n`)
                    proc.stdin.write(`data ${contentBuf.length}\n`)
                    proc.stdin.write(contentBuf)
                    proc.stdin.write('\n')
                }
            }

            proc.stdin.write('\ndone\n')
            proc.stdin.end()
        })

        // Sync .git/index to match the newly written HEAD without modifying working files
        await runGitCli(['reset', '--mixed', '--quiet', 'HEAD'], projectDir)

        const oid = await runGitCli(['rev-parse', 'HEAD'], projectDir)
        return /^[0-9a-f]{40}$/i.test(oid) ? oid : null
    } catch {
        return null
    }
}

module.exports = {
    BULK_COMMIT_THRESHOLD,
    isNativeGitAvailable,
    tryNativeBulkCommit,
}
