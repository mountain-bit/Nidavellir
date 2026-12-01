import { computed, type ComputedRef, reactive, type Ref, ref } from 'vue'

import type { Choice } from '../Model/Choice'
import type { Feature } from '../Model/Feature'
import type { Item } from '../Model/Item'
import type { Location } from '../Model/Location'
import type { NPC } from '../Model/NPC'
import type { NPC_Template } from '../Model/NPC_Template'
import type { Paragraph } from '../Model/Paragraph'
import type { Parameter } from '../Model/Parameter'
import type { PlayerCharacter } from '../Model/PlayerCharacter'
import type { Scene } from '../Model/Scene'
import type { Skill } from '../Model/Skill'
import type { Stat } from '../Model/Stat'
import type { Tag } from '../Model/Tag'
import { t } from '../Utils/i18n/translate'
import { toast } from '../Utils/ui/toast'
import type { IHistoryItem, IIdentifiableEntity } from './MainWindowViewModel'
import { useGraphBridgeViewModel } from './useGraphBridgeViewModel'
import { useProjectViewModel } from './useProjectViewModel'
import { useWorkspaceViewModel } from './useWorkspaceViewModel'

export interface IConnectionRow {
    choice: Choice
    sourceParagraph: Paragraph
    targetParagraph?: Paragraph
    label: string
}

export interface IDrawerViewModel {
    paragraphSearch: Ref<string>
    sceneSearch: Ref<string>
    connectionSearch: Ref<string>
    characterSearch: Ref<string>
    locationSearch: Ref<string>
    itemSearch: Ref<string>
    traitSearch: Ref<string>
    tagSearch: Ref<string>
    isFilterPopoverOpen: Ref<boolean>
    activeFiltersCount: ComputedRef<number>
    filteredParagraphs: ComputedRef<Paragraph[]>
    filteredScenes: ComputedRef<Scene[]>
    filteredConnections: ComputedRef<IConnectionRow[]>
    filteredCharacters: ComputedRef<NPC[]>
    filteredTemplates: ComputedRef<NPC_Template[]>
    filteredLocations: ComputedRef<Location[]>
    filteredItems: ComputedRef<Item[]>
    filteredStats: ComputedRef<Stat[]>
    filteredSkills: ComputedRef<Skill[]>
    filteredParameters: ComputedRef<Parameter[]>
    filteredFeatures: ComputedRef<Feature[]>
    filteredTags: ComputedRef<Tag[]>
    filterState: ReturnType<
        typeof reactive<{
            tags: string[]
            sceneId: string
            locationId: string
            characterId: string
            onlyStart: boolean
            onlyEnd: boolean
            onlyCombat: boolean
        }>
    >
    toggleTagFilter: (tagIdOrName: string) => void
    clearAllFilters: () => void
    selectEntityAndFocus: (
        entity:
            | Paragraph
            | Scene
            | Choice
            | NPC
            | NPC_Template
            | Location
            | Item
            | Stat
            | Skill
            | Parameter
            | Feature
            | Tag
            | PlayerCharacter,
        type: IHistoryItem['type'],
        parent?: Paragraph
    ) => void
    createParagraph: (title?: string) => Paragraph
    createScene: (name?: string) => Scene
    createLocation: (name?: string) => Location
    createItem: (name?: string, category?: string) => Item
    createTag: (name?: string) => Tag | null
    createTrait: (kind: 'stat' | 'skill' | 'parameter' | 'feature', name?: string) => void
    deleteConnection: (sourceParagraph: Paragraph, choiceId: string) => void
    assignEntityToTarget: (
        target: Paragraph | Scene,
        entityType: 'tag' | 'character' | 'location',
        entityId: string
    ) => void
}

function matchesSearch(haystack: string, query: string): boolean {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return haystack.toLowerCase().includes(q)
}

export function createDrawerViewModel(): IDrawerViewModel {
    const paragraphSearch = ref<string>('')
    const sceneSearch = ref<string>('')
    const connectionSearch = ref<string>('')
    const characterSearch = ref<string>('')
    const locationSearch = ref<string>('')
    const itemSearch = ref<string>('')
    const traitSearch = ref<string>('')
    const tagSearch = ref<string>('')
    const isFilterPopoverOpen = ref<boolean>(false)

    const filterState = reactive({
        tags: [] as string[],
        sceneId: '',
        locationId: '',
        characterId: '',
        onlyStart: false,
        onlyEnd: false,
        onlyCombat: false,
    })

    const activeFiltersCount = computed<number>(() => {
        let count = filterState.tags.length
        if (filterState.sceneId) count += 1
        if (filterState.locationId) count += 1
        if (filterState.characterId) count += 1
        if (filterState.onlyStart) count += 1
        if (filterState.onlyEnd) count += 1
        if (filterState.onlyCombat) count += 1
        return count
    })

    const filteredParagraphs = computed<Paragraph[]>(() => {
        const projectVm = useProjectViewModel()
        const q = paragraphSearch.value.trim().toLowerCase()
        const selectedScene = filterState.sceneId
            ? projectVm.scenes.value.find(s => s.getId() === filterState.sceneId)
            : null
        const sceneParagraphIds = selectedScene
            ? new Set(selectedScene.getParagraphs().map(p => p.getId()))
            : null

        return projectVm.paragraphs.value.filter(p => {
            if (sceneParagraphIds && !sceneParagraphIds.has(p.getId())) return false
            if (filterState.onlyStart && !p.getIsStart()) return false
            if (filterState.onlyEnd && !p.getIsEnd()) return false
            if (filterState.onlyCombat && !p.getHasCombat()) return false
            if (filterState.locationId && !p.hasLocation(filterState.locationId)) return false
            if (filterState.characterId && !p.hasCharacter(filterState.characterId)) return false
            if (filterState.tags.length > 0 && !filterState.tags.some(tg => p.hasTag(tg))) {
                return false
            }
            if (!q) return true
            const title = p.getTitle() || ''
            const num = p.getDisplayNumber() ? String(p.getDisplayNumber()) : ''
            return (
                title.toLowerCase().includes(q) ||
                p.getId().toLowerCase().includes(q) ||
                num.includes(q)
            )
        })
    })

    const filteredScenes = computed<Scene[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.scenes.value.filter(s =>
            matchesSearch(`${s.getName()} ${s.getId()}`, sceneSearch.value)
        )
    })

    const filteredConnections = computed<IConnectionRow[]>(() => {
        const projectVm = useProjectViewModel()
        const paras = projectVm.paragraphs.value
        const paraMap = new Map<string, Paragraph>()
        paras.forEach(p => paraMap.set(p.getId(), p))

        const rows: IConnectionRow[] = []
        for (const p of paras) {
            for (const ch of p.getChoices()) {
                const target = paraMap.get(ch.getTargetParagraphId())
                const srcLabel = p.getTitle() || p.getId()
                const dstLabel = target ? target.getTitle() || target.getId() : '?'
                const label = `${ch.getTitle() || t('details.type_choice')} (${srcLabel} → ${dstLabel})`
                if (matchesSearch(label, connectionSearch.value)) {
                    rows.push({
                        choice: ch,
                        sourceParagraph: p,
                        targetParagraph: target,
                        label,
                    })
                }
            }
        }
        return rows
    })

    const filteredCharacters = computed<NPC[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.characters.value.filter(c =>
            matchesSearch(`${c.getName()} ${c.getId()}`, characterSearch.value)
        )
    })

    const filteredTemplates = computed<NPC_Template[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.templates.value.filter(tpl =>
            matchesSearch(`${tpl.getName()} ${tpl.getId()}`, characterSearch.value)
        )
    })

    const filteredLocations = computed<Location[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.locations.value.filter(l =>
            matchesSearch(`${l.getName()} ${l.getId()}`, locationSearch.value)
        )
    })

    const filteredItems = computed<Item[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.items.value.filter(it =>
            matchesSearch(`${it.getName()} ${it.getId()}`, itemSearch.value)
        )
    })

    const filteredStats = computed<Stat[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.stats.value.filter(s => matchesSearch(s.getName(), traitSearch.value))
    })

    const filteredSkills = computed<Skill[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.skills.value.filter(s => matchesSearch(s.getName(), traitSearch.value))
    })

    const filteredParameters = computed<Parameter[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.parameters.value.filter(p => matchesSearch(p.getName(), traitSearch.value))
    })

    const filteredFeatures = computed<Feature[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.features.value.filter(f => matchesSearch(f.getName(), traitSearch.value))
    })

    const filteredTags = computed<Tag[]>(() => {
        const projectVm = useProjectViewModel()
        return projectVm.tags.value.filter(tg =>
            matchesSearch(`${tg.getName()} ${tg.getId()}`, tagSearch.value)
        )
    })

    function toggleTagFilter(tagIdOrName: string): void {
        const idx = filterState.tags.indexOf(tagIdOrName)
        if (idx >= 0) {
            filterState.tags.splice(idx, 1)
        } else {
            filterState.tags.push(tagIdOrName)
        }
    }

    function clearAllFilters(): void {
        filterState.tags.splice(0)
        filterState.sceneId = ''
        filterState.locationId = ''
        filterState.characterId = ''
        filterState.onlyStart = false
        filterState.onlyEnd = false
        filterState.onlyCombat = false
    }

    function selectEntityAndFocus(
        entity:
            | Paragraph
            | Scene
            | Choice
            | NPC
            | NPC_Template
            | Location
            | Item
            | Stat
            | Skill
            | Parameter
            | Feature
            | Tag
            | PlayerCharacter,
        type: IHistoryItem['type'],
        parent?: Paragraph
    ): void {
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()

        workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
        workspaceVm.coreVm.selection.selectElement(entity as IIdentifiableEntity, type, parent)

        if (type === 'paragraph' || type === 'scene') {
            const id = (entity as Paragraph | Scene).getId()
            if (id) {
                graphBridge.focusElement(id, true)
            }
        }
    }

    function createParagraph(title?: string): Paragraph {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()
        const count = projectVm.paragraphs.value.length + 1
        const finalTitle = (title || '').trim() || `Paragraf ${count}`
        const newP = workspaceVm.coreVm.factory.createParagraph(finalTitle)
        projectVm.addParagraph(newP)
        graphBridge.renderGraph(true)
        selectEntityAndFocus(newP, 'paragraph')
        toast.success(
            t('toast.element_created', { name: newP.getTitle() }),
            t('toast.element_created_title')
        )
        return newP
    }

    function createScene(name?: string): Scene {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()
        const count = projectVm.scenes.value.length + 1
        const finalName = (name || '').trim() || `Scena ${count}`
        const scene = workspaceVm.coreVm.factory.createScene(finalName)
        projectVm.addScene(scene)
        graphBridge.renderGraph(true)
        selectEntityAndFocus(scene, 'scene')
        toast.success(
            t('toast.element_created', { name: scene.getName() }),
            t('toast.element_created_title')
        )
        return scene
    }

    function createLocation(name?: string): Location {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const count = projectVm.locations.value.length + 1
        const finalName = (name || '').trim() || `Lokacja ${count}`
        const loc = workspaceVm.coreVm.factory.createLocation(finalName)
        projectVm.addLocation(loc)
        selectEntityAndFocus(loc, 'location')
        toast.success(
            t('toast.element_created', { name: loc.getName() }),
            t('toast.element_created_title')
        )
        return loc
    }

    function createItem(name?: string, category?: string): Item {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const count = projectVm.items.value.length + 1
        const finalName = (name || '').trim() || `Przedmiot ${count}`
        const item = workspaceVm.coreVm.factory.createItem(finalName)
        if (category) {
            item.setCategory(category)
        }
        projectVm.addItem(item)
        selectEntityAndFocus(item, 'item')
        toast.success(
            t('toast.element_created', { name: item.getName() }),
            t('toast.element_created_title')
        )
        return item
    }

    function createTag(name?: string): Tag | null {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const trimmed = (name || '').trim()
        const finalName = trimmed || `Tag ${projectVm.tags.value.length + 1}`
        const tag = workspaceVm.coreVm.factory.createTag(finalName)
        projectVm.addTag(tag)
        selectEntityAndFocus(tag, 'tag')
        toast.success(
            t('toast.element_created', { name: tag.getName() }),
            t('toast.element_created_title')
        )
        return tag
    }

    function createTrait(kind: 'stat' | 'skill' | 'parameter' | 'feature', name?: string): void {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const factory = workspaceVm.coreVm.factory
        const proj = projectVm.project.value
        const customName = (name || '').trim()

        if (kind === 'stat') {
            const stat = factory.createStat(
                customName || `${t('left_panel.type_stat')} ${projectVm.stats.value.length + 1}`
            )
            proj.addGlobalStat(stat)
            projectVm.notifyMutated()
            selectEntityAndFocus(stat, 'stat')
            toast.success(
                t('toast.element_created', { name: stat.getName() }),
                t('toast.element_created_title')
            )
        } else if (kind === 'skill') {
            const skill = factory.createSkill(
                customName ||
                    t('common.default_skill_name', { index: projectVm.skills.value.length + 1 })
            )
            proj.addGlobalSkill(skill)
            projectVm.notifyMutated()
            selectEntityAndFocus(skill, 'skill')
            toast.success(
                t('toast.element_created', { name: skill.getName() }),
                t('toast.element_created_title')
            )
        } else if (kind === 'parameter') {
            const param = factory.createParameter(
                customName ||
                    `${t('left_panel.type_parameter')} ${projectVm.parameters.value.length + 1}`
            )
            proj.addGlobalParameter(param)
            projectVm.notifyMutated()
            selectEntityAndFocus(param, 'parameter')
            toast.success(
                t('toast.element_created', { name: param.getName() }),
                t('toast.element_created_title')
            )
        } else {
            const feature = factory.createFeature(
                customName ||
                    `${t('left_panel.type_feature')} ${projectVm.features.value.length + 1}`
            )
            proj.addGlobalFeature(feature)
            projectVm.notifyMutated()
            selectEntityAndFocus(feature, 'feature')
            toast.success(
                t('toast.element_created', { name: feature.getName() }),
                t('toast.element_created_title')
            )
        }
    }

    function deleteConnection(sourceParagraph: Paragraph, choiceId: string): void {
        const projectVm = useProjectViewModel()
        const workspaceVm = useWorkspaceViewModel()
        const graphBridge = useGraphBridgeViewModel()
        sourceParagraph.removeChoice(choiceId)
        if (
            workspaceVm.selectedItem.value?.type === 'choice' &&
            workspaceVm.selectedItem.value?.id === choiceId
        ) {
            workspaceVm.coreVm.selection.clearSelection()
        }
        projectVm.notifyMutated()
        graphBridge.renderGraph(true)
    }

    function assignEntityToTarget(
        target: Paragraph | Scene,
        entityType: 'tag' | 'character' | 'location',
        entityId: string
    ): void {
        const projectVm = useProjectViewModel()
        const graphBridge = useGraphBridgeViewModel()
        const targetLabel =
            'getTitle' in target
                ? target.getTitle() || target.getId()
                : target.getName() || target.getId()

        if (entityType === 'tag') {
            const tagObj = projectVm.tags.value.find(tg => tg.getId() === entityId)
            if (!tagObj) return
            target.addTag(tagObj)
            projectVm.notifyMutated()
            graphBridge.renderGraph(true)
            toast.success(
                t('toast.tag_assigned', { tag: tagObj.getName(), target: targetLabel }),
                t('toast.element_created_title')
            )
        } else if (entityType === 'character') {
            const charObj = projectVm.characters.value.find(c => c.getId() === entityId)
            if (!charObj) return
            target.addCharacter(charObj)
            projectVm.notifyMutated()
            graphBridge.renderGraph(true)
            toast.success(
                t('toast.character_assigned', {
                    character: charObj.getName(),
                    target: targetLabel,
                }),
                t('toast.element_created_title')
            )
        } else if (entityType === 'location') {
            const locObj = projectVm.locations.value.find(l => l.getId() === entityId)
            if (!locObj) return
            target.addLocation(locObj)
            projectVm.notifyMutated()
            graphBridge.renderGraph(true)
            toast.success(
                t('toast.location_assigned', { location: locObj.getName(), target: targetLabel }),
                t('toast.element_created_title')
            )
        }
    }

    return {
        paragraphSearch,
        sceneSearch,
        connectionSearch,
        characterSearch,
        locationSearch,
        itemSearch,
        traitSearch,
        tagSearch,
        isFilterPopoverOpen,
        activeFiltersCount,
        filteredParagraphs,
        filteredScenes,
        filteredConnections,
        filteredCharacters,
        filteredTemplates,
        filteredLocations,
        filteredItems,
        filteredStats,
        filteredSkills,
        filteredParameters,
        filteredFeatures,
        filteredTags,
        filterState,
        toggleTagFilter,
        clearAllFilters,
        selectEntityAndFocus,
        createParagraph,
        createScene,
        createLocation,
        createItem,
        createTag,
        createTrait,
        deleteConnection,
        assignEntityToTarget,
    }
}

let sharedDrawerVm: IDrawerViewModel | null = null

export function useDrawerViewModel(): IDrawerViewModel {
    if (!sharedDrawerVm) {
        sharedDrawerVm = createDrawerViewModel()
    }
    return sharedDrawerVm
}

export function resetDrawerViewModel(): void {
    sharedDrawerVm = null
}
