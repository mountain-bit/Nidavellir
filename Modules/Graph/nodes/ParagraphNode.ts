import { Paragraph } from '../../../Model/Paragraph'
import { t } from '../../../Utils/i18n/translate'
import { getIconSvg } from '../../../Utils/ui/icons'
import { getContrastTextColor, GRAPH_THEME } from '../styles/StoryGraphStyles'
import {
    createNoSummaryPlaceholder,
    extractDroppedEntity,
    instantiateParagraphNodeTemplate,
    IParagraphNodeElements,
    populateParagraphBadges,
    renderStartNodeDom,
} from './ParagraphNodeTemplate'

export { getContrastTextColor }

export class ParagraphNode extends HTMLElement {
    private _paragraph: Paragraph | null = null
    private _themeColor: string = GRAPH_THEME.colors.defaultScene
    private _isExpanded: boolean = false
    private _isAddFormOpen: boolean = false
    private _onDocumentClick: (e: MouseEvent) => void
    private _elements: IParagraphNodeElements | null = null
    private _isInitialized: boolean = false
    public preventNextClick: boolean = false

    constructor() {
        super()
        this._onDocumentClick = this._handleDocumentClick.bind(this)
    }

    connectedCallback(): void {
        this._ensureDomAttached()
        this.render()
        document.addEventListener('click', this._onDocumentClick)
    }

    disconnectedCallback(): void {
        document.removeEventListener('click', this._onDocumentClick)
    }

    get paragraph(): Paragraph | null {
        return this._paragraph
    }

    set paragraph(val: Paragraph | null) {
        this._paragraph = val
        this.render()
    }

    get themeColor(): string {
        return this._themeColor
    }

    set themeColor(val: string) {
        this._themeColor = val || GRAPH_THEME.colors.defaultScene
        this.render()
    }

    /**
     * Encapsulated position assignment for absolute DOM placement.
     */
    public setPosition(x: number, y: number): void {
        this.style.left = `${x}px`
        this.style.top = `${y}px`
    }

    get isExpanded(): boolean {
        return this._isExpanded
    }

    set isExpanded(val: boolean) {
        this._isExpanded = Boolean(val)
        this._updateExpansionUI()
    }

    public toggleExpand(): void {
        if (this._paragraph && this._paragraph.getIsStart && this._paragraph.getIsStart()) {
            return
        }
        this.isExpanded = !this.isExpanded
    }

    public openAddForm(): void {
        this._isAddFormOpen = true
        if (this._elements) {
            this._elements.addContainer.classList.add('is-open')
            setTimeout(() => this._elements?.addInput.focus(), 50)
        }
    }

    public closeAddForm(): void {
        this._isAddFormOpen = false
        if (this._elements) {
            this._elements.addContainer.classList.remove('is-open')
            this._elements.addInput.value = ''
            this._elements.addInput.classList.remove('has-error')
        }
    }

    private _ensureDomAttached(): void {
        if (this._isInitialized) return
        this.className = 'paragraph-node group'
        this._elements = instantiateParagraphNodeTemplate(this)
        this._setupEventListeners()
        this._isInitialized = true
    }

    private _setupEventListeners(): void {
        if (!this._elements) return
        const { header, body, socketBtn, addBtn, addSubmitBtn, addInput } = this._elements
        const handleNodeClick = (e: Event): void => {
            if (this.preventNextClick) {
                this.preventNextClick = false
                return
            }
            const target = e.target as HTMLElement
            if (
                target.closest('.paragraph-node-socket') ||
                target.closest('.paragraph-node-add-container')
            ) {
                return
            }
            const mouseEv = e as MouseEvent
            if (mouseEv.shiftKey || mouseEv.ctrlKey || mouseEv.metaKey) {
                e.stopPropagation()
                this.dispatchEvent(
                    new CustomEvent('node-toggle-select', {
                        bubbles: true,
                        composed: true,
                        detail: { paragraph: this._paragraph },
                    })
                )
                return
            }
            if (this._paragraph && this._paragraph.getIsStart && this._paragraph.getIsStart()) {
                this.dispatchEvent(
                    new CustomEvent('node-select', {
                        bubbles: true,
                        composed: true,
                        detail: { paragraph: this._paragraph },
                    })
                )
                return
            }
            this.toggleExpand()
        }

        const handleNodeDblClick = (e: Event): void => {
            const target = e.target as HTMLElement
            if (
                target.closest('.paragraph-node-socket') ||
                target.closest('.paragraph-node-add-container')
            ) {
                return
            }
            e.preventDefault()
            e.stopPropagation()
            if (this._paragraph && this._paragraph.getIsStart && this._paragraph.getIsStart()) {
                this.dispatchEvent(
                    new CustomEvent('node-select', {
                        bubbles: true,
                        composed: true,
                        detail: { paragraph: this._paragraph },
                    })
                )
                return
            }
            this.dispatchEvent(
                new CustomEvent('node-open-details', {
                    bubbles: true,
                    composed: true,
                    detail: { paragraph: this._paragraph },
                })
            )
        }

        header.addEventListener('click', handleNodeClick)
        header.addEventListener('dblclick', handleNodeDblClick)
        body.addEventListener('click', handleNodeClick)
        body.addEventListener('dblclick', handleNodeDblClick)

        socketBtn.addEventListener('pointerdown', e => {
            if (e.button !== 0) return
            e.stopPropagation()
            this.dispatchEvent(
                new CustomEvent('node-socket-pointerdown', {
                    bubbles: true,
                    composed: true,
                    detail: {
                        paragraph: this._paragraph,
                        socketElement: socketBtn,
                        originalEvent: e,
                    },
                })
            )
        })

        socketBtn.addEventListener('click', e => {
            e.stopPropagation()
            this.dispatchEvent(
                new CustomEvent('node-socket-click', {
                    bubbles: true,
                    composed: true,
                    detail: { paragraph: this._paragraph, socketElement: socketBtn },
                })
            )
        })

        addBtn.addEventListener('click', e => {
            e.stopPropagation()
            this.openAddForm()
        })

        addSubmitBtn.addEventListener('click', e => {
            e.stopPropagation()
            this._submitAddForm()
        })

        addInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault()
                this._submitAddForm()
            } else if (e.key === 'Escape') {
                e.preventDefault()
                this.closeAddForm()
            }
        })

        const onDragOver = (e: DragEvent): void => {
            if (this._paragraph && this._paragraph.getIsStart && this._paragraph.getIsStart()) {
                if (e.dataTransfer) {
                    e.dataTransfer.dropEffect = 'none'
                }
                return
            }
            if (e.dataTransfer) {
                e.preventDefault()
                e.stopPropagation()
                e.dataTransfer.dropEffect = 'copy'
                this.classList.add('is-drag-target')
            }
        }

        const onDragLeave = (e: DragEvent): void => {
            const related = e.relatedTarget as Node | null
            if (!this.contains(related)) {
                this.classList.remove('is-drag-target')
            }
        }

        const onDrop = (e: DragEvent): void => {
            this.classList.remove('is-drag-target')
            if (this._paragraph && this._paragraph.getIsStart && this._paragraph.getIsStart()) {
                return
            }
            e.preventDefault()
            e.stopPropagation()
            if (!this._paragraph) return
            const dt = e.dataTransfer
            if (!dt) return

            const dropped = extractDroppedEntity(dt)
            if (dropped) {
                this.dispatchEvent(
                    new CustomEvent('node-item-drop', {
                        bubbles: true,
                        composed: true,
                        detail: {
                            paragraph: this._paragraph,
                            targetParagraph: this._paragraph,
                            entityType: dropped.entityType,
                            entityId: dropped.entityId,
                        },
                    })
                )
            }
        }

        this.addEventListener('dragover', onDragOver)
        this.addEventListener('dragenter', onDragOver)
        this.addEventListener('dragleave', onDragLeave)
        this.addEventListener('drop', onDrop)
    }

    private _handleDocumentClick(e: MouseEvent): void {
        const target = e.target as Node
        if (this._isAddFormOpen && this._elements) {
            if (!this._elements.addContainer.contains(target)) {
                this.closeAddForm()
            }
        }
    }

    private _submitAddForm(): void {
        if (!this._elements) return
        const input = this._elements.addInput
        const title = input.value.trim()
        if (!title) {
            input.classList.add('has-error')
            input.focus()
            return
        }

        input.classList.remove('has-error')
        const sourceParagraph = this._paragraph

        this.dispatchEvent(
            new CustomEvent('node-add-paragraph', {
                bubbles: true,
                composed: true,
                detail: {
                    sourceParagraph,
                    title,
                },
            })
        )

        this.closeAddForm()
    }

    private _updateExpansionUI(): void {
        if (!this._elements) return
        const { separator, summaryContainer } = this._elements

        if (this._isExpanded) {
            separator.classList.remove('hidden')
            summaryContainer.classList.remove('hidden')
            this.classList.add('is-expanded')
        } else {
            separator.classList.add('hidden')
            summaryContainer.classList.add('hidden')
            this.classList.remove('is-expanded')
        }
    }

    public render(): void {
        this._ensureDomAttached()
        if (!this._elements) return

        if (!this._paragraph) {
            this._elements.title.textContent = ''
            this._elements.tagsContainer.replaceChildren()
            this._elements.summaryContainer.replaceChildren()
            return
        }

        const p = this._paragraph
        const themeColor = this._themeColor || GRAPH_THEME.colors.defaultScene
        const headerTextColor = getContrastTextColor(themeColor)
        const defaultTitle = t('graph.node.default_title')
        const title = p.getTitle ? p.getTitle() : defaultTitle
        const content = p.getContent ? p.getContent() : null
        const summaryText = content && content.getSummary ? content.getSummary() : ''
        const textFallback = content && content.getText ? content.getText().slice(0, 100) : ''

        const isStart = Boolean(p.getIsStart && p.getIsStart())

        if (isStart) {
            this._isExpanded = false
            renderStartNodeDom(this, this._elements, GRAPH_THEME.colors.startNode || '#10b981')
            if (this._isAddFormOpen) {
                this._elements.addContainer.classList.add('is-open')
            } else {
                this._elements.addContainer.classList.remove('is-open')
            }
            return
        }

        this.classList.remove('is-start-node')
        const oldInstruction = this._elements.body.querySelector('.start-node-instruction')
        if (oldInstruction) oldInstruction.remove()
        this._elements.tagsContainer.classList.remove('hidden')

        this.style.setProperty('--node-theme-color', themeColor)
        this.style.setProperty('--node-header-text-color', headerTextColor)

        const displayTitle = title || defaultTitle
        const isEnd = Boolean(p.getIsEnd && p.getIsEnd())
        if (isEnd) {
            this.classList.add('is-end-node')
            const endBadgeText = t('graph.end_node_badge') || 'KONIEC'
            const endTitleSuffix = t('graph.end_node_title') || 'Finał opowieści'
            this._elements.title.innerHTML = `<span class="end-node-badge">${getIconSvg('flag', 'w-2.5 h-2.5 inline-block shrink-0')}<span>${endBadgeText}</span></span><span>§ ${displayTitle}</span>`
            this._elements.title.title = `${displayTitle} (${endTitleSuffix})`
        } else {
            this.classList.remove('is-end-node')
            this._elements.title.textContent = `§ ${displayTitle}`
            this._elements.title.title = displayTitle
        }

        this._elements.socketBtn.title = t('graph.node.socket_title')
        this._elements.socketBtn.setAttribute('aria-label', t('graph.node.socket_aria_label'))

        populateParagraphBadges(this._elements.tagsContainer, p)

        if (summaryText || textFallback) {
            this._elements.summaryContainer.textContent = summaryText || textFallback
        } else {
            this._elements.summaryContainer.replaceChildren(
                createNoSummaryPlaceholder(t('graph.node.no_summary'))
            )
        }

        // 6. Add button & form i18n
        this._elements.addBtn.title = t('graph.node.add_btn_title')
        this._elements.addBtn.setAttribute('aria-label', t('graph.node.add_btn_aria_label'))
        this._elements.addInput.placeholder = t('graph.node.add_input_placeholder')
        this._elements.addSubmitBtn.title = t('graph.node.add_submit_title')

        // 7. Expansion & form states
        this._updateExpansionUI()
        if (this._isAddFormOpen) {
            this._elements.addContainer.classList.add('is-open')
        } else {
            this._elements.addContainer.classList.remove('is-open')
        }
    }
}

if (typeof customElements !== 'undefined' && !customElements.get('paragraph-node')) {
    customElements.define('paragraph-node', ParagraphNode)
}
