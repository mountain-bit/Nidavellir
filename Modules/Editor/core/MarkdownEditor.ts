import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from 'tiptap-markdown'

import { DescriptionTransclusionService } from '../../../Services/markdown/DescriptionTransclusionService'
import { t } from '../../../Utils/i18n/translate'
import { CombatBlock } from '../extensions/CombatBlock'
import { CustomImage } from '../extensions/CustomImage'
import { CustomStyleMark } from '../extensions/CustomStyleMark'
import { CustomUnderline } from '../extensions/CustomUnderline'
import { DescriptionEmbed } from '../extensions/DescriptionEmbed'
import { DialogBlock } from '../extensions/DialogBlock'
import { createEntitySuggestionConfig, EntityMention } from '../extensions/EntityMention'
import { ExitsBlock } from '../extensions/ExitsBlock'
import { EntitySyncService } from '../services/EntitySyncService'
import { CustomStylesService } from '../styles/CustomStylesService'
import {
    DescriptionEmbedType,
    DescriptionEmbedVariant,
    IActiveFormatting,
    ICustomTextStyle,
    IDescriptionEmbedAttrs,
    IDocumentEntities,
    IEntityMentionItem,
    IMarkdownEditorOptions,
} from '../types'

/**
 * Wyciąga czystą nazwę encji usuwając prefiks przed dwukropkiem (np. "Opis: Miecz" -> "Miecz").
 */
function extractEntityName(text: string): string {
    if (!text || typeof text !== 'string') return ''
    const trimmed = text.trim()
    const colonIndex = trimmed.indexOf(':')
    if (colonIndex > 0 && colonIndex < trimmed.length - 1) {
        return trimmed.slice(colonIndex + 1).trim()
    }
    return trimmed
}

/**
 * Zwraca zlokalizowany prefiks opisu dla aktywnego języka (np. "Opis:", "Description:").
 */
function getLocalizedDescriptionPrefix(): string {
    try {
        const desc = t('project.description')
        if (desc && desc !== 'project.description') {
            return `${desc}:`
        }
    } catch {
        // Fallback w środowiskach bez i18n
    }
    return 'Opis:'
}

interface IMarkdownStorage {
    markdown?: {
        getMarkdown?: () => string
    }
}

interface IEditorChainedCommands {
    toggleUnderline: () => { run: () => boolean }
    toggleCustomStyle: (styleId: string) => { run: () => boolean }
    unsetCustomStyle: () => { run: () => boolean }
}

interface IEditorCommands {
    toggleDialog?: () => boolean
}

export class MarkdownEditor {
    private editor: Editor | null = null
    private container: HTMLElement
    private options: IMarkdownEditorOptions
    private isUpdatingInternally: boolean = false

    constructor(options: IMarkdownEditorOptions) {
        this.options = options
        this.container = options.element
        this.initEditor()
    }

    private initEditor(): void {
        const getEntities = this.options.getProjectEntities || ((): IEntityMentionItem[] => [])
        const customStyles = this.options.getCustomStyles
            ? this.options.getCustomStyles()
            : CustomStylesService.getStyles()
        CustomStylesService.injectStyleSheet(customStyles)

        this.editor = new Editor({
            element: this.container,
            editable: this.options.editable !== undefined ? this.options.editable : true,
            extensions: [
                StarterKit.configure({
                    heading: {
                        levels: [1, 2, 3, 4, 5],
                    },
                    underline: false,
                }),
                CustomUnderline,
                CustomStyleMark,
                DialogBlock,
                CustomImage,
                DescriptionEmbed,
                CombatBlock,
                ExitsBlock,
                Markdown.configure({
                    html: true,
                    tightLists: true,
                    bulletListMarker: '-',
                    breaks: true,
                }),
                EntityMention.configure({
                    getEntities,
                    suggestion: createEntitySuggestionConfig(getEntities),
                }),
            ],
            content: this.options.initialContent
                ? DescriptionTransclusionService.preprocessForEditor(this.options.initialContent)
                : '',
            editorProps: {
                attributes: {
                    class: 'gamebook-prose prose prose-invert max-w-none focus:outline-none min-h-[200px] text-sm leading-relaxed text-[#e4e4e7] p-6 font-sans',
                    spellcheck: 'false',
                },
                handleTextInput: (view, from, to, text): boolean => {
                    // Tylko znaki słowne (litery/cyfry, w tym polskie znaki) rozszerzają wzmiankę na jej granicy;
                    // spacje i znaki interpunkcyjne pozostają poza linkiem.
                    if (!/^[\p{L}\p{N}]+$/u.test(text)) {
                        return false
                    }

                    const { state } = view
                    const mentionType = state.schema.marks.mention
                    if (!mentionType) return false

                    const $from = state.doc.resolve(from)
                    const $to = state.doc.resolve(to)

                    // Jeśli kursor jest już wewnątrz wzmianki, ProseMirror sam zachowa znacznik
                    if (from === to && $from.marks().some(m => m.type === mentionType)) {
                        return false
                    }

                    // Szukaj przylegającego znacznika wzmianki (koniec słowa, zaznaczona końcówka lub początek słowa)
                    const adjacentMark =
                        $from.nodeBefore?.marks.find(m => m.type === mentionType) ||
                        (from < to
                            ? $from.nodeAfter?.marks.find(m => m.type === mentionType)
                            : undefined) ||
                        $to.nodeAfter?.marks.find(m => m.type === mentionType)

                    if (!adjacentMark) {
                        return false
                    }

                    const baseMarks = $from.marks().filter(m => m.type !== mentionType)
                    const nextMarks = adjacentMark.addToSet(baseMarks)
                    const tr = state.tr.replaceWith(from, to, state.schema.text(text, nextMarks))
                    view.dispatch(tr)
                    return true
                },
                handleClick: (_view, pos, event): boolean => {
                    const mouseEvent = event as MouseEvent
                    const target = mouseEvent.target as HTMLElement
                    const embedBadge = target?.closest?.(
                        '.description-embed-badge, .description-embed-card, [data-description-embed="true"]'
                    ) as HTMLElement
                    if (embedBadge && this.options.onDescriptionEmbedClick) {
                        const id = embedBadge.getAttribute('data-id') || ''
                        const type = (embedBadge.getAttribute('data-type') ||
                            'item') as DescriptionEmbedType
                        const variant = (embedBadge.getAttribute('data-variant') ||
                            'text') as DescriptionEmbedVariant
                        const name =
                            embedBadge.getAttribute('data-name') ||
                            embedBadge.getAttribute('data-label') ||
                            ''
                        const rect =
                            typeof embedBadge.getBoundingClientRect === 'function'
                                ? embedBadge.getBoundingClientRect()
                                : undefined
                        const clientPoint =
                            mouseEvent.clientX !== undefined
                                ? { x: mouseEvent.clientX, y: mouseEvent.clientY }
                                : undefined
                        this.options.onDescriptionEmbedClick({
                            id,
                            type,
                            variant,
                            name,
                            pos,
                            rect,
                            clientPoint,
                        })
                        return true
                    }

                    const badge = target?.closest?.(
                        '.entity-mention-link, .entity-mention-badge:not(.description-embed-badge)'
                    ) as HTMLElement
                    if (badge && this.options.onEntityClick) {
                        const id =
                            badge.getAttribute('data-entity-id') ||
                            badge.getAttribute('data-id') ||
                            ''
                        const type = (badge.getAttribute('data-entity-type') ||
                            badge.getAttribute('data-type') ||
                            'location') as IEntityMentionItem['type']
                        const label =
                            badge.textContent?.trim() ||
                            badge.getAttribute('data-label') ||
                            badge.getAttribute('data-entity-name') ||
                            id
                        const rect =
                            typeof badge.getBoundingClientRect === 'function'
                                ? badge.getBoundingClientRect()
                                : undefined
                        const clientPoint =
                            mouseEvent.clientX !== undefined
                                ? { x: mouseEvent.clientX, y: mouseEvent.clientY }
                                : undefined
                        this.options.onEntityClick({
                            id,
                            name: badge.getAttribute('data-entity-name') || label,
                            type,
                            label,
                            pos,
                            rect,
                            clientPoint,
                        })
                        return true
                    }
                    return false
                },
                handleDOMEvents: {
                    dblclick: (view, event): boolean => {
                        const mouseEvent = event as MouseEvent
                        const target = mouseEvent.target as HTMLElement
                        const mentionEl = target?.closest?.(
                            '.entity-mention-link, .entity-mention-badge:not(.description-embed-badge)'
                        ) as HTMLElement
                        if (mentionEl && this.options.onEntityDoubleClick) {
                            const id =
                                mentionEl.getAttribute('data-entity-id') ||
                                mentionEl.getAttribute('data-id') ||
                                ''
                            const type = (mentionEl.getAttribute('data-entity-type') ||
                                mentionEl.getAttribute('data-type') ||
                                'location') as IEntityMentionItem['type']
                            const label =
                                mentionEl.textContent?.trim() ||
                                mentionEl.getAttribute('data-label') ||
                                mentionEl.getAttribute('data-entity-name') ||
                                id
                            let pos: number | undefined
                            try {
                                pos = view.posAtDOM(mentionEl, 0)
                            } catch {
                                pos = undefined
                            }
                            const rect =
                                typeof mentionEl.getBoundingClientRect === 'function'
                                    ? mentionEl.getBoundingClientRect()
                                    : undefined
                            const clientPoint =
                                mouseEvent.clientX !== undefined
                                    ? { x: mouseEvent.clientX, y: mouseEvent.clientY }
                                    : undefined
                            mouseEvent.preventDefault()
                            this.options.onEntityDoubleClick({
                                id,
                                name: mentionEl.getAttribute('data-entity-name') || label,
                                type,
                                label,
                                pos,
                                rect,
                                clientPoint,
                            })
                            return true
                        }
                        return false
                    },
                },
            },
            onUpdate: ({ editor }): void => {
                if (this.isUpdatingInternally) return

                const markdown = this.getMarkdown()
                const entities = EntitySyncService.extractReferencedEntities(editor)

                if (this.options.onUpdate) {
                    this.options.onUpdate(markdown, entities)
                }
            },
            onSelectionUpdate: (): void => {
                if (this.options.onSelectionUpdate) {
                    this.options.onSelectionUpdate(this.getActiveFormatting())
                }
            },
        })
    }

    public isReady(): boolean {
        return Boolean(this.editor && !this.editor.isDestroyed)
    }

    /**
     * Dynamicznie aktualizuje wstrzyknięte style niestandardowe dla edytora.
     */
    public updateCustomStyles(styles?: ICustomTextStyle[]): void {
        const customStyles =
            styles ||
            (this.options.getCustomStyles
                ? this.options.getCustomStyles()
                : CustomStylesService.getStyles())
        CustomStylesService.injectStyleSheet(customStyles)
    }

    public getMarkdown(): string {
        if (!this.isReady() || !this.editor) return ''
        const storage = (this.editor.storage as IMarkdownStorage).markdown
        let md = ''
        if (storage && typeof storage.getMarkdown === 'function') {
            md = storage.getMarkdown() || ''
        } else {
            md = this.editor.getText() || ''
        }
        return DescriptionTransclusionService.postprocessFromEditor(md)
    }

    public setMarkdown(content: string): void {
        if (!this.isReady() || !this.editor) return
        this.isUpdatingInternally = true
        try {
            const preprocessed = DescriptionTransclusionService.preprocessForEditor(content || '')
            this.editor.commands.setContent(preprocessed)
        } finally {
            this.isUpdatingInternally = false
        }
    }

    public insertDescriptionEmbed(attrs: IDescriptionEmbedAttrs): boolean {
        if (!this.isReady() || !this.editor) return false
        const cleanName = extractEntityName(attrs.name || attrs.id)
        const prefix = getLocalizedDescriptionPrefix()
        const label = attrs.label || `${prefix} ${cleanName}`
        return (
            this.editor
                .chain()
                .focus()
                .insertContent({
                    type: 'descriptionEmbed',
                    attrs: {
                        id: attrs.id,
                        type: attrs.type,
                        variant: attrs.variant || 'text',
                        name: cleanName,
                        label,
                    },
                })
                .insertContent(' ')
                .run() ?? false
        )
    }

    public updateDescriptionEmbed(pos: number, attrs: Partial<IDescriptionEmbedAttrs>): boolean {
        if (!this.isReady() || !this.editor) return false
        const targetPos = this.findNodePos(pos, 'descriptionEmbed') ?? pos
        const cleanName = attrs.name ? extractEntityName(attrs.name) : undefined
        const updateAttrs: Record<string, unknown> = { ...attrs }
        if (cleanName) {
            updateAttrs.name = cleanName
            if (!updateAttrs.label) {
                const prefix = getLocalizedDescriptionPrefix()
                updateAttrs.label = `${prefix} ${cleanName}`
            }
        }
        return (
            this.editor
                .chain()
                .focus()
                .setNodeSelection(targetPos)
                .updateAttributes('descriptionEmbed', updateAttrs)
                .run() ?? false
        )
    }

    public removeDescriptionEmbed(pos: number): boolean {
        if (!this.isReady() || !this.editor) return false
        const targetPos = this.findNodePos(pos, 'descriptionEmbed') ?? pos
        return (
            this.editor.chain().focus().setNodeSelection(targetPos).deleteSelection().run() ?? false
        )
    }

    public getExtractedEntities(): IDocumentEntities {
        if (!this.isReady() || !this.editor) {
            return { locations: [], characters: [], tags: [], traits: [] }
        }
        return EntitySyncService.extractReferencedEntities(this.editor)
    }

    public getProjectEntities(): IEntityMentionItem[] {
        return this.options.getProjectEntities ? this.options.getProjectEntities() : []
    }

    public getSelectedText(): string {
        if (!this.isReady() || !this.editor) return ''
        const { from, to } = this.editor.state.selection
        if (from === to) return ''
        return this.editor.state.doc.textBetween(from, to, ' ')
    }

    public insertEntity(item: IEntityMentionItem, customLabel?: string): void {
        if (!this.isReady() || !this.editor) return
        const label = customLabel?.trim() || item.name
        this.editor
            .chain()
            .focus()
            .insertContent([
                {
                    type: 'text',
                    text: label,
                    marks: [
                        {
                            type: 'mention',
                            attrs: {
                                id: item.id,
                                type: item.type,
                                entityName: item.name,
                            },
                        },
                    ],
                },
                { type: 'text', text: ' ' },
            ])
            .run()
    }

    public linkSelectionToEntity(item: IEntityMentionItem, customLabel?: string): boolean {
        if (!this.isReady() || !this.editor) return false
        const selectedText = this.getSelectedText().trim()
        const label = customLabel?.trim() || selectedText || item.name
        return (
            this.editor
                .chain()
                .focus()
                .insertContent({
                    type: 'text',
                    text: label,
                    marks: [
                        {
                            type: 'mention',
                            attrs: {
                                id: item.id,
                                type: item.type,
                                entityName: item.name,
                            },
                        },
                    ],
                })
                .run() ?? false
        )
    }

    public updateEntityMention(
        pos: number,
        item: { id: string; name: string; type: string },
        newLabel: string
    ): boolean {
        if (!this.isReady() || !this.editor) return false
        const range = this.findMentionMarkRange(pos)
        if (!range) return false
        const label = newLabel?.trim() || item.name
        return (
            this.editor
                .chain()
                .focus()
                .insertContentAt(
                    { from: range.from, to: range.to },
                    {
                        type: 'text',
                        text: label,
                        marks: [
                            {
                                type: 'mention',
                                attrs: {
                                    id: item.id,
                                    type: item.type,
                                    entityName: item.name,
                                },
                            },
                        ],
                    }
                )
                .run() ?? false
        )
    }

    public unlinkEntityMention(pos: number, fallbackText?: string): boolean {
        if (!this.isReady() || !this.editor) return false
        const range = this.findMentionMarkRange(pos)
        if (!range) return false
        const text = fallbackText ?? range.text
        return (
            this.editor
                .chain()
                .focus()
                .setTextSelection({ from: range.from, to: range.to })
                .unsetMark('mention')
                .insertContentAt({ from: range.from, to: range.to }, text)
                .run() ?? false
        )
    }

    /**
     * Wyszukuje pełny zakres (from..to) markera wzmianki (`mention`) w pobliżu podanej pozycji w dokumencie.
     */
    private findMentionMarkRange(pos: number): { from: number; to: number; text: string } | null {
        if (!this.isReady() || !this.editor) return null
        const doc = this.editor.state.doc
        const mentionType = this.editor.schema.marks.mention
        if (!mentionType) return null

        const docSize = doc.content.size
        const clampedPos = Math.max(0, Math.min(pos, docSize))

        let matchedRange: { from: number; to: number; text: string } | null = null

        doc.descendants((node, nodePos) => {
            if (matchedRange) return false
            if (!node.isText || !node.marks?.length) return true
            const mark = node.marks.find(m => m.type === mentionType)
            if (!mark) return true

            const start = nodePos
            const end = nodePos + node.nodeSize
            if (clampedPos >= start && clampedPos <= end) {
                // Rozszerz zakres na sąsiadujące węzły tekstowe z tym samym markerem wzmianki
                let rangeFrom = start
                let rangeTo = end
                let fullText = node.text || ''

                const $start = doc.resolve(start)
                const parent = $start.parent
                const parentStart = $start.start()
                let offset = 0
                const segments: Array<{
                    from: number
                    to: number
                    text: string
                    matches: boolean
                }> = []
                parent.forEach(child => {
                    const childFrom = parentStart + offset
                    const childTo = childFrom + child.nodeSize
                    const childMark = child.isText
                        ? child.marks.find(
                              m =>
                                  m.type === mentionType &&
                                  m.attrs.id === mark.attrs.id &&
                                  m.attrs.type === mark.attrs.type
                          )
                        : undefined
                    segments.push({
                        from: childFrom,
                        to: childTo,
                        text: child.text || '',
                        matches: Boolean(childMark),
                    })
                    offset += child.nodeSize
                })

                const idx = segments.findIndex(s => s.from === start && s.to === end)
                if (idx >= 0) {
                    let left = idx
                    while (left > 0 && segments[left - 1].matches) left--
                    let right = idx
                    while (right < segments.length - 1 && segments[right + 1].matches) right++
                    rangeFrom = segments[left].from
                    rangeTo = segments[right].to
                    fullText = segments
                        .slice(left, right + 1)
                        .map(s => s.text)
                        .join('')
                }

                matchedRange = { from: rangeFrom, to: rangeTo, text: fullText }
                return false
            }
            return true
        })

        return matchedRange
    }

    /**
     * Wyszukuje dokładną pozycję węzła atomowego (np. 'mention' lub 'descriptionEmbed')
     * w pobliżu wskazanego indeksu pozycji z ProseMirror/DOM handleClick.
     */
    private findNodePos(pos: number, nodeTypeName: string): number | null {
        if (!this.isReady() || !this.editor) return null
        const doc = this.editor.state.doc
        if (pos >= 0 && pos < doc.content.size) {
            const node = doc.nodeAt(pos)
            if (node && node.type.name === nodeTypeName) return pos
        }
        if (pos > 0) {
            const prevNode = doc.nodeAt(pos - 1)
            if (prevNode && prevNode.type.name === nodeTypeName) return pos - 1
        }
        const $pos = doc.resolve(Math.min(pos, doc.content.size))
        if ($pos.nodeAfter && $pos.nodeAfter.type.name === nodeTypeName) {
            return $pos.pos
        }
        if ($pos.nodeBefore && $pos.nodeBefore.type.name === nodeTypeName) {
            return $pos.pos - $pos.nodeBefore.nodeSize
        }
        return null
    }

    // Formatting Toolbar Helpers
    public setParagraph(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().setParagraph().run() ?? false
    }

    public toggleBold(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleBold().run() ?? false
    }

    public toggleItalic(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleItalic().run() ?? false
    }

    public toggleUnderline(): boolean {
        if (!this.isReady() || !this.editor) return false
        return (
            (this.editor.chain().focus() as unknown as IEditorChainedCommands)
                .toggleUnderline()
                .run() ?? false
        )
    }

    public toggleStrike(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleStrike().run() ?? false
    }

    public toggleHeading(level: 1 | 2 | 3 | 4 | 5): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleHeading({ level }).run() ?? false
    }

    public toggleBulletList(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleBulletList().run() ?? false
    }

    public toggleOrderedList(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleOrderedList().run() ?? false
    }

    public toggleBlockquote(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().toggleBlockquote().run() ?? false
    }

    public toggleDialog(): boolean {
        if (!this.isReady() || !this.editor) return false
        this.editor.commands.focus()
        return (this.editor.commands as unknown as IEditorCommands).toggleDialog?.() ?? false
    }

    public setImage(options: { src: string; alt?: string; title?: string }): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().setImage(options).run() ?? false
    }

    public updateImage(
        pos: number,
        options: { src: string; alt?: string; title?: string }
    ): boolean {
        if (!this.isReady() || !this.editor) return false
        return (
            this.editor
                .chain()
                .focus()
                .setNodeSelection(pos)
                .updateAttributes('image', options)
                .run() ?? false
        )
    }

    public toggleCustomStyle(styleId: string): boolean {
        if (!this.isReady() || !this.editor) return false
        return (
            (this.editor.chain().focus() as unknown as IEditorChainedCommands)
                ?.toggleCustomStyle(styleId)
                .run() ?? false
        )
    }

    public unsetCustomStyle(): boolean {
        if (!this.isReady() || !this.editor) return false
        return (
            (this.editor.chain().focus() as unknown as IEditorChainedCommands)
                ?.unsetCustomStyle()
                .run() ?? false
        )
    }

    public getActiveCustomStyle(): string | null {
        if (!this.isReady() || !this.editor) return null
        const attrs = this.editor.getAttributes('customStyle')
        return attrs?.styleId || null
    }

    public undo(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().undo().run() ?? false
    }

    public redo(): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.chain().focus().redo().run() ?? false
    }

    public isActive(name: string, attrs?: Record<string, unknown>): boolean {
        if (!this.isReady() || !this.editor) return false
        return this.editor.isActive(name, attrs) ?? false
    }

    public getActiveFormatting(): IActiveFormatting {
        if (!this.isReady() || !this.editor) return {}
        return {
            bold: this.editor.isActive('bold'),
            italic: this.editor.isActive('italic'),
            underline: this.editor.isActive('underline'),
            strike: this.editor.isActive('strike'),
            paragraph: this.editor.isActive('paragraph'),
            h1: this.editor.isActive('heading', { level: 1 }),
            h2: this.editor.isActive('heading', { level: 2 }),
            h3: this.editor.isActive('heading', { level: 3 }),
            h4: this.editor.isActive('heading', { level: 4 }),
            h5: this.editor.isActive('heading', { level: 5 }),
            bulletList: this.editor.isActive('bulletList'),
            orderedList: this.editor.isActive('orderedList'),
            blockquote: this.editor.isActive('blockquote'),
            dialog: this.editor.isActive('dialog'),
            customStyle: this.editor.isActive('customStyle'),
            activeCustomStyleId: this.getActiveCustomStyle(),
        }
    }

    public focus(): void {
        if (!this.isReady() || !this.editor) return
        this.editor.commands.focus()
    }

    public getWordCount(): number {
        if (!this.isReady() || !this.editor) return 0
        const text = this.editor.getText().trim()
        if (!text) return 0
        return text.split(/\s+/).filter(Boolean).length
    }

    public getCharacterCount(): number {
        if (!this.isReady() || !this.editor) return 0
        return this.editor.getText().length
    }

    public getRawEditor(): Editor | null {
        return this.editor
    }

    public setEditable(editable: boolean): void {
        if (!this.isReady() || !this.editor) return
        this.editor.setEditable(editable)
    }

    public isEditable(): boolean {
        return this.isReady() && Boolean(this.editor?.isEditable)
    }

    public destroy(): void {
        if (this.editor) {
            this.editor.destroy()
            this.editor = null
        }
        this.options = {} as IMarkdownEditorOptions
    }
}
