import type { Choice, DiceBranch } from '../../../Model/Choice'
import type { ICombatOutcome } from '../../../Model/Combat'
import { Paragraph } from '../../../Model/Paragraph'
import type { ParagraphNode } from '../nodes/ParagraphNode'
import {
    calculateCurvedEdgeControlPointDistance,
    calculateEdgeSourceOffsets,
    GRAPH_THEME,
    preventChoiceLineCrossings,
} from '../styles/StoryGraphStyles'
import type { IStoryGraphOptions } from '../types'
import type { ICytoscapeInstance } from './CytoscapeProvider'

export interface IParagraphTransition {
    id: string
    targetId: string
    label: string
    choiceObj?: Choice
    outcomeObj?: ICombatOutcome
    isCombatOutcome: boolean
    isDiceBranch?: boolean
    hasCondition: boolean
}

function formatDiceBranchShortRule(branch: DiceBranch): string {
    if (branch.mode === 'comparison') {
        const op = branch.operator || '>='
        const rhs = branch.compareToStat?.trim()
            ? branch.compareToStat.trim()
            : String(branch.threshold ?? branch.min ?? 0)
        return `${op} ${rhs}`
    }
    return `${branch.min ?? 1}–${branch.max ?? 6}`
}

export function calculateDefaultNodePosition(index: number): { x: number; y: number } {
    const { initialOffsetX, initialOffsetY, gridColSpacing, gridRowSpacing, columnsCount } =
        GRAPH_THEME.layout
    const col = index % columnsCount
    const row = Math.floor(index / columnsCount)
    return {
        x: initialOffsetX + col * gridColSpacing,
        y: initialOffsetY + row * gridRowSpacing,
    }
}

export function getTransitionsForParagraph(sourceP: Paragraph): IParagraphTransition[] {
    const choices = sourceP.getChoices ? sourceP.getChoices() : []
    const hasCombat = Boolean(sourceP.getHasCombat && sourceP.getHasCombat())
    const combat = sourceP.getCombat ? sourceP.getCombat() : null
    const combatOutcomes: ICombatOutcome[] =
        hasCombat && combat && typeof combat.getOutcomes === 'function' ? combat.getOutcomes() : []

    const transitions: IParagraphTransition[] = []

    choices.forEach((choice, i) => {
        const chId = choice.getId() || `edge_${sourceP.getId()}_${i}`
        const hasCondition = Boolean(choice.getCondition())
        const diceCheck = typeof choice.getDiceCheck === 'function' ? choice.getDiceCheck() : null
        const diceBranches =
            diceCheck && Array.isArray(diceCheck.branches) ? diceCheck.branches : []

        if (diceBranches.length > 0) {
            let emittedAnyBranch = false
            diceBranches.forEach((branch, bIdx) => {
                const branchTargetId = branch?.targetParagraphId || ''
                if (!branchTargetId) return
                emittedAnyBranch = true

                const branchRule = formatDiceBranchShortRule(branch)
                const branchDesc = branch.description?.trim()
                const choiceName = choice.getName()?.trim()
                const detailPart = branchDesc ? `${branchDesc} (${branchRule})` : branchRule
                const label = choiceName ? `${choiceName}: ${detailPart}` : detailPart

                transitions.push({
                    id: `${chId}__dice_${branch.id || bIdx}`,
                    targetId: branchTargetId,
                    label,
                    choiceObj: choice,
                    isCombatOutcome: false,
                    isDiceBranch: true,
                    hasCondition,
                })
            })

            if (emittedAnyBranch) return
        }

        const targetId = choice.getToParagraphId()
        if (!targetId) return
        const resolvedId = choice.getId() || `edge_${sourceP.getId()}_${targetId}_${i}`
        const choiceIsCombat =
            typeof choice.getIsCombatOutcome === 'function'
                ? choice.getIsCombatOutcome()
                : Boolean((choice as unknown as { isCombatOutcome?: boolean }).isCombatOutcome)
        const matchingOutcome =
            hasCombat &&
            combatOutcomes.find(
                (o: ICombatOutcome) =>
                    o.id === resolvedId ||
                    (o.targetParagraphId === targetId && o.name === choice.getName()) ||
                    (o.targetParagraphId === targetId && choiceIsCombat)
            )
        const isCombat = Boolean(matchingOutcome) || choiceIsCombat

        transitions.push({
            id: resolvedId,
            targetId,
            label: (matchingOutcome && matchingOutcome.name) || choice.getName() || '',
            choiceObj: choice,
            outcomeObj: matchingOutcome || undefined,
            isCombatOutcome: isCombat,
            isDiceBranch: false,
            hasCondition,
        })
    })

    if (hasCombat) {
        combatOutcomes.forEach((outcome: ICombatOutcome, i: number) => {
            const targetId = outcome.targetParagraphId
            if (!targetId) return
            const alreadyExists = transitions.some(
                t =>
                    t.id === outcome.id ||
                    (t.targetId === targetId && (t.isCombatOutcome || t.label === outcome.name))
            )
            if (!alreadyExists) {
                transitions.push({
                    id: outcome.id || `combat_edge_${sourceP.getId()}_${targetId}_${i}`,
                    targetId,
                    label: outcome.name || 'Wynik walki',
                    outcomeObj: outcome,
                    isCombatOutcome: true,
                    hasCondition: false,
                })
            }
        })
    }

    return transitions
}

export function ensureStartNodeExists(paragraphs: Paragraph[]): void {
    if (!Array.isArray(paragraphs)) return
    const hasStart = paragraphs.some(
        p =>
            p &&
            ((typeof p.getIsStart === 'function' && p.getIsStart()) ||
                (typeof p.getId === 'function' && p.getId() === 'start') ||
                (p as unknown as { isStart?: boolean }).isStart === true ||
                (p as unknown as { id?: string }).id === 'start')
    )
    if (!hasStart) {
        const startP = new Paragraph('start', 'START')
        startP.setIsStart(true)
        startP.setPosition(calculateDefaultNodePosition(0))
        paragraphs.unshift(startP)
    }
}

export function buildCytoscapeElements(paragraphs: Paragraph[]): Array<Record<string, unknown>> {
    ensureStartNodeExists(paragraphs)
    preventChoiceLineCrossings(paragraphs)

    const elements: Array<Record<string, unknown>> = []

    paragraphs.forEach((p, index) => {
        let pos = p.getPosition()
        if (!pos) {
            pos = calculateDefaultNodePosition(index)
            p.setPosition(pos)
        }
        elements.push({
            data: { id: p.getId() },
            position: { x: pos.x, y: pos.y },
        })
    })

    paragraphs.forEach(sourceP => {
        const transitions = getTransitionsForParagraph(sourceP)
        if (transitions.length === 0) return

        const offsets = calculateEdgeSourceOffsets(transitions.length)
        const sourcePos = sourceP.getPosition() || { x: 0, y: 0 }

        transitions.forEach((trans, i) => {
            const targetP = paragraphs.find(p => p.getId() === trans.targetId)
            if (!targetP) return

            const targetPos = targetP.getPosition() || { x: 0, y: 0 }
            const offsetY = offsets[i] !== undefined ? offsets[i] : 0
            const label = trans.isCombatOutcome ? `[Walka] ${trans.label}` : trans.label
            const ctrlDist = calculateCurvedEdgeControlPointDistance(
                sourcePos,
                targetPos,
                i,
                transitions.length
            )

            const edgeClasses: string[] = []
            if (trans.isCombatOutcome) edgeClasses.push('combat-outcome')
            if (trans.isDiceBranch) edgeClasses.push('dice-branch')
            if (trans.hasCondition) edgeClasses.push('has-condition')

            elements.push({
                data: {
                    id: trans.id,
                    source: sourceP.getId(),
                    target: trans.targetId,
                    label,
                    choiceObj: trans.choiceObj,
                    outcomeObj: trans.outcomeObj,
                    isCombatOutcome: trans.isCombatOutcome,
                    sourceEndpoint: `${GRAPH_THEME.dimensions.nodeWidth / 2}px ${offsetY}px`,
                    targetEndpoint: `-${GRAPH_THEME.dimensions.nodeWidth / 2}px 0px`,
                    ctrlDist,
                },
                classes: edgeClasses.join(' '),
            })
        })
    })

    return elements
}

export function updateCytoscapeEdgeGeometry(
    cy: ICytoscapeInstance | null,
    paragraphs: Paragraph[]
): void {
    if (!cy) return

    paragraphs.forEach(sourceP => {
        const transitions = getTransitionsForParagraph(sourceP)
        if (transitions.length === 0) return

        const offsets = calculateEdgeSourceOffsets(transitions.length)
        const sourcePos = sourceP.getPosition() || { x: 0, y: 0 }

        transitions.forEach((trans, i) => {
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

            const cyEdge = cy.getElementById(trans.id)
            if (cyEdge && cyEdge.data) {
                cyEdge.data(
                    'sourceEndpoint',
                    `${GRAPH_THEME.dimensions.nodeWidth / 2}px ${offsetY}px`
                )
                cyEdge.data('ctrlDist', ctrlDist)
                cyEdge.data('targetEndpoint', `-${GRAPH_THEME.dimensions.nodeWidth / 2}px 0px`)
            }
        })
    })
}

function getOrCreateDragLineSvg(canvasContainer: HTMLElement): {
    svg: SVGSVGElement
    path: SVGPathElement
} {
    let svg = document.getElementById('story-graph-drag-svg') as SVGSVGElement | null
    if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.id = 'story-graph-drag-svg'
        svg.setAttribute('class', 'absolute inset-0 w-full h-full pointer-events-none z-40')

        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs')
        const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker')
        marker.id = 'drag-arrow'
        marker.setAttribute('markerWidth', '6')
        marker.setAttribute('markerHeight', '6')
        marker.setAttribute('refX', '5')
        marker.setAttribute('refY', '3')
        marker.setAttribute('orient', 'auto')

        const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon')
        polygon.setAttribute('points', '0 0, 6 3, 0 6')
        polygon.setAttribute('fill', GRAPH_THEME.colors.edgeSelected)
        marker.appendChild(polygon)
        defs.appendChild(marker)
        svg.appendChild(defs)

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        path.id = 'drag-preview-path'
        path.setAttribute('fill', 'none')
        path.setAttribute('stroke', GRAPH_THEME.colors.edgeSelected)
        path.setAttribute('stroke-width', '2.5')
        path.setAttribute('stroke-dasharray', '4 3')
        path.setAttribute('marker-end', 'url(#drag-arrow)')
        svg.appendChild(path)

        canvasContainer.appendChild(svg)
    }

    const pathEl = svg.querySelector('#drag-preview-path') as SVGPathElement
    return { svg, path: pathEl }
}

export function startSocketConnectionDrag(
    canvasContainer: HTMLElement,
    cy: ICytoscapeInstance | null,
    options: IStoryGraphOptions,
    sourceParagraph: Paragraph,
    socketEl: HTMLElement,
    startEvent: PointerEvent | MouseEvent,
    onRebuild: () => void
): void {
    if (!canvasContainer || !cy) return
    startEvent.preventDefault()
    startEvent.stopPropagation()

    const socketRect = socketEl.getBoundingClientRect()
    const containerRect = canvasContainer.getBoundingClientRect()

    const startScreenX = socketRect.left + socketRect.width / 2 - containerRect.left
    const startScreenY = socketRect.top + socketRect.height / 2 - containerRect.top

    const { path: pathEl } = getOrCreateDragLineSvg(canvasContainer)
    let currentTargetNode: ParagraphNode | null = null

    const onMove = (e: MouseEvent | PointerEvent): void => {
        const currentX = e.clientX - containerRect.left
        const currentY = e.clientY - containerRect.top

        if (pathEl) {
            const dx = Math.max(40, Math.abs(currentX - startScreenX) * 0.5)
            const d = `M ${startScreenX} ${startScreenY} C ${startScreenX + dx} ${startScreenY}, ${currentX - dx} ${currentY}, ${currentX} ${currentY}`
            pathEl.setAttribute('d', d)
        }

        const elUnderCursor = document.elementFromPoint(e.clientX, e.clientY)
        const targetNodeEl = elUnderCursor?.closest('paragraph-node') as ParagraphNode | null

        if (
            targetNodeEl &&
            targetNodeEl.paragraph &&
            targetNodeEl.paragraph.getId() !== sourceParagraph.getId()
        ) {
            if (currentTargetNode !== targetNodeEl) {
                if (currentTargetNode) currentTargetNode.classList.remove('is-drag-target')
                currentTargetNode = targetNodeEl
                currentTargetNode.classList.add('is-drag-target')
            }
        } else if (currentTargetNode) {
            currentTargetNode.classList.remove('is-drag-target')
            currentTargetNode = null
        }
    }

    const onUp = (e: MouseEvent | PointerEvent): void => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)

        if (pathEl) {
            pathEl.removeAttribute('d')
        }
        if (currentTargetNode) {
            currentTargetNode.classList.remove('is-drag-target')
        }

        const elUnderCursor = document.elementFromPoint(e.clientX, e.clientY)
        const targetNodeEl =
            (elUnderCursor?.closest('paragraph-node') as ParagraphNode | null) || currentTargetNode

        if (targetNodeEl?.paragraph) {
            const targetParagraph = targetNodeEl.paragraph
            if (targetParagraph.getId() !== sourceParagraph.getId() && options.onCreateConnection) {
                const newChoice = options.onCreateConnection(sourceParagraph, targetParagraph)
                if (newChoice) {
                    onRebuild()
                    const label =
                        targetParagraph.getTitle() || options.t('graph.node.default_title')
                    options.onToast(
                        'success',
                        options.t('toast.connection_created', {
                            from: sourceParagraph.getTitle(),
                            to: label,
                        }),
                        options.t('toast.success_title')
                    )
                } else {
                    options.onToast(
                        'info',
                        options.t('toast.connection_exists'),
                        options.t('toast.info_title')
                    )
                }
            }
        }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
}
