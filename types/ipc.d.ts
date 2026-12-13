import type {
    IProjectEditorMetadataJSON,
    IProjectEntitiesJSON,
    IProjectManifestJSON,
    IProjectSavePayloadJSON,
    RawJsonRecord,
} from '../Model/types/serialization'

export type IProjectEditorData = IProjectEditorMetadataJSON

export type IProjectData = IProjectManifestJSON
export type ProjectData = IProjectData

export type EntityData = RawJsonRecord

export type IEntitiesData = IProjectEntitiesJSON
export type EntitiesData = IEntitiesData

export interface ISerializedProject {
    project: IProjectData
    entities: IEntitiesData
}
export type SerializedProject = ISerializedProject

export interface IOpenProjectResult {
    success: boolean
    canceled?: boolean
    path?: string
    project?: IProjectData
    entities?: IEntitiesData
    files?: Record<string, string>
    error?: string
}
export type OpenProjectResult = IOpenProjectResult

export interface ICreateEntityOptions {
    projectPath: string
    category: string
    entityData: EntityData
    folderName?: string
    createDescriptionPaths?: boolean
}
export type CreateEntityOptions = ICreateEntityOptions

export interface ICreateEntityResult {
    success: boolean
    entity?: EntityData
    entityPath?: string
    warning?: string
    error?: string
}
export type CreateEntityResult = ICreateEntityResult

export interface IReadMarkdownResult {
    success: boolean
    content?: string
    isVirtual?: boolean
    error?: string
}
export type ReadMarkdownResult = IReadMarkdownResult

export interface ISaveMarkdownResult {
    success: boolean
    recreated?: boolean
    warning?: string
    error?: string
}
export type SaveMarkdownResult = ISaveMarkdownResult

export interface ISaveEntityResult {
    success: boolean
    error?: string
}
export type SaveEntityResult = ISaveEntityResult

export type ISaveFullProjectPayload = IProjectSavePayloadJSON
export type SaveFullProjectPayload = ISaveFullProjectPayload

export interface ISaveFullProjectResult {
    success: boolean
    path?: string
    error?: string
}
export type SaveFullProjectResult = ISaveFullProjectResult

export type GitCommitMode = 'smart' | 'every_save' | 'checkpoints_and_autosave'
export type GitHistoryFilter = 'all' | 'checkpoint' | 'save' | 'auto_save' | 'restore'
export type GitChangeStatus = 'added' | 'modified' | 'deleted'

export interface IGitSettings {
    enabled: boolean
    commitMode: GitCommitMode
    trackAssets: boolean
}

export interface IGitCommitStats {
    added: number
    modified: number
    deleted: number
}

export interface IGitCommitSummary {
    oid: string
    shortOid: string
    parentOid: string | null
    subject: string
    cleanTitle: string
    tag: string
    description: string
    trigger: string
    scopes: string[]
    stats: IGitCommitStats
    isCheckpoint: boolean
    isProtected: boolean
    timestamp: number
    authorName: string
    authorEmail?: string
}

export interface IGitRepoStatus {
    initialized: boolean
    settings: IGitSettings
    totalCommits: number
    uncommittedCount: number
    rawUncommittedCount?: number
    lastCommit: IGitCommitSummary | null
    gitSizeBytes: number
    looseObjectsCount: number
}

export interface IGitFileDiffEntry {
    filepath: string
    status: GitChangeStatus
    scope: string
    categoryFolder: string | null
    entitySlug: string | null
    fileKind:
        'element_json' | 'markdown' | 'meta_json' | 'project_json' | 'asset' | 'config' | 'other'
    isBinary: boolean
    isTechnicalFile: boolean
    oldSize: number
    newSize: number
    oldText: string | null
    newText: string | null
    oldImageDataUrl: string | null
    newImageDataUrl: string | null
    truncated: boolean
}

export interface IGitEntityDiffGroup {
    groupKey: string
    scope: string
    categoryFolder: string | null
    entitySlug: string | null
    displayName: string
    status: GitChangeStatus
    restorePaths: string[]
    files: IGitFileDiffEntry[]
}

export interface IGitCommitDetails {
    oid: string
    parentOid: string | null
    isWorkingTree: boolean
    commitInfo: IGitCommitSummary | null
    entityGroups: IGitEntityDiffGroup[]
    rawFiles: IGitFileDiffEntry[]
}

export interface IGitStatusResult {
    success: boolean
    status?: IGitRepoStatus
    error?: string
}

export interface IGitHistoryResult {
    success: boolean
    commits?: IGitCommitSummary[]
    total?: number
    hasMore?: boolean
    uncommittedCount?: number
    error?: string
}

export interface IGitCommitDetailsResult {
    success: boolean
    details?: IGitCommitDetails
    error?: string
}

export interface IGitCheckpointResult {
    success: boolean
    commitOid?: string | null
    subject?: string
    error?: string
}

export interface IGitRestoreResult {
    success: boolean
    safetyCommitOid?: string | null
    restoreCommitOid?: string | null
    error?: string
}

export interface IGitUpdateSettingsResult {
    success: boolean
    settings?: IGitSettings
    error?: string
}

export interface IGitPruneResult {
    success: boolean
    removedObjects?: number
    freedBytes?: number
    gitSizeBytes?: number
    error?: string
}
