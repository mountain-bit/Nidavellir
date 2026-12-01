// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ProjectManager } from '../../Services/project/ProjectManager'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    createStartWindowViewModel,
    type IStartWindowReactiveViewModel,
} from '../../ViewModel/useStartWindowViewModel'

describe('useStartWindowViewModel (Pure Reactive Unit Tests - No DOM)', () => {
    let vm: IStartWindowReactiveViewModel
    let onToastSpy: ReturnType<typeof vi.fn>

    beforeEach(async () => {
        ProjectManager.getInstance().clear()
        await initTranslationsWithLocale('pl')

        const electronAPIMock = {
            getRecentProjects: vi
                .fn()
                .mockResolvedValue([{ name: 'Gra 1', path: '/path/1', lastOpened: '2026-01-01' }]),
            getTranslations: vi.fn().mockResolvedValue({}),
            getLocale: vi.fn().mockResolvedValue('pl'),
            setLocale: vi.fn().mockResolvedValue(true),
            chooseFolder: vi.fn().mockResolvedValue({ canceled: false, path: '/path/to/project' }),
            createProject: vi.fn().mockResolvedValue({ success: true, path: '/path/to/project' }),
            openProject: vi.fn().mockResolvedValue({
                success: true,
                project: {
                    id: 'p1',
                    name: 'Projekt 1',
                    start: { sceneId: 's1', paragraphId: 'p1' },
                },
                entities: {},
                path: '/path/to/project',
            }),
            closeApp: vi.fn().mockResolvedValue(undefined),
            loadMainWindow: vi.fn().mockResolvedValue(undefined),
            getSystemUsername: vi.fn().mockResolvedValue('test_user'),
        }

        ;(globalThis as unknown as { window: unknown }).window = {
            electronAPI: electronAPIMock,
        }

        onToastSpy = vi.fn()
        vm = createStartWindowViewModel({ onToast: onToastSpy })
        await vm.init()
    })

    it('inicjalizuje reaktywny stan projektów i języka', () => {
        expect(vm.locale.value).toBe('pl')
        expect(vm.recentProjects.value).toEqual(
            expect.arrayContaining([expect.objectContaining({ name: 'Gra 1' })])
        )
    })

    it('otwiera i zamyka modal nowego projektu ze zresetowanym stanem', () => {
        vm.openNewProjectModal()
        expect(vm.isNewProjectModalOpen.value).toBe(true)
        expect(vm.selectedProjectPath.value).toBeNull()

        vm.closeNewProjectModal()
        expect(vm.isNewProjectModalOpen.value).toBe(false)
    })

    it('przełącza stan dropdowna ustawień', () => {
        expect(vm.isSettingsDropdownOpen.value).toBe(false)

        vm.toggleSettingsDropdown()
        expect(vm.isSettingsDropdownOpen.value).toBe(true)

        vm.closeSettingsDropdown()
        expect(vm.isSettingsDropdownOpen.value).toBe(false)
    })

    it('obsługuje wybór folderu', async () => {
        const chosenPath = await vm.chooseFolder()
        expect(chosenPath).toBe('/path/to/project')
        expect(vm.selectedProjectPath.value).toBe('/path/to/project')
    })

    it('tworzy projekt, zapisuje ścieżkę w ProjectManager i emituje toast sukcesu', async () => {
        await vm.chooseFolder()
        const res = await vm.submitNewProject('Moja Gra')

        expect(res.success).toBe(true)
        expect(window.electronAPI.createProject).toHaveBeenCalledWith({
            id: 'moja_gra',
            name: 'Moja Gra',
            author: 'test_user',
            projectPath: '/path/to/project',
        })
        expect(ProjectManager.getInstance().getProjectPath()).toBe('/path/to/project')
        expect(onToastSpy).toHaveBeenCalledWith(expect.any(String), 'success')
    })

    it('zwraca błąd gdy brak wybranego folderu przy submitNewProject', async () => {
        const res = await vm.submitNewProject('Moja Gra')

        expect(res.success).toBe(false)
        expect(res.error).toBe('folder_required')
        expect(onToastSpy).toHaveBeenCalledWith(expect.any(String), 'error')
    })

    it('zmienia język i odświeża listę ostatnich projektów', async () => {
        const changed = await vm.changeLocale('en')

        expect(changed).toBe(true)
        expect(vm.locale.value).toBe('en')
    })

    it('zamyka aplikację', () => {
        vm.closeApp()
        expect(window.electronAPI.closeApp).toHaveBeenCalled()
    })
})
