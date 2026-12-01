// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    AutoSaveService,
    DEFAULT_AUTOSAVE_INTERVAL_MS,
} from '../../Services/project/AutoSaveService'
import { ProjectManager } from '../../Services/project/ProjectManager'
import { ProjectPersistenceService } from '../../Services/project/ProjectPersistenceService'
import {
    createProjectViewModel,
    type IProjectReactiveViewModel,
} from '../../ViewModel/useProjectViewModel'
import {
    createWorkspaceViewModel,
    type IWorkspaceReactiveViewModel,
} from '../../ViewModel/useWorkspaceViewModel'

describe('AutoSaveService (5-Minute Background Periodic Save)', () => {
    let projectVm: IProjectReactiveViewModel
    let workspaceVm: IWorkspaceReactiveViewModel

    beforeEach(() => {
        localStorage.clear()
        AutoSaveService.stopAutoSave()
        ProjectManager.getInstance().clear()
        projectVm = createProjectViewModel()
        workspaceVm = createWorkspaceViewModel()
        vi.restoreAllMocks()
    })

    afterEach(() => {
        AutoSaveService.stopAutoSave()
        vi.useRealTimers()
    })

    it('domyślny interwał wynosi dokładnie 5 minut (300 000 ms)', () => {
        expect(DEFAULT_AUTOSAVE_INTERVAL_MS).toBe(5 * 60 * 1000)
    })

    it('domyślnie auto-save jest włączony (true)', () => {
        expect(AutoSaveService.isAutoSaveEnabled()).toBe(true)
    })

    it('setAutoSaveEnabled aktualizuje localStorage i zatrzymuje/uruchamia timer', () => {
        projectVm.setProjectPath('C:/Test/Project')
        const target = { projectVm, workspaceVm }

        AutoSaveService.setAutoSaveEnabled(false)
        expect(AutoSaveService.isAutoSaveEnabled()).toBe(false)
        expect(localStorage.getItem('silnik_auto_save_enabled')).toBe('false')
        expect(AutoSaveService.isAutoSaveRunningStatus()).toBe(false)

        AutoSaveService.setAutoSaveEnabled(true, target)
        expect(AutoSaveService.isAutoSaveEnabled()).toBe(true)
        expect(localStorage.getItem('silnik_auto_save_enabled')).toBe('true')
        expect(AutoSaveService.isAutoSaveRunningStatus()).toBe(true)
    })

    it('triggerAutoSaveCycle pomija zapis gdy projekt jest czysty (isDirty === false)', async () => {
        const saveSpy = vi.spyOn(ProjectPersistenceService, 'saveProject')
        projectVm.setProjectPath('C:/Test/Project')
        projectVm.markClean()

        const result = await AutoSaveService.triggerAutoSaveCycle({ projectVm, workspaceVm })

        expect(result.skipped).toBe(true)
        expect(saveSpy).not.toHaveBeenCalled()
    })

    it('triggerAutoSaveCycle pomija zapis gdy brak ścieżki projektu (nie otwiera okna wyboru)', async () => {
        const saveSpy = vi.spyOn(ProjectPersistenceService, 'saveProject')
        projectVm.setProjectPath('')
        projectVm.markDirty()

        const result = await AutoSaveService.triggerAutoSaveCycle({ projectVm, workspaceVm })
        expect(result.skipped).toBe(true)
        expect(saveSpy).not.toHaveBeenCalled()
    })

    it('triggerAutoSaveCycle wywołuje ProjectPersistenceService.saveProject z isAutoSave gdy projekt jest dirty i ma ścieżkę', async () => {
        const saveSpy = vi
            .spyOn(ProjectPersistenceService, 'saveProject')
            .mockResolvedValue({ success: true })
        projectVm.setProjectPath('C:/Test/Gamebook')
        projectVm.markDirty()

        const result = await AutoSaveService.triggerAutoSaveCycle({ projectVm, workspaceVm })
        expect(result.success).toBe(true)
        expect(saveSpy).toHaveBeenCalledWith(projectVm, workspaceVm, { isAutoSave: true })
    })

    it('timer okresowy uruchamia triggerAutoSaveCycle co określony czas', async () => {
        vi.useFakeTimers()
        const saveSpy = vi
            .spyOn(ProjectPersistenceService, 'saveProject')
            .mockResolvedValue({ success: true })
        projectVm.setProjectPath('C:/Test/Gamebook')
        projectVm.markDirty()

        AutoSaveService.startAutoSave({ projectVm, workspaceVm }, 1000)
        expect(AutoSaveService.isAutoSaveRunningStatus()).toBe(true)

        vi.advanceTimersByTime(500)
        expect(saveSpy).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(500)
        expect(saveSpy).toHaveBeenCalledWith(projectVm, workspaceVm, { isAutoSave: true })

        AutoSaveService.stopAutoSave()
        expect(AutoSaveService.isAutoSaveRunningStatus()).toBe(false)
    })
})
