import { type Ref, ref, type ShallowRef, shallowRef } from 'vue'

import type { NPC } from '../Model/NPC'
import type { NPC_Template } from '../Model/NPC_Template'
import type { PlayerCharacter } from '../Model/PlayerCharacter'

export interface IAssetPickResult {
    relativePath: string
    fileName: string
    assetUrl: string
}

export interface INpcModalOpenOptions {
    mode?: 'character' | 'template'
    editEntity?: NPC | NPC_Template | null
    applyTemplate?: NPC_Template | null
    preserveState?: boolean
}

export interface IHeroModalOpenOptions {
    editEntity?: PlayerCharacter | null
}

export interface IPlaytestOpenOptions {
    startParagraphId?: string
}

export interface IAssetPickerOpenOptions {
    prefix?: string
    title?: string
    currentRelativePath?: string
}

export interface IImageEditorOpenOptions {
    src: string
    originalRelativePath?: string
    prefix?: string
    onSave?: (result: IAssetPickResult) => void
}

export type UnsavedConfirmDecision = 'save' | 'dont_save' | 'cancel'

export interface IUnsavedConfirmOptions {
    title?: string
    subtitle?: string
    message?: string
    saveLabel?: string
    dontSaveLabel?: string
    cancelLabel?: string
}

export interface IModalCoordinator {
    isQuickSearchOpen: Ref<boolean>
    isValidationReportOpen: Ref<boolean>
    isHelpShortcutsOpen: Ref<boolean>
    isExportModalOpen: Ref<boolean>
    isStyleEditorOpen: Ref<boolean>
    editingExportStyleId: Ref<string | null>
    selectedExportStyleId: Ref<string>
    exportStylesRevision: Ref<number>
    notifyExportStyleSaved: (styleId?: string) => void
    isAssetManagerOpen: Ref<boolean>
    isAssetPickerOpen: Ref<boolean>
    assetPickerOptions: ShallowRef<IAssetPickerOpenOptions>
    isImageEditorOpen: Ref<boolean>
    imageEditorOptions: ShallowRef<IImageEditorOpenOptions | null>
    isNpcModalOpen: Ref<boolean>
    npcModalOptions: ShallowRef<INpcModalOpenOptions>
    isHeroModalOpen: Ref<boolean>
    heroModalOptions: ShallowRef<IHeroModalOpenOptions>
    isPlaytestModalOpen: Ref<boolean>
    playtestModalOptions: ShallowRef<IPlaytestOpenOptions>
    isProjectHistoryOpen: Ref<boolean>
    isUnsavedChangesOpen: Ref<boolean>
    unsavedChangesOptions: ShallowRef<IUnsavedConfirmOptions>
    openQuickSearch: () => void
    closeQuickSearch: () => void
    openValidationReport: () => void
    closeValidationReport: () => void
    openHelpShortcuts: () => void
    closeHelpShortcuts: () => void
    openExportModal: () => void
    closeExportModal: () => void
    openStyleEditor: (styleId?: string | null) => void
    closeStyleEditor: () => void
    openAssetManager: () => void
    closeAssetManager: () => void
    requestAssetPick: (options?: IAssetPickerOpenOptions) => Promise<IAssetPickResult | null>
    resolveAssetPick: (result: IAssetPickResult | null) => void
    openImageEditor: (options: IImageEditorOpenOptions) => void
    closeImageEditor: () => void
    openNpcFolio: (options?: INpcModalOpenOptions) => void
    closeNpcFolio: () => void
    openHeroFolio: (options?: IHeroModalOpenOptions) => void
    closeHeroFolio: () => void
    openPlaytest: (options?: IPlaytestOpenOptions) => void
    closePlaytest: () => void
    openProjectHistory: () => void
    closeProjectHistory: () => void
    requestUnsavedConfirmation: (
        options?: IUnsavedConfirmOptions
    ) => Promise<UnsavedConfirmDecision>
    resolveUnsavedConfirmation: (decision: UnsavedConfirmDecision) => void
}

export function createModalCoordinator(): IModalCoordinator {
    const isQuickSearchOpen = ref<boolean>(false)
    const isValidationReportOpen = ref<boolean>(false)
    const isHelpShortcutsOpen = ref<boolean>(false)
    const isExportModalOpen = ref<boolean>(false)
    const isStyleEditorOpen = ref<boolean>(false)
    const editingExportStyleId = ref<string | null>(null)
    const selectedExportStyleId = ref<string>('classic-fantasy')
    const exportStylesRevision = ref<number>(0)
    const isAssetManagerOpen = ref<boolean>(false)
    const isAssetPickerOpen = ref<boolean>(false)
    const assetPickerOptions = shallowRef<IAssetPickerOpenOptions>({})
    const isImageEditorOpen = ref<boolean>(false)
    const imageEditorOptions = shallowRef<IImageEditorOpenOptions | null>(null)
    const isNpcModalOpen = ref<boolean>(false)
    const npcModalOptions = shallowRef<INpcModalOpenOptions>({ mode: 'character' })
    const isHeroModalOpen = ref<boolean>(false)
    const heroModalOptions = shallowRef<IHeroModalOpenOptions>({})
    const isPlaytestModalOpen = ref<boolean>(false)
    const playtestModalOptions = shallowRef<IPlaytestOpenOptions>({})
    const isProjectHistoryOpen = ref<boolean>(false)
    const isUnsavedChangesOpen = ref<boolean>(false)
    const unsavedChangesOptions = shallowRef<IUnsavedConfirmOptions>({})

    let pendingAssetResolver: ((result: IAssetPickResult | null) => void) | null = null
    let pendingUnsavedResolver: ((decision: UnsavedConfirmDecision) => void) | null = null

    return {
        isQuickSearchOpen,
        isValidationReportOpen,
        isHelpShortcutsOpen,
        isExportModalOpen,
        isStyleEditorOpen,
        editingExportStyleId,
        selectedExportStyleId,
        exportStylesRevision,
        notifyExportStyleSaved: (styleId?: string): void => {
            if (styleId) {
                selectedExportStyleId.value = styleId
            }
            exportStylesRevision.value += 1
        },
        isAssetManagerOpen,
        isAssetPickerOpen,
        assetPickerOptions,
        isImageEditorOpen,
        imageEditorOptions,
        isNpcModalOpen,
        npcModalOptions,
        isHeroModalOpen,
        heroModalOptions,
        isPlaytestModalOpen,
        playtestModalOptions,
        isProjectHistoryOpen,
        isUnsavedChangesOpen,
        unsavedChangesOptions,
        openQuickSearch: (): void => {
            isQuickSearchOpen.value = true
        },
        closeQuickSearch: (): void => {
            isQuickSearchOpen.value = false
        },
        openValidationReport: (): void => {
            isValidationReportOpen.value = true
        },
        closeValidationReport: (): void => {
            isValidationReportOpen.value = false
        },
        openHelpShortcuts: (): void => {
            isHelpShortcutsOpen.value = true
        },
        closeHelpShortcuts: (): void => {
            isHelpShortcutsOpen.value = false
        },
        openExportModal: (): void => {
            isExportModalOpen.value = true
        },
        closeExportModal: (): void => {
            isExportModalOpen.value = false
        },
        openStyleEditor: (styleId: string | null = null): void => {
            editingExportStyleId.value = styleId
            isStyleEditorOpen.value = true
        },
        closeStyleEditor: (): void => {
            isStyleEditorOpen.value = false
            editingExportStyleId.value = null
        },
        openAssetManager: (): void => {
            isAssetManagerOpen.value = true
        },
        closeAssetManager: (): void => {
            isAssetManagerOpen.value = false
        },
        requestAssetPick: (
            options: IAssetPickerOpenOptions = {}
        ): Promise<IAssetPickResult | null> => {
            assetPickerOptions.value = options
            isAssetPickerOpen.value = true
            return new Promise<IAssetPickResult | null>(resolve => {
                pendingAssetResolver = resolve
            })
        },
        resolveAssetPick: (result: IAssetPickResult | null): void => {
            isAssetPickerOpen.value = false
            const resolver = pendingAssetResolver
            pendingAssetResolver = null
            resolver?.(result)
        },
        openImageEditor: (options: IImageEditorOpenOptions): void => {
            imageEditorOptions.value = options
            isImageEditorOpen.value = true
        },
        closeImageEditor: (): void => {
            isImageEditorOpen.value = false
            imageEditorOptions.value = null
        },
        openNpcFolio: (options: INpcModalOpenOptions = { mode: 'character' }): void => {
            npcModalOptions.value = options
            isNpcModalOpen.value = true
        },
        closeNpcFolio: (): void => {
            isNpcModalOpen.value = false
        },
        openHeroFolio: (options: IHeroModalOpenOptions = {}): void => {
            heroModalOptions.value = options
            isHeroModalOpen.value = true
        },
        closeHeroFolio: (): void => {
            isHeroModalOpen.value = false
        },
        openPlaytest: (options: IPlaytestOpenOptions = {}): void => {
            playtestModalOptions.value = options
            isPlaytestModalOpen.value = true
        },
        closePlaytest: (): void => {
            isPlaytestModalOpen.value = false
        },
        openProjectHistory: (): void => {
            isProjectHistoryOpen.value = true
        },
        closeProjectHistory: (): void => {
            isProjectHistoryOpen.value = false
        },
        requestUnsavedConfirmation: (
            options: IUnsavedConfirmOptions = {}
        ): Promise<UnsavedConfirmDecision> => {
            unsavedChangesOptions.value = options
            isUnsavedChangesOpen.value = true
            return new Promise<UnsavedConfirmDecision>(resolve => {
                pendingUnsavedResolver = resolve
            })
        },
        resolveUnsavedConfirmation: (decision: UnsavedConfirmDecision): void => {
            isUnsavedChangesOpen.value = false
            const resolver = pendingUnsavedResolver
            pendingUnsavedResolver = null
            resolver?.(decision)
        },
    }
}

let sharedModalCoordinator: IModalCoordinator | null = null

export function useModalCoordinator(): IModalCoordinator {
    if (!sharedModalCoordinator) {
        sharedModalCoordinator = createModalCoordinator()
    }
    return sharedModalCoordinator
}

export function resetModalCoordinator(): void {
    sharedModalCoordinator = null
}
