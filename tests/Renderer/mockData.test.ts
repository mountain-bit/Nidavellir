import { beforeEach, describe, expect, it } from 'vitest'

import { Project } from '../../Model/Project'
import { createProjectViewModel, MainWindowViewModel } from '../../ViewModel'
import { createMockProject, mockFiles } from '../helpers/mockProjectFactory'

describe('mockProjectFactory & Unified Project ViewModel', () => {
    let vm: MainWindowViewModel

    beforeEach(() => {
        vm = new MainWindowViewModel()
    })

    it('powinien zawierać domyślne pliki Markdown w mockFiles', () => {
        expect(mockFiles['Wprowadzenie.md']).toContain('# Wprowadzenie')
        expect(mockFiles['Zasady.md']).toContain('# Zasady Gry')
    })

    it('tworzy pełną instancję agregatu Project (bez pośredniego projectData)', () => {
        const { project, files } = createMockProject(vm)

        expect(project).toBeInstanceOf(Project)
        expect(files).toEqual(mockFiles)
        expect(project.getAllTags()).toHaveLength(3)
        expect(project.getCharacters()).toHaveLength(2)
        expect(project.getLocations()).toHaveLength(2)
        expect(project.getGlobalStats()).toHaveLength(2)
        expect(project.getParagraphs()).toHaveLength(4)
        expect(project.getScenes()).toHaveLength(2)
        expect(project.getTemplates()).toHaveLength(2)
        expect(project.getItems()).toHaveLength(2)
    })

    it('poprawnie zasila reaktywny useProjectViewModel bez duplikowania tablic', () => {
        const { project } = createMockProject(vm)
        const projectVm = createProjectViewModel(project)

        expect(projectVm.paragraphs.value[0].getId()).toBe('start')
        expect(projectVm.paragraphs.value[0].getIsStart()).toBe(true)
        expect(projectVm.paragraphs.value[1].getChoices()[0].getCondition()?.getName()).toBe(
            'Pochodnia'
        )
        expect(projectVm.scenes.value[0].getParagraphs()).toHaveLength(1)
        expect(projectVm.scenes.value[1].getParagraphs()).toHaveLength(2)
        expect(projectVm.playerCharacter.value.getName()).toBe('Geralt z Rivii')
    })
})
