import { ProjectManager } from '../../Services'
import { applyTranslations, initTranslations, t } from '../../Utils/i18n/translate'
import {
    applyLoadedProjectToViewModels,
    type IProjectReactiveViewModel,
    isProjectDirty,
    type IWorkspaceReactiveViewModel,
    saveFullProjectAction,
    useGraphBridgeViewModel,
    useModalCoordinator,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

export async function bootstrapMainWorkspace(
    projectVm: IProjectReactiveViewModel = useProjectViewModel(),
    workspaceVm: IWorkspaceReactiveViewModel = useWorkspaceViewModel()
): Promise<void> {
    const graphBridge = useGraphBridgeViewModel()
    const modalCoordinator = useModalCoordinator()

    projectVm.ensureStartParagraph()

    if (window.electronAPI?.onAppCloseRequested) {
        window.electronAPI.onAppCloseRequested(async () => {
            if (isProjectDirty(projectVm)) {
                const decision = await modalCoordinator.requestUnsavedConfirmation({
                    title: t('unsaved_changes.title'),
                    message: t('unsaved_changes.app_message'),
                })
                if (decision === 'cancel') return
                if (decision === 'save') {
                    await saveFullProjectAction(projectVm, workspaceVm, {
                        commitTrigger: 'session_close',
                    })
                }
            }
            window.electronAPI?.forceCloseApp?.()
        })
    }

    try {
        await initTranslations()
        applyTranslations()

        let projectLoaded = false
        if (window.electronAPI?.getCurrentProject) {
            try {
                const cur = await window.electronAPI.getCurrentProject()
                if (cur && typeof window.electronAPI.openProject === 'function') {
                    const openRes = await window.electronAPI.openProject(cur)
                    if (openRes?.success && openRes.project) {
                        const projectInstance = ProjectManager.getInstance().load(
                            openRes.project,
                            openRes.entities || {},
                            openRes.path || cur
                        )
                        applyLoadedProjectToViewModels(
                            projectInstance,
                            openRes.path || cur,
                            projectVm,
                            workspaceVm,
                            openRes.files || {}
                        )
                        graphBridge.renderGraph(true)
                        projectLoaded = true
                    }
                }
            } catch (err) {
                console.warn('Could not query current project path on startup:', err)
            }
        }

        if (!projectLoaded && ProjectManager.getInstance().getProject()) {
            const existingProj = ProjectManager.getInstance().getProject()
            if (existingProj) {
                applyLoadedProjectToViewModels(
                    existingProj,
                    projectVm.projectPath.value,
                    projectVm,
                    workspaceVm
                )
                graphBridge.renderGraph(true)
            }
        }
    } catch (err) {
        console.error('Fatal initialization error in MainWindow:', err)
    }
}
