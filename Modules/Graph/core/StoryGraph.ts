import '../nodes/ParagraphNode'
import '../nodes/SceneNode'

import { Choice } from '../../../Model/Choice'
import type { ICombatOutcome } from '../../../Model/Combat'
import type { Paragraph } from '../../../Model/Paragraph'
import type { Scene } from '../../../Model/Scene'
import {
    type ConnectionLineStyle,
    getStoryGraphStylesheet,
    GRAPH_THEME,
} from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'
import {
    type ICytoscapeElementCollection,
    type ICytoscapeInstance,
    resolveCytoscapeFactory,
} from './CytoscapeProvider'
import { bindGraphDomListeners, unbindGraphDomListeners } from './GraphDomListeners'
import { type IDomOverlayHost, renderCustomGraphNodes } from './GraphDomOverlayController'
import {
    buildCytoscapeElements,
    startSocketConnectionDrag,
    updateCytoscapeEdgeGeometry,
} from './GraphEdgeController'
import { updateEdgeLabelMarkerPositions } from './GraphEdgeLabelController'
import {
    applyItemDropOnParagraph,
    applyItemDropOnScene,
    getNestedChildScenes,
    syncParagraphSceneAssignments,
    updateParagraphNodeColorsInDom,
    updateSceneNodeBadgesInDom,
    updateSceneZIndicesInDom,
} from './GraphSceneController'
import { GraphSelectionController } from './GraphSelectionController'
import { GraphViewportController } from './GraphViewportController'

export type { ICytoscapeElementCollection, ICytoscapeInstance }

export class StoryGraph {
    public readonly canvasContainer: HTMLElement
    public readonly nodesLayer: HTMLElement
    public readonly options: IStoryGraphOptions
    public readonly selection: GraphSelectionController
    private readonly viewport: GraphViewportController
    private cy: ICytoscapeInstance | null = null

    constructor(options: IStoryGraphOptions) {
        this.canvasContainer = options.canvasContainer
        this.nodesLayer = options.nodesLayer
        this.options = options

        this.selection = new GraphSelectionController({
            canvasContainer: this.canvasContainer,
            nodesLayer: this.nodesLayer,
            options: this.options,
            getCy: (): ICytoscapeInstance | null => this.cy,
            isPanningWithRmb: (): boolean => this.viewport.isPanningWithRmb(),
            syncParagraphSceneAssignments: (
                paras: Paragraph[],
                scenes: Scene[]
            ): { changed: boolean } => this.syncParagraphSceneAssignments(paras, scenes),
            render: (force?: boolean): void => this.render(force),
        })

        this.viewport = new GraphViewportController({
            canvasContainer: this.canvasContainer,
            nodesLayer: this.nodesLayer,
            options: this.options,
            getCy: (): ICytoscapeInstance | null => this.cy,
            render: (force?: boolean): void => this.render(force),
            isMarqueeActive: (): boolean => this.selection.isMarqueeActive,
            selectSingleParagraphOnFocus: (paragraphId: string): void => {
                this.selection.selectedParagraphIds.clear()
                this.selection.selectedParagraphIds.add(paragraphId)
                this.selection.updateSelectionToolbar()
            },
        })

        bindGraphDomListeners({
            canvasContainer: this.canvasContainer,
            nodesLayer: this.nodesLayer,
            viewport: this.viewport,
            selection: this.selection,
        })
    }

    public getCyInstance(): ICytoscapeInstance | null {
        return this.cy
    }

    public setLineStyle(lineStyle: ConnectionLineStyle): void {
        this.options.lineStyle = lineStyle
        if (this.cy) {
            this.cy.style(getStoryGraphStylesheet(lineStyle, this.options.customStyles))
        }
    }

    public syncTransform(): void {
        this.viewport.syncTransform()
    }

    public render(forceRebuild = false): void {
        if (!this.canvasContainer || !this.nodesLayer) return
        const cytoscapeFactory = resolveCytoscapeFactory()
        if (!cytoscapeFactory) return

        const paragraphs = this.options.getParagraphs()
        const scenes = this.options.getScenes()
        const elements = buildCytoscapeElements(paragraphs)
        const lineStyle = this.options.lineStyle || 'curved'

        if (this.cy && !forceRebuild) {
            this.cy.resize()
            this.syncTransform()
            this.renderCustomNodes(paragraphs, scenes)
            return
        }

        let previousPan: { x: number; y: number } | null = null
        let previousZoom: number | null = null

        if (this.cy) {
            try {
                const currentPan = this.cy.pan?.()
                if (
                    currentPan &&
                    typeof currentPan.x === 'number' &&
                    typeof currentPan.y === 'number'
                ) {
                    previousPan = { x: currentPan.x, y: currentPan.y }
                }
                const currentZoom = this.cy.zoom?.()
                if (typeof currentZoom === 'number' && !Number.isNaN(currentZoom)) {
                    previousZoom = currentZoom
                }
            } catch {
                // Ignore invalid state during teardown
            }
            this.cy.destroy()
            this.cy = null
        }

        const cyOptions: Record<string, unknown> = {
            container: this.canvasContainer,
            elements,
            style: getStoryGraphStylesheet(lineStyle, this.options.customStyles),
            layout: { name: 'preset' },
            minZoom: GRAPH_THEME.zoom.min,
            maxZoom: GRAPH_THEME.zoom.max,
            wheelSensitivity: this.options.wheelSensitivity ?? GRAPH_THEME.zoom.wheelSensitivity,
            userPanningEnabled: false,
            boxSelectionEnabled: false,
        }

        if (previousPan) cyOptions.pan = previousPan
        if (typeof previousZoom === 'number') cyOptions.zoom = previousZoom

        this.cy = cytoscapeFactory(cyOptions)
        if (typeof window !== 'undefined') {
            window.cyInstance = this.cy
        }

        if (this.cy) {
            if (previousPan && typeof this.cy.pan === 'function') {
                this.cy.pan(previousPan)
            }
            if (typeof previousZoom === 'number' && typeof this.cy.zoom === 'function') {
                this.cy.zoom(previousZoom)
            }
            this.cy.on('pan zoom', this.viewport.boundSyncTransform)

            this.cy.on('tap', 'edge', (evt: { target: { data: (key?: string) => unknown } }) => {
                const choiceObj = evt.target.data('choiceObj') as Choice | undefined
                const sourceId = evt.target.data('source') as string
                const targetId = evt.target.data('target') as string
                if (!this.options.onSelectChoice) return

                const sourceP = paragraphs.find(p => p.getId() === sourceId)
                const targetP = paragraphs.find(p => p.getId() === targetId)
                if (choiceObj) {
                    this.options.onSelectChoice(choiceObj, sourceP, targetP)
                } else {
                    const outcomeObj = evt.target.data('outcomeObj') as ICombatOutcome | undefined
                    if (outcomeObj) {
                        const fallbackChoice = new Choice(
                            outcomeObj.id,
                            outcomeObj.name,
                            sourceId,
                            targetId,
                            null,
                            undefined,
                            [],
                            [],
                            null,
                            true
                        )
                        this.options.onSelectChoice(fallbackChoice, sourceP, targetP)
                    }
                }
            })
        }

        this.renderCustomNodes(paragraphs, scenes)
        this.syncTransform()
        this.updateSelectionVisuals()
        this.updateSelectionToolbar()
    }

    public renderCustomNodes(paragraphs: Paragraph[], scenes: Scene[]): void {
        const host: IDomOverlayHost = {
            canvasContainer: this.canvasContainer,
            nodesLayer: this.nodesLayer,
            options: this.options,
            selection: this.selection,
            getCy: (): ICytoscapeInstance | null => this.cy,
            wasRmbPanMoved: (): boolean => this.viewport.wasRmbPanMoved(),
            render: (force?: boolean): void => this.render(force),
            updateEdgeGeometry: (paras?: Paragraph[]): void => this.updateEdgeGeometry(paras),
            startConnectionDrag: (
                src: Paragraph,
                sock: HTMLElement,
                ev: PointerEvent | MouseEvent
            ): void =>
                startSocketConnectionDrag(
                    this.canvasContainer,
                    this.cy,
                    this.options,
                    src,
                    sock,
                    ev,
                    () => this.render(true)
                ),
            handleItemDropOnParagraph: (p: Paragraph, t: string, id: string): void =>
                this.handleItemDropOnParagraph(p, t, id),
            handleItemDropOnScene: (s: Scene, t: string, id: string): void =>
                this.handleItemDropOnScene(s, t, id),
        }
        renderCustomGraphNodes(host, paragraphs, scenes)
    }

    public getNestedChildScenes(parentScene: Scene, allScenes: Scene[]): Scene[] {
        return getNestedChildScenes(parentScene, allScenes)
    }

    public syncParagraphSceneAssignments(
        paragraphs: Paragraph[],
        scenes: Scene[]
    ): { changed: boolean } {
        return syncParagraphSceneAssignments(paragraphs, scenes)
    }

    public updateParagraphNodeColors(paragraphs: Paragraph[], scenes: Scene[]): void {
        updateParagraphNodeColorsInDom(this.nodesLayer, paragraphs, scenes)
    }

    public updateSceneNodeBadges(scenes: Scene[]): void {
        updateSceneNodeBadgesInDom(this.nodesLayer, scenes)
    }

    public updateSceneZIndices(scenes: Scene[]): void {
        updateSceneZIndicesInDom(this.nodesLayer, scenes)
    }

    public addSceneToGraph(
        scene: Scene,
        position: { x: number; y: number },
        width: number = GRAPH_THEME.dimensions.sceneDefaultWidth,
        height: number = GRAPH_THEME.dimensions.sceneDefaultHeight
    ): void {
        scene.setPosition(position)
        scene.setWidth(width)
        scene.setHeight(height)
        this.syncParagraphSceneAssignments(this.options.getParagraphs(), this.options.getScenes())
        this.render(true)
    }

    public updateEdgeGeometry(paragraphs?: Paragraph[]): void {
        const paras = paragraphs || this.options.getParagraphs()
        updateCytoscapeEdgeGeometry(this.cy, paras)
        updateEdgeLabelMarkerPositions(this.cy, this.nodesLayer, paras)
    }

    public focusOnElement(elementId: string, animate: boolean = true): void {
        this.viewport.focusOnElement(elementId, animate)
    }

    public getZoom(): number {
        return this.viewport.getZoom()
    }

    public getZoomPercentage(): number {
        return this.viewport.getZoomPercentage()
    }

    public setWheelSensitivity(sensitivity: number): void {
        this.viewport.setWheelSensitivity(sensitivity)
    }

    public getWheelSensitivity(): number {
        return this.viewport.getWheelSensitivity()
    }

    public getCtrlWheelMultiplier(): number {
        return this.viewport.getCtrlWheelMultiplier()
    }

    public setCtrlWheelMultiplier(multiplier: number): void {
        this.viewport.setCtrlWheelMultiplier(multiplier)
    }

    public zoomTo(targetZoom: number, animate: boolean = true): void {
        this.viewport.zoomTo(targetZoom, animate)
    }

    public zoomIn(stepMultiplier: number = 1.25): void {
        this.viewport.zoomIn(stepMultiplier)
    }

    public zoomOut(stepMultiplier: number = 1.25): void {
        this.viewport.zoomOut(stepMultiplier)
    }

    public resetZoom(): void {
        this.viewport.resetZoom()
    }

    public fit(padding: number = 40): void {
        this.viewport.fit(padding)
    }

    public center(animate: boolean = true): void {
        this.viewport.center(animate)
    }

    public resize(): void {
        this.viewport.resize()
    }

    public handleCanvasContainerWheel(e: WheelEvent): void {
        this.viewport.handleCanvasContainerWheel(e)
    }

    public handleNodesLayerWheel(e: WheelEvent): void {
        this.viewport.handleNodesLayerWheel(e)
    }

    public isPanningWithRmb(): boolean {
        return this.viewport.isPanningWithRmb()
    }

    public handleGraphPointerDown(e: PointerEvent | MouseEvent): void {
        this.viewport.handleGraphPointerDown(e)
    }

    public handleGraphPointerMove(e: PointerEvent | MouseEvent): void {
        this.viewport.handleGraphPointerMove(e)
    }

    public handleGraphPointerUp(e: PointerEvent | MouseEvent): void {
        this.viewport.handleGraphPointerUp(e)
    }

    public handleContextMenu(e: MouseEvent): void {
        this.viewport.handleContextMenu(e)
    }

    public getSelectedParagraphIds(): string[] {
        return this.selection.getSelectedParagraphIds()
    }

    public setSelectedParagraphIds(ids: string[]): void {
        this.selection.setSelectedParagraphIds(ids)
    }

    public selectAllParagraphs(): void {
        this.selection.selectAllParagraphs()
    }

    public clearSelection(): void {
        this.selection.clearSelection()
    }

    public toggleParagraphSelection(id: string): void {
        this.selection.toggleParagraphSelection(id)
    }

    public updateSelectionVisuals(): void {
        this.selection.updateSelectionVisuals()
    }

    public updateSelectionToolbar(): void {
        this.selection.updateSelectionToolbar()
    }

    public createSceneFromSelection(sceneName?: string): Scene | null {
        return this.selection.createSceneFromSelection(sceneName)
    }

    public handleCanvasPointerDown(e: PointerEvent | MouseEvent): void {
        this.selection.handleCanvasPointerDown(e)
    }

    public handleWindowPointerMove(e: PointerEvent | MouseEvent): void {
        this.selection.handleWindowPointerMove(e)
    }

    public handleWindowPointerUp(e: PointerEvent | MouseEvent): void {
        this.selection.handleWindowPointerUp(e)
    }

    public handleWindowKeyDown(e: KeyboardEvent): void {
        this.selection.handleWindowKeyDown(e)
    }

    public handleItemDropOnParagraph(
        targetParagraph: Paragraph,
        entityType: 'tag' | 'character' | 'location' | string,
        entityId: string
    ): void {
        applyItemDropOnParagraph(
            this.nodesLayer,
            this.options,
            targetParagraph,
            entityType,
            entityId
        )
    }

    public handleItemDropOnScene(
        targetScene: Scene,
        entityType: 'tag' | 'character' | 'location' | string,
        entityId: string
    ): void {
        applyItemDropOnScene(this.nodesLayer, this.options, targetScene, entityType, entityId)
    }

    public destroy(): void {
        unbindGraphDomListeners({
            canvasContainer: this.canvasContainer,
            nodesLayer: this.nodesLayer,
            viewport: this.viewport,
            selection: this.selection,
        })

        this.selection.selectedParagraphIds.clear()
        document.getElementById('graph-selection-marquee')?.remove()
        document.getElementById('graph-selection-toolbar')?.remove()
        if (this.cy) {
            this.cy.removeListener('pan zoom', this.viewport.boundSyncTransform)
            this.cy.destroy()
            this.cy = null
            if (typeof window !== 'undefined') {
                window.cyInstance = null
            }
        }
        if (this.nodesLayer) {
            this.nodesLayer.innerHTML = ''
        }
        document.getElementById('story-graph-drag-svg')?.remove()
    }
}
