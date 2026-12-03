// @vitest-environment happy-dom
import '../../Utils/ui/icons'

import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { version as packageVersion } from '../../package.json'
import StartApp from '../../Renderer/components/start/StartApp.vue'
import { ProjectManager } from '../../Services/project/ProjectManager'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
import {
    createStartWindowViewModel,
    type IStartWindowReactiveViewModel,
} from '../../ViewModel/useStartWindowViewModel'

const sampleValidProjectData = {
    id: 'test_proj',
    name: 'Testowy Projekt',
    author: 'Jan Kowalski',
    version: '1.0',
    engineVersion: '1.0',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    start: { sceneId: 'scena_1', paragraphId: 'par_1' },
}

describe('StartApp.vue + useStartWindowViewModel (Vue 3 MVVM Integration)', () => {
    let wrapper: VueWrapper | null = null

    beforeEach(async () => {
        document.body.innerHTML = '<div id="mount-root"></div><div id="toast-container"></div>'
        ProjectManager.getInstance().clear()
        await initTranslationsWithLocale('pl')

        window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
            cb(0)
            return 0
        }

        window.electronAPI = {
            getRecentProjects: vi.fn().mockResolvedValue([]),
            getTranslations: vi.fn().mockResolvedValue({}),
            getLocale: vi.fn().mockResolvedValue('pl'),
            setLocale: vi.fn().mockResolvedValue(true),
            chooseFolder: vi.fn().mockResolvedValue({ canceled: false, path: 'C:/Projekty/Gra1' }),
            createProject: vi.fn().mockResolvedValue({ success: true }),
            openProject: vi.fn().mockResolvedValue({
                success: true,
                project: sampleValidProjectData,
                entities: {},
            }),
            closeApp: vi.fn().mockResolvedValue(undefined),
            loadMainWindow: vi.fn().mockResolvedValue(undefined),
            getSystemUsername: vi.fn().mockResolvedValue('jan_user'),
        } as unknown as typeof window.electronAPI
    })

    afterEach(() => {
        if (wrapper) {
            wrapper.unmount()
            wrapper = null
        }
        vi.useRealTimers()
    })

    async function mountStartWindow(): Promise<IStartWindowReactiveViewModel> {
        const vm = createStartWindowViewModel()
        wrapper = mount(StartApp, {
            props: { vm },
            attachTo: '#mount-root',
        })
        await vi.waitFor(() => {
            expect(window.electronAPI.getRecentProjects).toHaveBeenCalled()
        })
        return vm
    }

    it('poprawnie renderuje reaktywne tłumaczenia oraz placeholdery w komponentach Vue', async () => {
        await mountStartWindow()

        expect(document.body.textContent).toContain(t('start_window.app_subtitle'))
        expect(document.body.textContent).toContain(t('start_window.create_project'))

        const inputEl = document.getElementById('np-name') as HTMLInputElement
        expect(inputEl.placeholder).toBe(t('start_window.np_name_placeholder'))
    })

    it('wyświetla aktualną wersję aplikacji z package.json', async () => {
        await mountStartWindow()

        const versionEl = document.getElementById('app-version')
        expect(versionEl?.textContent?.trim()).toBe(packageVersion)
    })

    it('wywołuje window.electronAPI.closeApp po kliknięciu btn-close-app', async () => {
        await mountStartWindow()

        await wrapper!.find('#btn-close-app').trigger('click')
        expect(window.electronAPI.closeApp).toHaveBeenCalledTimes(1)
    })

    describe('Ustawienia i Zmiana Języka', () => {
        it('otwiera i zamyka dropdown ustawień po kliknięciu btn-settings oraz dokumentu', async () => {
            await mountStartWindow()

            const dropdown = document.getElementById('settings-dropdown')
            expect(dropdown?.classList.contains('hidden')).toBe(true)

            await wrapper!.find('#btn-settings').trigger('click')
            expect(dropdown?.classList.contains('hidden')).toBe(false)

            document.dispatchEvent(new MouseEvent('click', { bubbles: true }))
            await wrapper!.vm.$nextTick()
            expect(dropdown?.classList.contains('hidden')).toBe(true)
        })

        it('reaktywnie zmienia język na EN, PL i DE oraz podświetla aktywną opcję', async () => {
            await mountStartWindow()

            await wrapper!.find('#btn-lang-en').trigger('click')
            await vi.waitFor(() => {
                expect(window.electronAPI.setLocale).toHaveBeenCalledWith('en')
            })
            expect(
                document.getElementById('btn-lang-en')?.classList.contains('text-blue-400')
            ).toBe(true)
            expect(
                document.getElementById('btn-lang-pl')?.classList.contains('text-blue-400')
            ).toBe(false)

            await wrapper!.find('#btn-lang-de').trigger('click')
            await vi.waitFor(() => {
                expect(window.electronAPI.setLocale).toHaveBeenCalledWith('de')
            })
            expect(
                document.getElementById('btn-lang-de')?.classList.contains('text-blue-400')
            ).toBe(true)

            await wrapper!.find('#btn-lang-pl').trigger('click')
            await vi.waitFor(() => {
                expect(window.electronAPI.setLocale).toHaveBeenCalledWith('pl')
            })
            expect(
                document.getElementById('btn-lang-pl')?.classList.contains('text-blue-400')
            ).toBe(true)
        })

        it('zamyka dropdown klawiszem Escape', async () => {
            await mountStartWindow()

            await wrapper!.find('#btn-settings').trigger('click')
            expect(document.getElementById('settings-dropdown')?.classList.contains('hidden')).toBe(
                false
            )

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
            await wrapper!.vm.$nextTick()
            expect(document.getElementById('settings-dropdown')?.classList.contains('hidden')).toBe(
                true
            )
        })
    })

    describe('Modal Nowego Projektu', () => {
        it('otwiera modal i resetuje formularz po kliknięciu btn-create-project', async () => {
            const vm = await mountStartWindow()
            vm.setProjectName('Stara nazwa')

            await wrapper!.find('#btn-create-project').trigger('click')

            const modal = document.getElementById('new-project-modal')
            const inputName = document.getElementById('np-name') as HTMLInputElement
            const btnSubmit = document.getElementById('btn-submit-new-project') as HTMLButtonElement

            expect(modal?.classList.contains('hidden')).toBe(false)
            expect(inputName.value).toBe('')
            expect(btnSubmit.disabled).toBe(true)
        })

        it('zamyka modal po kliknięciu Anuluj, X, tła lub klawisza Escape', async () => {
            await mountStartWindow()

            await wrapper!.find('#btn-create-project').trigger('click')
            expect(document.getElementById('new-project-modal')?.classList.contains('hidden')).toBe(
                false
            )

            await wrapper!.find('#btn-cancel-new-project').trigger('click')
            expect(document.getElementById('new-project-modal')?.classList.contains('hidden')).toBe(
                true
            )

            await wrapper!.find('#btn-create-project').trigger('click')
            await wrapper!.find('#btn-close-new-project-modal').trigger('click')
            expect(document.getElementById('new-project-modal')?.classList.contains('hidden')).toBe(
                true
            )

            await wrapper!.find('#btn-create-project').trigger('click')
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
            await wrapper!.vm.$nextTick()
            expect(document.getElementById('new-project-modal')?.classList.contains('hidden')).toBe(
                true
            )
        })

        it('obsługuje wybór folderu oraz tworzy nowy projekt z sukcesem', async () => {
            vi.useFakeTimers()
            const vm = createStartWindowViewModel()
            wrapper = mount(StartApp, { props: { vm }, attachTo: '#mount-root' })
            await vi.runAllTimersAsync()

            await wrapper.find('#btn-create-project').trigger('click')
            await wrapper.find('#np-name').setValue('Mój Nowy Projekt!')
            await wrapper.find('#btn-browse-folder').trigger('click')
            await vi.runAllTimersAsync()

            expect(document.getElementById('np-folder-display')?.textContent).toContain(
                'C:/Projekty/Gra1'
            )

            await wrapper.find('#btn-submit-new-project').trigger('click')
            await vi.runAllTimersAsync()

            expect(window.electronAPI.createProject).toHaveBeenCalledWith(
                expect.objectContaining({
                    id: 'mj_nowy_projekt',
                    name: 'Mój Nowy Projekt!',
                    author: 'jan_user',
                    projectPath: 'C:/Projekty/Gra1',
                })
            )
            expect(window.electronAPI.loadMainWindow).toHaveBeenCalled()
        })

        it('używa fallback ID "new_project" gdy nazwa jest pusta i obsługuje błędy tworzenia', async () => {
            await mountStartWindow()

            await wrapper!.find('#btn-create-project').trigger('click')
            await wrapper!.find('#np-name').setValue('   ')
            await wrapper!.find('#btn-browse-folder').trigger('click')

            await vi.waitFor(() => {
                const btn = document.getElementById('btn-submit-new-project') as HTMLButtonElement
                expect(btn.disabled).toBe(false)
            })

            await wrapper!.find('#btn-submit-new-project').trigger('click')

            await vi.waitFor(() => {
                expect(window.electronAPI.createProject).toHaveBeenCalledWith(
                    expect.objectContaining({
                        id: 'new_project',
                        name: '',
                    })
                )
            })

            vi.mocked(window.electronAPI.createProject).mockResolvedValueOnce({
                success: false,
                error: 'Folder już istnieje',
            })
            await wrapper!.find('#btn-create-project').trigger('click')
            await wrapper!.find('#btn-browse-folder').trigger('click')

            await vi.waitFor(() => {
                const btn = document.getElementById('btn-submit-new-project') as HTMLButtonElement
                expect(btn.disabled).toBe(false)
            })

            await wrapper!.find('#btn-submit-new-project').trigger('click')

            await vi.waitFor(() => {
                expect(document.getElementById('toast-container')?.textContent).toContain(
                    'Folder już istnieje'
                )
            })
        })
    })

    describe('Otwieranie, Ostatnie Projekty i Przywracanie z ZIP', () => {
        it('renderuje listę ostatnich projektów i otwiera wybrany projekt', async () => {
            vi.mocked(window.electronAPI.getRecentProjects).mockResolvedValueOnce([
                {
                    name: 'Super Gra',
                    path: 'C:/Gry/SuperGra',
                    lastOpened: '2026-02-01T12:00:00.000Z',
                },
            ])

            await mountStartWindow()

            const recentList = document.getElementById('recent-projects-list')
            const projButton = recentList?.querySelector('button')
            expect(projButton?.textContent).toContain('Super Gra')

            projButton?.click()

            await vi.waitFor(() => {
                expect(window.electronAPI.openProject).toHaveBeenCalledWith('C:/Gry/SuperGra')
                expect(ProjectManager.getInstance().getProject()?.getName()).toBe('Testowy Projekt')
                expect(window.electronAPI.loadMainWindow).toHaveBeenCalled()
            })
        })

        it('przywraca projekt z archiwum ZIP i obsługuje błąd uszkodzonego archiwum', async () => {
            window.electronAPI.restoreProjectZip = vi.fn().mockResolvedValueOnce({
                success: true,
                path: '/workspace/restored/project.json',
                project: sampleValidProjectData,
                entities: {},
            })

            await mountStartWindow()
            await wrapper!.find('#btn-restore-project').trigger('click')

            await vi.waitFor(() => {
                expect(window.electronAPI.restoreProjectZip).toHaveBeenCalled()
                expect(ProjectManager.getInstance().getProjectPath()).toBe(
                    '/workspace/restored/project.json'
                )
            })

            window.electronAPI.restoreProjectZip = vi.fn().mockResolvedValueOnce({
                success: false,
                error: 'Archiwum ZIP jest uszkodzone',
            })
            await wrapper!.find('#btn-restore-project').trigger('click')

            await vi.waitFor(() => {
                expect(document.getElementById('toast-container')?.textContent).toContain(
                    'Archiwum ZIP jest uszkodzone'
                )
            })
        })
    })
})
