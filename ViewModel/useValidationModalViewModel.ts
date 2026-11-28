import { computed, type ComputedRef, type Ref, ref } from 'vue'

import {
    GraphValidationService,
    type IGraphValidationReport,
} from '../Services/graph/GraphValidationService'
import { toast } from '../Utils/ui/toast'
import { useGraphBridgeViewModel } from './useGraphBridgeViewModel'
import { useI18nViewModel } from './useI18nViewModel'
import { useProjectViewModel } from './useProjectViewModel'
import { useWorkspaceViewModel } from './useWorkspaceViewModel'

export interface IValidationModalViewModel {
    isOpen: Ref<boolean>
    report: Ref<IGraphValidationReport | null>
    hasRun: Ref<boolean>
    badgeText: ComputedRef<string>
    isClean: ComputedRef<boolean>
    summaryText: ComputedRef<string>
    runValidation: (openModal?: boolean) => IGraphValidationReport
    close: () => void
    goToParagraph: (paragraphId: string) => void
}

export function createValidationModalViewModel(): IValidationModalViewModel {
    const { t } = useI18nViewModel()
    const isOpen = ref<boolean>(false)
    const report = ref<IGraphValidationReport | null>(null)
    const hasRun = ref<boolean>(false)

    const isClean = computed<boolean>(() => {
        if (!report.value) return true
        return report.value.isValid && report.value.issuesCount === 0
    })

    const badgeText = computed<string>(() => {
        if (!report.value || (report.value.isValid && report.value.issuesCount === 0)) {
            return t('topbar.buttons.validation_clean')
        }
        return String(report.value.issuesCount)
    })

    const summaryText = computed<string>(() => {
        if (!report.value) return t('validation_modal.summary_clean')
        const infoPart = report.value.infoCount
            ? t('validation_modal.summary_info', { count: report.value.infoCount })
            : ''
        return t('validation_modal.summary_issues', {
            errors: report.value.errorCount,
            warnings: report.value.warningCount,
            info: infoPart,
        })
    })

    function runValidation(openModal = true): IGraphValidationReport {
        const projectVm = useProjectViewModel()
        const result = GraphValidationService.validateStoryGraph({
            projectParagraphs: projectVm.paragraphs.value,
            projectScenes: projectVm.scenes.value,
            projectData: {
                projectParagraphs: projectVm.paragraphs.value,
                projectScenes: projectVm.scenes.value,
            },
        })
        report.value = result
        hasRun.value = true

        if (openModal) {
            isOpen.value = true
        } else if (result.isValid) {
            toast.success(t('validation_modal.toast_clean'), t('validation_modal.title'))
        } else {
            toast.warning(summaryText.value, t('validation_modal.title'))
        }
        return result
    }

    function close(): void {
        isOpen.value = false
    }

    function goToParagraph(paragraphId: string): void {
        if (!paragraphId) return
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()

        const targetP = projectVm.paragraphs.value.find(p => p.getId() === paragraphId)
        if (!targetP) return

        workspaceVm.setMainViewMode('graph')
        workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
        workspaceVm.coreVm.selection.selectElement(targetP, 'paragraph')
        graphBridge.focusElement(paragraphId, true)
        close()
    }

    return {
        isOpen,
        report,
        hasRun,
        badgeText,
        isClean,
        summaryText,
        runValidation,
        close,
        goToParagraph,
    }
}

let sharedValidationModalVm: IValidationModalViewModel | null = null

export function useValidationModalViewModel(): IValidationModalViewModel {
    if (!sharedValidationModalVm) {
        sharedValidationModalVm = createValidationModalViewModel()
    }
    return sharedValidationModalVm
}

export function resetValidationModalViewModel(): void {
    sharedValidationModalVm = null
}
