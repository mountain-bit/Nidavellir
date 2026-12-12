// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

import { Combat } from '../../Model/Combat'
import { Paragraph } from '../../Model/Paragraph'
import { Skill } from '../../Model/Skill'
import CombatInspector from '../../Renderer/components/inspector/combat/CombatInspector.vue'
import ParagraphAssociationsSection from '../../Renderer/components/inspector/paragraph/ParagraphAssociationsSection.vue'
import { CombatMarkdownService } from '../../Services/combat/CombatMarkdownService'
import { CombatSyncService } from '../../Services/combat/CombatSyncService'
import { initTranslationsWithLocale } from '../../Utils/i18n/translate'
import {
    resetProjectViewModel,
    resetWorkspaceViewModel,
    useInspectorViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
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

describe('CombatInspector - markdown & choice sync', () => {
    beforeEach(async () => {
        await initTranslationsWithLocale('pl')
        resetProjectViewModel()
        resetWorkspaceViewModel()
    })

    it('synchronizes combat outcomes with paragraph choices', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p_1', 'Zasadzka')
        const p2 = new Paragraph('p_2', 'Wygrana')
        const combat = new Combat('cmb_1', 'Zasadzka')
        combat.setOutcomes([
            { id: 'out_win', name: 'Zwycięstwo', targetParagraphId: 'p_2', description: '' },
        ])
        p1.setHasCombat(true)
        p1.setCombat(combat)
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        CombatSyncService.syncParagraphCombatChoices(p1)

        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p1)

        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const hasVictoryInput = wrapper
            .findAll('input[type="text"]')
            .some(i => (i.element as HTMLInputElement).value === 'Zwycięstwo')
        expect(hasVictoryInput).toBe(true)
        expect(p1.getChoices().some(c => c.getIsCombatOutcome())).toBe(true)
    })

    it('injects and removes combat block in paragraph markdown when toggling combat in ParagraphAssociationsSection', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()

        const p1 = new Paragraph('p_10', 'Karczma')
        const mdPath = 'Paragraphs/p_10/Description_paragraph_Karczma.md'
        p1.getContent().setFilePath(mdPath)
        workspaceVm.setFileContent(mdPath, '# Karczma\n\nWchodzisz do zadymionej izby.\n')
        projectVm.addParagraph(p1)

        const wrapper = mount(ParagraphAssociationsSection, {
            ...mountOptions,
            props: { entity: p1 },
        })

        const combatCheckbox = wrapper.find('input[type="checkbox"]')
        expect(combatCheckbox.exists()).toBe(true)

        // Enable combat
        await combatCheckbox.setValue(true)
        const contentAfterEnable = workspaceVm.getFileContent(mdPath) || ''
        expect(p1.getHasCombat()).toBe(true)
        expect(contentAfterEnable).toContain('Wchodzisz do zadymionej izby.')
        expect(contentAfterEnable).toContain(CombatMarkdownService.COMBAT_START_TAG)
        expect(contentAfterEnable).toContain(CombatMarkdownService.COMBAT_END_TAG)
        expect(contentAfterEnable).toContain('Karczma')

        // Disable combat
        await combatCheckbox.setValue(false)
        const contentAfterDisable = workspaceVm.getFileContent(mdPath) || ''
        expect(p1.getHasCombat()).toBe(false)
        expect(contentAfterDisable).toContain('Wchodzisz do zadymionej izby.')
        expect(contentAfterDisable).not.toContain(CombatMarkdownService.COMBAT_START_TAG)
        expect(contentAfterDisable).not.toContain(CombatMarkdownService.COMBAT_END_TAG)
    })

    it('creates markdown file path and updates combat block on edits including skills', async () => {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const inspectorVm = useInspectorViewModel()

        const p1 = new Paragraph('p_20', 'Most')
        const p2 = new Paragraph('p_21', 'Drugi brzeg')
        const skill = new Skill('sk_sword', 'Fechtunek')
        projectVm.addParagraph(p1)
        projectVm.addParagraph(p2)
        projectVm.project.value.addSkill(skill)
        projectVm.notifyMutated()

        const combat = new Combat('cmb_20', 'Starcie na moście')
        combat.setVisibleStatIds(['sk_sword'])
        combat.addCombatOpponent({
            id: 'opp_1',
            npcId: 'npc_1',
            name: 'Troll',
            avatar: 'warrior',
            overriddenStats: { sk_sword: 9 },
        })
        combat.setOutcomes([
            { id: 'out_1', name: 'Przebicie się', targetParagraphId: 'p_21', description: '' },
        ])
        p1.setCombat(combat)
        p1.setHasCombat(true)

        inspectorVm.syncCombatMarkdown(p1)

        const filePath = p1.getContent().getFilePath()
        expect(filePath).toBeTruthy()
        const md = workspaceVm.getFileContent(filePath) || ''
        expect(md).toContain(CombatMarkdownService.COMBAT_START_TAG)
        expect(md).toContain('Starcie na moście')
        expect(md).toContain('Fechtunek')
        expect(md).toContain('| Troll | 9 |')
        expect(md).toContain('**Przebicie się**')
        expect(md).toContain(CombatMarkdownService.COMBAT_END_TAG)

        // Updating combat name updates the existing block in-place without duplication
        workspaceVm.coreVm.selection.selectElement(combat, 'combat', p1)
        const wrapper = mount(CombatInspector, {
            ...mountOptions,
            props: { item: workspaceVm.selectedItem.value! },
        })

        const nameInput = wrapper.find('input[type="text"]')
        await nameInput.setValue('Bitwa o kamienny most')
        await nameInput.trigger('input')

        const updatedMd = workspaceVm.getFileContent(filePath) || ''
        expect(updatedMd).toContain('Bitwa o kamienny most')
        expect(updatedMd.match(/<!-- COMBAT_START -->/g)?.length).toBe(1)
    })
})
