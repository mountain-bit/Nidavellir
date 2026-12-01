import {
    type IPersistenceSaveOutcome,
    ProjectPersistenceService,
} from './ProjectPersistenceService'
import type { IProjectPersistencePort, IWorkspaceFilesPort } from './types'

export const DEFAULT_AUTOSAVE_INTERVAL_MS = 5 * 60 * 1000
const AUTOSAVE_STORAGE_KEY = 'silnik_auto_save_enabled'

export interface IAutoSaveHandlerTarget {
    projectVm?: IProjectPersistencePort
    workspaceVm?: IWorkspaceFilesPort
    onBeforeSave?: () => void
    saveFn?: (options: { isAutoSave: boolean }) => Promise<IPersistenceSaveOutcome>
}

export class AutoSaveService {
    private static autoSaveTimer: ReturnType<typeof setInterval> | null = null
    private static isRunning = false
    private static currentIntervalMs = DEFAULT_AUTOSAVE_INTERVAL_MS

    public static isAutoSaveEnabled(): boolean {
        if (typeof localStorage === 'undefined') return true
        const val = localStorage.getItem(AUTOSAVE_STORAGE_KEY)
        return val === null ? true : val === 'true'
    }

    public static setAutoSaveEnabled(
        enabled: boolean,
        target?: IAutoSaveHandlerTarget | null
    ): void {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(AUTOSAVE_STORAGE_KEY, String(Boolean(enabled)))
        }
        if (enabled) {
            if (target) {
                this.startAutoSave(target, this.currentIntervalMs)
            }
        } else {
            this.stopAutoSave()
        }
    }

    public static async triggerAutoSaveCycle(
        target?: IAutoSaveHandlerTarget | null
    ): Promise<IPersistenceSaveOutcome> {
        if (!target) {
            return { success: false, skipped: true, error: 'Missing auto-save target' }
        }

        const projectVm = target.projectVm
        if (projectVm && !projectVm.isDirty.value) {
            return { success: true, skipped: true }
        }

        const projectPath = projectVm?.projectPath.value || ''
        if (!projectPath) {
            return { success: false, skipped: true, error: 'No project folder chosen yet' }
        }

        try {
            target.onBeforeSave?.()
            if (target.saveFn) {
                return await target.saveFn({ isAutoSave: true })
            }
            if (projectVm && target.workspaceVm) {
                return await ProjectPersistenceService.saveProject(projectVm, target.workspaceVm, {
                    isAutoSave: true,
                })
            }
            return { success: false, skipped: true, error: 'Missing ViewModel references' }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err)
            console.error('Auto-save cycle failed:', err)
            return { success: false, error: msg }
        }
    }

    public static startAutoSave(
        target: IAutoSaveHandlerTarget,
        intervalMs: number = DEFAULT_AUTOSAVE_INTERVAL_MS
    ): void {
        this.stopAutoSave()
        this.currentIntervalMs = intervalMs

        if (!this.isAutoSaveEnabled()) return

        this.isRunning = true
        this.autoSaveTimer = setInterval(() => {
            if (this.isAutoSaveEnabled()) {
                void this.triggerAutoSaveCycle(target)
            }
        }, intervalMs)
    }

    public static stopAutoSave(): void {
        if (this.autoSaveTimer) {
            clearInterval(this.autoSaveTimer)
            this.autoSaveTimer = null
        }
        this.isRunning = false
    }

    public static isAutoSaveRunningStatus(): boolean {
        return this.isRunning
    }
}
