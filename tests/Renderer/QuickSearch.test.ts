// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Location } from '../../Model/Location'
import { Paragraph } from '../../Model/Paragraph'
import QuickSearchModal from '../../Renderer/components/modals/QuickSearchModal.vue'
import {
    getAllProjectObjects,
    getEntityText,
    highlightMatch,
    scoreCandidate,
    searchProjectObjects,
} from '../../Services/search/QuickSearchService'
import {
    resetProjectViewModel,
    resetQuickSearchViewModel,
    resetWorkspaceViewModel,
    useProjectViewModel,
    useQuickSearchViewModel,
    useWorkspaceViewModel,
} from '../../ViewModel'

describe('QuickSearch Service & Vue Modal', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetWorkspaceViewModel()
        resetQuickSearchViewModel()
    })

    describe('getEntityText & highlightMatch', () => {
        it('extracts text from strings, filesCache, and description objects', () => {
            expect(getEntityText('Przykładowy opis')).toBe('Przykładowy opis')
            expect(
                getEntityText(
                    { getFilePath: () => 'Paragraphs/p1/desc.md' },
                    { 'Paragraphs/p1/desc.md': 'Tekst z pliku' }
                )
            ).toBe('Tekst z pliku')
            expect(getEntityText({ getSummary: () => 'Podsumowanie' })).toBe('Podsumowanie')
            expect(getEntityText({ summary: 'Pole streszczenia' })).toBe('Pole streszczenia')
            expect(getEntityText(null)).toBe('')
        })

        it('highlights matches and escapes HTML safely', () => {
            const html = highlightMatch('Karczma Pod Rozbrykanym Kucem', 'Karczma')
            expect(html).toContain('<mark')
            expect(html).toContain('Karczma</mark>')
            expect(highlightMatch('Karczma & Smok', '')).toBe('Karczma &amp; Smok')
        })
    })

    describe('Search Ranking & Filtering', () => {
        it('prioritizes beginning of words over substring inside words and title over description', () => {
            const itemWordPrefix = {
                id: '1',
                title: 'Karczma pod smokiem',
                description: 'Stary budynek',
                category: 'locations' as const,
                type: 'location' as const,
                tags: [],
            }
            const itemInsideWord = {
                id: '2',
                title: 'Stara Piekarnia',
                description: 'Pachnie chlebem',
                category: 'locations' as const,
                type: 'location' as const,
                tags: [],
            }

            const scorePrefix = scoreCandidate(itemWordPrefix, 'kar')
            const scoreInside = scoreCandidate(itemInsideWord, 'kar')

            expect(scorePrefix.matched).toBe(true)
            expect(scoreInside.matched).toBe(true)
            expect(scorePrefix.tier).toBeLessThan(scoreInside.tier)
            expect(scorePrefix.score).toBeLessThan(scoreInside.score)
        })

        it('indexes and filters project objects via getAllProjectObjects & searchProjectObjects', () => {
            const projectVm = useProjectViewModel()
            projectVm.addParagraph(new Paragraph('p1', 'Brama Północna'))
            projectVm.addLocation(new Location('loc1', 'Karczma Pod Smokiem'))

            const all = getAllProjectObjects(projectVm.project.value)
            expect(all.length).toBeGreaterThanOrEqual(2)

            const found = searchProjectObjects(all, 'Karczma', 'locations')
            expect(found.length).toBe(1)
            expect(found[0].id).toBe('loc1')
        })
    })

    describe('QuickSearchModal.vue', () => {
        it('opens, filters results reactively, and executes selection on click', async () => {
            const projectVm = useProjectViewModel()
            const workspaceVm = useWorkspaceViewModel()
            const quickSearchVm = useQuickSearchViewModel()

            projectVm.addLocation(new Location('loc1', 'Krasnoludzka Kuźnia'))
            projectVm.addParagraph(new Paragraph('p1', 'Plac Targowy'))

            const wrapper = mount(QuickSearchModal, {
                global: {
                    config: {
                        compilerOptions: {
                            isCustomElement: tag => tag === 'app-icon',
                        },
                    },
                },
            })

            quickSearchVm.open()
            await wrapper.vm.$nextTick()
            expect(wrapper.find('#modal-quick-search').classes()).not.toContain('hidden')

            const input = wrapper.find('#quick-search-input')
            await input.setValue('Kuźnia')
            expect(wrapper.find('#quick-search-results').text()).toContain('Krasnoludzka Kuźnia')

            await wrapper.find('#quick-search-results button').trigger('click')
            expect(quickSearchVm.isOpen.value).toBe(false)
            expect(workspaceVm.activeLeftTab.value).toBe('locations')
        })
    })
})
