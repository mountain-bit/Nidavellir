import type { ICytoscapeInstance } from './CytoscapeProvider'

export interface IRmbPanHost {
    readonly canvasContainer: HTMLElement
    getCy: () => ICytoscapeInstance | null
    syncTransform: () => void
}

export class GraphRmbPanController {
    private host: IRmbPanHost
    private isRmbPanning = false
    private rmbPanMoved = false
    private rmbPanStartX = 0
    private rmbPanStartY = 0
    private rmbPanLastX = 0
    private rmbPanLastY = 0

    public readonly boundGraphPointerDown: (e: PointerEvent | MouseEvent) => void
    public readonly boundGraphPointerMove: (e: PointerEvent | MouseEvent) => void
    public readonly boundGraphPointerUp: (e: PointerEvent | MouseEvent) => void
    public readonly boundContextMenu: (e: MouseEvent) => void

    constructor(host: IRmbPanHost) {
        this.host = host
        this.boundGraphPointerDown = this.handleGraphPointerDown.bind(this)
        this.boundGraphPointerMove = this.handleGraphPointerMove.bind(this)
        this.boundGraphPointerUp = this.handleGraphPointerUp.bind(this)
        this.boundContextMenu = this.handleContextMenu.bind(this)
    }

    public isPanningWithRmb(): boolean {
        return this.isRmbPanning
    }

    public wasPanMoved(): boolean {
        return this.rmbPanMoved
    }

    public handleGraphPointerDown(e: PointerEvent | MouseEvent): void {
        if (e.button !== 2 || this.isRmbPanning) return

        const target = e.target as HTMLElement | null
        if (target?.closest('input, textarea, select')) return

        e.preventDefault()
        e.stopPropagation()

        this.isRmbPanning = true
        this.rmbPanMoved = false
        this.rmbPanStartX = e.clientX
        this.rmbPanStartY = e.clientY
        this.rmbPanLastX = e.clientX
        this.rmbPanLastY = e.clientY

        const wrapper = this.host.canvasContainer?.parentElement || this.host.canvasContainer
        wrapper?.classList.add('is-panning')

        window.addEventListener('pointermove', this.boundGraphPointerMove as EventListener)
        window.addEventListener('pointerup', this.boundGraphPointerUp as EventListener)
        window.addEventListener('pointercancel', this.boundGraphPointerUp as EventListener)
        window.addEventListener('mousemove', this.boundGraphPointerMove as EventListener)
        window.addEventListener('mouseup', this.boundGraphPointerUp as EventListener)
    }

    public handleGraphPointerMove(e: PointerEvent | MouseEvent): void {
        const cy = this.host.getCy()
        if (!this.isRmbPanning || !cy) return
        e.preventDefault()

        const dx = e.clientX - this.rmbPanLastX
        const dy = e.clientY - this.rmbPanLastY

        if (
            !this.rmbPanMoved &&
            Math.hypot(e.clientX - this.rmbPanStartX, e.clientY - this.rmbPanStartY) > 2
        ) {
            this.rmbPanMoved = true
        }

        if (dx !== 0 || dy !== 0) {
            this.rmbPanLastX = e.clientX
            this.rmbPanLastY = e.clientY

            if (typeof cy.panBy === 'function') {
                cy.panBy({ x: dx, y: dy })
            } else if (typeof cy.pan === 'function') {
                const curPan = cy.pan() || { x: 0, y: 0 }
                cy.pan({ x: curPan.x + dx, y: curPan.y + dy })
            }
            this.host.syncTransform()
        }
    }

    public handleGraphPointerUp(e: PointerEvent | MouseEvent): void {
        if (e.type === 'pointercancel' || e.button === 2) {
            if (!this.isRmbPanning) return
            this.stopPanningCleanup()
        }
    }

    public stopPanningCleanup(): void {
        this.isRmbPanning = false
        const wrapper = this.host.canvasContainer?.parentElement || this.host.canvasContainer
        wrapper?.classList.remove('is-panning')

        window.removeEventListener('pointermove', this.boundGraphPointerMove as EventListener)
        window.removeEventListener('pointerup', this.boundGraphPointerUp as EventListener)
        window.removeEventListener('pointercancel', this.boundGraphPointerUp as EventListener)
        window.removeEventListener('mousemove', this.boundGraphPointerMove as EventListener)
        window.removeEventListener('mouseup', this.boundGraphPointerUp as EventListener)
    }

    public handleContextMenu(e: MouseEvent): void {
        const target = e.target as HTMLElement | null
        if (
            target &&
            typeof target.closest === 'function' &&
            target.closest('input, textarea, select')
        ) {
            return
        }
        e.preventDefault()
        e.stopPropagation()
    }
}
