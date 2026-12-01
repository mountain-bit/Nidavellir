import { onBeforeUnmount, onMounted, type Ref } from 'vue'

export interface IPanelResizerOptions {
    leftDrawerWidth: Ref<number>
    rightSidebarWidth: Ref<number>
    isRightSidebarCollapsed: Ref<boolean>
    activeLeftTab: Ref<string | null>
    onResizeEnd?: () => void
}

export function usePanelResizer(options: IPanelResizerOptions): void {
    const cleanups: Array<() => void> = []

    onMounted(() => {
        const leftResizer = document.getElementById('left-resizer')
        const rightResizer = document.getElementById('right-resizer')
        const leftDrawer = document.getElementById('left-drawer')
        const rightSidebar = document.getElementById('right-sidebar')

        if (leftResizer && leftDrawer) {
            let isResizing = false
            let startX = 0
            let startWidth = 0
            let rafId: number | null = null

            const applyLeftWidth = (newWidth: number): void => {
                options.leftDrawerWidth.value = newWidth
                leftDrawer.style.width = `${newWidth}px`
                leftDrawer.style.setProperty('--left-drawer-width', `${newWidth}px`)
                window.dispatchEvent(new Event('resize'))
            }

            const onMouseDown = (e: MouseEvent): void => {
                if (options.activeLeftTab.value === null) return
                isResizing = true
                startX = e.clientX
                startWidth = leftDrawer.getBoundingClientRect().width
                leftResizer.classList.add('resizing')
                document.body.classList.add('is-resizing')
                leftDrawer.style.transition = 'none'
                e.preventDefault()
            }

            const onMouseMove = (e: MouseEvent): void => {
                if (!isResizing) return
                const targetWidth = Math.max(
                    180,
                    Math.min(600, Math.round(startWidth + (e.clientX - startX)))
                )
                if (rafId !== null) {
                    cancelAnimationFrame(rafId)
                }
                rafId = requestAnimationFrame(() => {
                    rafId = null
                    applyLeftWidth(targetWidth)
                })
            }

            const onMouseUp = (): void => {
                if (!isResizing) return
                isResizing = false
                if (rafId !== null) {
                    cancelAnimationFrame(rafId)
                    rafId = null
                }
                leftResizer.classList.remove('resizing')
                document.body.classList.remove('is-resizing')
                leftDrawer.style.transition = ''
                window.dispatchEvent(new Event('resize'))
                options.onResizeEnd?.()
            }

            leftResizer.addEventListener('mousedown', onMouseDown)
            document.addEventListener('mousemove', onMouseMove)
            document.addEventListener('mouseup', onMouseUp)
            cleanups.push(() => {
                if (rafId !== null) cancelAnimationFrame(rafId)
                leftResizer.removeEventListener('mousedown', onMouseDown)
                document.removeEventListener('mousemove', onMouseMove)
                document.removeEventListener('mouseup', onMouseUp)
            })
        }

        if (rightResizer && rightSidebar) {
            let isResizing = false
            let startX = 0
            let startWidth = 0
            let rafId: number | null = null

            const applyRightWidth = (newWidth: number): void => {
                options.rightSidebarWidth.value = newWidth
                rightSidebar.style.width = `${newWidth}px`
                rightSidebar.style.setProperty('--right-sidebar-width', `${newWidth}px`)
                window.dispatchEvent(new Event('resize'))
            }

            const onMouseDown = (e: MouseEvent): void => {
                if (options.isRightSidebarCollapsed.value) return
                isResizing = true
                startX = e.clientX
                startWidth = rightSidebar.getBoundingClientRect().width
                rightResizer.classList.add('resizing')
                document.body.classList.add('is-resizing')
                rightSidebar.style.transition = 'none'
                e.preventDefault()
            }

            const onMouseMove = (e: MouseEvent): void => {
                if (!isResizing) return
                const targetWidth = Math.max(
                    220,
                    Math.min(700, Math.round(startWidth - (e.clientX - startX)))
                )
                if (rafId !== null) {
                    cancelAnimationFrame(rafId)
                }
                rafId = requestAnimationFrame(() => {
                    rafId = null
                    applyRightWidth(targetWidth)
                })
            }

            const onMouseUp = (): void => {
                if (!isResizing) return
                isResizing = false
                if (rafId !== null) {
                    cancelAnimationFrame(rafId)
                    rafId = null
                }
                rightResizer.classList.remove('resizing')
                document.body.classList.remove('is-resizing')
                rightSidebar.style.transition = ''
                window.dispatchEvent(new Event('resize'))
                options.onResizeEnd?.()
            }

            rightResizer.addEventListener('mousedown', onMouseDown)
            document.addEventListener('mousemove', onMouseMove)
            document.addEventListener('mouseup', onMouseUp)
            cleanups.push(() => {
                if (rafId !== null) cancelAnimationFrame(rafId)
                rightResizer.removeEventListener('mousedown', onMouseDown)
                document.removeEventListener('mousemove', onMouseMove)
                document.removeEventListener('mouseup', onMouseUp)
            })
        }
    })

    onBeforeUnmount(() => {
        cleanups.forEach(fn => fn())
    })
}
