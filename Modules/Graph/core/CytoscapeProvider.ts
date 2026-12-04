export interface ICytoscapeElementCollection {
    nonempty?: () => boolean
    empty?: () => boolean
    length?: number
    position?: (pos?: { x: number; y: number }) => { x: number; y: number }
    data?: (key?: string, val?: unknown) => unknown
    [key: string]: unknown
}

export interface ICytoscapeNodeOrEdge {
    position: (pos?: { x: number; y: number }) => { x: number; y: number }
    midpoint?: () => { x: number; y: number }
    data: (key?: string, val?: unknown) => unknown
    length?: number
    nonempty?: () => boolean
    empty?: () => boolean
}

export interface ICytoscapeInternalState {
    options?: { wheelSensitivity?: number }
    renderer?: { wheelSensitivity?: number }
}

export interface ICytoscapeInstance {
    pan: (pos?: { x: number; y: number }) => { x: number; y: number }
    panBy?: (pos: { x: number; y: number }) => void
    zoom: ((level?: number) => number) &
        ((options: { level: number; renderedPosition: { x: number; y: number } }) => number)
    center: (eles?: unknown) => void
    fit: (eles?: unknown, padding?: number) => void
    animate: (options: unknown, params?: unknown) => void
    stop?: (clearQueue?: boolean, jumpToEnd?: boolean) => void
    resize: () => void
    destroy: () => void
    nodes?: (selector?: string) => ICytoscapeElementCollection
    elements?: (selector?: string) => ICytoscapeElementCollection
    on: (events: string, selectorOrHandler: unknown, handler?: unknown) => void
    removeListener: (events: string, handler: unknown) => void
    getElementById: (id: string) => ICytoscapeNodeOrEdge | undefined
    style: (newStyle?: unknown) => void
    _private?: ICytoscapeInternalState
}

export type CytoscapeFactory = (options?: unknown) => ICytoscapeInstance

declare global {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    interface Window {
        cytoscape?: CytoscapeFactory
        cyInstance?: ICytoscapeInstance | null
    }
}

let registeredFactory: CytoscapeFactory | null = null

export function registerCytoscapeFactory(factory: CytoscapeFactory | null): void {
    registeredFactory = factory
}

export function resolveCytoscapeFactory(): CytoscapeFactory | null {
    if (typeof window !== 'undefined' && typeof window.cytoscape === 'function') {
        return window.cytoscape
    }
    return registeredFactory
}
