import { type Ref, ref, type ShallowRef, shallowRef } from 'vue'

import type {
    GitCommitMode,
    GitHistoryFilter,
    IGitCommitDetails,
    IGitCommitSummary,
    IGitEntityDiffGroup,
    IGitRepoStatus,
    IGitSettings,
} from '../types/ipc'
import { t } from '../Utils/i18n/translate'
import { toast } from '../Utils/ui/toast'
import { useProjectActionsViewModel } from './useProjectActionsViewModel'
import { useProjectViewModel } from './useProjectViewModel'
import { useWorkspaceViewModel } from './useWorkspaceViewModel'

export type HistoryDiffViewMode = 'author' | 'raw'

export interface IProjectHistoryViewModel {
    repoStatus: ShallowRef<IGitRepoStatus | null>
    gitSettings: Ref<IGitSettings>
    commits: ShallowRef<IGitCommitSummary[]>
    totalCommits: Ref<number>
    uncommittedCount: Ref<number>
    activeFilter: Ref<GitHistoryFilter>
    searchQuery: Ref<string>
    selectedOid: Ref<string | null>
    selectedDetails: ShallowRef<IGitCommitDetails | null>
    diffViewMode: Ref<HistoryDiffViewMode>
    checkpointTitle: Ref<string>
    isLoadingHistory: Ref<boolean>
    isLoadingDetails: Ref<boolean>
    isBusy: Ref<boolean>
    refreshStatus: () => Promise<void>
    loadHistory: (preserveSelection?: boolean) => Promise<void>
    selectEntry: (oid: string) => Promise<void>
    setFilter: (filter: GitHistoryFilter) => Promise<void>
    createCheckpoint: (customTitle?: string) => Promise<boolean>
    restoreProjectToCommit: (oid: string) => Promise<boolean>
    restoreSingleEntity: (group: IGitEntityDiffGroup) => Promise<boolean>
    updateSettings: (partial: Partial<IGitSettings>) => Promise<void>
    pruneRepository: () => Promise<void>
    flushWorkingTreeToDisk: () => Promise<void>
}

const DEFAULT_SETTINGS: IGitSettings = {
    enabled: true,
    commitMode: 'smart',
    trackAssets: true,
}

export function createProjectHistoryViewModel(): IProjectHistoryViewModel {
    const projectVm = useProjectViewModel()
    const workspaceVm = useWorkspaceViewModel()
    const projectActions = useProjectActionsViewModel(projectVm, workspaceVm)

    const repoStatus = shallowRef<IGitRepoStatus | null>(null)
    const gitSettings = ref<IGitSettings>({ ...DEFAULT_SETTINGS })
    const commits = shallowRef<IGitCommitSummary[]>([])
    const totalCommits = ref<number>(0)
    const uncommittedCount = ref<number>(0)
    const activeFilter = ref<GitHistoryFilter>('all')
    const searchQuery = ref<string>('')
    const selectedOid = ref<string | null>(null)
    const selectedDetails = shallowRef<IGitCommitDetails | null>(null)
    const diffViewMode = ref<HistoryDiffViewMode>('author')
    const checkpointTitle = ref<string>('')
    const isLoadingHistory = ref<boolean>(false)
    const isLoadingDetails = ref<boolean>(false)
    const isBusy = ref<boolean>(false)

    function getActiveProjectPath(): string {
        return projectVm.projectPath.value || ''
    }

    async function refreshStatus(): Promise<void> {
        if (typeof window === 'undefined' || !window.electronAPI?.gitGetStatus) return
        const projectPath = getActiveProjectPath()
        const res = await window.electronAPI.gitGetStatus(projectPath || null)
        if (res?.success && res.status) {
            repoStatus.value = res.status
            gitSettings.value = { ...res.status.settings }
            uncommittedCount.value = res.status.uncommittedCount
            totalCommits.value = res.status.totalCommits
        }
    }

    async function selectEntry(oid: string): Promise<void> {
        selectedOid.value = oid
        if (typeof window === 'undefined' || !window.electronAPI?.gitGetCommitDetails) return
        isLoadingDetails.value = true
        try {
            const res = await window.electronAPI.gitGetCommitDetails({
                projectPath: getActiveProjectPath() || null,
                oid,
            })
            if (res?.success && res.details) {
                selectedDetails.value = res.details
            } else {
                selectedDetails.value = null
            }
        } finally {
            isLoadingDetails.value = false
        }
    }

    async function loadHistory(preserveSelection: boolean = false): Promise<void> {
        if (typeof window === 'undefined' || !window.electronAPI?.gitGetHistory) return
        isLoadingHistory.value = true
        try {
            await refreshStatus()
            const res = await window.electronAPI.gitGetHistory({
                projectPath: getActiveProjectPath() || null,
                limit: 150,
                skip: 0,
                filter: activeFilter.value,
                search: searchQuery.value.trim(),
            })

            if (res?.success) {
                commits.value = res.commits || []
                totalCommits.value = res.total ?? commits.value.length
                if (typeof res.uncommittedCount === 'number') {
                    uncommittedCount.value = res.uncommittedCount
                }

                const currentOid = selectedOid.value
                const stillExists =
                    preserveSelection &&
                    currentOid &&
                    ((currentOid === 'WORKING_TREE' && uncommittedCount.value > 0) ||
                        commits.value.some(c => c.oid === currentOid))

                if (stillExists && currentOid) {
                    await selectEntry(currentOid)
                } else if (
                    uncommittedCount.value > 0 &&
                    activeFilter.value === 'all' &&
                    !searchQuery.value.trim()
                ) {
                    await selectEntry('WORKING_TREE')
                } else if (commits.value.length > 0) {
                    await selectEntry(commits.value[0].oid)
                } else {
                    selectedOid.value = null
                    selectedDetails.value = null
                }
            }
        } finally {
            isLoadingHistory.value = false
        }
    }

    async function setFilter(filter: GitHistoryFilter): Promise<void> {
        activeFilter.value = filter
        await loadHistory(false)
    }

    async function createCheckpoint(customTitle?: string): Promise<boolean> {
        const title = (customTitle ?? checkpointTitle.value).trim()
        if (!title) {
            toast.warning(t('git_history.checkpoint_name_required'))
            return false
        }
        if (typeof window === 'undefined' || !window.electronAPI?.gitCreateCheckpoint) {
            return false
        }

        isBusy.value = true
        try {
            // Flush any unsaved editor/memory state to disk first without creating a separate routine save commit
            if (projectActions.isDirty() || workspaceVm.dirtyFiles.size > 0) {
                await projectActions.saveProject({ skipCommit: true })
            }

            const res = await window.electronAPI.gitCreateCheckpoint({
                projectPath: getActiveProjectPath() || null,
                title,
            })

            if (res?.success) {
                checkpointTitle.value = ''
                toast.success(t('git_history.checkpoint_created_toast', { title }))
                activeFilter.value = 'all'
                await loadHistory(false)
                if (res.commitOid) {
                    await selectEntry(res.commitOid)
                }
                return true
            }

            toast.error(res?.error || t('git_history.restore_error'))
            return false
        } finally {
            isBusy.value = false
        }
    }

    async function restoreProjectToCommit(oid: string): Promise<boolean> {
        if (!oid || oid === 'WORKING_TREE') return false
        if (typeof window === 'undefined' || !window.electronAPI?.gitRestoreCommit) return false

        isBusy.value = true
        try {
            // Flush unsaved memory changes to disk so the backend safety commit captures them too
            if (projectActions.isDirty() || workspaceVm.dirtyFiles.size > 0) {
                await projectActions.saveProject({ skipCommit: true })
            }

            const res = await window.electronAPI.gitRestoreCommit({
                projectPath: getActiveProjectPath() || null,
                oid,
            })

            if (res?.success) {
                await projectActions.reloadProjectFromDisk()
                toast.success(t('git_history.restore_project_success'))
                await loadHistory(false)
                return true
            }

            toast.error(res?.error || t('git_history.restore_error'))
            return false
        } finally {
            isBusy.value = false
        }
    }

    async function restoreSingleEntity(group: IGitEntityDiffGroup): Promise<boolean> {
        const details = selectedDetails.value
        if (!details || !group || group.restorePaths.length === 0) return false
        if (typeof window === 'undefined' || !window.electronAPI?.gitRestoreEntity) return false

        // Determine which commit OID holds the desired state of this entity:
        // - For WORKING_TREE: discard working changes back to 'HEAD' (no extra restore commit needed)
        // - For a 'deleted' entity in a historical commit: recover from `details.parentOid` (before deletion!)
        // - For 'added' or 'modified' entity in a historical commit: restore version at `details.oid`
        let sourceOid: string | null = details.oid
        let commitRestore = true

        if (details.isWorkingTree) {
            sourceOid = 'HEAD'
            commitRestore = false
        } else if (group.status === 'deleted') {
            sourceOid = details.parentOid
        }

        if (!sourceOid) {
            toast.error(t('git_history.restore_error'))
            return false
        }

        isBusy.value = true
        try {
            if (
                !details.isWorkingTree &&
                (projectActions.isDirty() || workspaceVm.dirtyFiles.size > 0)
            ) {
                await projectActions.saveProject({ skipCommit: true })
            }

            const res = await window.electronAPI.gitRestoreEntity({
                projectPath: getActiveProjectPath() || null,
                sourceOid,
                paths: group.restorePaths,
                entityName: group.displayName,
                commitRestore,
            })

            if (res?.success) {
                await projectActions.reloadProjectFromDisk()
                toast.success(t('git_history.restore_entity_success', { name: group.displayName }))
                await loadHistory(!details.isWorkingTree)
                return true
            }

            toast.error(res?.error || t('git_history.restore_error'))
            return false
        } finally {
            isBusy.value = false
        }
    }

    async function updateSettings(partial: Partial<IGitSettings>): Promise<void> {
        const next: IGitSettings = {
            ...gitSettings.value,
            ...partial,
            commitMode: (partial.commitMode || gitSettings.value.commitMode) as GitCommitMode,
        }
        gitSettings.value = next

        if (typeof window === 'undefined' || !window.electronAPI?.gitUpdateSettings) return
        const res = await window.electronAPI.gitUpdateSettings({
            projectPath: getActiveProjectPath() || null,
            settings: next,
        })
        if (res?.success && res.settings) {
            gitSettings.value = { ...res.settings }
            await refreshStatus()
        }
    }

    async function pruneRepository(): Promise<void> {
        if (typeof window === 'undefined' || !window.electronAPI?.gitPruneRepository) return
        isBusy.value = true
        try {
            const res = await window.electronAPI.gitPruneRepository({
                projectPath: getActiveProjectPath() || null,
                minAgeMs: 0,
            })
            if (res?.success) {
                toast.success(t('git_history.prune_success', { count: res.removedObjects ?? 0 }))
                await refreshStatus()
            }
        } finally {
            isBusy.value = false
        }
    }

    async function flushWorkingTreeToDisk(): Promise<void> {
        isBusy.value = true
        try {
            await projectActions.saveProject({ skipCommit: true })
            await loadHistory(false)
            if (uncommittedCount.value > 0) {
                await selectEntry('WORKING_TREE')
            }
        } finally {
            isBusy.value = false
        }
    }

    return {
        repoStatus,
        gitSettings,
        commits,
        totalCommits,
        uncommittedCount,
        activeFilter,
        searchQuery,
        selectedOid,
        selectedDetails,
        diffViewMode,
        checkpointTitle,
        isLoadingHistory,
        isLoadingDetails,
        isBusy,
        refreshStatus,
        loadHistory,
        selectEntry,
        setFilter,
        createCheckpoint,
        restoreProjectToCommit,
        restoreSingleEntity,
        updateSettings,
        pruneRepository,
        flushWorkingTreeToDisk,
    }
}

let sharedProjectHistoryVm: IProjectHistoryViewModel | null = null

export function useProjectHistoryViewModel(): IProjectHistoryViewModel {
    if (!sharedProjectHistoryVm) {
        sharedProjectHistoryVm = createProjectHistoryViewModel()
    }
    return sharedProjectHistoryVm
}

export function resetProjectHistoryViewModel(): void {
    sharedProjectHistoryVm = null
}
