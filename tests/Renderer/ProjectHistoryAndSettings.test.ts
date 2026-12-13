// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import DrawerSystemPanes from '../../Renderer/components/drawer/DrawerSystemPanes.vue'
import ProjectHistoryModal from '../../Renderer/components/modals/ProjectHistoryModal.vue'
import { initTranslations } from '../../Utils/i18n/translate'
import {
    resetModalCoordinator,
    resetProjectHistoryViewModel,
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useModalCoordinator,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('Settings Git Section & ProjectHistoryModal UI', () => {
    const gitGetStatusMock = vi.fn()
    const gitGetHistoryMock = vi.fn()
    const gitGetCommitDetailsMock = vi.fn()
    const gitCreateCheckpointMock = vi.fn()
    const gitRestoreCommitMock = vi.fn()
    const gitRestoreEntityMock = vi.fn()
    const gitUpdateSettingsMock = vi.fn()

    beforeEach(async () => {
        resetModalCoordinator()
        resetProjectHistoryViewModel()
        resetProjectViewModel()
        resetWorkspaceViewModel()
        await initTranslations()

        gitGetStatusMock.mockReset().mockResolvedValue({
            success: true,
            status: {
                initialized: true,
                settings: { enabled: true, commitMode: 'smart', trackAssets: true },
                totalCommits: 2,
                uncommittedCount: 0,
                lastCommit: {
                    oid: 'abcdef1234567890',
                    shortOid: 'abcdef1',
                    parentOid: '1111111222222222',
                    subject: '[Zapis] Edycja paragrafu „Karczma”',
                    cleanTitle: 'Edycja paragrafu „Karczma”',
                    tag: 'Zapis',
                    description: '',
                    trigger: 'manual_save',
                    scopes: ['paragraphs'],
                    stats: { added: 0, modified: 1, deleted: 0 },
                    isCheckpoint: false,
                    isProtected: false,
                    timestamp: Date.now() - 60000,
                    authorName: 'Kamil',
                },
                gitSizeBytes: 24576,
                looseObjectsCount: 4,
            },
        })

        gitGetHistoryMock.mockReset().mockResolvedValue({
            success: true,
            total: 2,
            hasMore: false,
            uncommittedCount: 0,
            commits: [
                {
                    oid: 'abcdef1234567890',
                    shortOid: 'abcdef1',
                    parentOid: '1111111222222222',
                    subject: '[Punkt kontrolny] Rozdział 1 gotowy',
                    cleanTitle: 'Rozdział 1 gotowy',
                    tag: 'Punkt kontrolny',
                    description: '',
                    trigger: 'checkpoint',
                    scopes: ['paragraphs'],
                    stats: { added: 1, modified: 1, deleted: 0 },
                    isCheckpoint: true,
                    isProtected: true,
                    timestamp: Date.now() - 30000,
                    authorName: 'Kamil',
                },
            ],
        })

        gitGetCommitDetailsMock.mockReset().mockResolvedValue({
            success: true,
            details: {
                oid: 'abcdef1234567890',
                parentOid: '1111111222222222',
                isWorkingTree: false,
                commitInfo: {
                    oid: 'abcdef1234567890',
                    shortOid: 'abcdef1',
                    parentOid: '1111111222222222',
                    subject: '[Punkt kontrolny] Rozdział 1 gotowy',
                    cleanTitle: 'Rozdział 1 gotowy',
                    tag: 'Punkt kontrolny',
                    description: '',
                    trigger: 'checkpoint',
                    scopes: ['paragraphs'],
                    stats: { added: 1, modified: 1, deleted: 0 },
                    isCheckpoint: true,
                    isProtected: true,
                    timestamp: Date.now() - 30000,
                    authorName: 'Kamil',
                },
                entityGroups: [
                    {
                        groupKey: 'paragraphs:p_inn',
                        scope: 'paragraphs',
                        categoryFolder: 'Paragraphs',
                        entitySlug: 'p_inn',
                        displayName: 'Karczma pod Gryfem',
                        status: 'modified',
                        restorePaths: [
                            'Paragraphs/p_inn/element.json',
                            'Paragraphs/p_inn/Description_Paragraphs_Karczma.md',
                        ],
                        files: [
                            {
                                filepath: 'Paragraphs/p_inn/element.json',
                                status: 'modified',
                                scope: 'paragraphs',
                                categoryFolder: 'Paragraphs',
                                entitySlug: 'p_inn',
                                fileKind: 'element_json',
                                isBinary: false,
                                isTechnicalFile: false,
                                oldSize: 100,
                                newSize: 120,
                                oldText: JSON.stringify({ id: 'p_inn', title: 'Stara Karczma' }),
                                newText: JSON.stringify({
                                    id: 'p_inn',
                                    title: 'Karczma pod Gryfem',
                                }),
                                oldImageDataUrl: null,
                                newImageDataUrl: null,
                                truncated: false,
                            },
                            {
                                filepath: 'Paragraphs/p_inn/Description_Paragraphs_Karczma.md',
                                status: 'modified',
                                scope: 'paragraphs',
                                categoryFolder: 'Paragraphs',
                                entitySlug: 'p_inn',
                                fileKind: 'markdown',
                                isBinary: false,
                                isTechnicalFile: false,
                                oldSize: 30,
                                newSize: 45,
                                oldText: 'Wchodzisz do ciemnej izby.',
                                newText: 'Wchodzisz do gwarnej izby.',
                                oldImageDataUrl: null,
                                newImageDataUrl: null,
                                truncated: false,
                            },
                        ],
                    },
                ],
                rawFiles: [],
            },
        })

        gitCreateCheckpointMock.mockReset().mockResolvedValue({
            success: true,
            commitOid: 'newcp9999999',
            subject: '[Punkt kontrolny] Nowy punkt',
        })
        gitRestoreCommitMock.mockReset().mockResolvedValue({
            success: true,
            safetyCommitOid: null,
            restoreCommitOid: 'rest111',
        })
        gitRestoreEntityMock.mockReset().mockResolvedValue({
            success: true,
            safetyCommitOid: null,
            restoreCommitOid: 'rest222',
        })
        gitUpdateSettingsMock.mockReset().mockImplementation(async ({ settings }) => ({
            success: true,
            settings: {
                enabled: true,
                commitMode: 'smart',
                trackAssets: true,
                ...settings,
            },
        }))

        window.electronAPI = {
            ...(window.electronAPI || {}),
            gitGetStatus: gitGetStatusMock,
            gitGetHistory: gitGetHistoryMock,
            gitGetCommitDetails: gitGetCommitDetailsMock,
            gitCreateCheckpoint: gitCreateCheckpointMock,
            gitRestoreCommit: gitRestoreCommitMock,
            gitRestoreEntity: gitRestoreEntityMock,
            gitUpdateSettings: gitUpdateSettingsMock,
            openProject: vi.fn().mockResolvedValue({
                success: true,
                project: { id: 'p', name: 'Gra', descriptionPaths: [], dataPaths: [] },
                entities: {},
                files: {},
            }),
        } as unknown as Window['electronAPI']
    })

    it('umożliwia otwarcie Panelu Historii bezpośrednio z zakładki Ustawienia Edytora', async () => {
        const workspaceVm = useWorkspaceViewModel()
        const modalCoordinator = useModalCoordinator()
        workspaceVm.setLeftTab('settings')

        const wrapper = mount(DrawerSystemPanes, {
            global: {
                stubs: { 'app-icon': true },
            },
        })
        await flushPromises()

        expect(wrapper.find('#settings-git-section').exists()).toBe(true)
        const openBtn = wrapper.find('#btn-settings-open-history')
        expect(openBtn.exists()).toBe(true)

        await openBtn.trigger('click')
        expect(modalCoordinator.isProjectHistoryOpen.value).toBe(true)

        // Zmiana trybu grupowania commitów w ustawieniach
        const modeSelect = wrapper.find('#settings-git-commit-mode')
        await modeSelect.setValue('every_save')
        await flushPromises()
        expect(gitUpdateSettingsMock).toHaveBeenCalledWith(
            expect.objectContaining({
                settings: expect.objectContaining({ commitMode: 'every_save' }),
            })
        )
    })

    it('wyświetla oś czasu, czytelny podgląd zmian, tworzy punkt kontrolny i potwierdza przywracanie w ProjectHistoryModal', async () => {
        const modalCoordinator = useModalCoordinator()

        const wrapper = mount(ProjectHistoryModal, {
            global: {
                stubs: { 'app-icon': true },
            },
        })

        modalCoordinator.openProjectHistory()
        await flushPromises()

        expect(wrapper.find('#project-history-modal').exists()).toBe(true)
        expect(wrapper.text()).toContain('Rozdział 1 gotowy')
        expect(wrapper.text()).toContain('Karczma pod Gryfem')
        expect(wrapper.text()).toContain('Stara Karczma')
        expect(wrapper.text()).toContain('gwarnej')

        // Tworzenie punktu kontrolnego
        const cpInput = wrapper.find('#history-checkpoint-input')
        await cpInput.setValue('Przed wielką bitwą')
        await wrapper.find('#btn-history-create-checkpoint').trigger('click')
        await flushPromises()
        expect(gitCreateCheckpointMock).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Przed wielką bitwą' })
        )

        // Żądanie przywrócenia całego projektu pokazuje baner potwierdzenia bezpieczeństwa
        await wrapper.find('#btn-history-restore-project').trigger('click')
        expect(wrapper.find('#history-restore-confirm-box').exists()).toBe(true)

        await wrapper.find('#btn-history-confirm-restore').trigger('click')
        await flushPromises()
        expect(gitRestoreCommitMock).toHaveBeenCalledWith(
            expect.objectContaining({ oid: 'abcdef1234567890' })
        )
    })
})
