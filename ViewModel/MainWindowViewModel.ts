import type { Paragraph } from '../Model/Paragraph'
import { Project } from '../Model/Project'
import { ProjectManager } from '../Services/project/ProjectManager'
import { defaultIdGenerator, type IdGenerator } from '../Utils/common/idGenerator'
import { ChoiceGraphManager } from './mainWindow/ChoiceGraphManager'
import { EntityFactory } from './mainWindow/EntityFactory'
import { EntityFilterManager } from './mainWindow/EntityFilterManager'
import { FileManagerState } from './mainWindow/FileManagerState'
import { SelectionHistoryManager } from './mainWindow/SelectionHistoryManager'
import type { IHistoryItem } from './mainWindow/types'
import { WorkspaceLayoutState } from './mainWindow/WorkspaceLayoutState'

export type {
    ConnectionLineStyle,
    IHistoryItem,
    IIdentifiableEntity,
    LeftTab,
    MainViewMode,
    RibbonTab,
} from './mainWindow/types'

export class MainWindowViewModel {
    public readonly layout: WorkspaceLayoutState
    public readonly files: FileManagerState
    public readonly selection: SelectionHistoryManager
    public readonly factory: EntityFactory
    public readonly graph: ChoiceGraphManager
    public readonly filter: EntityFilterManager

    public get project(): Project | null {
        return ProjectManager.getInstance().getProject()
    }

    public set project(next: Project | null | undefined) {
        ProjectManager.getInstance().setProject(next ?? null)
    }

    constructor(idGenerator: IdGenerator = defaultIdGenerator) {
        this.layout = new WorkspaceLayoutState()
        this.factory = new EntityFactory(idGenerator)
        this.filter = new EntityFilterManager()

        this.selection = new SelectionHistoryManager({
            onEntityNameChanged: (oldName: string, newName: string, id: string): void => {
                this.files.updateFileDisplayNameForEntity(oldName, newName, id)
            },
            onElementSelected: (): void => {
                this.layout.setRightSidebarCollapsed(false)
            },
            getVmReference: (): object => this,
        })

        this.files = new FileManagerState(this.layout, (): IHistoryItem | null =>
            this.selection.getSelectedItem()
        )

        this.graph = new ChoiceGraphManager({
            idGenerator: this.factory.getIdGenerator(),
            onCloseHistoryItem: (id: string): void => this.selection.closeHistoryItem(id),
            ensureStartParagraph: (paragraphs: Paragraph[]): Paragraph =>
                this.factory.ensureStartParagraph(paragraphs),
            getSelectedItem: (): IHistoryItem | null => this.selection.getSelectedItem(),
            getVmReference: (): object => this,
        })
    }
}
