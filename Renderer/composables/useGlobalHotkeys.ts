import { onBeforeUnmount, onMounted } from 'vue'

export interface IGlobalHotkeysOptions {
    onSave: () => void
    onOpenProject?: () => void
    onQuickSearch?: () => void
    onDeleteSelectedParagraph?: () => void
    onSwitchToGraph?: () => void
    onSwitchToMarkdown?: () => void
    onToggleLeftDrawer?: () => void
    onToggleRightSidebar?: () => void
    onOpenHelp?: () => void
    onOpenRules?: () => void
    onPlaytest?: () => void
    onValidateGraph?: () => void
}

function isEditableElement(el: Element | null): boolean {
    if (!el) return false
    const tag = el.tagName
    return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (el as HTMLElement).isContentEditable
    )
}

export function useGlobalHotkeys(options: IGlobalHotkeysOptions): void {
    const onDragOver = (e: DragEvent): void => {
        e.preventDefault()
    }
    const onDrop = (e: DragEvent): void => {
        e.preventDefault()
    }

    const onKeyDown = (e: KeyboardEvent): void => {
        const ctrlOrMeta = e.ctrlKey || e.metaKey
        const keyLower = e.key.toLowerCase()

        if (ctrlOrMeta && keyLower === 's') {
            e.preventDefault()
            options.onSave()
            return
        }
        if (ctrlOrMeta && keyLower === 'o' && options.onOpenProject) {
            e.preventDefault()
            options.onOpenProject()
            return
        }
        if (ctrlOrMeta && keyLower === 'p' && options.onQuickSearch) {
            e.preventDefault()
            options.onQuickSearch()
            return
        }
        if (ctrlOrMeta && e.key === '1' && options.onSwitchToGraph) {
            e.preventDefault()
            options.onSwitchToGraph()
            return
        }
        if (ctrlOrMeta && e.key === '2' && options.onSwitchToMarkdown) {
            e.preventDefault()
            options.onSwitchToMarkdown()
            return
        }
        if (ctrlOrMeta && e.altKey && keyLower === 'b' && options.onToggleRightSidebar) {
            e.preventDefault()
            options.onToggleRightSidebar()
            return
        }
        if (ctrlOrMeta && !e.altKey && keyLower === 'b' && options.onToggleLeftDrawer) {
            e.preventDefault()
            options.onToggleLeftDrawer()
            return
        }
        if (e.key === 'F1' && options.onOpenHelp) {
            e.preventDefault()
            options.onOpenHelp()
            return
        }
        if (e.key === 'F3' && options.onOpenRules) {
            e.preventDefault()
            options.onOpenRules()
            return
        }
        if (e.key === 'F5' && options.onPlaytest) {
            e.preventDefault()
            options.onPlaytest()
            return
        }
        if (e.key === 'F7' && options.onValidateGraph) {
            e.preventDefault()
            options.onValidateGraph()
            return
        }

        if (
            (e.key === 'Delete' || e.key === 'Backspace') &&
            !isEditableElement(document.activeElement)
        ) {
            options.onDeleteSelectedParagraph?.()
        }
    }

    onMounted(() => {
        window.addEventListener('dragover', onDragOver)
        window.addEventListener('drop', onDrop)
        document.addEventListener('keydown', onKeyDown)
    })

    onBeforeUnmount(() => {
        window.removeEventListener('dragover', onDragOver)
        window.removeEventListener('drop', onDrop)
        document.removeEventListener('keydown', onKeyDown)
    })
}
