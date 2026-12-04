import type { Paragraph } from '../../../Model/Paragraph'
import { Scene } from '../../../Model/Scene'
import type { ParagraphNode } from '../nodes/ParagraphNode'
import { GRAPH_THEME } from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'
import type { ICytoscapeInstance } from './CytoscapeProvider'

export interface ISelectionHost {
    readonly canvasContainer: HTMLElement
    readonly nodesLayer: HTMLElement
    readonly options: IStoryGraphOptions
    getCy: () => ICytoscapeInstance | null
    isPanningWithRmb: () => boolean
    syncParagraphSceneAssignments: (
        paragraphs: Paragraph[],
        scenes: Scene[]
    ) => { changed: boolean }
    render: (forceRebuild?: boolean) => void
}

export class GraphSelectionController {
    private host: ISelectionHost
    public selectedParagraphIds: Set<string> = new Set()
    public isMarqueeCandidate = false
    public isMarqueeActive = false
    private marqueeStartX = 0
    private marqueeStartY = 0
    private marqueeShiftMode = false

    public readonly boundCanvasPointerDown: (e: PointerEvent | MouseEvent) => void
    public readonly boundWindowPointerMove: (e: PointerEvent | MouseEvent) => void
    public readonly boundWindowPointerUp: (e: PointerEvent | MouseEvent) => void
    public readonly boundWindowKeyDown: (e: KeyboardEvent) => void

    constructor(host: ISelectionHost) {
        this.host = host
        this.boundCanvasPointerDown = this.handleCanvasPointerDown.bind(this)
        this.boundWindowPointerMove = this.handleWindowPointerMove.bind(this)
        this.boundWindowPointerUp = this.handleWindowPointerUp.bind(this)
        this.boundWindowKeyDown = this.handleWindowKeyDown.bind(this)
    }

    public cancelMarquee(): void {
        this.isMarqueeCandidate = false
        this.isMarqueeActive = false
        const wrapper = this.host.canvasContainer?.parentElement || this.host.canvasContainer
        const marquee = wrapper?.querySelector('#graph-selection-marquee') as HTMLElement | null
        if (marquee) {
            marquee.classList.add('hidden')
            marquee.style.display = 'none'
        }
    }

    public getSelectedParagraphIds(): string[] {
        return Array.from(this.selectedParagraphIds)
    }

    public setSelectedParagraphIds(ids: string[]): void {
        this.selectedParagraphIds = new Set(ids)
        this.updateSelectionVisuals()
        this.updateSelectionToolbar()
    }

    public selectAllParagraphs(): void {
        const paragraphs = this.host.options.getParagraphs()
        this.selectedParagraphIds.clear()
        paragraphs.forEach(p => {
            if (p && p.getId()) {
                this.selectedParagraphIds.add(p.getId())
            }
        })
        this.updateSelectionVisuals()
        this.updateSelectionToolbar()
    }

    public clearSelection(): void {
        this.selectedParagraphIds.clear()
        this.updateSelectionVisuals()
        this.updateSelectionToolbar()
    }

    public toggleParagraphSelection(id: string): void {
        if (this.selectedParagraphIds.has(id)) {
            this.selectedParagraphIds.delete(id)
        } else {
            this.selectedParagraphIds.add(id)
        }
        this.updateSelectionVisuals()
        this.updateSelectionToolbar()
    }

    public updateSelectionVisuals(): void {
        const nodesLayer = this.host.nodesLayer
        if (!nodesLayer) return
        nodesLayer.querySelectorAll('paragraph-node').forEach(el => {
            const nodeEl = el as ParagraphNode
            const pId = nodeEl.dataset.nodeId
            const isSelected = Boolean(pId && this.selectedParagraphIds.has(pId))
            const innerNode = nodeEl.querySelector('.paragraph-node')
            if (innerNode) {
                innerNode.classList.toggle('is-selected', isSelected)
            }
            nodeEl.classList.toggle('is-selected', isSelected)
        })
        if (this.host.options.onSelectionChange) {
            this.host.options.onSelectionChange(Array.from(this.selectedParagraphIds))
        }
    }

    private getOrCreateMarqueeElement(): HTMLElement {
        const wrapper = this.host.canvasContainer?.parentElement || this.host.canvasContainer
        let marquee = wrapper
            ? (wrapper.querySelector('#graph-selection-marquee') as HTMLElement | null)
            : null
        if (!marquee) {
            marquee = document.createElement('div')
            marquee.id = 'graph-selection-marquee'
            marquee.className =
                'hidden pointer-events-none absolute z-20 border border-dashed border-blue-400 bg-blue-500/15 rounded'
            wrapper?.appendChild(marquee)
        }
        return marquee
    }

    private getOrCreateSelectionToolbar(): HTMLElement | null {
        const wrapper = this.host.canvasContainer?.parentElement || this.host.canvasContainer
        if (!wrapper) return null
        let toolbar = wrapper.querySelector('#graph-selection-toolbar') as HTMLElement | null
        if (!toolbar) {
            toolbar = document.createElement('div')
            toolbar.id = 'graph-selection-toolbar'
            toolbar.className =
                'hidden absolute top-4 left-1/2 -translate-x-1/2 z-30 items-center bg-[#202023]/95 backdrop-blur-md border border-blue-500/40 rounded-lg shadow-2xl p-1.5 px-3 gap-2.5 select-none'
            toolbar.setAttribute('role', 'toolbar')
            toolbar.setAttribute('aria-label', 'Pasek akcji zaznaczonych paragrafów')
            toolbar.innerHTML = `
                <div class="flex items-center gap-1.5 text-xs font-medium text-zinc-300 pr-2 border-r border-zinc-700">
                    <app-icon name="paragraph" class="w-3.5 h-3.5 text-blue-400"></app-icon>
                    <span id="graph-selection-count-text">Zaznaczono: 0</span>
                </div>
                <button
                    id="btn-selection-create-scene"
                    type="button"
                    class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 transition-all cursor-pointer shadow-sm"
                    title="${this.host.options.t('graph.selection.create_scene_title') || 'Utwórz nową scenę obejmującą zaznaczone paragrafy (Ctrl+G)'}"
                >
                    <app-icon name="scene" class="w-3.5 h-3.5 text-white"></app-icon>
                    <span>${this.host.options.t('graph.selection.create_scene') || 'Utwórz scenę'}</span>
                    <span class="text-[10px] opacity-75 font-normal">(Ctrl+G)</span>
                </button>
                <button
                    id="btn-selection-clear"
                    type="button"
                    class="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all cursor-pointer"
                    title="${this.host.options.t('graph.selection.clear_selection_title') || 'Wyczyść zaznaczenie (Esc)'}"
                    aria-label="Wyczyść zaznaczenie"
                >
                    <app-icon name="close" class="w-3.5 h-3.5"></app-icon>
                </button>
            `
            wrapper.appendChild(toolbar)
        }

        const btnCreate = toolbar.querySelector(
            '#btn-selection-create-scene'
        ) as HTMLButtonElement | null
        if (btnCreate && !btnCreate.dataset.bound) {
            btnCreate.dataset.bound = 'true'
            btnCreate.addEventListener('click', e => {
                e.stopPropagation()
                this.createSceneFromSelection()
            })
        }
        const btnClear = toolbar.querySelector('#btn-selection-clear') as HTMLButtonElement | null
        if (btnClear && !btnClear.dataset.bound) {
            btnClear.dataset.bound = 'true'
            btnClear.addEventListener('click', e => {
                e.stopPropagation()
                this.clearSelection()
            })
        }

        return toolbar
    }

    public updateSelectionToolbar(): void {
        const toolbar = this.getOrCreateSelectionToolbar()
        if (!toolbar) return

        if (this.selectedParagraphIds.size >= 2) {
            const countTextEl = toolbar.querySelector('#graph-selection-count-text')
            if (countTextEl) {
                const countMsg = this.host.options.t
                    ? this.host.options.t('graph.selection.selected_count', {
                          count: this.selectedParagraphIds.size,
                      })
                    : `Zaznaczono: ${this.selectedParagraphIds.size}`
                countTextEl.textContent = countMsg
            }
            toolbar.classList.remove('hidden')
            toolbar.style.display = 'flex'
        } else {
            toolbar.classList.add('hidden')
            toolbar.style.display = 'none'
        }
    }

    public createSceneFromSelection(sceneName?: string): Scene | null {
        const paragraphs = this.host.options.getParagraphs()
        const selected = paragraphs.filter(p => this.selectedParagraphIds.has(p.getId()))
        if (selected.length === 0) return null

        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        const nodeW = GRAPH_THEME.dimensions.nodeWidth
        const nodeH = GRAPH_THEME.dimensions.nodeHeight

        selected.forEach(p => {
            const pos = p.getPosition() || { x: 0, y: 0 }
            let w: number = nodeW
            let h: number = nodeH
            const el = this.host.nodesLayer?.querySelector(
                `paragraph-node[data-node-id="${p.getId()}"]`
            ) as HTMLElement | null
            if (el) {
                const rectW = el.offsetWidth || el.getBoundingClientRect?.().width
                const rectH = el.offsetHeight || el.getBoundingClientRect?.().height
                if (rectW && rectW > 0) w = rectW
                if (rectH && rectH > 0) h = rectH
            }
            minX = Math.min(minX, pos.x - w / 2)
            minY = Math.min(minY, pos.y - h / 2)
            maxX = Math.max(maxX, pos.x + w / 2)
            maxY = Math.max(maxY, pos.y + h / 2)
        })

        const paddingX = 40
        const paddingTop = 60
        const paddingBottom = 40

        const sX = Math.round(minX - paddingX)
        const sY = Math.round(minY - paddingTop)
        const sW = Math.max(
            GRAPH_THEME.dimensions.sceneMinWidth,
            Math.round(maxX - minX + paddingX * 2)
        )
        const sH = Math.max(
            GRAPH_THEME.dimensions.sceneMinHeight,
            Math.round(maxY - minY + paddingTop + paddingBottom)
        )

        const defaultName = this.host.options.t
            ? this.host.options.t('graph.selection.default_scene_name')
            : 'Nowa scena'
        const name = sceneName || defaultName

        let newScene: Scene
        if (this.host.options.onCreateScene) {
            const created = this.host.options.onCreateScene(
                name,
                { x: sX, y: sY },
                sW,
                sH,
                selected
            )
            if (created) {
                newScene = created
            } else {
                newScene = new Scene(
                    '',
                    name,
                    undefined,
                    selected,
                    [],
                    null,
                    [],
                    '',
                    { x: sX, y: sY },
                    sW,
                    sH
                )
                this.host.options.getScenes().push(newScene)
            }
        } else {
            newScene = new Scene(
                '',
                name,
                undefined,
                selected,
                [],
                null,
                [],
                '',
                { x: sX, y: sY },
                sW,
                sH
            )
            this.host.options.getScenes().push(newScene)
        }

        const allScenes = this.host.options.getScenes()
        this.host.syncParagraphSceneAssignments(paragraphs, allScenes)
        this.host.options.onToast(
            'success',
            this.host.options.t('graph.selection.scene_created', {
                name: newScene.getName() || defaultName,
                count: selected.length,
            }),
            this.host.options.t('toast.element_created_title')
        )
        this.host.options.onGraphModified?.()
        this.clearSelection()
        this.host.render(true)
        return newScene
    }

    public handleCanvasPointerDown(e: PointerEvent | MouseEvent): void {
        if (e.button !== 0 || this.host.isPanningWithRmb()) return
        if (this.isMarqueeCandidate || this.isMarqueeActive) return

        const target = e.target as HTMLElement | null
        if (
            target &&
            typeof target.closest === 'function' &&
            (target.closest('paragraph-node') ||
                target.closest('.paragraph-node') ||
                target.closest('.paragraph-node-socket') ||
                target.closest('.paragraph-node-add-container') ||
                target.closest('scene-node') ||
                target.closest('.scene-node') ||
                target.closest('.scene-resize-handle') ||
                target.closest('.scene-node-lock-btn') ||
                target.closest('.graph-edge-marker') ||
                target.closest('button, input, textarea, select'))
        ) {
            return
        }

        this.isMarqueeCandidate = true
        this.isMarqueeActive = false
        this.marqueeStartX = e.clientX
        this.marqueeStartY = e.clientY
        this.marqueeShiftMode = Boolean(e.shiftKey || e.ctrlKey || e.metaKey)

        window.addEventListener('pointermove', this.boundWindowPointerMove as EventListener)
        window.addEventListener('pointerup', this.boundWindowPointerUp as EventListener)
        window.addEventListener('pointercancel', this.boundWindowPointerUp as EventListener)
        window.addEventListener('mousemove', this.boundWindowPointerMove as EventListener)
        window.addEventListener('mouseup', this.boundWindowPointerUp as EventListener)
    }

    public handleWindowPointerMove(e: PointerEvent | MouseEvent): void {
        if (!this.isMarqueeCandidate && !this.isMarqueeActive) return

        const dx = e.clientX - this.marqueeStartX
        const dy = e.clientY - this.marqueeStartY

        if (this.isMarqueeCandidate && Math.hypot(dx, dy) > 4) {
            this.isMarqueeCandidate = false
            this.isMarqueeActive = true
            if (!this.marqueeShiftMode) {
                this.selectedParagraphIds.clear()
            }
        }

        if (this.isMarqueeActive) {
            e.preventDefault()
            const wrapper = this.host.canvasContainer?.parentElement || this.host.canvasContainer
            const wrapperRect = wrapper.getBoundingClientRect()

            const screenMinX = Math.min(this.marqueeStartX, e.clientX)
            const screenMaxX = Math.max(this.marqueeStartX, e.clientX)
            const screenMinY = Math.min(this.marqueeStartY, e.clientY)
            const screenMaxY = Math.max(this.marqueeStartY, e.clientY)

            const marqueeEl = this.getOrCreateMarqueeElement()
            marqueeEl.classList.remove('hidden')
            marqueeEl.style.display = 'block'
            marqueeEl.style.left = `${screenMinX - wrapperRect.left}px`
            marqueeEl.style.top = `${screenMinY - wrapperRect.top}px`
            marqueeEl.style.width = `${screenMaxX - screenMinX}px`
            marqueeEl.style.height = `${screenMaxY - screenMinY}px`

            const cy = this.host.getCy()
            const pan = cy ? cy.pan() : { x: 0, y: 0 }
            const zoom = cy ? cy.zoom() : 1
            const graphMinX = (screenMinX - wrapperRect.left - pan.x) / zoom
            const graphMaxX = (screenMaxX - wrapperRect.left - pan.x) / zoom
            const graphMinY = (screenMinY - wrapperRect.top - pan.y) / zoom
            const graphMaxY = (screenMaxY - wrapperRect.top - pan.y) / zoom

            const nodeW = GRAPH_THEME.dimensions.nodeWidth
            const nodeH = GRAPH_THEME.dimensions.nodeHeight
            const paragraphs = this.host.options.getParagraphs()

            paragraphs.forEach(p => {
                const pos = p.getPosition()
                if (!pos) return
                const pLeft = pos.x - nodeW / 2
                const pRight = pos.x + nodeW / 2
                const pTop = pos.y - nodeH / 2
                const pBottom = pos.y + nodeH / 2
                const intersects = !(
                    pRight < graphMinX ||
                    pLeft > graphMaxX ||
                    pBottom < graphMinY ||
                    pTop > graphMaxY
                )
                if (intersects) {
                    this.selectedParagraphIds.add(p.getId())
                } else if (!this.marqueeShiftMode) {
                    this.selectedParagraphIds.delete(p.getId())
                }
            })
            this.updateSelectionVisuals()
        }
    }

    public handleWindowPointerUp(_e: PointerEvent | MouseEvent): void {
        if (this.isMarqueeActive) {
            this.isMarqueeActive = false
            const marqueeEl = this.getOrCreateMarqueeElement()
            marqueeEl.classList.add('hidden')
            marqueeEl.style.display = 'none'
            this.updateSelectionToolbar()
        } else if (this.isMarqueeCandidate) {
            this.isMarqueeCandidate = false
            this.clearSelection()
        }

        this.removeWindowPointerListeners()
    }

    public removeWindowPointerListeners(): void {
        window.removeEventListener('pointermove', this.boundWindowPointerMove as EventListener)
        window.removeEventListener('pointerup', this.boundWindowPointerUp as EventListener)
        window.removeEventListener('pointercancel', this.boundWindowPointerUp as EventListener)
        window.removeEventListener('mousemove', this.boundWindowPointerMove as EventListener)
        window.removeEventListener('mouseup', this.boundWindowPointerUp as EventListener)
    }

    public handleWindowKeyDown(e: KeyboardEvent): void {
        const target = e.target as HTMLElement | null
        if (
            target &&
            typeof target.closest === 'function' &&
            target.closest('input, textarea, [contenteditable="true"]')
        ) {
            return
        }

        if (e.key === 'Escape') {
            if (this.selectedParagraphIds.size > 0) {
                e.preventDefault()
                this.clearSelection()
            }
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
            e.preventDefault()
            this.selectAllParagraphs()
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 'G')) {
            if (this.selectedParagraphIds.size >= 2) {
                e.preventDefault()
                this.createSceneFromSelection()
            }
        }
    }
}
