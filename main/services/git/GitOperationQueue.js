// @ts-check
const path = require('path')

/**
 * Per-project asynchronous FIFO operation queue.
 * Ensures concurrent saves, asset updates, status checks, and restores
 * never race on `.git/index` within the same project folder.
 */
class GitOperationQueue {
    constructor() {
        /** @type {Map<string, Promise<unknown>>} */
        this.chains = new Map()
    }

    /**
     * Normalizes a project directory key (case-insensitive on Windows).
     *
     * @param {string} projectDir
     * @returns {string}
     */
    normalizeKey(projectDir) {
        const resolved = path.resolve(projectDir)
        return process.platform === 'win32' ? resolved.toLowerCase() : resolved
    }

    /**
     * Enqueues an async task for a specific project directory.
     *
     * @template T
     * @param {string} projectDir
     * @param {() => Promise<T>} task
     * @returns {Promise<T>}
     */
    enqueue(projectDir, task) {
        const key = this.normalizeKey(projectDir)
        const previous = this.chains.get(key) || Promise.resolve()

        const next = previous.catch(() => undefined).then(() => task())

        const tracked = next.finally(() => {
            if (this.chains.get(key) === tracked) {
                this.chains.delete(key)
            }
        })

        this.chains.set(key, tracked)
        return next
    }

    /**
     * Waits until all queued operations for a project directory have settled.
     *
     * @param {string} projectDir
     * @returns {Promise<void>}
     */
    async waitForIdle(projectDir) {
        const key = this.normalizeKey(projectDir)
        const pending = this.chains.get(key)
        if (pending) {
            await pending.catch(() => undefined)
        }
    }
}

module.exports = new GitOperationQueue()
