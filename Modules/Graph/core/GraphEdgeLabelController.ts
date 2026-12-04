import { Choice } from '../../../Model/Choice'
import type { Paragraph } from '../../../Model/Paragraph'
import {
    calculateCurvedEdgeControlPointDistance,
    calculateEdgeSourceOffsets,
    GRAPH_THEME,
} from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'
import type { ICytoscapeInstance } from './CytoscapeProvider'
import { getTransitionsForParagraph, type IParagraphTransition } from './GraphEdgeController'

const HOVER_CLOSE_DELAY_MS = 40

export function resolveEdgeMidpoint(
    cy: ICytoscapeInstance | null,
    edgeId: string,
    sourcePos: { x: number; y: number },
    targetPos: { x: number; y: number },
    offsetY: number,
    ctrlDist: number
): { x: number; y: number } {
    const cyEdge = cy?.getElementById?.(edgeId)
    if (cyEdge && typeof cyEdge.midpoint === 'function') {
        try {
            const mp = cyEdge.midpoint()
            if (mp && Number.isFinite(mp.x) && Number.isFinite(mp.y)) {
                return { x: mp.x, y: mp.y }
            }
        } catch {
            // Fall through to geometric approximation
        }
    }

    const halfW = GRAPH_THEME.dimensions.nodeWidth / 2
    const startX = sourcePos.x + halfW
    const startY = sourcePos.y + offsetY
    const endX = targetPos.x - halfW
    const endY = targetPos.y

    const midX = (startX + endX) / 2
    const midY = (startY + endY) / 2

    const dx = endX - startX
    const dy = endY - startY
    const len = Math.hypot(dx, dy)
    if (len > 0.001 && ctrlDist !== 0) {
        return {
            x: midX + (-dy / len) * (ctrlDist * 0.5),
            y: midY + (dx / len) * (ctrlDist * 0.5),
        }
    }

    return { x: midX, y: midY }
}

function selectEdgeTransition(
    trans: IParagraphTransition,
    sourceP: Paragraph,
    targetP: Paragraph,
    options: IStoryGraphOptions
): void {
    if (!options.onSelectChoice) return

    if (trans.choiceObj) {
        options.onSelectChoice(trans.choiceObj, sourceP, targetP)
        return
    }

    if (trans.outcomeObj) {
        const fallbackChoice = new Choice(
            trans.outcomeObj.id,
            trans.outcomeObj.name,
            sourceP.getId(),
            targetP.getId(),
            null,
            undefined,
            [],
            [],
            null,
            true
        )
        options.onSelectChoice(fallbackChoice, sourceP, targetP)
    }
}

export function renderEdgeLabelMarkers(
    nodesLayer: HTMLElement | null,
    cy: ICytoscapeInstance | null,
    paragraphs: Paragraph[],
    options: IStoryGraphOptions
): void {
    if (!nodesLayer) return

    nodesLayer.querySelectorAll('.graph-edge-marker').forEach(el => el.remove())

    paragraphs.forEach(sourceP => {
        const transitions = getTransitionsForParagraph(sourceP)
        if (transitions.length === 0) return

        const offsets = calculateEdgeSourceOffsets(transitions.length)
        const sourcePos = sourceP.getPosition() || { x: 0, y: 0 }

        transitions.forEach((trans, i) => {
            const targetP = paragraphs.find(p => p.getId() === trans.targetId)
            if (!targetP) return

            const label = trans.isCombatOutcome ? `[Walka] ${trans.label}` : trans.label
            if (!label.trim()) return

            const targetPos = targetP.getPosition() || { x: 0, y: 0 }
            const offsetY = offsets[i] !== undefined ? offsets[i] : 0
            const ctrlDist = calculateCurvedEdgeControlPointDistance(
                sourcePos,
                targetPos,
                i,
                transitions.length
            )
            const midpoint = resolveEdgeMidpoint(
                cy,
                trans.id,
                sourcePos,
                targetPos,
                offsetY,
                ctrlDist
            )

            const marker = document.createElement('div')
            marker.className = 'graph-edge-marker'
            if (trans.hasCondition) marker.classList.add('has-condition')
            if (trans.isCombatOutcome) marker.classList.add('combat-outcome')
            if (trans.isDiceBranch) marker.classList.add('dice-branch')
            marker.dataset.edgeId = trans.id
            marker.style.left = `${midpoint.x}px`
            marker.style.top = `${midpoint.y}px`

            const dot = document.createElement('button')
            dot.type = 'button'
            dot.className = 'graph-edge-dot'
            dot.setAttribute('aria-label', label)

            const tooltip = document.createElement('div')
            tooltip.className = 'graph-edge-tooltip'
            tooltip.setAttribute('role', 'tooltip')

            const tooltipContent = document.createElement('div')
            tooltipContent.className = 'graph-edge-tooltip-content'
            tooltipContent.textContent = label

            tooltip.appendChild(tooltipContent)
            marker.appendChild(dot)
            marker.appendChild(tooltip)

            let isOverDot = false
            let isOverTooltip = false
            let closeTimer: ReturnType<typeof setTimeout> | null = null

            const cancelClose = (): void => {
                if (closeTimer !== null) {
                    clearTimeout(closeTimer)
                    closeTimer = null
                }
            }

            const openTooltip = (): void => {
                cancelClose()
                marker.classList.add('is-open')
            }

            const scheduleClose = (): void => {
                cancelClose()
                if (isOverDot || isOverTooltip) return
                closeTimer = setTimeout(() => {
                    closeTimer = null
                    if (!isOverDot && !isOverTooltip) {
                        marker.classList.remove('is-open')
                    }
                }, HOVER_CLOSE_DELAY_MS)
            }

            dot.addEventListener('mouseenter', () => {
                isOverDot = true
                openTooltip()
            })
            dot.addEventListener('mouseleave', () => {
                isOverDot = false
                scheduleClose()
            })

            tooltip.addEventListener('mouseenter', () => {
                isOverTooltip = true
                openTooltip()
            })
            tooltip.addEventListener('mouseleave', () => {
                isOverTooltip = false
                scheduleClose()
            })

            const stopLeftPointerDown = (e: PointerEvent | MouseEvent): void => {
                if (e.button === 0) {
                    e.stopPropagation()
                }
            }

            const handleSelect = (e: MouseEvent): void => {
                e.stopPropagation()
                selectEdgeTransition(trans, sourceP, targetP, options)
            }

            dot.addEventListener('pointerdown', stopLeftPointerDown as EventListener)
            tooltipContent.addEventListener('pointerdown', stopLeftPointerDown as EventListener)
            dot.addEventListener('click', handleSelect)
            tooltipContent.addEventListener('click', handleSelect)

            nodesLayer.appendChild(marker)
        })
    })
}

export function updateEdgeLabelMarkerPositions(
    cy: ICytoscapeInstance | null,
    nodesLayer: HTMLElement | null,
    paragraphs: Paragraph[]
): void {
    if (!nodesLayer) return

    const markersById = new Map<string, HTMLElement>()
    nodesLayer.querySelectorAll('.graph-edge-marker').forEach(el => {
        const htmlEl = el as HTMLElement
        if (htmlEl.dataset.edgeId) {
            markersById.set(htmlEl.dataset.edgeId, htmlEl)
        }
    })
    if (markersById.size === 0) return

    paragraphs.forEach(sourceP => {
        const transitions = getTransitionsForParagraph(sourceP)
        if (transitions.length === 0) return

        const offsets = calculateEdgeSourceOffsets(transitions.length)
        const sourcePos = sourceP.getPosition() || { x: 0, y: 0 }

        transitions.forEach((trans, i) => {
            const marker = markersById.get(trans.id)
            if (!marker) return
            const targetP = paragraphs.find(p => p.getId() === trans.targetId)
            if (!targetP) return

            const targetPos = targetP.getPosition() || { x: 0, y: 0 }
            const offsetY = offsets[i] !== undefined ? offsets[i] : 0
            const ctrlDist = calculateCurvedEdgeControlPointDistance(
                sourcePos,
                targetPos,
                i,
                transitions.length
            )
            const midpoint = resolveEdgeMidpoint(
                cy,
                trans.id,
                sourcePos,
                targetPos,
                offsetY,
                ctrlDist
            )
            marker.style.left = `${midpoint.x}px`
            marker.style.top = `${midpoint.y}px`
        })
    })
}
