import type { Paragraph } from '../../../Model/Paragraph'
import type { Scene } from '../../../Model/Scene'
import type { ParagraphNode } from '../nodes/ParagraphNode'
import type { SceneNode } from '../nodes/SceneNode'
import { preventChoiceLineCrossings } from '../styles/StoryGraphStyles'
import type { IDomOverlayHost } from './GraphDomOverlayController'
import {
    getNestedChildScenes,
    syncParagraphSceneAssignments,
    updateParagraphNodeColorsInDom,
    updateSceneNodeBadgesInDom,
    updateSceneZIndicesInDom,
} from './GraphSceneController'

export function attachSceneNodeInteractions(
    host: IDomOverlayHost,
    scene: Scene,
    sceneNodeEl: SceneNode
): void {
    const initialPos = scene.getPosition() || { x: 0, y: 0 }
    let isDragging = false
    let hasMoved = false
    let startX = 0
    let startY = 0
    let sceneStartX = initialPos.x
    let sceneStartY = initialPos.y
    const pStartPositions = new Map<string, { x: number; y: number }>()
    const childSceneStartPositions = new Map<string, { x: number; y: number }>()
    let activeChildScenes: Scene[] = []

    const onScenePointerDown = (e: PointerEvent | MouseEvent): void => {
        if (e.button !== 0) return
        const target = e.target as HTMLElement
        if (
            target.closest(
                '.scene-resize-handle, .scene-node-lock-btn, button, input, textarea, select'
            )
        ) {
            return
        }

        e.stopPropagation()
        host.selection.cancelMarquee()

        isDragging = true
        hasMoved = false
        startX = e.clientX
        startY = e.clientY
        const currentScenePos = scene.getPosition() || initialPos
        sceneStartX = currentScenePos.x
        sceneStartY = currentScenePos.y

        const allScenes = host.options.getScenes()
        activeChildScenes = getNestedChildScenes(scene, allScenes)

        childSceneStartPositions.clear()
        activeChildScenes.forEach(cs => {
            const cPos = cs.getPosition()
            if (cPos) childSceneStartPositions.set(cs.getId(), { x: cPos.x, y: cPos.y })
        })

        pStartPositions.clear()
        const allContainedParagraphs = new Map<string, Paragraph>()
        scene.getParagraphs().forEach(p => allContainedParagraphs.set(p.getId(), p))
        activeChildScenes.forEach(cs => {
            cs.getParagraphs().forEach(p => allContainedParagraphs.set(p.getId(), p))
        })

        allContainedParagraphs.forEach(p => {
            const pPos = p.getPosition()
            if (pPos) pStartPositions.set(p.getId(), { x: pPos.x, y: pPos.y })
        })

        window.addEventListener('pointermove', onScenePointerMove)
        window.addEventListener('pointerup', onScenePointerUp)
        window.addEventListener('mousemove', onScenePointerMove)
        window.addEventListener('mouseup', onScenePointerUp)
    }

    const onScenePointerMove = (e: PointerEvent | MouseEvent): void => {
        if (!isDragging) return
        const cy = host.getCy()
        const zoom = cy ? cy.zoom() : 1
        const dx = (e.clientX - startX) / zoom
        const dy = (e.clientY - startY) / zoom

        if (!hasMoved && Math.hypot(dx, dy) > 3) {
            hasMoved = true
        }
        if (!hasMoved) return

        const newSX = Math.round(sceneStartX + dx)
        const newSY = Math.round(sceneStartY + dy)
        scene.setPosition({ x: newSX, y: newSY })
        sceneNodeEl.setPosition(newSX, newSY)

        if (scene.getIsMovementLocked()) {
            activeChildScenes.forEach(cs => {
                const csStart = childSceneStartPositions.get(cs.getId())
                if (csStart) {
                    const newCSX = Math.round(csStart.x + dx)
                    const newCSY = Math.round(csStart.y + dy)
                    cs.setPosition({ x: newCSX, y: newCSY })
                    const csEl = host.nodesLayer.querySelector(
                        `scene-node[data-scene-id="${cs.getId()}"]`
                    ) as SceneNode | null
                    csEl?.setPosition(newCSX, newCSY)
                }
            })

            const paras = host.options.getParagraphs()
            pStartPositions.forEach((pStart, pId) => {
                const newPX = Math.round(pStart.x + dx)
                const newPY = Math.round(pStart.y + dy)
                const p = paras.find(x => x.getId() === pId)
                p?.setPosition({ x: newPX, y: newPY })

                const pEl = host.nodesLayer.querySelector(
                    `paragraph-node[data-node-id="${pId}"]`
                ) as ParagraphNode | null
                pEl?.setPosition(newPX, newPY)

                cy?.getElementById(pId)?.position({ x: newPX, y: newPY })
            })

            preventChoiceLineCrossings(paras)
            host.updateEdgeGeometry(paras)
        }
    }

    const onScenePointerUp = (e: PointerEvent | MouseEvent): void => {
        if (!isDragging) return
        isDragging = false
        host.selection.isMarqueeCandidate = false
        host.selection.isMarqueeActive = false
        window.removeEventListener('pointermove', onScenePointerMove)
        window.removeEventListener('pointerup', onScenePointerUp)
        window.removeEventListener('mousemove', onScenePointerMove)
        window.removeEventListener('mouseup', onScenePointerUp)

        if (!hasMoved) return

        const cy = host.getCy()
        const zoom = cy ? cy.zoom() : 1
        const dx = (e.clientX - startX) / zoom
        const dy = (e.clientY - startY) / zoom
        scene.setPosition({
            x: Math.round(sceneStartX + dx),
            y: Math.round(sceneStartY + dy),
        })

        const paras = host.options.getParagraphs()
        const allScenes = host.options.getScenes()

        if (scene.getIsMovementLocked()) {
            activeChildScenes.forEach(cs => {
                const csStart = childSceneStartPositions.get(cs.getId())
                if (csStart) {
                    cs.setPosition({
                        x: Math.round(csStart.x + dx),
                        y: Math.round(csStart.y + dy),
                    })
                }
            })

            pStartPositions.forEach((pStart, pId) => {
                const finalPX = Math.round(pStart.x + dx)
                const finalPY = Math.round(pStart.y + dy)
                paras.find(x => x.getId() === pId)?.setPosition({ x: finalPX, y: finalPY })
                cy?.getElementById(pId)?.position({ x: finalPX, y: finalPY })
            })

            preventChoiceLineCrossings(paras)
            host.updateEdgeGeometry(paras)
        }

        syncParagraphSceneAssignments(paras, allScenes)
        updateParagraphNodeColorsInDom(host.nodesLayer, paras, allScenes)
        updateSceneNodeBadgesInDom(host.nodesLayer, allScenes)
        updateSceneZIndicesInDom(host.nodesLayer, allScenes)
        host.options.onSceneAssignmentChange?.(scene, scene.getParagraphs())
        host.options.onGraphModified?.()
    }

    sceneNodeEl.addEventListener('pointerdown', onScenePointerDown as EventListener)
    sceneNodeEl.addEventListener('mousedown', onScenePointerDown as EventListener)

    const handleSceneResize = (): void => {
        const paras = host.options.getParagraphs()
        const allScenes = host.options.getScenes()
        syncParagraphSceneAssignments(paras, allScenes)
        updateParagraphNodeColorsInDom(host.nodesLayer, paras, allScenes)
        updateSceneNodeBadgesInDom(host.nodesLayer, allScenes)
        updateSceneZIndicesInDom(host.nodesLayer, allScenes)
    }

    sceneNodeEl.addEventListener('scene-resize', handleSceneResize)
    sceneNodeEl.addEventListener('scene-resize-end', () => {
        handleSceneResize()
        host.options.onSceneAssignmentChange?.(scene, scene.getParagraphs())
    })
    sceneNodeEl.addEventListener('scene-open-details', () => {
        host.options.onSelectScene?.(scene)
    })
    sceneNodeEl.addEventListener('contextmenu', (e: MouseEvent) => {
        const target = e.target as HTMLElement | null
        if (target?.closest('paragraph-node, input, textarea, select')) return
        e.preventDefault()
        e.stopPropagation()
        if (!host.wasRmbPanMoved?.()) {
            host.options.onSceneContextMenu?.(scene, e.clientX, e.clientY)
        }
    })
    sceneNodeEl.addEventListener('scene-item-drop', (e: Event) => {
        const customEvent = e as CustomEvent<{
            scene: Scene
            entityType: 'tag' | 'character' | 'location'
            entityId: string
        }>
        const { scene: targetScene, entityType, entityId } = customEvent.detail
        host.handleItemDropOnScene(targetScene, entityType, entityId)
    })
}
