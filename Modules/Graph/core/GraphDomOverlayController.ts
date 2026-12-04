import type { Paragraph } from '../../../Model/Paragraph'
import type { Scene } from '../../../Model/Scene'
import type { ParagraphNode } from '../nodes/ParagraphNode'
import type { SceneNode } from '../nodes/SceneNode'
import { GRAPH_THEME, preventChoiceLineCrossings } from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'
import type { ICytoscapeInstance } from './CytoscapeProvider'
import { calculateDefaultNodePosition } from './GraphEdgeController'
import { renderEdgeLabelMarkers } from './GraphEdgeLabelController'
import {
    syncParagraphSceneAssignments,
    updateParagraphNodeColorsInDom,
    updateSceneNodeBadgesInDom,
} from './GraphSceneController'
import { attachSceneNodeInteractions } from './GraphSceneNodeInteractions'
import type { GraphSelectionController } from './GraphSelectionController'

export interface IDomOverlayHost {
    readonly canvasContainer: HTMLElement
    readonly nodesLayer: HTMLElement
    readonly options: IStoryGraphOptions
    readonly selection: GraphSelectionController
    getCy: () => ICytoscapeInstance | null
    wasRmbPanMoved?: () => boolean
    render: (forceRebuild?: boolean) => void
    updateEdgeGeometry: (paragraphs?: Paragraph[]) => void
    startConnectionDrag: (
        sourceParagraph: Paragraph,
        socketEl: HTMLElement,
        startEvent: PointerEvent | MouseEvent
    ) => void
    handleItemDropOnParagraph: (
        targetParagraph: Paragraph,
        entityType: 'tag' | 'character' | 'location' | string,
        entityId: string
    ) => void
    handleItemDropOnScene: (
        targetScene: Scene,
        entityType: 'tag' | 'character' | 'location' | string,
        entityId: string
    ) => void
}

function attachParagraphNodeInteractions(
    host: IDomOverlayHost,
    p: Paragraph,
    pos: { x: number; y: number },
    parentScene: Scene | undefined,
    nodeEl: ParagraphNode
): void {
    let isDragging = false
    let startX = 0
    let startY = 0
    let hasMoved = false
    const groupStartPositions = new Map<string, { x: number; y: number }>()

    const onPointerDown = (e: PointerEvent | MouseEvent): void => {
        if (e.button !== 0) return
        const target = e.target as HTMLElement
        if (
            target.closest(
                '.paragraph-node-socket, .paragraph-node-add-container, input, button, textarea'
            )
        ) {
            return
        }

        e.stopPropagation()
        host.selection.cancelMarquee()

        if (e.ctrlKey || e.metaKey || e.shiftKey) {
            host.selection.toggleParagraphSelection(p.getId())
            return
        }

        if (!host.selection.selectedParagraphIds.has(p.getId())) {
            host.selection.selectedParagraphIds.clear()
            host.selection.selectedParagraphIds.add(p.getId())
            host.selection.updateSelectionVisuals()
            host.selection.updateSelectionToolbar()
        }

        isDragging = true
        hasMoved = false
        startX = e.clientX
        startY = e.clientY
        groupStartPositions.clear()

        const paras = host.options.getParagraphs()
        host.selection.selectedParagraphIds.forEach(id => {
            const selP = paras.find(x => x.getId() === id)
            const selPos = selP?.getPosition()
            if (selPos) groupStartPositions.set(id, { x: selPos.x, y: selPos.y })
        })

        if (!groupStartPositions.has(p.getId())) {
            const currentPos = p.getPosition() || pos
            groupStartPositions.set(p.getId(), { x: currentPos.x, y: currentPos.y })
        }

        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', onPointerUp)
    }

    const onPointerMove = (e: PointerEvent | MouseEvent): void => {
        if (!isDragging) return
        const cy = host.getCy()
        const zoom = cy ? cy.zoom() : 1
        const dx = (e.clientX - startX) / zoom
        const dy = (e.clientY - startY) / zoom

        if (!hasMoved && Math.hypot(dx, dy) > 3) {
            hasMoved = true
        }
        if (!hasMoved) return

        const paras = host.options.getParagraphs()
        groupStartPositions.forEach((initPos, id) => {
            const newX = Math.round(initPos.x + dx)
            const newY = Math.round(initPos.y + dy)
            const targetP = paras.find(x => x.getId() === id)
            targetP?.setPosition({ x: newX, y: newY })

            const targetEl = host.nodesLayer.querySelector(
                `paragraph-node[data-node-id="${id}"]`
            ) as ParagraphNode | null
            targetEl?.setPosition(newX, newY)

            cy?.getElementById(id)?.position({ x: newX, y: newY })
        })

        groupStartPositions.forEach((_, id) => {
            preventChoiceLineCrossings(paras, id)
        })
        host.updateEdgeGeometry(paras)
        host.selection.updateSelectionToolbar()
    }

    const onPointerUp = (): void => {
        if (!isDragging) return
        isDragging = false
        host.selection.isMarqueeCandidate = false
        host.selection.isMarqueeActive = false
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)

        if (!hasMoved) return

        nodeEl.preventNextClick = true
        const swallowDragClick = (clickEvent: Event): void => {
            clickEvent.stopPropagation()
            clickEvent.preventDefault()
        }
        nodeEl.addEventListener('click', swallowDragClick, { capture: true, once: true })
        setTimeout(() => {
            nodeEl.removeEventListener('click', swallowDragClick, { capture: true })
            nodeEl.preventNextClick = false
        }, 120)

        const paras = host.options.getParagraphs()
        const allScenes = host.options.getScenes()
        syncParagraphSceneAssignments(paras, allScenes)
        updateParagraphNodeColorsInDom(host.nodesLayer, paras, allScenes)
        updateSceneNodeBadgesInDom(host.nodesLayer, allScenes)

        groupStartPositions.forEach((_, id) => {
            preventChoiceLineCrossings(paras, id)
        })
        host.updateEdgeGeometry(paras)

        if (host.options.onSceneAssignmentChange) {
            groupStartPositions.forEach((_, id) => {
                allScenes
                    .filter(s => s.hasParagraph(id))
                    .forEach(s => host.options.onSceneAssignmentChange?.(s, s.getParagraphs()))
            })
        }
        host.options.onGraphModified?.()
        host.selection.updateSelectionToolbar()
    }

    nodeEl.addEventListener('pointerdown', onPointerDown as EventListener)
    nodeEl.addEventListener('node-toggle-select', (e: Event) => {
        const customEvent = e as CustomEvent<{ paragraph: Paragraph }>
        const targetP = customEvent.detail?.paragraph || p
        host.selection.toggleParagraphSelection(targetP.getId())
    })

    const openDetails = (): void => {
        const currentScenes = host.options.getScenes()
        const containingScenes = currentScenes.filter(s => s.hasParagraph(p.getId()))
        containingScenes.sort((a, b) => a.getArea() - b.getArea())
        host.options.onSelectParagraph(p, containingScenes[0])
        host.selection.selectedParagraphIds.clear()
        host.selection.selectedParagraphIds.add(p.getId())
        host.selection.updateSelectionVisuals()
        host.selection.updateSelectionToolbar()
    }
    nodeEl.addEventListener('node-open-details', openDetails)
    nodeEl.addEventListener('node-select', openDetails)

    nodeEl.addEventListener('contextmenu', (e: MouseEvent) => {
        const target = e.target as HTMLElement | null
        if (target?.closest('input, textarea, select')) return
        e.preventDefault()
        e.stopPropagation()
        if (!host.wasRmbPanMoved?.()) {
            host.options.onParagraphContextMenu?.(p, e.clientX, e.clientY)
        }
    })

    nodeEl.addEventListener('node-item-drop', (e: Event) => {
        const customEvent = e as CustomEvent<{
            paragraph: Paragraph
            entityType: 'tag' | 'character' | 'location'
            entityId: string
        }>
        const { paragraph: targetParagraph, entityType, entityId } = customEvent.detail
        host.handleItemDropOnParagraph(targetParagraph, entityType, entityId)
    })

    nodeEl.addEventListener('node-socket-pointerdown', (e: Event) => {
        const customEvent = e as CustomEvent<{
            paragraph: Paragraph
            socketElement: HTMLElement
            originalEvent: PointerEvent | MouseEvent
        }>
        const { paragraph: srcParagraph, socketElement, originalEvent } = customEvent.detail
        if (originalEvent && originalEvent.button !== 0) return
        host.startConnectionDrag(srcParagraph, socketElement, originalEvent)
    })

    nodeEl.addEventListener('node-add-paragraph', (e: Event) => {
        const customEvent = e as CustomEvent<{ sourceParagraph: Paragraph; title: string }>
        const { sourceParagraph, title } = customEvent.detail

        const newParagraph = host.options.onCreateParagraph(title, sourceParagraph)
        const parentPos = sourceParagraph.getPosition() || {
            x: GRAPH_THEME.layout.initialOffsetX,
            y: GRAPH_THEME.layout.initialOffsetY,
        }
        newParagraph.setPosition({
            x: parentPos.x + GRAPH_THEME.layout.newConnectedNodeOffsetX,
            y: parentPos.y + GRAPH_THEME.layout.newConnectedNodeOffsetY,
        })

        host.options.onCreateConnection?.(sourceParagraph, newParagraph, title)
        host.render(true)
        host.options.onSelectParagraph(newParagraph, parentScene)
        host.options.onToast(
            'success',
            host.options.t('toast.element_created', { name: title }),
            host.options.t('toast.element_created_title')
        )
    })
}

export function renderCustomGraphNodes(
    host: IDomOverlayHost,
    paragraphs: Paragraph[],
    scenes: Scene[]
): void {
    if (!host.nodesLayer) return
    host.nodesLayer.innerHTML = ''

    syncParagraphSceneAssignments(paragraphs, scenes)

    const activeScenes = scenes.filter(s => s.getPosition() !== null)
    activeScenes.sort((a, b) => b.getArea() - a.getArea())

    activeScenes.forEach((scene, index) => {
        const sPos = scene.getPosition() || { x: 0, y: 0 }
        const sceneNodeEl = document.createElement('scene-node') as SceneNode
        sceneNodeEl.scene = scene
        sceneNodeEl.themeColor = scene.getColor() || GRAPH_THEME.colors.defaultScene
        sceneNodeEl.setBounds(sPos.x, sPos.y, scene.getWidth(), scene.getHeight())
        sceneNodeEl.dataset.sceneId = scene.getId()
        sceneNodeEl.style.zIndex = String(2 + index)

        attachSceneNodeInteractions(host, scene, sceneNodeEl)
        host.nodesLayer.appendChild(sceneNodeEl)
    })

    paragraphs.forEach((p, index) => {
        let pos = p.getPosition()
        if (!pos) {
            pos = calculateDefaultNodePosition(index)
            p.setPosition(pos)
        }

        const containingScenes = scenes.filter(s => s.hasParagraph && s.hasParagraph(p.getId()))
        containingScenes.sort((a, b) => a.getArea() - b.getArea())
        const parentScene = containingScenes[0]
        const sceneColor = parentScene ? parentScene.getColor() : GRAPH_THEME.colors.defaultScene

        const nodeEl = document.createElement('paragraph-node') as ParagraphNode
        nodeEl.paragraph = p
        nodeEl.themeColor = sceneColor
        nodeEl.setPosition(pos.x, pos.y)
        nodeEl.dataset.nodeId = p.getId()

        if (host.selection.selectedParagraphIds.has(p.getId())) {
            nodeEl.classList.add('is-selected')
            nodeEl.querySelector('.paragraph-node')?.classList.add('is-selected')
        }

        attachParagraphNodeInteractions(host, p, pos, parentScene, nodeEl)
        host.nodesLayer.appendChild(nodeEl)
    })

    renderEdgeLabelMarkers(host.nodesLayer, host.getCy(), paragraphs, host.options)
}
