import { Project } from '../../Model/Project'
import type { EntitiesData, ProjectData } from '../../types/ipc'

export class ProjectManager {
    private static instance: ProjectManager

    private currentProject: Project | null = null
    private currentProjectPath: string = ''

    private constructor() {}

    public static getInstance(): ProjectManager {
        if (!ProjectManager.instance) {
            ProjectManager.instance = new ProjectManager()
        }
        return ProjectManager.instance
    }

    public getProject(): Project | null {
        return this.currentProject
    }

    public getProjectPath(): string {
        return this.currentProjectPath
    }

    public setProjectPath(projectPath: string): void {
        this.currentProjectPath = projectPath
    }

    public setProject(project: Project | null, projectPath?: string): void {
        this.currentProject = project
        if (projectPath !== undefined) {
            this.currentProjectPath = projectPath
        }
    }

    public load(
        projectData: ProjectData,
        entities: EntitiesData = {},
        projectPath: string = ''
    ): Project {
        const project = Project.fromJSON(projectData, entities)
        this.currentProject = project
        this.currentProjectPath = projectPath
        return project
    }

    public clear(): void {
        this.currentProject = null
        this.currentProjectPath = ''
    }
}
