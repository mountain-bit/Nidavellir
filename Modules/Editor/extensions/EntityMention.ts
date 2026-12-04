import { Mark, mergeAttributes } from '@tiptap/core'
import Suggestion, { SuggestionOptions } from '@tiptap/suggestion'

import { t } from '../../../Utils/i18n/translate'
import { IEntityMentionItem } from '../types'
import { ISuggestionProps, MentionSuggestionRenderer } from '../ui/MentionSuggestionRenderer'

export interface IEntityMentionOptions {
    HTMLAttributes: Record<string, unknown>
    getEntities?: () => IEntityMentionItem[]
    suggestion?: Partial<SuggestionOptions<IEntityMentionItem>>
}

function getEntityTypeName(type: string): string {
    switch (type.toLowerCase()) {
        case 'character':
            return t('details.type_character') || 'Postać'
        case 'item':
            return t('details.type_item') || 'Przedmiot'
        case 'trait':
            return t('details.type_stat') || 'Cecha'
        case 'tag':
            return t('details.type_tag') || 'Tag'
        case 'paragraph':
            return t('details.type_paragraph') || 'Paragraf'
        case 'choice':
            return t('details.type_choice') || 'Przeskok'
        case 'scene':
            return t('details.type_scene') || 'Scena'
        case 'location':
        default:
            return t('details.type_location') || 'Lokacja'
    }
}

export const EntityMention = Mark.create<IEntityMentionOptions>({
    name: 'mention',
    priority: 1100,
    inclusive: false,
    excludes: 'mention link',

    addOptions() {
        return {
            HTMLAttributes: {},
            getEntities: (): IEntityMentionItem[] => [],
            suggestion: {
                char: '@',
            },
        }
    },

    addAttributes() {
        return {
            id: {
                default: null,
                parseHTML: (element: HTMLElement): string | null => {
                    const did =
                        element.getAttribute('data-id') || element.getAttribute('data-entity-id')
                    if (did) return did
                    const href = element.getAttribute('href') || ''
                    const match = href.match(/^entity:\/\/[^/]+\/(.+)$/)
                    if (match) {
                        try {
                            return decodeURIComponent(match[1])
                        } catch {
                            return match[1]
                        }
                    }
                    return null
                },
                renderHTML: (attributes: Record<string, unknown>): Record<string, string> => {
                    if (!attributes.id) return {}
                    return {
                        'data-id': String(attributes.id),
                        'data-entity-id': String(attributes.id),
                    }
                },
            },
            type: {
                default: 'location',
                parseHTML: (element: HTMLElement): string => {
                    const dt =
                        element.getAttribute('data-type') ||
                        element.getAttribute('data-entity-type')
                    if (dt) return dt
                    const href = element.getAttribute('href') || ''
                    const match = href.match(/^entity:\/\/([^/]+)\//)
                    if (match) {
                        try {
                            return decodeURIComponent(match[1])
                        } catch {
                            return match[1]
                        }
                    }
                    return 'location'
                },
                renderHTML: (attributes: Record<string, unknown>): Record<string, string> => {
                    return {
                        'data-type': String(attributes.type || 'location'),
                        'data-entity-type': String(attributes.type || 'location'),
                    }
                },
            },
            entityName: {
                default: null,
                parseHTML: (element: HTMLElement): string | null => {
                    return (
                        element.getAttribute('data-entity-name') ||
                        element.getAttribute('data-label') ||
                        null
                    )
                },
                renderHTML: (attributes: Record<string, unknown>): Record<string, string> => {
                    if (!attributes.entityName) return {}
                    return {
                        'data-entity-name': String(attributes.entityName),
                    }
                },
            },
        }
    },

    parseHTML() {
        return [
            {
                tag: 'span[data-entity-id]:not(.description-embed-badge)',
                consuming: true,
            },
            {
                tag: 'span[data-mention]',
                consuming: true,
            },
            {
                tag: 'span.entity-mention-link',
                consuming: true,
            },
            {
                tag: 'span.entity-mention-badge:not(.description-embed-badge)',
                consuming: true,
            },
            {
                tag: 'a[href^="entity://"]',
                consuming: true,
                getAttrs: (dom: HTMLElement | string): false | Record<string, unknown> => {
                    if (typeof dom === 'string') return false
                    const href = dom.getAttribute('href') || ''
                    const match = href.match(/^entity:\/\/([^/]+)\/(.+)$/)
                    if (match) {
                        let entityType = match[1]
                        let entityId = match[2]
                        try {
                            entityType = decodeURIComponent(entityType)
                            entityId = decodeURIComponent(entityId)
                        } catch {
                            // Zachowaj surowe wartości jeśli dekodowanie URI rzuci błąd
                        }
                        return {
                            type: entityType,
                            id: entityId,
                            entityName: dom.getAttribute('data-entity-name') || null,
                        }
                    }
                    return false
                },
            },
        ]
    },

    renderHTML({ mark, HTMLAttributes }) {
        const type = String(mark.attrs.type || 'location').toLowerCase()
        const id = String(mark.attrs.id || '')
        const entities = this.options.getEntities ? this.options.getEntities() : []
        const matched = entities.find(e => e.id === id)
        const entityName = String(matched?.name || mark.attrs.entityName || id || '')
        const typeName = getEntityTypeName(type)

        const tooltip = entityName ? `${typeName}: ${entityName}` : typeName

        return [
            'span',
            mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
                class: `entity-mention-link entity-mention-badge entity-badge-${type}`,
                'data-mention': 'true',
                'data-type': type,
                'data-entity-type': type,
                'data-id': id,
                'data-entity-id': id,
                ...(entityName ? { 'data-entity-name': entityName } : {}),
                title: tooltip,
            }),
            0,
        ]
    },

    addProseMirrorPlugins() {
        if (!this.options.suggestion) {
            return []
        }

        const markName = this.name

        return [
            Suggestion({
                editor: this.editor,
                char: '@',
                ...this.options.suggestion,
                command: ({ editor, range, props }) => {
                    const mentionProps = props as unknown as {
                        id?: string
                        label?: string
                        name?: string
                        type?: string
                    }
                    const id = String(mentionProps.id || '').trim()
                    const label = String(mentionProps.label || mentionProps.name || id).trim()
                    const type = String(mentionProps.type || 'location').trim()

                    editor
                        .chain()
                        .focus()
                        .insertContentAt(range, [
                            {
                                type: 'text',
                                text: label,
                                marks: [
                                    {
                                        type: markName,
                                        attrs: {
                                            id,
                                            type,
                                            entityName: label,
                                        },
                                    },
                                ],
                            },
                            {
                                type: 'text',
                                text: ' ',
                            },
                        ])
                        .run()
                },
            }),
        ]
    },

    addStorage() {
        return {
            markdown: {
                serialize: {
                    open: '[',
                    close(
                        _state: unknown,
                        mark: { attrs: { id?: string; type?: string } }
                    ): string {
                        const type = String(mark.attrs.type || 'location').trim()
                        const id = String(mark.attrs.id || '').trim()
                        return `](entity://${type}/${id})`
                    },
                    expelEnclosingWhitespace: true,
                },
                parse: {
                    // Parsowane automatycznie przez parser linków oraz parseHTML() powyżej
                },
            },
        }
    },
})

export function createEntitySuggestionConfig(
    getEntities: () => IEntityMentionItem[]
): Omit<SuggestionOptions<IEntityMentionItem>, 'editor'> {
    let renderer: MentionSuggestionRenderer | null = null

    return {
        char: '@',
        items: ({ query }: { query: string }): IEntityMentionItem[] => {
            const list = getEntities() || []
            if (!query) {
                return list.slice(0, 7)
            }
            const cleanQuery = query.toLowerCase().trim()
            return list
                .filter(item => {
                    const nameMatch = item.name
                        ? item.name.toLowerCase().includes(cleanQuery)
                        : false
                    const idMatch = item.id ? item.id.toLowerCase().includes(cleanQuery) : false
                    return nameMatch || idMatch
                })
                .slice(0, 7)
        },
        render: (): Record<string, (props: never) => void | boolean> => {
            return {
                onStart: (props: ISuggestionProps): void => {
                    renderer = new MentionSuggestionRenderer()
                    renderer.onStart(props)
                },
                onUpdate: (props: ISuggestionProps): void => {
                    renderer?.onUpdate(props)
                },
                onKeyDown: (props: { event: KeyboardEvent }): boolean => {
                    if (props.event.key === 'Escape') {
                        renderer?.destroy()
                        return true
                    }
                    return renderer?.onKeyDown(props) || false
                },
                onExit: (): void => {
                    renderer?.destroy()
                    renderer = null
                },
            } as Record<string, (props: never) => void | boolean>
        },
    }
}
