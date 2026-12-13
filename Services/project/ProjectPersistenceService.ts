import { toRaw } from 'vue'

import type { OpenProjectResult, SaveFullProjectResult } from '../../types/ipc'
import type { IProjectPersistencePort, IWorkspaceFilesPort } from './types'

export interface ISaveProjectOptions {
    isAutoSave?: boolean
    commitTrigger?: 'manual_save' | 'auto_save' | 'session_close' | 'checkpoint'
    skipCommit?: boolean
}

export interface IPersistenceSaveOutcome extends SaveFullProjectResult {
    canceled?: boolean
    skipped?: boolean
}

function normalizeProjectDir(rawPath?: string): string {
    if (!rawPath) return ''
    return rawPath.endsWith('project.json') ? rawPath.replace(/[\\/]project\.json$/i, '') : rawPath
}

export class ProjectPersistenceService {
    public static async saveProject(
        projectVm: IProjectPersistencePort,
        workspaceVm: IWorkspaceFilesPort,
        options: ISaveProjectOptions = {}
    ): Promise<IPersistenceSaveOutcome> {
        if (projectVm.isSaving.value) {
            return { success: false, error: 'Save already in progress' }
        }

        let targetPath = projectVm.projectPath.value
        if (!targetPath) {
            if (options.isAutoSave) {
                return { success: false, skipped: true, error: 'No project folder chosen yet' }
            }
            if (typeof window === 'undefined' || !window.electronAPI?.chooseFolder) {
                return { success: false, error: 'Missing folder chooser IPC' }
            }
            const chosen = await window.electronAPI.chooseFolder()
            if (chosen.canceled || !chosen.path) {
                projectVm.markDirty()
                return { success: false, canceled: true }
            }
            targetPath = chosen.path
            projectVm.setProjectPath(targetPath)
        }

        projectVm.setSaving(true)
        try {
            const payload = projectVm.buildSavePayload(toRaw(workspaceVm.filesCache))
            if (options.isAutoSave || options.commitTrigger || options.skipCommit) {
                payload.gitOptions = {
                    isAutoSave: options.isAutoSave,
                    trigger:
                        options.commitTrigger || (options.isAutoSave ? 'auto_save' : 'manual_save'),
                    skipCommit: options.skipCommit,
                }
            }
            const result = await window.electronAPI.saveFullProject(targetPath, payload)
            if (result?.success) {
                projectVm.markClean()
            } else {
                projectVm.markDirty()
            }
            return result
        } catch (err: unknown) {
            projectVm.markDirty()
            const msg = err instanceof Error ? err.message : String(err)
            return { success: false, error: msg }
        } finally {
            projectVm.setSaving(false)
        }
    }

    public static async openProjectFromDisk(
        projectVm: IProjectPersistencePort,
        workspaceVm: IWorkspaceFilesPort,
        explicitPath?: string
    ): Promise<OpenProjectResult> {
        const res = await window.electronAPI.openProject(explicitPath)
        if (res?.success && res.project) {
            const projectDir = normalizeProjectDir(res.path || explicitPath)
            projectVm.loadFromSerialized(res.project, res.entities || {}, projectDir)
            projectVm.ensureStartParagraph?.()
            workspaceVm.resetSession(res.files || {})
        }
        return res
    }

    public static async restoreFromZip(
        projectVm: IProjectPersistencePort,
        workspaceVm: IWorkspaceFilesPort
    ): Promise<OpenProjectResult> {
        if (typeof window === 'undefined' || !window.electronAPI?.restoreProjectZip) {
            return { success: false, error: 'Missing restore IPC' }
        }
        const res = await window.electronAPI.restoreProjectZip()
        if (res?.success && res.project) {
            const projectDir = normalizeProjectDir(res.path)
            projectVm.loadFromSerialized(res.project, res.entities || {}, projectDir)
            projectVm.ensureStartParagraph?.()
            workspaceVm.resetSession(res.files || {})
        }
        return res
    }
}
