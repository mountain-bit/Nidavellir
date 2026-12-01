import type { Paragraph } from '../../../Model/Paragraph'
import type { Scene } from '../../../Model/Scene'
import type { ParagraphNode } from '../nodes/ParagraphNode'
import type { SceneNode } from '../nodes/SceneNode'
import { GRAPH_THEME } from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'

export function getNestedChildScenes(parentScene: Scene, allScenes: Scene[]): Scene[] {
    const activeScenes = allScenes.filter(
        s => s.getPosition() !== null && s.getId() !== parentScene.getId()
    )
    const result: Scene[] = []
    const visited = new Set<string>()

    const findChildren = (currentParent: Scene): void => {
        activeScenes.forEach(candidate => {
            if (!visited.has(candidate.getId()) && currentParent.containsScene(candidate)) {
                visited.add(candidate.getId())
                result.push(candidate)
                findChildren(candidate)
            }
        })
    }

    findChildren(parentScene)
    return result
}

export function syncParagraphSceneAssignments(
    paragraphs: Paragraph[],
    scenes: Scene[]
): { changed: boolean } {
    let changed = false
    const activeScenes = scenes.filter(s => s.getPosition() !== null)

    paragraphs.forEach(p => {
        const matchingScenes = activeScenes.filter(s =>
            s.intersectsParagraph(
                p,
                GRAPH_THEME.dimensions.nodeWidth,
                GRAPH_THEME.dimensions.nodeHeight
            )
        )

        scenes.forEach(s => {
            const shouldHave = matchingScenes.some(m => m.getId() === s.getId())
            const currentlyHas = s.hasParagraph(p.getId())

            if (shouldHave && !currentlyHas) {
                s.addParagraph(p)
                changed = true
            } else if (!shouldHave && currentlyHas) {
                s.removeParagraph(p.getId())
                changed = true
            }
        })
    })

    return { changed }
}

export function updateParagraphNodeColorsInDom(
    nodesLayer: HTMLElement | null,
    paragraphs: Paragraph[],
    scenes: Scene[]
): void {
    if (!nodesLayer) return
    const activeScenes = scenes.filter(s => s.getPosition() !== null)

    paragraphs.forEach(p => {
        const containingScenes = activeScenes.filter(s => s.hasParagraph(p.getId()))
        containingScenes.sort((a, b) => a.getArea() - b.getArea())
        const primaryScene = containingScenes[0]
        const color = primaryScene ? primaryScene.getColor() : GRAPH_THEME.colors.defaultScene

        const el = nodesLayer.querySelector(
            `paragraph-node[data-node-id="${p.getId()}"]`
        ) as ParagraphNode | null
        if (el) {
            el.themeColor = color
        }
    })
}

export function updateSceneNodeBadgesInDom(nodesLayer: HTMLElement | null, scenes: Scene[]): void {
    if (!nodesLayer) return
    scenes.forEach(s => {
        const el = nodesLayer.querySelector(
            `scene-node[data-scene-id="${s.getId()}"]`
        ) as SceneNode | null
        if (el) {
            el.render()
        }
    })
}

export function updateSceneZIndicesInDom(nodesLayer: HTMLElement | null, scenes: Scene[]): void {
    if (!nodesLayer) return
    const activeScenes = scenes.filter(s => s.getPosition() !== null)
    activeScenes.sort((a, b) => b.getArea() - a.getArea())
    activeScenes.forEach((scene, index) => {
        const el = nodesLayer.querySelector(
            `scene-node[data-scene-id="${scene.getId()}"]`
        ) as HTMLElement | null
        if (el) {
            el.style.zIndex = String(2 + index)
        }
    })
}

export function applyItemDropOnParagraph(
    nodesLayer: HTMLElement | null,
    options: IStoryGraphOptions,
    targetParagraph: Paragraph,
    entityType: 'tag' | 'character' | 'location' | string,
    entityId: string
): void {
    if (targetParagraph.getIsStart && targetParagraph.getIsStart()) {
        return
    }
    const tags = options.getTags ? options.getTags() : []
    const characters = options.getCharacters ? options.getCharacters() : []
    const locations = options.getLocations ? options.getLocations() : []
    const t = options.t
    const targetName = targetParagraph.getTitle() || targetParagraph.getId()

    if (entityType === 'tag') {
        const tagObj = tags.find(x => x.getId() === entityId)
        if (tagObj) {
            targetParagraph.addTag(tagObj)
            const nodeEl = nodesLayer?.querySelector(
                `paragraph-node[data-node-id="${targetParagraph.getId()}"]`
            ) as ParagraphNode | null
            nodeEl?.render()
            options.onItemAssigned?.(targetParagraph, tagObj, 'tag')
            options.onToast(
                'success',
                t('toast.tag_assigned', { tag: tagObj.getName(), target: targetName }),
                t('toast.element_created_title')
            )
        }
    } else if (entityType === 'character') {
        const charObj = characters.find(x => x.getId() === entityId)
        if (charObj) {
            targetParagraph.addCharacter(charObj)
            const nodeEl = nodesLayer?.querySelector(
                `paragraph-node[data-node-id="${targetParagraph.getId()}"]`
            ) as ParagraphNode | null
            nodeEl?.render()
            options.onItemAssigned?.(targetParagraph, charObj, 'character')
            options.onToast(
                'success',
                t('toast.character_assigned', {
                    character: charObj.getName(),
                    target: targetName,
                }),
                t('toast.element_created_title')
            )
        }
    } else if (entityType === 'location') {
        const locObj = locations.find(x => x.getId() === entityId)
        if (locObj) {
            targetParagraph.addLocation(locObj)
            const nodeEl = nodesLayer?.querySelector(
                `paragraph-node[data-node-id="${targetParagraph.getId()}"]`
            ) as ParagraphNode | null
            nodeEl?.render()
            options.onItemAssigned?.(targetParagraph, locObj, 'location')
            options.onToast(
                'success',
                t('toast.location_assigned', { location: locObj.getName(), target: targetName }),
                t('toast.element_created_title')
            )
        }
    }
}

export function applyItemDropOnScene(
    nodesLayer: HTMLElement | null,
    options: IStoryGraphOptions,
    targetScene: Scene,
    entityType: 'tag' | 'character' | 'location' | string,
    entityId: string
): void {
    const tags = options.getTags ? options.getTags() : []
    const characters = options.getCharacters ? options.getCharacters() : []
    const locations = options.getLocations ? options.getLocations() : []
    const t = options.t
    const targetName = targetScene.getName() || targetScene.getId()

    if (entityType === 'tag') {
        const tagObj = tags.find(x => x.getId() === entityId)
        if (tagObj) {
            targetScene.addTag(tagObj)
            const sceneEl = nodesLayer?.querySelector(
                `scene-node[data-scene-id="${targetScene.getId()}"]`
            ) as SceneNode | null
            sceneEl?.render()
            options.onItemAssigned?.(targetScene, tagObj, 'tag')
            options.onToast(
                'success',
                t('toast.tag_assigned', { tag: tagObj.getName(), target: targetName }),
                t('toast.element_created_title')
            )
        }
    } else if (entityType === 'character') {
        const charObj = characters.find(x => x.getId() === entityId)
        if (charObj) {
            targetScene.addCharacter(charObj)
            const sceneEl = nodesLayer?.querySelector(
                `scene-node[data-scene-id="${targetScene.getId()}"]`
            ) as SceneNode | null
            sceneEl?.render()
            options.onItemAssigned?.(targetScene, charObj, 'character')
            options.onToast(
                'success',
                t('toast.character_assigned', {
                    character: charObj.getName(),
                    target: targetName,
                }),
                t('toast.element_created_title')
            )
        }
    } else if (entityType === 'location') {
        const locObj = locations.find(x => x.getId() === entityId)
        if (locObj) {
            targetScene.addLocation(locObj)
            const sceneEl = nodesLayer?.querySelector(
                `scene-node[data-scene-id="${targetScene.getId()}"]`
            ) as SceneNode | null
            sceneEl?.render()
            options.onItemAssigned?.(targetScene, locObj, 'location')
            options.onToast(
                'success',
                t('toast.location_assigned', { location: locObj.getName(), target: targetName }),
                t('toast.element_created_title')
            )
        }
    }
}
