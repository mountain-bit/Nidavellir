import { reactive, type Ref, type ShallowRef } from 'vue'

import { defaultIdGenerator, type IdGenerator } from '../Utils/common/idGenerator'
import { lookupFileInCache, normalizeRelativeFilePath } from '../Utils/fs/pathSanitizer'
import type { IHistoryItem, LeftTab, MainViewMode } from './mainWindow/types'
import { MainWindowViewModel } from './MainWindowViewModel'

export interface IWorkspaceReactiveViewModel {
    coreVm: MainWindowViewModel
    activeLeftTab: Ref<LeftTab | null>
    mainViewMode: Ref<MainViewMode>
    isRightSidebarCollapsed: Ref<boolean>
    leftDrawerWidth: Ref<number>
    rightSidebarWidth: Ref<number>
    selectedItem: ShallowRef<IHistoryItem | null>
    selectionHistory: Ref<IHistoryItem[]>
    activeFile: Ref<string | null>
    openFiles: Ref<string[]>
    filesCache: Record<string, string>
    dirtyFiles: Set<string>
    setLeftTab: (tab: LeftTab | null) => void
    setMainViewMode: (mode: MainViewMode) => void
    selectEntity: (item: IHistoryItem | null) => void
    setFileContent: (filePath: string, content: string) => void
    getFileContent: (filePath: string) => string | undefined
    replaceFilesCache: (nextFiles: Record<string, string>) => void
    markFileDirty: (fileName: string) => void
    markFileClean: (fileName: string) => void
    clearDirtyFiles: () => void
    hasDirtyFiles: () => boolean
    resetSession: (nextFiles?: Record<string, string>) => void
}

export function createWorkspaceViewModel(
    idGenerator: IdGenerator = defaultIdGenerator
): IWorkspaceReactiveViewModel {
    const coreVm = new MainWindowViewModel(idGenerator)
    const filesCache = reactive<Record<string, string>>({})
    const dirtyFiles = reactive<Set<string>>(new Set<string>())

    function setLeftTab(tab: LeftTab | null): void {
        coreVm.layout.setActiveLeftTab(tab)
    }

    function setMainViewMode(mode: MainViewMode): void {
        coreVm.layout.setActiveMainView(mode)
    }

    function selectEntity(item: IHistoryItem | null): void {
        if (!item || !item.entity) {
            coreVm.selection.clearSelection()
        } else {
            coreVm.selection.selectElement(item.entity, item.type, item.parent)
        }
    }

    function setFileContent(filePath: string, content: string): void {
        const key = normalizeRelativeFilePath(filePath) || filePath
        filesCache[key] = content
    }

    function getFileContent(filePath: string): string | undefined {
        return lookupFileInCache(filesCache, filePath)
    }

    function replaceFilesCache(nextFiles: Record<string, string>): void {
        for (const existingKey of Object.keys(filesCache)) {
            delete filesCache[existingKey]
        }
        for (const [k, v] of Object.entries(nextFiles || {})) {
            const key = normalizeRelativeFilePath(k) || k
            filesCache[key] = v
        }
    }

    function markFileDirty(fileName: string): void {
        if (fileName) {
            dirtyFiles.add(fileName)
        }
    }

    function markFileClean(fileName: string): void {
        if (fileName) {
            dirtyFiles.delete(fileName)
        }
    }

    function clearDirtyFiles(): void {
        dirtyFiles.clear()
    }

    function hasDirtyFiles(): boolean {
        return dirtyFiles.size > 0
    }

    function resetSession(nextFiles: Record<string, string> = {}): void {
        coreVm.selection.clearSelection()
        coreVm.files.resetFiles()
        dirtyFiles.clear()
        replaceFilesCache(nextFiles)
    }

    return {
        coreVm,
        activeLeftTab: coreVm.layout.activeLeftTabRef,
        mainViewMode: coreVm.layout.activeMainViewRef,
        isRightSidebarCollapsed: coreVm.layout.rightSidebarCollapsedRef,
        leftDrawerWidth: coreVm.layout.leftDrawerWidthRef,
        rightSidebarWidth: coreVm.layout.rightSidebarWidthRef,
        selectedItem: coreVm.selection.selectedItemRef,
        selectionHistory: coreVm.selection.historyRef,
        activeFile: coreVm.files.activeFileRef,
        openFiles: coreVm.files.openFilesRef,
        filesCache,
        dirtyFiles,
        setLeftTab,
        setMainViewMode,
        selectEntity,
        setFileContent,
        getFileContent,
        replaceFilesCache,
        markFileDirty,
        markFileClean,
        clearDirtyFiles,
        hasDirtyFiles,
        resetSession,
    }
}

let sharedWorkspaceVm: IWorkspaceReactiveViewModel | null = null

export function useWorkspaceViewModel(): IWorkspaceReactiveViewModel {
    if (!sharedWorkspaceVm) {
        sharedWorkspaceVm = createWorkspaceViewModel()
    }
    return sharedWorkspaceVm
}

export function resetWorkspaceViewModel(): void {
    sharedWorkspaceVm = null
}
