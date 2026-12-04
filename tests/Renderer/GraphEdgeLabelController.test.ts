// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Choice } from '../../Model/Choice'
import { TextCondition } from '../../Model/Condition'
import { Paragraph } from '../../Model/Paragraph'
import type { ICytoscapeInstance } from '../../Modules/Graph/core/CytoscapeProvider'
import {
    buildCytoscapeElements,
    getTransitionsForParagraph,
} from '../../Modules/Graph/core/GraphEdgeController'
import {
    renderEdgeLabelMarkers,
    updateEdgeLabelMarkerPositions,
} from '../../Modules/Graph/core/GraphEdgeLabelController'
import type { IStoryGraphOptions } from '../../Modules/Graph/types'

function createOptions(paragraphs: Paragraph[], onSelectChoice = vi.fn()): IStoryGraphOptions {
    return {
        canvasContainer: document.createElement('div'),
        nodesLayer: document.createElement('div'),
        getParagraphs: () => paragraphs,
        getScenes: () => [],
        getTags: () => [],
        getCharacters: () => [],
        getLocations: () => [],
        t: (key: string) => key,
        onToast: vi.fn(),
        onSelectParagraph: vi.fn(),
        onSelectScene: vi.fn(),
        onSelectChoice,
        onCreateParagraph: vi.fn() as unknown as IStoryGraphOptions['onCreateParagraph'],
    }
}

describe('GraphEdgeLabelController', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('renders a resting dot on the edge and reveals tooltip only while hovering dot or tooltip', () => {
        const p1 = new Paragraph('p1', 'Start')
        p1.setPosition({ x: 100, y: 100 })
        const p2 = new Paragraph('p2', 'End')
        p2.setPosition({ x: 400, y: 100 })
        const choice = new Choice('c1', 'Idź naprzód przez mroczny korytarz', 'p1', 'p2')
        choice.setCondition(new TextCondition('cond1', 'Req', 'Posiada klucz'))
        p1.addChoice(choice)

        const nodesLayer = document.createElement('div')
        const options = createOptions([p1, p2])

        renderEdgeLabelMarkers(nodesLayer, null, [p1, p2], options)

        const marker = nodesLayer.querySelector('.graph-edge-marker') as HTMLElement
        expect(marker).not.toBeNull()
        expect(marker.dataset.edgeId).toBe('c1')
        expect(marker.classList.contains('has-condition')).toBe(true)
        expect(marker.classList.contains('is-open')).toBe(false)

        const dot = marker.querySelector('.graph-edge-dot') as HTMLButtonElement
        const tooltip = marker.querySelector('.graph-edge-tooltip') as HTMLElement
        const content = marker.querySelector('.graph-edge-tooltip-content') as HTMLElement
        expect(dot).not.toBeNull()
        expect(content.textContent).toBe('Idź naprzód przez mroczny korytarz')

        // Hover dot -> opens tooltip
        dot.dispatchEvent(new Event('mouseenter'))
        expect(marker.classList.contains('is-open')).toBe(true)

        // Move from dot onto tooltip -> stays open
        dot.dispatchEvent(new Event('mouseleave'))
        tooltip.dispatchEvent(new Event('mouseenter'))
        vi.advanceTimersByTime(100)
        expect(marker.classList.contains('is-open')).toBe(true)

        // Leave tooltip -> closes tooltip
        tooltip.dispatchEvent(new Event('mouseleave'))
        vi.advanceTimersByTime(100)
        expect(marker.classList.contains('is-open')).toBe(false)
    })

    it('selects choice when clicking the dot or tooltip content', () => {
        const p1 = new Paragraph('p1', 'Start')
        p1.setPosition({ x: 100, y: 100 })
        const p2 = new Paragraph('p2', 'End')
        p2.setPosition({ x: 400, y: 100 })
        const choice = new Choice('c1', 'Wejdź do komnaty', 'p1', 'p2')
        p1.addChoice(choice)

        const nodesLayer = document.createElement('div')
        const onSelectChoice = vi.fn()
        const options = createOptions([p1, p2], onSelectChoice)

        renderEdgeLabelMarkers(nodesLayer, null, [p1, p2], options)

        const dot = nodesLayer.querySelector('.graph-edge-dot') as HTMLButtonElement
        const content = nodesLayer.querySelector('.graph-edge-tooltip-content') as HTMLElement

        dot.click()
        expect(onSelectChoice).toHaveBeenCalledTimes(1)
        expect(onSelectChoice).toHaveBeenCalledWith(choice, p1, p2)

        content.click()
        expect(onSelectChoice).toHaveBeenCalledTimes(2)
    })

    it('uses Cytoscape edge midpoint when available and updates marker positions on move', () => {
        const p1 = new Paragraph('p1', 'Start')
        p1.setPosition({ x: 100, y: 100 })
        const p2 = new Paragraph('p2', 'End')
        p2.setPosition({ x: 400, y: 100 })
        const choice = new Choice('c1', 'Przejdź', 'p1', 'p2')
        p1.addChoice(choice)

        let midpoint = { x: 255, y: 120 }
        const mockCy = {
            getElementById: vi.fn(() => ({
                position: (): { x: number; y: number } => ({ x: 0, y: 0 }),
                midpoint: (): { x: number; y: number } => midpoint,
                data: (): undefined => undefined,
            })),
        } as unknown as ICytoscapeInstance

        const nodesLayer = document.createElement('div')
        const options = createOptions([p1, p2])

        renderEdgeLabelMarkers(nodesLayer, mockCy, [p1, p2], options)
        const marker = nodesLayer.querySelector('.graph-edge-marker') as HTMLElement
        expect(marker.style.left).toBe('255px')
        expect(marker.style.top).toBe('120px')

        midpoint = { x: 310, y: 185 }
        updateEdgeLabelMarkerPositions(mockCy, nodesLayer, [p1, p2])
        expect(marker.style.left).toBe('310px')
        expect(marker.style.top).toBe('185px')
    })

    it('emits separate graph edges and markers for every dice check branch even when toParagraphId is empty', () => {
        const p1 = new Paragraph('p1', 'Start')
        p1.setIsStart(true)
        p1.setPosition({ x: 100, y: 100 })
        const pFail = new Paragraph('pFail', 'Porażka')
        pFail.setPosition({ x: 400, y: 50 })
        const pOk = new Paragraph('pOk', 'Sukces')
        pOk.setPosition({ x: 400, y: 200 })

        const diceChoice = new Choice('c_dice', 'Test skoku', 'p1', '')
        diceChoice.setDiceCheck({
            dice: '2k6',
            branches: [
                {
                    id: 'br1',
                    mode: 'range',
                    min: 2,
                    max: 6,
                    targetParagraphId: 'pFail',
                    description: 'Upadek',
                },
                {
                    id: 'br2',
                    mode: 'range',
                    min: 7,
                    max: 12,
                    targetParagraphId: 'pOk',
                    description: 'Skok udany',
                },
            ],
        })
        p1.addChoice(diceChoice)

        const transitions = getTransitionsForParagraph(p1)
        expect(transitions).toHaveLength(2)
        expect(transitions.map(tr => tr.targetId)).toEqual(['pFail', 'pOk'])
        expect(transitions.every(tr => tr.isDiceBranch)).toBe(true)

        const elements = buildCytoscapeElements([p1, pFail, pOk])
        const edges = elements.filter(el => Boolean((el.data as { source?: string })?.source))
        expect(edges).toHaveLength(2)
        expect(edges.map(e => (e.data as { target: string }).target)).toEqual(['pFail', 'pOk'])
        expect(edges.every(e => String(e.classes).includes('dice-branch'))).toBe(true)

        const nodesLayer = document.createElement('div')
        const onSelectChoice = vi.fn()
        renderEdgeLabelMarkers(
            nodesLayer,
            null,
            [p1, pFail, pOk],
            createOptions([p1, pFail, pOk], onSelectChoice)
        )
        const markers = nodesLayer.querySelectorAll('.graph-edge-marker.dice-branch')
        expect(markers).toHaveLength(2)

        const secondDot = markers[1].querySelector('.graph-edge-dot') as HTMLButtonElement
        secondDot.click()
        expect(onSelectChoice).toHaveBeenCalledWith(diceChoice, p1, pOk)
    })
})
