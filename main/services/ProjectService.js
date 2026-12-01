// @ts-check
const {
    getDefaultWorkspaceDir,
    getCurrentProjectDir,
    setCurrentProjectDir,
} = require('./project/ProjectWorkspaceStore')
const { openProject } = require('./project/ProjectDiskReader')
const { createProject, saveProject, saveFullProject } = require('./project/ProjectDiskWriter')
const { restoreProjectFromZip } = require('./project/ProjectZipRestore')

/**
 * Facade for main-process project lifecycle, persistence, and archive restoration.
 */
class ProjectService {
    /**
     * @returns {string}
     */
    static getDefaultWorkspaceDir() {
        return getDefaultWorkspaceDir()
    }

    /**
     * @returns {string | null}
     */
    static getCurrentProjectDir() {
        return getCurrentProjectDir(
            dir => this.setCurrentProjectDir(dir),
            () => this.getDefaultWorkspaceDir()
        )
    }

    /**
     * @param {string | null} dir
     */
    static setCurrentProjectDir(dir) {
        setCurrentProjectDir(dir)
    }

    /**
     * @param {Record<string, any>} projectDetails
     * @returns {Promise<{ success: boolean, path?: string, error?: string }>}
     */
    static async createProject(projectDetails) {
        return createProject(projectDetails, dir => this.setCurrentProjectDir(dir))
    }

    /**
     * @param {string} targetPath
     * @returns {Promise<{ success: boolean, path?: string, project?: Record<string, any>, entities?: Record<string, Array<Record<string, any>>>, error?: string }>}
     */
    static async openProject(targetPath) {
        return openProject(targetPath, dir => this.setCurrentProjectDir(dir))
    }

    /**
     * @param {object} options
     * @param {string} options.zipFilePath
     * @param {string} options.targetDestinationDir
     * @returns {Promise<{ success: boolean, path?: string, project?: Record<string, any>, entities?: Record<string, Array<Record<string, any>>>, error?: string }>}
     */
    static async restoreProjectFromZip(options) {
        return restoreProjectFromZip(options, targetDir => this.openProject(targetDir))
    }

    /**
     * @param {string} projectPath
     * @param {Record<string, any>} projectData
     * @returns {Promise<{ success: boolean, path?: string, error?: string }>}
     */
    static async saveProject(projectPath, projectData) {
        return saveProject(projectPath, projectData, dir => this.setCurrentProjectDir(dir))
    }

    /**
     * @param {string} projectPath
     * @param {Record<string, any>} payload
     * @returns {Promise<{ success: boolean, path?: string, error?: string }>}
     */
    static async saveFullProject(projectPath, payload) {
        return saveFullProject(projectPath, payload, dir => this.setCurrentProjectDir(dir))
    }
}

module.exports = ProjectService
