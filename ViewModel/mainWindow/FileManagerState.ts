import { type Ref, ref } from 'vue'

import { Description } from '../../Model/Description'
import { ProjectManager } from '../../Services/project/ProjectManager'
import { formatDescriptionFileName, slugifyEntityName } from '../../Utils/fs/pathSanitizer'
import type { IHistoryItem } from './types'
import type { WorkspaceLayoutState } from './WorkspaceLayoutState'

const ENTITY_TYPE_TO_FOLDER: Record<string, string> = {
    paragraph: 'Paragraphs',
    character: 'NPC',
    npc: 'NPC',
    template: 'Templates',
    location: 'Locations',
    item: 'Items',
    characterClass: 'CharacterClasses',
    player_character: 'PlayerCharacter',
    playerCharacter: 'PlayerCharacter',
    hero: 'PlayerCharacter',
    stat: 'Rules',
    skill: 'Rules',
    parameter: 'Rules',
    feature: 'Rules',
}

export class FileManagerState {
    public readonly activeFileRef: Ref<string | null> = ref<string | null>(null)
    public readonly openFilesRef: Ref<string[]> = ref<string[]>([])
    private fileDisplayNames: Map<string, string> = new Map()

    private layoutState: WorkspaceLayoutState
    private getSelectedItem: () => IHistoryItem | null

    constructor(layoutState: WorkspaceLayoutState, getSelectedItem: () => IHistoryItem | null) {
        this.layoutState = layoutState
        this.getSelectedItem = getSelectedItem
    }

    public openOrCreateDescriptionFile(
        _fileType?: 'text' | string,
        filesCache?: Record<string, string>
    ): {
        fileName: string
        content: string
    } {
        const selectedItem = this.getSelectedItem()
        if (!selectedItem?.entity) {
            return { fileName: '', content: '' }
        }

        const entity = selectedItem.entity
        const desc: Description = entity.getContent
            ? entity.getContent()
            : entity.getDescription
              ? entity.getDescription()
              : new Description()

        let fileName = ''
        const existingPath = desc.getFilePath()
        if (existingPath) {
            fileName = existingPath.replace(/\\/g, '/').replace(/^\.\//, '').trim()
        }
        if (!fileName) {
            const type = selectedItem.type || 'element'
            const baseFileName = formatDescriptionFileName(type, selectedItem.name)
            const folder = ENTITY_TYPE_TO_FOLDER[type]
            const entityId =
                selectedItem.id || (typeof entity.getId === 'function' ? entity.getId() : '') || ''
            if (folder && entityId) {
                fileName = `${folder}/${slugifyEntityName(entityId)}/${baseFileName}`
            } else {
                fileName = baseFileName
            }
            desc.setFilePath(fileName)
        }

        const cachedContent =
            filesCache && fileName
                ? (filesCache[fileName] ?? filesCache[`./${fileName}`])
                : undefined
        const content =
            typeof cachedContent === 'string' && cachedContent.length > 0
                ? cachedContent
                : `# ${selectedItem.name}\n\nNarrative text for players.`

        if (selectedItem?.name) {
            this.fileDisplayNames.set(fileName, selectedItem.name)
        }

        this.setActiveFile(fileName)
        return { fileName, content }
    }

    public getActiveFile(): string | null {
        return this.activeFileRef.value
    }

    public openFile(file: string): void {
        this.setActiveFile(file)
    }

    public setActiveFile(file: string | null): void {
        this.activeFileRef.value = file
        if (file) {
            this.layoutState.setActiveMainView('markdown')
            if (!this.openFilesRef.value.includes(file)) {
                this.openFilesRef.value = [...this.openFilesRef.value, file]
            }
        }
    }

    public getOpenFiles(): string[] {
        return [...this.openFilesRef.value]
    }

    public closeFile(file: string): void {
        const nextFiles = this.openFilesRef.value.filter(f => f !== file)
        this.openFilesRef.value = nextFiles
        if (this.activeFileRef.value === file) {
            this.activeFileRef.value = nextFiles.length > 0 ? nextFiles[nextFiles.length - 1] : null
        }
    }

    public resetFiles(): void {
        this.activeFileRef.value = null
        this.openFilesRef.value = []
        this.fileDisplayNames.clear()
    }

    public setFileDisplayName(file: string, displayName: string): void {
        this.fileDisplayNames.set(file, displayName)
    }

    public updateFileDisplayNameForEntity(oldName: string, newName: string, id?: string): void {
        for (const [key, val] of this.fileDisplayNames.entries()) {
            if (val === oldName || (id && key.includes(id))) {
                this.fileDisplayNames.set(key, newName)
            }
        }
    }

    public getFileDisplayName(file: string | null): string {
        if (!file) return ''
        if (this.fileDisplayNames.has(file)) {
            return this.fileDisplayNames.get(file)!
        }

        const base = file.replace(/\\/g, '/').split('/').pop() || file
        if (this.fileDisplayNames.has(base)) {
            return this.fileDisplayNames.get(base)!
        }

        const baseWithoutExt = base.replace(/\.md$/i, '')
        if (this.fileDisplayNames.has(baseWithoutExt)) {
            return this.fileDisplayNames.get(baseWithoutExt)!
        }

        const project = ProjectManager.getInstance().getProject()
        if (project) {
            const matchEntity = project.findEntityByFilePath(file)
            if (matchEntity && matchEntity.name) {
                this.fileDisplayNames.set(file, matchEntity.name)
                return matchEntity.name
            }
        }

        const match = /^Description_[^_]+_(.+)$/i.exec(baseWithoutExt)
        if (match && match[1]) {
            const parsedName = match[1].replace(/_/g, ' ')
            this.fileDisplayNames.set(file, parsedName)
            return parsedName
        }

        const legacyMatch = /^(.+)_(?:text|author)$/i.exec(baseWithoutExt)
        if (legacyMatch && legacyMatch[1]) {
            const parsedName = legacyMatch[1].replace(/_/g, ' ')
            this.fileDisplayNames.set(file, parsedName)
            return parsedName
        }

        const fallback = baseWithoutExt.replace(/_/g, ' ')
        this.fileDisplayNames.set(file, fallback)
        return fallback
    }
}
