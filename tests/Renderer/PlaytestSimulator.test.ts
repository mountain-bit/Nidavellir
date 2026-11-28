// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Choice } from '../../Model/Choice'
import { Paragraph } from '../../Model/Paragraph'
import PlaytestSimulatorModal from '../../Renderer/components/modals/PlaytestSimulatorModal.vue'
import {
    formatPlaytestMarkdown,
    PlaytestEngine,
} from '../../Services/playtest/PlaytestEngineService'
import {
    resetModalCoordinator,
    resetProjectViewModel,
    useModalCoordinator,
    useProjectViewModel,
} from '../../ViewModel'

const mountOptions = {
    global: {
        config: {
            compilerOptions: {
                isCustomElement: (tag: string): boolean => tag === 'app-icon',
            },
        },
    },
}

describe('PlaytestEngine & PlaytestSimulatorModal', () => {
    beforeEach(() => {
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('navigates between paragraphs and supports goBack', () => {
        const p1 = new Paragraph('p1', 'Start')
        p1.setIsStart(true)
        const p2 = new Paragraph('p2', 'Las')
        const ch = new Choice('c1', 'Wejdź do lasu', p1.getId(), p2.getId())
        p1.addChoice(ch)

        const engine = new PlaytestEngine([p1, p2], null)
        expect(engine.getCurrentParagraph()?.getId()).toBe('p1')

        engine.choose(ch)
        expect(engine.getCurrentParagraph()?.getId()).toBe('p2')

        engine.goBack()
        expect(engine.getCurrentParagraph()?.getId()).toBe('p1')
        expect(formatPlaytestMarkdown('**Test**')).toContain('<strong>Test</strong>')
    })

    it('mounts PlaytestSimulatorModal and lets player click choices', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const p1 = new Paragraph('p1', 'Brama')
        p1.setIsStart(true)
        const p2 = new Paragraph('p2', 'Dziedziniec')
        p1.addChoice(new Choice('c1', 'Otwórz bramę', p1.getId(), p2.getId()))
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)

        const wrapper = mount(PlaytestSimulatorModal, mountOptions)
        modalCoordinator.openPlaytest()
        await wrapper.vm.$nextTick()

        expect(wrapper.text()).toContain('Brama')
        const choiceBtn = wrapper.findAll('button').find(b => b.text().includes('Otwórz bramę'))
        await choiceBtn!.trigger('click')
        expect(wrapper.text()).toContain('Dziedziniec')
    })
})
