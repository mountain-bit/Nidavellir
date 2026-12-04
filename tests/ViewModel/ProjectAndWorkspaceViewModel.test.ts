import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Feature } from '../../Model/Feature'
import { Item } from '../../Model/Item'
import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import { Parameter } from '../../Model/Parameter'
import { PlayerCharacter } from '../../Model/PlayerCharacter'
import { Project } from '../../Model/Project'
import { Scene } from '../../Model/Scene'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import { Tag } from '../../Model/Tag'
import { ProjectManager } from '../../Services/project/ProjectManager'
import { ProjectPersistenceService } from '../../Services/project/ProjectPersistenceService'
import { applyLoadedProjectToViewModels } from '../../ViewModel/useProjectActionsViewModel'
import { createProjectViewModel, resetProjectViewModel } from '../../ViewModel/useProjectViewModel'
import {
    createWorkspaceViewModel,
    resetWorkspaceViewModel,
} from '../../ViewModel/useWorkspaceViewModel'

describe('Unified MVVM State: Project.toSavePayload, useProjectViewModel & ProjectPersistenceService', () => {
    beforeEach(() => {
        ProjectManager.getInstance().clear()
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('generuje kompletny, czysty ładunek zapisu bezpośrednio z agregatu Project.toSavePayload', () => {
        const p1 = new Paragraph('p1', 'Startowa komnata')
        const scene = new Scene('s1', 'Akt I', undefined, [p1])
        const npc = new NPC('n1', 'Strażnik')
        const item = new Item('i1', 'Klucz')
        const loc = new Location('l1', 'Lochy')
        const hero = new PlayerCharacter('hero_1', 'Bohater')

        const project = new Project(
            'gra_test',
            'Twierdza Cieni',
            'Kamil',
            '1.2.0',
            undefined,
            [scene],
            [loc],
            [npc],
            [item],
            [],
            hero,
            [new Stat('st1', 'Siła', undefined, 10)],
            [new Skill('sk1', 'Walka')],
            [new Feature('ft1', 'Widzenie w mroku')],
            [new Parameter('pm1', 'Zdrowie')],
            [],
            [p1]
        )

        const payload = project.toSavePayload({ 'Paragraphs/p1/desc.md': '# Treść' })

        expect(payload.project).toMatchObject({
            id: 'gra_test',
            name: 'Twierdza Cieni',
            author: 'Kamil',
            version: '1.2.0',
        })
        expect(payload.paragraphs).toHaveLength(1)
        expect(payload.scenes).toHaveLength(1)
        expect(payload.entities?.NPC).toHaveLength(1)
        expect(payload.entities?.Items).toHaveLength(1)
        expect(payload.entities?.Locations).toHaveLength(1)
        expect(payload.entities?.PlayerCharacter).toHaveLength(1)
        expect(payload.entities?.Rules).toHaveLength(4)
        expect(payload.files).toEqual({ 'Paragraphs/p1/desc.md': '# Treść' })
    })

    it('utrzymuje pojedyncze źródło prawdy w useProjectViewModel i zwraca ładunek wolny od Vue Proxy (structuredClone safe)', () => {
        const projectVm = createProjectViewModel(new Project('p_id', 'Moja Gra'))
        const workspaceVm = createWorkspaceViewModel()

        expect(projectVm.isDirty.value).toBe(false)
        expect(projectVm.paragraphs.value).toHaveLength(0)

        const para = new Paragraph('p_10', 'Rozdroże')
        projectVm.addParagraph(para)
        projectVm.addTag(new Tag('t_1', 'Ważne', '#ff0000'))
        workspaceVm.setFileContent('Paragraphs/p_10/desc.md', 'Treść rozdroża')

        expect(projectVm.isDirty.value).toBe(true)
        expect(projectVm.paragraphs.value).toHaveLength(1)
        expect(projectVm.project.value.getParagraphs()[0].getTitle()).toBe('Rozdroże')
        expect(projectVm.tags.value).toHaveLength(1)

        const payload = projectVm.buildSavePayload(workspaceVm.filesCache)

        // Kluczowy test bezpieczeństwa Electron IPC: structuredClone rzuca DataCloneError na obiektach Vue Proxy
        const cloned = structuredClone(payload)
        expect(cloned.project?.name).toBe('Moja Gra')
        expect(cloned.files).toEqual({ 'Paragraphs/p_10/desc.md': 'Treść rozdroża' })
    })

    it('ProjectPersistenceService zapisuje, otwiera i obsługuje błędy bez dotykania drzewa DOM', async () => {
        const saveFullProjectMock = vi.fn().mockResolvedValue({ success: true, path: 'C:/Gra' })
        const chooseFolderMock = vi.fn().mockResolvedValue({ canceled: false, path: 'C:/Gra' })
        const openProjectMock = vi.fn().mockResolvedValue({
            success: true,
            path: 'C:/InnaGra/project.json',
            project: { id: 'inna', name: 'Inna Gra' },
            entities: {},
        })

        ;(globalThis as unknown as { window: unknown }).window = {
            electronAPI: {
                saveFullProject: saveFullProjectMock,
                chooseFolder: chooseFolderMock,
                openProject: openProjectMock,
            },
        }

        const projectVm = createProjectViewModel(new Project('gra_1', 'Gra Testowa'))
        const workspaceVm = createWorkspaceViewModel()
        projectVm.markDirty()

        // AutoSave bez wybranej ścieżki powinien pominąć zapis bez otwierania okna dialogowego
        const skippedRes = await ProjectPersistenceService.saveProject(projectVm, workspaceVm, {
            isAutoSave: true,
        })
        expect(skippedRes.skipped).toBe(true)
        expect(chooseFolderMock).not.toHaveBeenCalled()

        // Ręczny zapis wybiera folder, zapisuje przez IPC i czyści flagę isDirty
        const savedRes = await ProjectPersistenceService.saveProject(projectVm, workspaceVm)
        expect(savedRes.success).toBe(true)
        expect(chooseFolderMock).toHaveBeenCalledTimes(1)
        expect(saveFullProjectMock).toHaveBeenCalledWith(
            'C:/Gra',
            expect.objectContaining({
                project: expect.objectContaining({ name: 'Gra Testowa' }),
            })
        )
        expect(projectVm.isDirty.value).toBe(false)

        // Otwarcie projektu z dysku normalizuje ścieżkę i resetuje sesję roboczą
        workspaceVm.setFileContent('old.md', 'stare')
        const openedRes = await ProjectPersistenceService.openProjectFromDisk(
            projectVm,
            workspaceVm
        )
        expect(openedRes.success).toBe(true)
        expect(projectVm.projectPath.value).toBe('C:/InnaGra')
        expect(projectVm.projectName.value).toBe('Inna Gra')
        expect(workspaceVm.filesCache).toEqual({})
    })

    it('applyLoadedProjectToViewModels zachowuje wczytane pliki Markdown w filesCache', () => {
        const projectVm = createProjectViewModel()
        const workspaceVm = createWorkspaceViewModel()
        const loadedProject = new Project('gra_md', 'Opowieści')

        applyLoadedProjectToViewModels(
            loadedProject,
            'C:/Gry/Opowiesci/project.json',
            projectVm,
            workspaceVm,
            {
                './Paragraphs/p_start/Description_Paragraph_Start.md': '# Start\n\nTreść z dysku',
            }
        )

        expect(projectVm.projectPath.value).toBe('C:/Gry/Opowiesci')
        expect(
            workspaceVm.getFileContent('Paragraphs/p_start/Description_Paragraph_Start.md')
        ).toBe('# Start\n\nTreść z dysku')
    })
})
