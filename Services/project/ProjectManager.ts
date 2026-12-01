import { Project } from '../../Model/Project'
import type { EntitiesData, ProjectData } from '../../types/ipc'

export type ProjectManagerChangeListener = (project: Project | null, projectPath: string) => void

export class ProjectManager {
    private static instance: ProjectManager

    private currentProject: Project | null = null
    private currentProjectPath: string = ''
    private listeners: Set<ProjectManagerChangeListener> = new Set()

    private constructor() {}

    public static getInstance(): ProjectManager {
        if (!ProjectManager.instance) {
            ProjectManager.instance = new ProjectManager()
        }
        return ProjectManager.instance
    }

    public subscribe(listener: ProjectManagerChangeListener): () => void {
        this.listeners.add(listener)
        return () => {
            this.listeners.delete(listener)
        }
    }

    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener(this.currentProject, this.currentProjectPath)
        }
    }

    public getProject(): Project | null {
        return this.currentProject
    }

    public getProjectPath(): string {
        return this.currentProjectPath
    }

    public setProjectPath(projectPath: string): void {
        if (this.currentProjectPath === projectPath) return
        this.currentProjectPath = projectPath
        this.notifyListeners()
    }

    public setProject(project: Project | null, projectPath?: string): void {
        const nextPath = projectPath !== undefined ? projectPath : this.currentProjectPath
        if (this.currentProject === project && this.currentProjectPath === nextPath) {
            return
        }
        this.currentProject = project
        this.currentProjectPath = nextPath
        this.notifyListeners()
    }

    public load(
        projectData: ProjectData,
        entities: EntitiesData = {},
        projectPath: string = ''
    ): Project {
        const project = Project.fromJSON(projectData, entities)
        this.currentProject = project
        this.currentProjectPath = projectPath
        this.notifyListeners()
        return project
    }

    public clear(): void {
        const hadState = this.currentProject !== null || this.currentProjectPath !== ''
        this.currentProject = null
        this.currentProjectPath = ''
        if (hadState) {
            this.notifyListeners()
        }
    }
}
