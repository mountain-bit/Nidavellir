import { computed, type ComputedRef, type Ref, ref, type ShallowRef, shallowRef } from 'vue'

import type { Item } from '../Model/Item'
import type { Location } from '../Model/Location'
import type { NPC } from '../Model/NPC'
import type { NPC_Template } from '../Model/NPC_Template'
import type { Paragraph } from '../Model/Paragraph'
import type { Scene } from '../Model/Scene'
import { Stat } from '../Model/Stat'
import type { Tag } from '../Model/Tag'
import { EntityLinkUpdateService } from '../Services/markdown/EntityLinkUpdateService'
import { t } from '../Utils/i18n/translate'
import { toast } from '../Utils/ui/toast'
import { useGraphBridgeViewModel } from './useGraphBridgeViewModel'
import { useInspectorViewModel } from './useInspectorViewModel'
import { useModalCoordinator } from './useModalCoordinator'
import { useProjectViewModel } from './useProjectViewModel'
import { useWorkspaceViewModel } from './useWorkspaceViewModel'

export type ContextMenuEntity =
    Paragraph | Scene | Location | NPC | NPC_Template | Item | Tag | object

interface ITaggableEntity {
    getId?: () => string
    getTitle?: () => string
    getName?: () => string
    getIsStart?: () => boolean
    getTags?: () => Tag[]
    addTag?: (tag: Tag) => void
}

interface IStatAssignableEntity {
    getName?: () => string
    getStats?: () => Stat[]
    addStat?: (stat: Stat) => void
}

export interface IContextMenuViewModel {
    isMenuOpen: Ref<boolean>
    menuX: Ref<number>
    menuY: Ref<number>
    menuEntity: ShallowRef<ContextMenuEntity | null>
    menuType: Ref<string>
    tagListExpanded: Ref<boolean>
    traitListExpanded: Ref<boolean>
    isStartNode: ComputedRef<boolean>
    canAssignTag: ComputedRef<boolean>
    canAssignTrait: ComputedRef<boolean>
    availableTags: ComputedRef<Tag[]>
    availableStats: ComputedRef<Stat[]>
    isColorPickerOpen: Ref<boolean>
    colorPickerX: Ref<number>
    colorPickerY: Ref<number>
    colorTargetEntity: ShallowRef<Tag | Scene | null>
    colorTargetType: Ref<'tag' | 'scene'>
    colorValue: Ref<string>
    openMenu: (x: number, y: number, entity: ContextMenuEntity, type: string) => void
    closeMenu: () => void
    toggleTagList: () => void
    toggleTraitList: () => void
    assignTagToEntity: (tagId: string) => void
    assignStatToEntity: (statId: string) => void
    openColorPicker: (x: number, y: number, entity: Tag | Scene, type: 'tag' | 'scene') => void
    closeColorPicker: () => void
    applyColor: (color: string) => void
    renameEntity: () => void
    deleteEntity: () => void
    playtestFromParagraph: () => void
    createCharacterFromTemplate: () => void
}

const TAGGABLE_TYPES = new Set(['paragraph', 'scene', 'character', 'template', 'location', 'item'])
const TRAIT_TYPES = new Set(['character', 'template'])

export function createContextMenuViewModel(): IContextMenuViewModel {
    const isMenuOpen = ref<boolean>(false)
    const menuX = ref<number>(0)
    const menuY = ref<number>(0)
    const menuEntity = shallowRef<ContextMenuEntity | null>(null)
    const menuType = ref<string>('')
    const tagListExpanded = ref<boolean>(false)
    const traitListExpanded = ref<boolean>(false)

    const isColorPickerOpen = ref<boolean>(false)
    const colorPickerX = ref<number>(0)
    const colorPickerY = ref<number>(0)
    const colorTargetEntity = shallowRef<Tag | Scene | null>(null)
    const colorTargetType = ref<'tag' | 'scene'>('tag')
    const colorValue = ref<string>('#4a5b6d')

    const isStartNode = computed<boolean>(() => {
        if (menuType.value !== 'paragraph') return false
        const ent = menuEntity.value as ITaggableEntity | null
        return Boolean(ent?.getIsStart?.())
    })

    const canAssignTag = computed<boolean>(() => {
        if (!TAGGABLE_TYPES.has(menuType.value)) return false
        if (isStartNode.value) return false
        const ent = menuEntity.value as ITaggableEntity | null
        return typeof ent?.addTag === 'function'
    })

    const canAssignTrait = computed<boolean>(() => {
        if (!TRAIT_TYPES.has(menuType.value)) return false
        const ent = menuEntity.value as IStatAssignableEntity | null
        return typeof ent?.addStat === 'function'
    })

    const availableTags = computed<Tag[]>(() => {
        const projectVm = useProjectViewModel()
        void projectVm.revision.value
        const ent = menuEntity.value as ITaggableEntity | null
        const existingIds = new Set((ent?.getTags?.() || []).map(tg => tg.getId()))
        return projectVm.tags.value.filter(tg => !existingIds.has(tg.getId()))
    })

    const availableStats = computed<Stat[]>(() => {
        const projectVm = useProjectViewModel()
        void projectVm.revision.value
        const ent = menuEntity.value as IStatAssignableEntity | null
        const existingNames = new Set(
            (ent?.getStats?.() || []).map(st => st.getName().toLowerCase())
        )
        return projectVm.stats.value.filter(st => !existingNames.has(st.getName().toLowerCase()))
    })

    function openMenu(x: number, y: number, entity: ContextMenuEntity, type: string): void {
        closeColorPicker()
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800
        menuX.value = Math.min(Math.max(8, x), Math.max(8, vw - 220))
        menuY.value = Math.min(Math.max(8, y), Math.max(8, vh - 260))
        menuEntity.value = entity
        menuType.value = type
        tagListExpanded.value = false
        traitListExpanded.value = false
        isMenuOpen.value = true
    }

    function closeMenu(): void {
        isMenuOpen.value = false
    }

    function toggleTagList(): void {
        tagListExpanded.value = !tagListExpanded.value
        if (tagListExpanded.value) {
            traitListExpanded.value = false
        }
    }

    function toggleTraitList(): void {
        traitListExpanded.value = !traitListExpanded.value
        if (traitListExpanded.value) {
            tagListExpanded.value = false
        }
    }

    function assignTagToEntity(tagId: string): void {
        const ent = menuEntity.value as ITaggableEntity | null
        if (!ent || typeof ent.addTag !== 'function') return
        const projectVm = useProjectViewModel()
        const tag = projectVm.tags.value.find(tg => tg.getId() === tagId)
        if (!tag) return

        ent.addTag(tag)
        const rerenderGraph = menuType.value === 'paragraph' || menuType.value === 'scene'
        useInspectorViewModel().notifyMutated(rerenderGraph)
        const targetName = ent.getTitle?.() || ent.getName?.() || ent.getId?.() || ''
        toast.success(
            t('toast.tag_assigned', { tag: tag.getName(), target: targetName }),
            t('toast.element_created_title')
        )
        closeMenu()
    }

    function assignStatToEntity(statId: string): void {
        const ent = menuEntity.value as IStatAssignableEntity | null
        if (!ent || typeof ent.addStat !== 'function') return
        const projectVm = useProjectViewModel()
        const source = projectVm.stats.value.find(st => st.getId() === statId)
        if (!source) return

        const cloned = Stat.fromJSON(source.toJSON())
        ent.addStat(cloned)
        useInspectorViewModel().notifyMutated(false)
        toast.success(
            t('toast.element_created', { name: source.getName() }),
            t('toast.element_created_title')
        )
        closeMenu()
    }

    function openColorPicker(
        x: number,
        y: number,
        entity: Tag | Scene,
        type: 'tag' | 'scene' = 'tag'
    ): void {
        closeMenu()
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800
        colorPickerX.value = Math.min(Math.max(8, x), Math.max(8, vw - 210))
        colorPickerY.value = Math.min(Math.max(8, y), Math.max(8, vh - 180))
        colorTargetEntity.value = entity
        colorTargetType.value = type
        colorValue.value =
            (typeof entity.getColor === 'function' ? entity.getColor() : '') || '#4a5b6d'
        isColorPickerOpen.value = true
    }

    function closeColorPicker(): void {
        isColorPickerOpen.value = false
    }

    function applyColor(color: string): void {
        const target = colorTargetEntity.value
        if (!target || typeof target.setColor !== 'function') return
        target.setColor(color)
        colorValue.value = color
        useInspectorViewModel().notifyMutated(true)
        closeColorPicker()
    }

    function renameEntity(): void {
        if (isStartNode.value) {
            closeMenu()
            return
        }
        const entity = menuEntity.value as {
            getTitle?: () => string
            setTitle?: (v: string) => void
            getName?: () => string
            setName?: (v: string) => void
        } | null
        if (!entity) return
        const currentName =
            (typeof entity.getTitle === 'function' ? entity.getTitle() : entity.getName?.()) || ''
        const nextName = window.prompt(t('context_menu.edit_title'), currentName)
        const trimmed = nextName?.trim() || ''
        if (trimmed && trimmed !== currentName) {
            const projectVm = useProjectViewModel()
            const id = (entity as { getId?: () => string }).getId?.() || ''
            const type = menuType.value
            let renamedViaAggregate = false
            if (type === 'tag') {
                renamedViaAggregate = projectVm.renameTag(id || currentName, trimmed)
            } else if (type === 'item') {
                renamedViaAggregate = projectVm.renameItem(id, trimmed)
            } else if (
                type === 'stat' ||
                type === 'skill' ||
                type === 'parameter' ||
                type === 'feature'
            ) {
                renamedViaAggregate = projectVm.renameGlobalRule(id, trimmed)
            }

            if (!renamedViaAggregate) {
                if (typeof entity.setTitle === 'function') {
                    entity.setTitle(trimmed)
                } else if (typeof entity.setName === 'function') {
                    entity.setName(trimmed)
                }
                if (currentName) {
                    EntityLinkUpdateService.updateEntityReferences(
                        {
                            id,
                            oldName: currentName,
                            newName: trimmed,
                            type,
                        },
                        projectVm.project.value
                    )
                }
            }
            useInspectorViewModel().notifyMutated(true)
        }
        closeMenu()
    }

    function deleteEntity(): void {
        const entity = menuEntity.value as {
            getId?: () => string
            getTitle?: () => string
            getName?: () => string
            getIsStart?: () => boolean
        } | null
        const type = menuType.value
        if (!entity) return

        if (
            type === 'paragraph' &&
            typeof entity.getIsStart === 'function' &&
            entity.getIsStart()
        ) {
            toast.warning(t('graph.start_node_cannot_be_deleted'))
            closeMenu()
            return
        }

        const displayName =
            (typeof entity.getTitle === 'function' ? entity.getTitle() : entity.getName?.()) ||
            entity.getId?.() ||
            ''
        if (!window.confirm(t('context_menu.confirm_delete', { name: displayName }))) {
            closeMenu()
            return
        }

        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()
        const id = entity.getId?.() || ''

        if (type === 'paragraph') {
            projectVm.removeParagraph(id)
        } else if (type === 'scene') {
            projectVm.removeScene(id)
        } else if (type === 'character') {
            projectVm.removeCharacter(id)
        } else if (type === 'template') {
            projectVm.project.value.removeTemplate(id)
            projectVm.notifyMutated()
        } else if (type === 'location') {
            projectVm.removeLocation(id)
        } else if (type === 'item') {
            projectVm.removeItem(id)
        } else if (type === 'tag') {
            projectVm.project.value.removeTag(id)
            projectVm.notifyMutated()
        } else if (type === 'stat') {
            projectVm.project.value.removeGlobalStat(id)
            projectVm.notifyMutated()
        } else if (type === 'skill') {
            projectVm.project.value.removeGlobalSkill(id)
            projectVm.notifyMutated()
        } else if (type === 'parameter') {
            projectVm.project.value.removeGlobalParameter(id)
            projectVm.notifyMutated()
        } else if (type === 'feature') {
            projectVm.project.value.removeGlobalFeature(id)
            projectVm.notifyMutated()
        }

        workspaceVm.coreVm.selection.closeHistoryItem(id)
        graphBridge.renderGraph(true)
        toast.success(t('common.element_deleted'))
        closeMenu()
    }

    function playtestFromParagraph(): void {
        const entity = menuEntity.value as Paragraph | null
        if (!entity || typeof entity.getId !== 'function') return
        useModalCoordinator().openPlaytest({ startParagraphId: entity.getId() })
        closeMenu()
    }

    function createCharacterFromTemplate(): void {
        const template = menuEntity.value as NPC_Template | null
        if (!template) return
        useModalCoordinator().openNpcFolio({
            mode: 'character',
            applyTemplate: template,
        })
        closeMenu()
    }

    return {
        isMenuOpen,
        menuX,
        menuY,
        menuEntity,
        menuType,
        tagListExpanded,
        traitListExpanded,
        isStartNode,
        canAssignTag,
        canAssignTrait,
        availableTags,
        availableStats,
        isColorPickerOpen,
        colorPickerX,
        colorPickerY,
        colorTargetEntity,
        colorTargetType,
        colorValue,
        openMenu,
        closeMenu,
        toggleTagList,
        toggleTraitList,
        assignTagToEntity,
        assignStatToEntity,
        openColorPicker,
        closeColorPicker,
        applyColor,
        renameEntity,
        deleteEntity,
        playtestFromParagraph,
        createCharacterFromTemplate,
    }
}

let sharedContextMenuVm: IContextMenuViewModel | null = null

export function useContextMenuViewModel(): IContextMenuViewModel {
    if (!sharedContextMenuVm) {
        sharedContextMenuVm = createContextMenuViewModel()
    }
    return sharedContextMenuVm
}

export function resetContextMenuViewModel(): void {
    sharedContextMenuVm = null
}
