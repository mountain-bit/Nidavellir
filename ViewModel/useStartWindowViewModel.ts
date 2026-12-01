import { computed, type ComputedRef, type Ref, ref } from 'vue'

import { ProjectManager } from '../Services/project/ProjectManager'
import type { SupportedLanguage } from '../Utils/i18n/translate'
import { showToast, type ToastType } from '../Utils/ui/toast'
import { useI18nViewModel } from './useI18nViewModel'

export interface IStartWindowActionResult {
    success: boolean
    error?: string
}

export interface IStartWindowViewModelOptions {
    onToast?: (message: string, type: ToastType) => void
}

export interface IStartWindowReactiveViewModel {
    recentProjects: Ref<IRecentProject[]>
    isNewProjectModalOpen: Ref<boolean>
    isSettingsDropdownOpen: Ref<boolean>
    selectedProjectPath: Ref<string | null>
    projectName: Ref<string>
    canSubmitNewProject: ComputedRef<boolean>
    locale: ComputedRef<SupportedLanguage>
    init: () => Promise<void>
    loadRecentProjects: () => Promise<IRecentProject[]>
    openNewProjectModal: () => void
    closeNewProjectModal: () => void
    toggleSettingsDropdown: (force?: boolean) => void
    closeSettingsDropdown: () => void
    setProjectName: (name: string) => void
    chooseFolder: () => Promise<string | null>
    submitNewProject: (nameInput?: string) => Promise<IStartWindowActionResult>
    openProject: (projectPath?: string) => Promise<IStartWindowActionResult>
    restoreProjectZip: () => Promise<IStartWindowActionResult>
    changeLocale: (targetLocale: SupportedLanguage) => Promise<boolean>
    closeApp: () => void
    formatLastOpened: (isoDate: string) => string
}

export function createStartWindowViewModel(
    options: IStartWindowViewModelOptions = {}
): IStartWindowReactiveViewModel {
    const i18n = useI18nViewModel()

    const recentProjects = ref<IRecentProject[]>([])
    const isNewProjectModalOpen = ref<boolean>(false)
    const isSettingsDropdownOpen = ref<boolean>(false)
    const selectedProjectPath = ref<string | null>(null)
    const projectName = ref<string>('')

    const canSubmitNewProject = computed<boolean>(() => Boolean(selectedProjectPath.value))

    function emitToast(message: string, type: ToastType = 'info'): void {
        if (options.onToast) {
            options.onToast(message, type)
            return
        }
        if (typeof document !== 'undefined') {
            showToast({ message, type, duration: 3000 })
        }
    }

    async function loadRecentProjects(): Promise<IRecentProject[]> {
        if (typeof window === 'undefined' || !window.electronAPI?.getRecentProjects) {
            recentProjects.value = []
            return []
        }
        const loaded = await window.electronAPI.getRecentProjects()
        recentProjects.value = Array.isArray(loaded) ? loaded : []
        return recentProjects.value
    }

    async function init(): Promise<void> {
        await i18n.init()
        await loadRecentProjects()
    }

    function openNewProjectModal(): void {
        projectName.value = ''
        selectedProjectPath.value = null
        isNewProjectModalOpen.value = true
    }

    function closeNewProjectModal(): void {
        isNewProjectModalOpen.value = false
    }

    function toggleSettingsDropdown(force?: boolean): void {
        isSettingsDropdownOpen.value = force !== undefined ? force : !isSettingsDropdownOpen.value
    }

    function closeSettingsDropdown(): void {
        isSettingsDropdownOpen.value = false
    }

    function setProjectName(name: string): void {
        projectName.value = name
    }

    async function chooseFolder(): Promise<string | null> {
        if (typeof window === 'undefined' || !window.electronAPI?.chooseFolder) {
            return null
        }
        const result = await window.electronAPI.chooseFolder()
        if (!result?.canceled && result?.path) {
            selectedProjectPath.value = result.path
            return result.path
        }
        return null
    }

    async function submitNewProject(nameInput?: string): Promise<IStartWindowActionResult> {
        const trimmedName = (nameInput !== undefined ? nameInput : projectName.value).trim()
        const targetPath = selectedProjectPath.value

        if (!targetPath) {
            emitToast(i18n.t('start_window.np_folder_required'), 'error')
            return { success: false, error: 'folder_required' }
        }

        let author = ''
        try {
            author = (await window.electronAPI.getSystemUsername()) || ''
        } catch {
            author = ''
        }

        const generatedId = trimmedName
            ? trimmedName
                  .toLowerCase()
                  .replace(/\s+/g, '_')
                  .replace(/[^a-z0-9_]/g, '') || 'new_project'
            : 'new_project'

        try {
            const result = await window.electronAPI.createProject({
                id: generatedId,
                name: trimmedName,
                author,
                projectPath: targetPath,
            })

            if (result?.success) {
                const resolvedPath = result.path || targetPath
                ProjectManager.getInstance().setProjectPath(resolvedPath)
                closeNewProjectModal()
                emitToast(i18n.t('start_window.np_create_success'), 'success')
                setTimeout(() => {
                    window.electronAPI.loadMainWindow()
                }, 1000)
                return { success: true }
            }

            if (result?.error) {
                emitToast(`${i18n.t('start_window.np_create_error')} ${result.error}`, 'error')
                return { success: false, error: result.error }
            }

            return { success: false }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err)
            emitToast(`${i18n.t('start_window.np_unexpected_error')} ${msg}`, 'error')
            return { success: false, error: msg }
        }
    }

    async function openProject(projectPath?: string): Promise<IStartWindowActionResult> {
        const result = await window.electronAPI.openProject(projectPath)
        if (result?.success && result.project && result.entities) {
            try {
                const resolvedPath = result.path || projectPath || ''
                ProjectManager.getInstance().load(result.project, result.entities, resolvedPath)
                window.electronAPI.loadMainWindow()
                return { success: true }
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : String(err)
                emitToast(`${i18n.t('start_window.open_project_load_error')} ${msg}`, 'error')
                return { success: false, error: msg }
            }
        } else if (result && !result.success) {
            emitToast(`${i18n.t('start_window.open_project_error')} ${result.error ?? ''}`, 'error')
            return { success: false, error: result.error }
        }
        return { success: false }
    }

    async function restoreProjectZip(): Promise<IStartWindowActionResult> {
        if (
            typeof window === 'undefined' ||
            typeof window.electronAPI?.restoreProjectZip !== 'function'
        ) {
            return { success: false }
        }

        const result = await window.electronAPI.restoreProjectZip()
        if (result?.success && result.project && result.entities) {
            try {
                const resolvedPath = result.path || ''
                ProjectManager.getInstance().load(result.project, result.entities, resolvedPath)
                emitToast(i18n.t('start_window.restore_project_success'), 'success')
                setTimeout(() => {
                    window.electronAPI.loadMainWindow()
                }, 800)
                return { success: true }
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : String(err)
                emitToast(`${i18n.t('start_window.open_project_load_error')} ${msg}`, 'error')
                return { success: false, error: msg }
            }
        } else if (result && !result.success && !result.canceled) {
            emitToast(
                `${i18n.t('start_window.restore_project_error')} ${result.error || ''}`,
                'error'
            )
            return { success: false, error: result.error }
        }
        return { success: false }
    }

    async function changeLocale(targetLocale: SupportedLanguage): Promise<boolean> {
        const changed = await i18n.changeLocale(targetLocale)
        if (changed) {
            closeSettingsDropdown()
            await loadRecentProjects()
            return true
        }
        return false
    }

    function closeApp(): void {
        window.electronAPI.closeApp()
    }

    function formatLastOpened(isoDate: string): string {
        return new Date(isoDate).toLocaleString()
    }

    return {
        recentProjects,
        isNewProjectModalOpen,
        isSettingsDropdownOpen,
        selectedProjectPath,
        projectName,
        canSubmitNewProject,
        locale: i18n.locale,
        init,
        loadRecentProjects,
        openNewProjectModal,
        closeNewProjectModal,
        toggleSettingsDropdown,
        closeSettingsDropdown,
        setProjectName,
        chooseFolder,
        submitNewProject,
        openProject,
        restoreProjectZip,
        changeLocale,
        closeApp,
        formatLastOpened,
    }
}

let sharedStartWindowVm: IStartWindowReactiveViewModel | null = null

export function useStartWindowViewModel(): IStartWindowReactiveViewModel {
    if (!sharedStartWindowVm) {
        sharedStartWindowVm = createStartWindowViewModel()
    }
    return sharedStartWindowVm
}

export function resetStartWindowViewModel(): void {
    sharedStartWindowVm = null
}
