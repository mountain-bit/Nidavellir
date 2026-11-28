import { type Ref, ref } from 'vue'

import type { ConnectionLineStyle, LeftTab, MainViewMode, RibbonTab } from './types'

export class WorkspaceLayoutState {
    public readonly activeRibbonTabRef: Ref<RibbonTab> = ref<RibbonTab>('glowna')
    public readonly activeLeftTabRef: Ref<LeftTab | null> = ref<LeftTab | null>('paragraphs')
    public readonly rightSidebarCollapsedRef: Ref<boolean> = ref<boolean>(false)
    public readonly activeMainViewRef: Ref<MainViewMode> = ref<MainViewMode>('graph')
    public readonly leftDrawerWidthRef: Ref<number> = ref<number>(260)
    public readonly rightSidebarWidthRef: Ref<number> = ref<number>(280)
    public readonly connectionLineStyleRef: Ref<ConnectionLineStyle> =
        ref<ConnectionLineStyle>('curved')
    public readonly zoomSensitivityRef: Ref<number> = ref<number>(0.2)

    public getActiveRibbonTab(): RibbonTab {
        return this.activeRibbonTabRef.value
    }

    public setActiveRibbonTab(tab: RibbonTab): void {
        this.activeRibbonTabRef.value = tab
    }

    public getActiveLeftTab(): LeftTab | null {
        return this.activeLeftTabRef.value
    }

    public isLeftDrawerOpen(): boolean {
        return this.activeLeftTabRef.value !== null
    }

    public toggleLeftTab(tab: LeftTab): void {
        if (this.activeLeftTabRef.value === tab) {
            this.activeLeftTabRef.value = null
        } else {
            this.activeLeftTabRef.value = tab
        }
    }

    public setActiveLeftTab(tab: LeftTab | null): void {
        this.activeLeftTabRef.value = tab
    }

    public closeLeftDrawer(): void {
        this.activeLeftTabRef.value = null
    }

    public isRightSidebarCollapsed(): boolean {
        return this.rightSidebarCollapsedRef.value
    }

    public toggleRightSidebar(): void {
        this.rightSidebarCollapsedRef.value = !this.rightSidebarCollapsedRef.value
    }

    public setRightSidebarCollapsed(collapsed: boolean): void {
        this.rightSidebarCollapsedRef.value = collapsed
    }

    public getLeftDrawerWidth(): number {
        return this.leftDrawerWidthRef.value
    }

    public setLeftDrawerWidth(width: number): void {
        this.leftDrawerWidthRef.value = Math.max(180, Math.min(600, width))
    }

    public getRightSidebarWidth(): number {
        return this.rightSidebarWidthRef.value
    }

    public setRightSidebarWidth(width: number): void {
        this.rightSidebarWidthRef.value = Math.max(220, Math.min(700, width))
    }

    public getConnectionLineStyle(): ConnectionLineStyle {
        return this.connectionLineStyleRef.value
    }

    public setConnectionLineStyle(style: ConnectionLineStyle): void {
        this.connectionLineStyleRef.value = style
    }

    public getZoomSensitivity(): number {
        return this.zoomSensitivityRef.value
    }

    public setZoomSensitivity(val: number): void {
        this.zoomSensitivityRef.value = Math.max(0.01, Math.min(1.0, val))
    }

    public getActiveMainView(): MainViewMode {
        return this.activeMainViewRef.value
    }

    public setActiveMainView(view: MainViewMode): void {
        this.activeMainViewRef.value = view
    }
}
