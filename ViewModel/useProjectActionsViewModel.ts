import { type Ref, ref } from 'vue'

import type { Project } from '../Model/Project'
import { ProjectManager } from '../Services/project/ProjectManager'
import {
    type IPersistenceSaveOutcome,
    ProjectPersistenceService,
} from '../Services/project/ProjectPersistenceService'
import { t, type TranslationKey } from '../Utils/i18n/translate'
import { toast } from '../Utils/ui/toast'
import { useGraphBridgeViewModel } from './useGraphBridgeViewModel'
import { useModalCoordinator } from './useModalCoordinator'
import { type IProjectReactiveViewModel, useProjectViewModel } from './useProjectViewModel'
import { type IWorkspaceReactiveViewModel, useWorkspaceViewModel } from './useWorkspaceViewModel'

export type SaveVisualState = 'clean' | 'dirty' | 'saving' | 'saved'

let cleanTimeout: ReturnType<typeof setTimeout> | null = null
const saveVisualStateRef = ref<SaveVisualState>('clean')

function resolveText(key: string, fallback: string): string {
    const res = t(key as TranslationKey)
    if (res && res !== key) return res
    return fallback
}

function getEffectiveProjectName(projectVm: IProjectReactiveViewModel): string {
    const vmName = projectVm.projectName.value?.trim()
    if (vmName && vmName !== 'Nowy Projekt') return vmName

    if (typeof document !== 'undefined') {
        const titleEl = document.getElementById('project-name-display')
        const text = titleEl?.textContent?.trim()
        const placeholder = resolveText('topbar.project_placeholder', 'Brak projektu')
        if (text && text !== placeholder && text !== 'No project' && text !== 'Kein Projekt') {
            return text
        }
    }

    return vmName || 'Projekt'
}

export function clearProjectSaveIndicatorTimeout(): void {
    if (cleanTimeout) {
        clearTimeout(cleanTimeout)
        cleanTimeout = null
    }
}

export function updateProjectSaveIndicatorUI(
    state: SaveVisualState,
    customProjectName?: string,
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    saveVisualStateRef.value = state
    clearProjectSaveIndicatorTimeout()

    if (typeof document === 'undefined') return

    const projectName = customProjectName || getEffectiveProjectName(projectVm)
    const indicatorEl = document.getElementById('project-dirty-indicator')
    const saveBtns = document.querySelectorAll('[data-action="save"]')

    if (state === 'dirty') {
        const unsavedLabel = resolveText('unsaved_changes.title', 'Niezapisane zmiany')
        if (indicatorEl) {
            indicatorEl.textContent = `• ${unsavedLabel}`
            indicatorEl.className =
                'inline-flex items-center whitespace-nowrap shrink-0 text-[10px] leading-none font-medium px-1.5 py-1 rounded text-amber-400 bg-amber-500/10 border border-amber-500/25 animate-pulse'
        }
        document.title = `• ${projectName} (${unsavedLabel}) - Nidavellir`
        saveBtns.forEach(btn => btn.classList.add('ring-1', 'ring-amber-500/40'))
    } else if (state === 'saving') {
        const savingLabel = resolveText('project.saving', 'Zapisywanie...')
        if (indicatorEl) {
            indicatorEl.textContent = savingLabel
            indicatorEl.className =
                'inline-flex items-center whitespace-nowrap shrink-0 text-[10px] leading-none font-medium px-1.5 py-1 rounded text-zinc-400 bg-zinc-800/80 border border-zinc-700/60'
        }
        document.title = `Zapisywanie: ${projectName} - Nidavellir`
    } else if (state === 'saved') {
        const savedLabel = resolveText('toast.save_success', 'Zapisano')
        if (indicatorEl) {
            indicatorEl.textContent = savedLabel.startsWith('•') ? savedLabel : `• ${savedLabel}`
            indicatorEl.className =
                'inline-flex items-center whitespace-nowrap shrink-0 text-[10px] leading-none font-medium px-1.5 py-1 rounded text-emerald-400 bg-emerald-500/10 border border-emerald-500/25'
        }
        document.title = `${projectName} - Nidavellir`
        saveBtns.forEach(btn => btn.classList.remove('ring-1', 'ring-amber-500/40'))

        cleanTimeout = setTimeout(() => {
            if (!projectVm.isDirty.value && indicatorEl) {
                indicatorEl.className = 'hidden'
                indicatorEl.textContent = ''
                saveVisualStateRef.value = 'clean'
            }
        }, 2500)
    } else {
        if (indicatorEl) {
            indicatorEl.className = 'hidden'
            indicatorEl.textContent = ''
        }
        document.title = `${projectName} - Nidavellir`
        saveBtns.forEach(btn => btn.classList.remove('ring-1', 'ring-amber-500/40'))
    }
}

export function updateProjectNameUI(
    name?: string,
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    if (typeof document === 'undefined') return

    const titleEl = document.getElementById('project-name-display')
    const cleanName = (name || '').trim()

    if (titleEl) {
        if (cleanName) {
            titleEl.textContent = cleanName
            titleEl.removeAttribute('data-i18n')
            titleEl.title = cleanName
            titleEl.classList.remove('italic', 'text-zinc-400')
            titleEl.classList.add('text-zinc-200')
        } else {
            const placeholder = resolveText('topbar.project_placeholder', 'Brak projektu')
            titleEl.setAttribute('data-i18n', 'topbar.project_placeholder')
            titleEl.textContent = placeholder
            titleEl.title = placeholder
            titleEl.classList.add('italic', 'text-zinc-400')
            titleEl.classList.remove('text-zinc-200')
        }
    }

    const currentName = cleanName || resolveText('topbar.project_placeholder', 'Brak projektu')
    updateProjectSaveIndicatorUI(
        projectVm.isDirty.value ? 'dirty' : 'clean',
        currentName,
        projectVm
    )
}

export function isProjectDirty(
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): boolean {
    return projectVm.isDirty.value
}

export function markProjectDirty(
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    projectVm.markDirty()
    updateProjectSaveIndicatorUI('dirty', undefined, projectVm)
}

export function markProjectClean(
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    projectVm.markClean()
    updateProjectSaveIndicatorUI('clean', undefined, projectVm)
}

export function setProjectSaving(
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    projectVm.setSaving(true)
    updateProjectSaveIndicatorUI('saving', undefined, projectVm)
}

export function setProjectSaved(
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    projectVm.setSaving(false)
    projectVm.markClean()
    updateProjectSaveIndicatorUI('saved', undefined, projectVm)
}

export function resetProjectStateTracker(
    projectVm: IProjectReactiveViewModel = useProjectViewModel()
): void {
    clearProjectSaveIndicatorTimeout()
    projectVm.setSaving(false)
    projectVm.markClean()
    updateProjectSaveIndicatorUI('clean', undefined, projectVm)
}

export interface ISaveFullProjectHooks {
    isAutoSave?: boolean
    commitTrigger?: 'manual_save' | 'auto_save' | 'session_close' | 'checkpoint'
    skipCommit?: boolean
    onFlushActiveEditor?: () => void
    onClearDirtyFiles?: () => void
}

export async function saveFullProjectAction(
    projectVm: IProjectReactiveViewModel = useProjectViewModel(),
    workspaceVm: IWorkspaceReactiveViewModel = useWorkspaceViewModel(),
    hooks: ISaveFullProjectHooks = {}
): Promise<IPersistenceSaveOutcome> {
    if (projectVm.isSaving.value) {
        return { success: false, error: 'Save already in progress' }
    }

    hooks.onFlushActiveEditor?.()

    let targetPath = projectVm.projectPath.value || ProjectManager.getInstance().getProjectPath()
    if (!targetPath) {
        if (hooks.isAutoSave) {
            return { success: false, skipped: true, error: 'No project folder chosen yet' }
        }
        if (typeof window !== 'undefined' && window.electronAPI?.chooseFolder) {
            const chosen = await window.electronAPI.chooseFolder()
            if (chosen.canceled || !chosen.path) {
                markProjectDirty(projectVm)
                return { success: false, canceled: true }
            }
            targetPath = chosen.path
            projectVm.setProjectPath(targetPath)
        }
    } else if (projectVm.projectPath.value !== targetPath) {
        projectVm.setProjectPath(targetPath)
    }

    updateProjectSaveIndicatorUI('saving', undefined, projectVm)

    if (
        !targetPath ||
        typeof window === 'undefined' ||
        typeof window.electronAPI?.saveFullProject !== 'function'
    ) {
        setProjectSaved(projectVm)
        workspaceVm.clearDirtyFiles()
        hooks.onClearDirtyFiles?.()
        if (!hooks.isAutoSave) {
            toast.success(
                resolveText(
                    'toast.save_success',
                    resolveText('common.project_saved_memory', 'Saved')
                ),
                resolveText('toast.success_title', 'Success')
            )
        }
        return { success: true }
    }

    const outcome = await ProjectPersistenceService.saveProject(projectVm, workspaceVm, {
        isAutoSave: hooks.isAutoSave,
        commitTrigger: hooks.commitTrigger,
        skipCommit: hooks.skipCommit,
    })

    if (outcome.success) {
        setProjectSaved(projectVm)
        workspaceVm.clearDirtyFiles()
        hooks.onClearDirtyFiles?.()
        if (hooks.isAutoSave) {
            toast.info(
                resolveText(
                    'toast.auto_saved',
                    resolveText('common.project_auto_saved', 'Auto-saved')
                ),
                resolveText('toast.auto_save_title', 'Auto-save')
            )
        } else {
            toast.success(
                resolveText('toast.save_success', 'Saved'),
                resolveText('toast.success_title', 'Success')
            )
        }
    } else if (!outcome.canceled && !outcome.skipped) {
        markProjectDirty(projectVm)
        const errorMsg =
            outcome.error ||
            resolveText('toast.save_error', resolveText('common.project_save_error', 'Save error'))
        toast.error(errorMsg, resolveText('toast.error_title', 'Error'))
    }

    return outcome
}

export function applyLoadedProjectToViewModels(
    projectInstance: Project,
    projectPath: string = '',
    projectVm: IProjectReactiveViewModel = useProjectViewModel(),
    workspaceVm: IWorkspaceReactiveViewModel = useWorkspaceViewModel(),
    files: Record<string, string> = {}
): void {
    projectInstance.ensureStartParagraph()
    const normalizedPath = projectPath.endsWith('project.json')
        ? projectPath.replace(/[\\/]project\.json$/i, '')
        : projectPath

    projectVm.setLoadedProject(projectInstance, normalizedPath)
    workspaceVm.resetSession(files)

    markProjectClean(projectVm)
    const projName =
        projectInstance.getName() ||
        (normalizedPath ? normalizedPath.split(/[\\/]/).filter(Boolean).pop() : '') ||
        'Projekt'
    updateProjectNameUI(projName, projectVm)
}

export interface IProjectActionsViewModel {
    saveVisualState: Ref<SaveVisualState>
    isDirty: () => boolean
    markDirty: () => void
    markClean: () => void
    setSaving: () => void
    setSaved: () => void
    updateProjectName: (name?: string) => void
    saveProject: (hooks?: ISaveFullProjectHooks) => Promise<IPersistenceSaveOutcome>
    applyLoadedProject: (project: Project, path?: string, files?: Record<string, string>) => void
    openProjectWithConfirm: () => Promise<boolean>
    restoreProjectFromZipWithConfirm: () => Promise<boolean>
    closeProjectWithConfirm: () => Promise<boolean>
    reloadProjectFromDisk: () => Promise<boolean>
}

export function useProjectActionsViewModel(
    projectVm: IProjectReactiveViewModel = useProjectViewModel(),
    workspaceVm: IWorkspaceReactiveViewModel = useWorkspaceViewModel()
): IProjectActionsViewModel {
    async function confirmUnsavedBeforeLeave(): Promise<boolean> {
        if (!isProjectDirty(projectVm)) return true
        const decision = await useModalCoordinator().requestUnsavedConfirmation({
            title: resolveText('unsaved_changes.title', 'Unsaved changes'),
            message: resolveText(
                'unsaved_changes.project_message',
                resolveText('common.unsaved_continue_confirm', 'Project has unsaved changes.')
            ),
        })
        if (decision === 'cancel') return false
        if (decision === 'save') {
            const out = await saveFullProjectAction(projectVm, workspaceVm, {
                commitTrigger: 'session_close',
            })
            return Boolean(out.success)
        }
        return true
    }

    async function reloadProjectFromDisk(): Promise<boolean> {
        const currentDir =
            projectVm.projectPath.value || ProjectManager.getInstance().getProjectPath()
        if (!currentDir || typeof window === 'undefined' || !window.electronAPI?.openProject) {
            return false
        }
        const openRes = await window.electronAPI.openProject(currentDir)
        if (!openRes?.success || !openRes.project) {
            return false
        }
        const projectInstance = ProjectManager.getInstance().load(
            openRes.project,
            openRes.entities || {},
            openRes.path || currentDir
        )
        applyLoadedProjectToViewModels(
            projectInstance,
            openRes.path || currentDir,
            projectVm,
            workspaceVm,
            openRes.files || {}
        )
        workspaceVm.coreVm.selection.clearSelection()
        useGraphBridgeViewModel().renderGraph(true)
        return true
    }

    async function openProjectWithConfirm(): Promise<boolean> {
        if (!(await confirmUnsavedBeforeLeave())) return false
        const res = await ProjectPersistenceService.openProjectFromDisk(projectVm, workspaceVm)
        return Boolean(res?.success)
    }

    async function restoreProjectFromZipWithConfirm(): Promise<boolean> {
        if (!(await confirmUnsavedBeforeLeave())) return false
        const res = await ProjectPersistenceService.restoreFromZip(projectVm, workspaceVm)
        return Boolean(res?.success)
    }

    async function closeProjectWithConfirm(): Promise<boolean> {
        if (!(await confirmUnsavedBeforeLeave())) return false
        window.electronAPI?.loadStartWindow?.()
        return true
    }

    return {
        saveVisualState: saveVisualStateRef,
        isDirty: (): boolean => isProjectDirty(projectVm),
        markDirty: (): void => markProjectDirty(projectVm),
        markClean: (): void => markProjectClean(projectVm),
        setSaving: (): void => setProjectSaving(projectVm),
        setSaved: (): void => setProjectSaved(projectVm),
        updateProjectName: (name?: string): void => updateProjectNameUI(name, projectVm),
        saveProject: (hooks?: ISaveFullProjectHooks): Promise<IPersistenceSaveOutcome> =>
            saveFullProjectAction(projectVm, workspaceVm, hooks),
        applyLoadedProject: (
            project: Project,
            path?: string,
            files?: Record<string, string>
        ): void => applyLoadedProjectToViewModels(project, path, projectVm, workspaceVm, files),
        openProjectWithConfirm,
        restoreProjectFromZipWithConfirm,
        closeProjectWithConfirm,
        reloadProjectFromDisk,
    }
}
