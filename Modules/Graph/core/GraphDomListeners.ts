import type { GraphSelectionController } from './GraphSelectionController'
import type { GraphViewportController } from './GraphViewportController'

export interface IGraphDomListenerTargets {
    readonly canvasContainer: HTMLElement
    readonly nodesLayer: HTMLElement
    readonly viewport: GraphViewportController
    readonly selection: GraphSelectionController
}

export function bindGraphDomListeners(targets: IGraphDomListenerTargets): void {
    const { canvasContainer, nodesLayer, viewport, selection } = targets

    if (nodesLayer) {
        nodesLayer.addEventListener('wheel', viewport.boundNodesLayerWheel, {
            passive: false,
        })
        nodesLayer.addEventListener('pointerdown', viewport.boundGraphPointerDown as EventListener)
        nodesLayer.addEventListener('mousedown', viewport.boundGraphPointerDown as EventListener)
        nodesLayer.addEventListener(
            'pointerdown',
            selection.boundCanvasPointerDown as EventListener
        )
        nodesLayer.addEventListener('mousedown', selection.boundCanvasPointerDown as EventListener)
        nodesLayer.addEventListener('contextmenu', viewport.boundContextMenu)
    }

    if (canvasContainer) {
        canvasContainer.addEventListener('wheel', viewport.boundCanvasContainerWheel, {
            capture: true,
            passive: false,
        })
        canvasContainer.addEventListener(
            'pointerdown',
            viewport.boundGraphPointerDown as EventListener
        )
        canvasContainer.addEventListener(
            'mousedown',
            viewport.boundGraphPointerDown as EventListener
        )
        canvasContainer.addEventListener(
            'pointerdown',
            selection.boundCanvasPointerDown as EventListener
        )
        canvasContainer.addEventListener(
            'mousedown',
            selection.boundCanvasPointerDown as EventListener
        )
        canvasContainer.addEventListener('contextmenu', viewport.boundContextMenu)

        const wrapper = canvasContainer.parentElement
        if (wrapper && wrapper !== document.body) {
            wrapper.addEventListener('contextmenu', viewport.boundContextMenu)
        }
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('keydown', selection.boundWindowKeyDown)
    }
}

export function unbindGraphDomListeners(targets: IGraphDomListenerTargets): void {
    const { canvasContainer, nodesLayer, viewport, selection } = targets

    if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', selection.boundWindowKeyDown)
    }
    selection.removeWindowPointerListeners()
    viewport.stopPanningCleanup()

    if (nodesLayer) {
        nodesLayer.removeEventListener('wheel', viewport.boundNodesLayerWheel)
        nodesLayer.removeEventListener(
            'pointerdown',
            viewport.boundGraphPointerDown as EventListener
        )
        nodesLayer.removeEventListener('mousedown', viewport.boundGraphPointerDown as EventListener)
        nodesLayer.removeEventListener(
            'pointerdown',
            selection.boundCanvasPointerDown as EventListener
        )
        nodesLayer.removeEventListener(
            'mousedown',
            selection.boundCanvasPointerDown as EventListener
        )
        nodesLayer.removeEventListener('contextmenu', viewport.boundContextMenu)
    }

    if (canvasContainer) {
        canvasContainer.removeEventListener('wheel', viewport.boundCanvasContainerWheel, {
            capture: true,
        })
        canvasContainer.removeEventListener(
            'pointerdown',
            viewport.boundGraphPointerDown as EventListener
        )
        canvasContainer.removeEventListener(
            'mousedown',
            viewport.boundGraphPointerDown as EventListener
        )
        canvasContainer.removeEventListener(
            'pointerdown',
            selection.boundCanvasPointerDown as EventListener
        )
        canvasContainer.removeEventListener(
            'mousedown',
            selection.boundCanvasPointerDown as EventListener
        )
        canvasContainer.removeEventListener('contextmenu', viewport.boundContextMenu)

        const wrapper = canvasContainer.parentElement
        if (wrapper && wrapper !== document.body) {
            wrapper.removeEventListener('contextmenu', viewport.boundContextMenu)
        }
    }
}
