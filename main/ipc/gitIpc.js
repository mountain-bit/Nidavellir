// @ts-check
const { ipcMain } = require('electron')
const GitProjectService = require('../services/GitProjectService')
const ProjectService = require('../services/ProjectService')

/**
 * Resolves explicit projectPath or falls back to the currently active project directory.
 *
 * @param {string | null | undefined} projectPath
 * @returns {string | null}
 */
function resolveActiveDir(projectPath) {
    return projectPath || ProjectService.getCurrentProjectDir()
}

/**
 * Registers IPC handlers for project Git version control & History Panel.
 */
function registerGitIpc() {
    ipcMain.handle('git-get-status', async (_event, payload) => {
        const projectPath = resolveActiveDir(
            typeof payload === 'string' ? payload : payload?.projectPath
        )
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.getStatus(projectPath)
    })

    ipcMain.handle('git-get-history', async (_event, payload) => {
        const projectPath = resolveActiveDir(payload?.projectPath)
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.getHistory({ ...(payload || {}), projectPath })
    })

    ipcMain.handle('git-get-commit-details', async (_event, payload) => {
        const projectPath = resolveActiveDir(payload?.projectPath)
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.getCommitDetails({ ...(payload || {}), projectPath })
    })

    ipcMain.handle('git-create-checkpoint', async (_event, payload) => {
        const projectPath = resolveActiveDir(payload?.projectPath)
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.createCheckpoint({ ...(payload || {}), projectPath })
    })

    ipcMain.handle('git-restore-commit', async (_event, payload) => {
        const projectPath = resolveActiveDir(payload?.projectPath)
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.restoreCommit({ ...(payload || {}), projectPath })
    })

    ipcMain.handle('git-restore-entity', async (_event, payload) => {
        const projectPath = resolveActiveDir(payload?.projectPath)
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.restoreEntity({ ...(payload || {}), projectPath })
    })

    ipcMain.handle('git-update-settings', async (_event, payload) => {
        const projectPath = resolveActiveDir(payload?.projectPath)
        return GitProjectService.updateSettings({ ...(payload || {}), projectPath })
    })

    ipcMain.handle('git-prune-repository', async (_event, payload) => {
        const projectPath = resolveActiveDir(
            typeof payload === 'string' ? payload : payload?.projectPath
        )
        if (!projectPath) {
            return { success: false, error: 'Brak aktywnego projektu.' }
        }
        return GitProjectService.pruneRepository({
            ...(typeof payload === 'object' ? payload : {}),
            projectPath,
        })
    })
}

module.exports = { registerGitIpc }
