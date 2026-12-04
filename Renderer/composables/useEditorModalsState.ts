import { ref } from 'vue'

import type { ICustomTextStyle } from '../../Modules/Editor/types'

export type EditorEntityLinkCategory = 'all' | 'character' | 'location' | 'item' | 'tag' | 'choice'

export interface IEntityLinkChoiceOption {
    id: string
    name: string
    targetTitle?: string
}

export interface IEntityLinkModalOptions {
    initialCategory?: EditorEntityLinkCategory
    initialLabel?: string
    choices?: IEntityLinkChoiceOption[]
}

export type EditorEntityInsertCallback = (payload: {
    type: 'character' | 'location' | 'item' | 'tag' | 'choice'
    id: string
    name: string
    label: string
}) => void

export type EditorEmbedInsertCallback = (payload: {
    type: 'character' | 'location' | 'item'
    id: string
    name: string
    variant: 'summary' | 'full' | 'card'
}) => void

export type CustomStyleSaveCallback = (style: ICustomTextStyle) => void

const isEntityLinkOpen = ref<boolean>(false)
const entityLinkCallback = ref<EditorEntityInsertCallback | null>(null)
const entityLinkOptions = ref<IEntityLinkModalOptions>({})

const isDescriptionEmbedOpen = ref<boolean>(false)
const descriptionEmbedCallback = ref<EditorEmbedInsertCallback | null>(null)

const isCustomStyleOpen = ref<boolean>(false)
const editingStyle = ref<ICustomTextStyle | null>(null)
const customStyleCallback = ref<CustomStyleSaveCallback | null>(null)

const isFontBrowserOpen = ref<boolean>(false)

export function useEditorModalsState(): {
    isEntityLinkOpen: typeof isEntityLinkOpen
    entityLinkOptions: typeof entityLinkOptions
    isDescriptionEmbedOpen: typeof isDescriptionEmbedOpen
    isCustomStyleOpen: typeof isCustomStyleOpen
    editingStyle: typeof editingStyle
    isFontBrowserOpen: typeof isFontBrowserOpen
    openEntityLinkModal: (
        onInsert: EditorEntityInsertCallback,
        options?: IEntityLinkModalOptions
    ) => void
    closeEntityLinkModal: () => void
    submitEntityLink: (payload: Parameters<EditorEntityInsertCallback>[0]) => void
    openDescriptionEmbedModal: (onInsert: EditorEmbedInsertCallback) => void
    closeDescriptionEmbedModal: () => void
    submitDescriptionEmbed: (payload: Parameters<EditorEmbedInsertCallback>[0]) => void
    openCustomStyleModal: (style: ICustomTextStyle | null, onSave: CustomStyleSaveCallback) => void
    closeCustomStyleModal: () => void
    submitCustomStyle: (style: ICustomTextStyle) => void
    openFontBrowserModal: () => void
    closeFontBrowserModal: () => void
} {
    function openEntityLinkModal(
        onInsert: EditorEntityInsertCallback,
        options: IEntityLinkModalOptions = {}
    ): void {
        entityLinkOptions.value = options
        entityLinkCallback.value = onInsert
        isEntityLinkOpen.value = true
    }

    function closeEntityLinkModal(): void {
        isEntityLinkOpen.value = false
        entityLinkCallback.value = null
        entityLinkOptions.value = {}
    }

    function submitEntityLink(payload: Parameters<EditorEntityInsertCallback>[0]): void {
        entityLinkCallback.value?.(payload)
        closeEntityLinkModal()
    }

    function openDescriptionEmbedModal(onInsert: EditorEmbedInsertCallback): void {
        descriptionEmbedCallback.value = onInsert
        isDescriptionEmbedOpen.value = true
    }

    function closeDescriptionEmbedModal(): void {
        isDescriptionEmbedOpen.value = false
        descriptionEmbedCallback.value = null
    }

    function submitDescriptionEmbed(payload: Parameters<EditorEmbedInsertCallback>[0]): void {
        descriptionEmbedCallback.value?.(payload)
        closeDescriptionEmbedModal()
    }

    function openCustomStyleModal(
        style: ICustomTextStyle | null,
        onSave: CustomStyleSaveCallback
    ): void {
        editingStyle.value = style
        customStyleCallback.value = onSave
        isCustomStyleOpen.value = true
    }

    function closeCustomStyleModal(): void {
        isCustomStyleOpen.value = false
        editingStyle.value = null
        customStyleCallback.value = null
    }

    function submitCustomStyle(style: ICustomTextStyle): void {
        customStyleCallback.value?.(style)
        closeCustomStyleModal()
    }

    function openFontBrowserModal(): void {
        isFontBrowserOpen.value = true
    }

    function closeFontBrowserModal(): void {
        isFontBrowserOpen.value = false
    }

    return {
        isEntityLinkOpen,
        entityLinkOptions,
        isDescriptionEmbedOpen,
        isCustomStyleOpen,
        editingStyle,
        isFontBrowserOpen,
        openEntityLinkModal,
        closeEntityLinkModal,
        submitEntityLink,
        openDescriptionEmbedModal,
        closeDescriptionEmbedModal,
        submitDescriptionEmbed,
        openCustomStyleModal,
        closeCustomStyleModal,
        submitCustomStyle,
        openFontBrowserModal,
        closeFontBrowserModal,
    }
}
