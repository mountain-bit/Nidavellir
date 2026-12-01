import { computed, type ComputedRef, type Ref, ref, shallowRef, toRaw } from 'vue'

import type { Feature } from '../Model/Feature'
import type { Item } from '../Model/Item'
import type { Location } from '../Model/Location'
import type { NPC } from '../Model/NPC'
import type { NPC_Template } from '../Model/NPC_Template'
import type { Paragraph } from '../Model/Paragraph'
import type { Parameter } from '../Model/Parameter'
import type { PlayerCharacter } from '../Model/PlayerCharacter'
import { Project } from '../Model/Project'
import type { Scene } from '../Model/Scene'
import type { Skill } from '../Model/Skill'
import type { Stat } from '../Model/Stat'
import type { Tag } from '../Model/Tag'
import { EntityLinkUpdateService } from '../Services/markdown/EntityLinkUpdateService'
import { ProjectManager } from '../Services/project/ProjectManager'
import type { EntitiesData, ISaveFullProjectPayload, ProjectData } from '../types/ipc'

export interface IProjectReactiveViewModel {
    project: Ref<Project>
    projectPath: Ref<string>
    isDirty: Ref<boolean>
    isSaving: Ref<boolean>
    revision: Ref<number>
    projectName: ComputedRef<string>
    paragraphs: ComputedRef<Paragraph[]>
    scenes: ComputedRef<Scene[]>
    characters: ComputedRef<NPC[]>
    templates: ComputedRef<NPC_Template[]>
    items: ComputedRef<Item[]>
    locations: ComputedRef<Location[]>
    playerCharacter: ComputedRef<PlayerCharacter>
    playerCharacters: ComputedRef<PlayerCharacter[]>
    stats: ComputedRef<Stat[]>
    skills: ComputedRef<Skill[]>
    parameters: ComputedRef<Parameter[]>
    features: ComputedRef<Feature[]>
    tags: ComputedRef<Tag[]>
    setLoadedProject: (nextProject: Project, path?: string) => void
    loadFromSerialized: (
        projectData: ProjectData,
        entities?: EntitiesData,
        path?: string
    ) => Project
    setProjectName: (name: string) => void
    setProjectPath: (path: string) => void
    setParagraphs: (list: Paragraph[]) => void
    addParagraph: (paragraph: Paragraph) => void
    removeParagraph: (id: string) => boolean
    ensureStartParagraph: (defaultPosition?: { x: number; y: number }) => Paragraph
    setScenes: (list: Scene[]) => void
    addScene: (scene: Scene) => void
    removeScene: (id: string) => void
    setCharacters: (list: NPC[]) => void
    addCharacter: (character: NPC) => void
    removeCharacter: (id: string) => void
    setTemplates: (list: NPC_Template[]) => void
    setItems: (list: Item[]) => void
    addItem: (item: Item) => void
    removeItem: (id: string) => void
    setLocations: (list: Location[]) => void
    addLocation: (location: Location) => void
    removeLocation: (id: string) => void
    setPlayerCharacter: (pc: PlayerCharacter) => void
    setPlayerCharacters: (pcs: PlayerCharacter[]) => void
    setStats: (list: Stat[]) => void
    setSkills: (list: Skill[]) => void
    setParameters: (list: Parameter[]) => void
    setFeatures: (list: Feature[]) => void
    setTags: (list: Tag[]) => void
    addTag: (tag: Tag) => void
    renameTag: (idOrOldName: string, newName: string) => boolean
    renameItem: (id: string, newName: string) => boolean
    renameGlobalRule: (id: string, newName: string) => boolean
    syncGlobalRuleSchema: (rule: Stat | Skill | Parameter | Feature) => void
    markDirty: () => void
    markClean: () => void
    setSaving: (saving: boolean) => void
    notifyMutated: () => void
    buildSavePayload: (filesCache?: Record<string, string>) => ISaveFullProjectPayload
}

export function createProjectViewModel(initialProject?: Project): IProjectReactiveViewModel {
    const manager = ProjectManager.getInstance()
    const startingProject = initialProject
        ? toRaw(initialProject)
        : (manager.getProject() ?? new Project())
    if (initialProject) {
        manager.setProject(startingProject)
    } else if (!manager.getProject()) {
        manager.setProject(startingProject)
    }

    const project = shallowRef<Project>(startingProject) as Ref<Project>
    const projectPath = ref<string>(manager.getProjectPath() || '')
    const isDirty = ref<boolean>(false)
    const isSaving = ref<boolean>(false)
    const revision = ref<number>(0)

    const unsubscribeManager = manager.subscribe((nextProj, nextPath) => {
        let changed = false
        if (nextProj && nextProj !== project.value) {
            project.value = toRaw(nextProj)
            isDirty.value = false
            changed = true
        }
        if (nextPath !== projectPath.value) {
            projectPath.value = nextPath
            changed = true
        }
        if (changed) {
            revision.value += 1
        }
    })

    function touch(dirty: boolean = true): void {
        revision.value += 1
        if (dirty) {
            isDirty.value = true
        }
    }

    const projectName = computed<string>(() => {
        void revision.value
        return project.value.getName()
    })

    const paragraphs = computed<Paragraph[]>(() => {
        void revision.value
        return project.value.getParagraphs()
    })

    const scenes = computed<Scene[]>(() => {
        void revision.value
        return project.value.getScenes()
    })

    const characters = computed<NPC[]>(() => {
        void revision.value
        return project.value.getCharacters()
    })

    const templates = computed<NPC_Template[]>(() => {
        void revision.value
        return project.value.getTemplates()
    })

    const items = computed<Item[]>(() => {
        void revision.value
        return project.value.getItems()
    })

    const locations = computed<Location[]>(() => {
        void revision.value
        return project.value.getLocations()
    })

    const playerCharacter = computed<PlayerCharacter>(() => {
        void revision.value
        return project.value.getPlayerCharacter()
    })

    const playerCharacters = computed<PlayerCharacter[]>(() => {
        void revision.value
        return project.value.getPlayerCharacters()
    })

    const stats = computed<Stat[]>(() => {
        void revision.value
        return project.value.getGlobalStats()
    })

    const skills = computed<Skill[]>(() => {
        void revision.value
        return project.value.getGlobalSkills()
    })

    const parameters = computed<Parameter[]>(() => {
        void revision.value
        return project.value.getGlobalParameters()
    })

    const features = computed<Feature[]>(() => {
        void revision.value
        return project.value.getGlobalFeatures()
    })

    const tags = computed<Tag[]>(() => {
        void revision.value
        return project.value.getAllTags()
    })

    function setLoadedProject(nextProject: Project, path: string = ''): void {
        const rawProject = toRaw(nextProject)
        project.value = rawProject
        projectPath.value = path
        manager.setProject(rawProject, path)
        isDirty.value = false
        revision.value += 1
    }

    function loadFromSerialized(
        projectData: ProjectData,
        entities: EntitiesData = {},
        path: string = ''
    ): Project {
        const loaded = manager.load(projectData, entities, path)
        project.value = loaded
        projectPath.value = path
        isDirty.value = false
        revision.value += 1
        return loaded
    }

    function setProjectName(name: string): void {
        project.value.setName(name)
        touch(true)
    }

    function setProjectPath(path: string): void {
        projectPath.value = path
        manager.setProjectPath(path)
    }

    function setParagraphs(list: Paragraph[]): void {
        project.value.setParagraphs(list)
        touch(true)
    }

    function addParagraph(paragraph: Paragraph): void {
        project.value.addParagraph(paragraph)
        touch(true)
    }

    function removeParagraph(id: string): boolean {
        const removed = project.value.removeParagraph(id)
        if (removed) {
            if (project.value.getParagraphs().length > 0 || project.value.getScenes().length > 0) {
                project.value.ensureStartParagraph()
            }
            touch(true)
        }
        return removed
    }

    function ensureStartParagraph(defaultPosition?: { x: number; y: number }): Paragraph {
        const before = project.value.getStartParagraph()
        const start = project.value.ensureStartParagraph(defaultPosition)
        if (!before) {
            revision.value += 1
        }
        return start
    }

    function setScenes(list: Scene[]): void {
        project.value.setScenes(list)
        touch(true)
    }

    function addScene(scene: Scene): void {
        project.value.addScene(scene)
        touch(true)
    }

    function removeScene(id: string): void {
        project.value.removeScene(id)
        touch(true)
    }

    function setCharacters(list: NPC[]): void {
        project.value.setCharacters(list)
        touch(true)
    }

    function addCharacter(character: NPC): void {
        project.value.addCharacter(character)
        touch(true)
    }

    function removeCharacter(id: string): void {
        project.value.removeCharacter(id)
        touch(true)
    }

    function setTemplates(list: NPC_Template[]): void {
        project.value.setTemplates(list)
        touch(true)
    }

    function setItems(list: Item[]): void {
        project.value.setItems(list)
        touch(true)
    }

    function addItem(item: Item): void {
        project.value.addItem(item)
        touch(true)
    }

    function removeItem(id: string): void {
        project.value.removeItem(id)
        touch(true)
    }

    function setLocations(list: Location[]): void {
        project.value.setLocations(list)
        touch(true)
    }

    function addLocation(location: Location): void {
        project.value.addLocation(location)
        touch(true)
    }

    function removeLocation(id: string): void {
        project.value.removeLocation(id)
        touch(true)
    }

    function setPlayerCharacter(pc: PlayerCharacter): void {
        project.value.setPlayerCharacter(pc)
        touch(true)
    }

    function setPlayerCharacters(pcs: PlayerCharacter[]): void {
        project.value.setPlayerCharacters(pcs)
        touch(true)
    }

    function setStats(list: Stat[]): void {
        project.value.setGlobalStats(list)
        touch(true)
    }

    function setSkills(list: Skill[]): void {
        project.value.setGlobalSkills(list)
        touch(true)
    }

    function setParameters(list: Parameter[]): void {
        project.value.setGlobalParameters(list)
        touch(true)
    }

    function setFeatures(list: Feature[]): void {
        project.value.setGlobalFeatures(list)
        touch(true)
    }

    function setTags(list: Tag[]): void {
        project.value.setTagList(list)
        touch(true)
    }

    function addTag(tag: Tag): void {
        project.value.addTag(tag)
        touch(true)
    }

    function renameTag(idOrOldName: string, newName: string): boolean {
        const trimmed = newName.trim()
        if (!trimmed) return false
        const existing = project.value
            .getAllTags()
            .find(t => t.getId() === idOrOldName || t.getName() === idOrOldName)
        const oldName = existing?.getName() || idOrOldName
        const id = existing?.getId() || idOrOldName
        const ok = project.value.renameTag(idOrOldName, trimmed)
        if (ok) {
            if (oldName && oldName !== trimmed) {
                EntityLinkUpdateService.updateEntityReferences(
                    { id, oldName, newName: trimmed, type: 'tag' },
                    project.value
                )
            }
            touch(true)
        }
        return ok
    }

    function renameItem(id: string, newName: string): boolean {
        const trimmed = newName.trim()
        if (!trimmed) return false
        const existing = project.value.getItem(id)
        const oldName = existing?.getName() || ''
        const ok = project.value.renameItem(id, trimmed)
        if (ok) {
            if (oldName && oldName !== trimmed) {
                EntityLinkUpdateService.updateEntityReferences(
                    { id, oldName, newName: trimmed, type: 'item' },
                    project.value
                )
            }
            touch(true)
        }
        return ok
    }

    function renameGlobalRule(id: string, newName: string): boolean {
        const trimmed = newName.trim()
        if (!trimmed) return false
        const existing =
            project.value.getGlobalStats().find(r => r.getId() === id) ??
            project.value.getGlobalSkills().find(r => r.getId() === id) ??
            project.value.getGlobalParameters().find(r => r.getId() === id) ??
            project.value.getGlobalFeatures().find(r => r.getId() === id)
        const oldName = existing?.getName() || ''
        const ok = project.value.renameGlobalRule(id, trimmed)
        if (ok) {
            if (oldName && oldName !== trimmed) {
                EntityLinkUpdateService.updateEntityReferences(
                    { id, oldName, newName: trimmed, type: 'trait' },
                    project.value
                )
            }
            touch(true)
        }
        return ok
    }

    function syncGlobalRuleSchema(rule: Stat | Skill | Parameter | Feature): void {
        project.value.syncGlobalRuleSchema(rule)
        touch(true)
    }

    function markDirty(): void {
        isDirty.value = true
    }

    function markClean(): void {
        isDirty.value = false
    }

    function setSaving(saving: boolean): void {
        isSaving.value = saving
    }

    function notifyMutated(): void {
        touch(true)
    }

    function buildSavePayload(filesCache: Record<string, string> = {}): ISaveFullProjectPayload {
        const rawProject = toRaw(project.value)
        const rawFiles = toRaw(filesCache)
        return rawProject.toSavePayload(rawFiles)
    }

    return {
        project,
        projectPath,
        isDirty,
        isSaving,
        revision,
        projectName,
        paragraphs,
        scenes,
        characters,
        templates,
        items,
        locations,
        playerCharacter,
        playerCharacters,
        stats,
        skills,
        parameters,
        features,
        tags,
        setLoadedProject,
        loadFromSerialized,
        setProjectName,
        setProjectPath,
        setParagraphs,
        addParagraph,
        removeParagraph,
        ensureStartParagraph,
        setScenes,
        addScene,
        removeScene,
        setCharacters,
        addCharacter,
        removeCharacter,
        setTemplates,
        setItems,
        addItem,
        removeItem,
        setLocations,
        addLocation,
        removeLocation,
        setPlayerCharacter,
        setPlayerCharacters,
        setStats,
        setSkills,
        setParameters,
        setFeatures,
        setTags,
        addTag,
        renameTag,
        renameItem,
        renameGlobalRule,
        syncGlobalRuleSchema,
        markDirty,
        markClean,
        setSaving,
        notifyMutated,
        buildSavePayload,
        _dispose: unsubscribeManager,
    } as IProjectReactiveViewModel & { _dispose?: () => void }
}

let sharedProjectVm: (IProjectReactiveViewModel & { _dispose?: () => void }) | null = null

export function useProjectViewModel(): IProjectReactiveViewModel {
    if (!sharedProjectVm) {
        sharedProjectVm = createProjectViewModel()
    }
    return sharedProjectVm
}

export function resetProjectViewModel(): void {
    sharedProjectVm?._dispose?.()
    sharedProjectVm = null
    ProjectManager.getInstance().clear()
}
