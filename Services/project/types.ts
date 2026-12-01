import type { EntitiesData, ISaveFullProjectPayload, ProjectData } from '../../types/ipc'

export interface IReadonlyRefLike<T> {
    readonly value: T
}

export interface IProjectPersistencePort {
    readonly isDirty: IReadonlyRefLike<boolean>
    readonly isSaving: IReadonlyRefLike<boolean>
    readonly projectPath: IReadonlyRefLike<string>
    setProjectPath: (path: string) => void
    setSaving: (saving: boolean) => void
    markDirty: () => void
    markClean: () => void
    buildSavePayload: (filesCache?: Record<string, string>) => ISaveFullProjectPayload
    loadFromSerialized: (
        projectData: ProjectData,
        entities?: EntitiesData,
        projectPath?: string
    ) => void
    ensureStartParagraph?: () => unknown
}

export interface IWorkspaceFilesPort {
    readonly filesCache: Record<string, string>
    resetSession: (initialFiles?: Record<string, string>) => void
}
