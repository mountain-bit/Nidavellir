// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { NPC_Template } from '../../Model/NPC_Template'
import { Stat } from '../../Model/Stat'
import NpcFolioModal from '../../Renderer/components/modals/NpcFolioModal.vue'
import { initTranslationsWithLocale, t } from '../../Utils/i18n/translate'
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

describe('NpcFolioModal - template usage', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetModalCoordinator()
    })

    it('applies a selected template onto the NPC draft', async () => {
        const projectVm = useProjectViewModel()
        const modalCoordinator = useModalCoordinator()

        const tpl = new NPC_Template('tpl_1', 'Wojownik')
        const st = new Stat('st_1', 'Walka')
        st.setValue(16)
        tpl.addStat(st)
        projectVm.project.value.addTemplate(tpl)

        const wrapper = mount(NpcFolioModal, mountOptions)
        modalCoordinator.openNpcFolio({ mode: 'character' })
        await wrapper.vm.$nextTick()

        await wrapper.find('select').setValue('tpl_1')
        const applyBtn = wrapper.findAll('button').find(b => b.text().trim() === 'Zastosuj')
        await applyBtn!.trigger('click')

        const inputValues = wrapper.findAll('input').map(i => (i.element as HTMLInputElement).value)
        expect(inputValues).toContain('Walka')
        expect(wrapper.text()).toContain(`${t('hero.stats_title')} (1)`)
    })
})
