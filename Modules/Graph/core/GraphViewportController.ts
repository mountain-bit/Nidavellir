import { GRAPH_THEME } from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'
import type { ICytoscapeInstance } from './CytoscapeProvider'
import { GraphRmbPanController } from './GraphRmbPanController'

export interface IViewportHost {
    readonly canvasContainer: HTMLElement
    readonly nodesLayer: HTMLElement
    readonly options: IStoryGraphOptions
    getCy: () => ICytoscapeInstance | null
    render: (forceRebuild?: boolean) => void
    isMarqueeActive: () => boolean
    selectSingleParagraphOnFocus: (paragraphId: string) => void
}

export class GraphViewportController {
    private host: IViewportHost
    private rmbPan: GraphRmbPanController

    public readonly boundSyncTransform: () => void
    public readonly boundNodesLayerWheel: (e: WheelEvent) => void
    public readonly boundCanvasContainerWheel: (e: WheelEvent) => void
    public readonly boundGraphPointerDown: (e: PointerEvent | MouseEvent) => void
    public readonly boundGraphPointerMove: (e: PointerEvent | MouseEvent) => void
    public readonly boundGraphPointerUp: (e: PointerEvent | MouseEvent) => void
    public readonly boundContextMenu: (e: MouseEvent) => void

    constructor(host: IViewportHost) {
        this.host = host
        this.rmbPan = new GraphRmbPanController({
            canvasContainer: host.canvasContainer,
            getCy: (): ICytoscapeInstance | null => host.getCy(),
            syncTransform: (): void => this.syncTransform(),
        })
        this.boundSyncTransform = this.syncTransform.bind(this)
        this.boundNodesLayerWheel = this.handleNodesLayerWheel.bind(this)
        this.boundCanvasContainerWheel = this.handleCanvasContainerWheel.bind(this)
        this.boundGraphPointerDown = this.rmbPan.boundGraphPointerDown
        this.boundGraphPointerMove = this.rmbPan.boundGraphPointerMove
        this.boundGraphPointerUp = this.rmbPan.boundGraphPointerUp
        this.boundContextMenu = this.rmbPan.boundContextMenu
    }

    public syncTransform(): void {
        const cy = this.host.getCy()
        const nodesLayer = this.host.nodesLayer
        if (!cy || !nodesLayer) return

        const pan = cy.pan()
        const zoom = cy.zoom()
        nodesLayer.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
        const tooltipScale = Math.min(2.2, Math.max(0.65, 1 / (zoom || 1)))
        nodesLayer.style.setProperty('--graph-tooltip-scale', String(tooltipScale))

        const gridPattern = document.getElementById('graph-dashed-grid-pattern')
        if (gridPattern) {
            const baseSize = GRAPH_THEME.dimensions.gridBaseSize
            const scaledSize = baseSize * zoom
            const offsetX = ((pan.x % scaledSize) + scaledSize) % scaledSize
            const offsetY = ((pan.y % scaledSize) + scaledSize) % scaledSize

            gridPattern.setAttribute('x', String(offsetX))
            gridPattern.setAttribute('y', String(offsetY))
            gridPattern.setAttribute('width', String(scaledSize))
            gridPattern.setAttribute('height', String(scaledSize))

            const path = gridPattern.querySelector('path')
            if (path) {
                path.setAttribute('d', `M ${scaledSize} 0 L 0 0 0 ${scaledSize}`)
            }
        }

        if (this.host.options.onZoomChange) {
            this.host.options.onZoomChange(zoom)
        }
    }

    public getZoom(): number {
        const cy = this.host.getCy()
        if (!cy || typeof cy.zoom !== 'function') return 1
        return cy.zoom() || 1
    }

    public getZoomPercentage(): number {
        return Math.round(this.getZoom() * 100)
    }

    public setWheelSensitivity(sensitivity: number): void {
        this.host.options.wheelSensitivity = sensitivity
        const cy = this.host.getCy()
        if (cy?._private) {
            if (cy._private.options) {
                cy._private.options.wheelSensitivity = sensitivity
            }
            if (cy._private.renderer) {
                cy._private.renderer.wheelSensitivity = sensitivity
            }
        }
    }

    public getWheelSensitivity(): number {
        return this.host.options.wheelSensitivity ?? GRAPH_THEME.zoom.wheelSensitivity
    }

    public getCtrlWheelMultiplier(): number {
        return this.host.options.ctrlWheelMultiplier ?? GRAPH_THEME.zoom.ctrlWheelMultiplier ?? 2.5
    }

    public setCtrlWheelMultiplier(multiplier: number): void {
        this.host.options.ctrlWheelMultiplier = Math.max(1.0, multiplier)
    }

    public zoomTo(targetZoom: number, animate: boolean = true): void {
        const cy = this.host.getCy()
        if (!cy) return
        const clampedZoom = Math.max(
            GRAPH_THEME.zoom.min,
            Math.min(GRAPH_THEME.zoom.max, targetZoom)
        )
        const containerRect = this.host.canvasContainer?.getBoundingClientRect()
        const width = containerRect?.width || this.host.canvasContainer?.clientWidth || 800
        const height = containerRect?.height || this.host.canvasContainer?.clientHeight || 600
        const renderedPosition = { x: width / 2, y: height / 2 }

        if (animate && typeof cy.animate === 'function') {
            cy.animate(
                { zoom: { level: clampedZoom, renderedPosition } },
                {
                    duration: 180,
                    easing: 'ease-out-cubic',
                    complete: () => this.syncTransform(),
                }
            )
        } else {
            try {
                cy.zoom({ level: clampedZoom, renderedPosition })
            } catch {
                if (typeof cy.zoom === 'function') {
                    cy.zoom(clampedZoom)
                }
            }
            this.syncTransform()
        }
    }

    public zoomIn(stepMultiplier: number = 1.25): void {
        this.zoomTo(this.getZoom() * stepMultiplier)
    }

    public zoomOut(stepMultiplier: number = 1.25): void {
        this.zoomTo(this.getZoom() / stepMultiplier)
    }

    public resetZoom(): void {
        this.zoomTo(1.0)
    }

    public fit(padding: number = 40): void {
        const cy = this.host.getCy()
        if (cy && typeof cy.fit === 'function') {
            cy.fit(undefined, padding)
            this.syncTransform()
        }
    }

    public center(animate: boolean = true): void {
        if (!this.host.getCy()) {
            this.host.render(false)
        }
        const cy = this.host.getCy()
        if (!cy) return

        cy.resize()
        const nodes =
            typeof cy.nodes === 'function' && (cy.nodes().length ?? 0) > 0
                ? cy.nodes()
                : typeof cy.elements === 'function'
                  ? cy.elements()
                  : null

        const hasNodes = Boolean(
            nodes &&
            (typeof nodes.nonempty === 'function'
                ? nodes.nonempty()
                : nodes.length === undefined || (nodes.length ?? 0) > 0)
        )

        if (hasNodes && nodes) {
            if (animate && typeof cy.animate === 'function') {
                cy.animate(
                    { center: { eles: nodes } },
                    {
                        duration: 350,
                        easing: 'ease-out-cubic',
                        complete: () => this.syncTransform(),
                    }
                )
            } else if (typeof cy.center === 'function') {
                cy.center(nodes)
                this.syncTransform()
            }
        } else if (typeof cy.center === 'function') {
            cy.center()
            this.syncTransform()
        }
    }

    public resize(): void {
        const cy = this.host.getCy()
        if (cy) {
            cy.resize()
            this.syncTransform()
        }
    }

    private panToPoint(targetPan: { x: number; y: number }, animate: boolean): void {
        const cy = this.host.getCy()
        if (!cy) return
        if (animate && typeof cy.animate === 'function') {
            cy.animate(
                { pan: targetPan },
                {
                    duration: 350,
                    easing: 'ease-out-cubic',
                    complete: () => this.syncTransform(),
                }
            )
        } else if (typeof cy.pan === 'function') {
            cy.pan(targetPan)
            this.syncTransform()
        }
    }

    public focusOnElement(elementId: string, animate: boolean = true): void {
        if (!elementId) return
        if (!this.host.getCy()) {
            this.host.render(false)
        }
        const cy = this.host.getCy()
        if (!cy) return

        cy.resize()
        cy.stop?.()

        const cyEle = cy.getElementById(elementId)
        const isCyEleFound = Boolean(
            cyEle &&
            (typeof cyEle.nonempty === 'function'
                ? cyEle.nonempty()
                : typeof cyEle.empty === 'function'
                  ? !cyEle.empty()
                  : cyEle.length === undefined || cyEle.length > 0)
        )

        const containerRect = this.host.canvasContainer?.getBoundingClientRect()
        const width = containerRect?.width || this.host.canvasContainer?.clientWidth || 800
        const height = containerRect?.height || this.host.canvasContainer?.clientHeight || 600
        const zoom = (typeof cy.zoom === 'function' ? cy.zoom() : 1) || 1

        if (isCyEleFound && cyEle) {
            if (animate && typeof cy.animate === 'function') {
                cy.animate(
                    { center: { eles: cyEle } },
                    {
                        duration: 350,
                        easing: 'ease-out-cubic',
                        complete: () => this.syncTransform(),
                    }
                )
            } else if (typeof cy.center === 'function') {
                cy.center(cyEle)
                this.syncTransform()
            }
        } else {
            const paragraphs = this.host.options.getParagraphs()
            const p = paragraphs.find(x => x.getId() === elementId)
            if (p) {
                const pos = p.getPosition() || { x: 0, y: 0 }
                this.panToPoint(
                    {
                        x: Math.round(width / 2 - pos.x * zoom),
                        y: Math.round(height / 2 - pos.y * zoom),
                    },
                    animate
                )
            } else {
                let choiceFound = false
                for (const srcP of paragraphs) {
                    if (srcP.hasChoice && srcP.hasChoice(elementId)) {
                        choiceFound = true
                        const cySrcEle = cy.getElementById(srcP.getId())
                        if (cySrcEle) {
                            if (animate && typeof cy.animate === 'function') {
                                cy.animate(
                                    { center: { eles: cySrcEle } },
                                    {
                                        duration: 350,
                                        easing: 'ease-out-cubic',
                                        complete: () => this.syncTransform(),
                                    }
                                )
                            } else {
                                cy.center?.(cySrcEle)
                                this.syncTransform()
                            }
                        }
                        break
                    }
                }

                if (!choiceFound) {
                    const scenes = this.host.options.getScenes()
                    const s = scenes.find(x => x.getId() === elementId)
                    if (s) {
                        let sPos = s.getPosition()
                        if (!sPos) {
                            const activeCount = scenes.filter(x => x.getPosition() !== null).length
                            sPos = {
                                x: 50 + (activeCount % 5) * 60,
                                y: 50 + Math.floor(activeCount / 5) * 60,
                            }
                            s.setPosition(sPos)
                            this.host.render(true)
                        }
                        const centerX = sPos.x + s.getWidth() / 2
                        const centerY = sPos.y + s.getHeight() / 2
                        this.panToPoint(
                            {
                                x: Math.round(width / 2 - centerX * zoom),
                                y: Math.round(height / 2 - centerY * zoom),
                            },
                            animate
                        )
                    }
                }
            }
        }

        if (this.host.nodesLayer) {
            this.host.nodesLayer.querySelectorAll('.paragraph-node').forEach(nodeEl => {
                const parent = nodeEl.closest('paragraph-node') as HTMLElement | null
                const isSelected = Boolean(parent && parent.dataset.nodeId === elementId)
                nodeEl.classList.toggle('is-selected', isSelected)
            })
            this.host.nodesLayer.querySelectorAll('.scene-node').forEach(sceneEl => {
                const isSelected = (sceneEl as HTMLElement).dataset.sceneId === elementId
                sceneEl.classList.toggle('is-selected', isSelected)
            })
        }

        const paragraphs = this.host.options.getParagraphs()
        if (paragraphs.some(p => p.getId() === elementId)) {
            this.host.selectSingleParagraphOnFocus(elementId)
        }

        this.syncTransform()
    }

    private applyWheelZoom(e: WheelEvent): void {
        const cy = this.host.getCy()
        const canvasContainer = this.host.canvasContainer
        if (!cy || !canvasContainer) return
        if (this.rmbPan.isPanningWithRmb() || this.host.isMarqueeActive()) {
            e.preventDefault()
            return
        }

        e.preventDefault()

        const baseSensitivity = this.getWheelSensitivity()
        const isCtrl = e.ctrlKey || e.metaKey
        const multiplier = isCtrl ? this.getCtrlWheelMultiplier() : 1.0
        const sensitivity = baseSensitivity * multiplier

        if (cy._private?.renderer) {
            cy._private.renderer.wheelSensitivity = sensitivity
        }

        const initialZoom = typeof cy.zoom === 'function' ? cy.zoom() : 1
        const containerRect =
            typeof canvasContainer.getBoundingClientRect === 'function'
                ? canvasContainer.getBoundingClientRect()
                : null
        const renderedPosition = {
            x: containerRect ? e.clientX - containerRect.left : e.clientX,
            y: containerRect ? e.clientY - containerRect.top : e.clientY,
        }

        let diff = (e.deltaY / -250) * sensitivity
        if (e.deltaMode === 1) {
            diff *= 33
        }

        const newZoom = Math.max(
            GRAPH_THEME.zoom.min,
            Math.min(GRAPH_THEME.zoom.max, initialZoom * Math.pow(10, diff))
        )

        const prevZoom = typeof cy.zoom === 'function' ? cy.zoom() : 1
        try {
            cy.zoom({ level: newZoom, renderedPosition })
        } catch {
            if (typeof cy.zoom === 'function') {
                cy.zoom(newZoom)
            }
        }
        if (typeof cy.zoom === 'function' && cy.zoom() === prevZoom && newZoom !== prevZoom) {
            cy.zoom(newZoom)
        }
        this.syncTransform()
    }

    public handleCanvasContainerWheel(e: WheelEvent): void {
        this.applyWheelZoom(e)
    }

    public handleNodesLayerWheel(e: WheelEvent): void {
        e.stopPropagation()
        this.applyWheelZoom(e)
    }

    public isPanningWithRmb(): boolean {
        return this.rmbPan.isPanningWithRmb()
    }

    public wasRmbPanMoved(): boolean {
        return this.rmbPan.wasPanMoved()
    }

    public handleGraphPointerDown(e: PointerEvent | MouseEvent): void {
        this.rmbPan.handleGraphPointerDown(e)
    }

    public handleGraphPointerMove(e: PointerEvent | MouseEvent): void {
        this.rmbPan.handleGraphPointerMove(e)
    }

    public handleGraphPointerUp(e: PointerEvent | MouseEvent): void {
        this.rmbPan.handleGraphPointerUp(e)
    }

    public stopPanningCleanup(): void {
        this.rmbPan.stopPanningCleanup()
    }

    public handleContextMenu(e: MouseEvent): void {
        this.rmbPan.handleContextMenu(e)
    }
}
