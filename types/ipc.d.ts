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
