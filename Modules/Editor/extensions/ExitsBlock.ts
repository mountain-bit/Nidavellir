import { mergeAttributes, Node } from '@tiptap/core'

import { t } from '../../../Utils/i18n/translate'

export interface IParsedExitBranch {
    label: string
    targetText: string
    targetUrl: string
}

export interface IParsedExitItem {
    name: string
    badges: string[]
    targetText: string
    targetUrl: string
    branches: IParsedExitBranch[]
}

export interface IParsedExitsData {
    title: string
    items: IParsedExitItem[]
}

function extractRawMarkdown(dom: HTMLElement): string {
    const encoded = dom.getAttribute('data-raw-exits') || ''
    if (encoded) {
        try {
            return decodeURIComponent(encoded)
        } catch {
            return encoded
        }
    }
    return dom.textContent || ''
}

function parseMetaBadges(metaSection: string): string[] {
    const badges: string[] = []
    const regex = /\*\(([^)]+)\)\*/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(metaSection)) !== null) {
        const text = match[1].trim()
        if (text) badges.push(text)
    }
    return badges
}

/**
 * Parses raw exits markdown block into structured items for non-editable editor preview.
 */
export function parseExitsMarkdown(raw: string): IParsedExitsData {
    const headingMatch = raw.match(/###\s*([^\n\r]+)/)
    const defaultTitle = t('exits.markdown_title') || 'Przeskoki'
    const title = headingMatch && headingMatch[1].trim() ? headingMatch[1].trim() : defaultTitle

    const items: IParsedExitItem[] = []
    const lines = raw.split(/\r?\n/)

    for (const line of lines) {
        // Sub-item (dice check branch): "  - Wynik 2–6 (Opis) → [§ 12 Cel](entity://paragraph/p_12)"
        const branchMatch = line.match(
            /^\s{2,}-\s*(.+?)\s*(?:→|->)\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))$/
        )
        if (branchMatch && items.length > 0) {
            const label = branchMatch[1].trim()
            const targetText = (branchMatch[2] || branchMatch[4] || '').trim()
            const targetUrl = (branchMatch[3] || '').trim()
            items[items.length - 1].branches.push({ label, targetText, targetUrl })
            continue
        }

        // Top-level item with direct target: "- **Nazwa** *(Meta)* → [§ 5 Cel](entity://paragraph/p_5)"
        const directMatch = line.match(
            /^-\s*\*\*([^*]+)\*\*(.*?)\s*(?:→|->)\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*))$/
        )
        if (directMatch) {
            const name = directMatch[1].trim()
            const badges = parseMetaBadges(directMatch[2] || '')
            const targetText = (directMatch[3] || directMatch[5] || '').trim()
            const targetUrl = (directMatch[4] || '').trim()
            items.push({ name, badges, targetText, targetUrl, branches: [] })
            continue
        }

        // Top-level item header (e.g., dice check with branches below): "- **Nazwa** *(Meta)* *(Rzut: 2k6)*"
        const groupMatch = line.match(/^-\s*\*\*([^*]+)\*\*(.*)$/)
        if (groupMatch) {
            const name = groupMatch[1].trim()
            const badges = parseMetaBadges(groupMatch[2] || '')
            items.push({ name, badges, targetText: '', targetUrl: '', branches: [] })
        }
    }

    return { title, items }
}

export const ExitsBlock = Node.create({
    name: 'exitsBlock',
    group: 'block',
    atom: true,
    selectable: true,
    draggable: false,

    addAttributes() {
        return {
            rawMarkdown: {
                default: '',
                parseHTML: (el: HTMLElement): string => extractRawMarkdown(el),
                renderHTML: (attrs: Record<string, unknown>): Record<string, string> => {
                    if (!attrs.rawMarkdown) return {}
                    return {
                        'data-raw-exits': encodeURIComponent(String(attrs.rawMarkdown)),
                    }
                },
            },
        }
    },

    parseHTML() {
        return [
            {
                tag: 'div[data-exits-block="true"]',
                getAttrs: (dom: HTMLElement | string): false | { rawMarkdown: string } => {
                    if (typeof dom === 'string') return false
                    return { rawMarkdown: extractRawMarkdown(dom) }
                },
            },
            {
                tag: 'div.exits-block-card',
                getAttrs: (dom: HTMLElement | string): false | { rawMarkdown: string } => {
                    if (typeof dom === 'string') return false
                    return { rawMarkdown: extractRawMarkdown(dom) }
                },
            },
        ]
    },

    renderHTML({ node, HTMLAttributes }) {
        const rawMarkdown = String(node.attrs.rawMarkdown || '')
        const data = parseExitsMarkdown(rawMarkdown)

        let listSpec: unknown[]
        if (data.items.length > 0) {
            const itemSpecs = data.items.map(item => {
                const headerChildren: unknown[] = [
                    ['span', { class: 'font-bold text-emerald-200' }, item.name],
                    ...item.badges.map(b => [
                        'span',
                        {
                            class: 'px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-300 border border-zinc-700/60 text-[10px]',
                        },
                        b,
                    ]),
                ]

                if (item.targetText) {
                    headerChildren.push(['span', { class: 'text-zinc-400' }, '→'])
                    headerChildren.push([
                        'span',
                        {
                            class: 'px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-200 border border-emerald-700/50 font-mono text-[11px]',
                        },
                        item.targetText,
                    ])
                }

                const children: unknown[] = [
                    'li',
                    { class: 'py-1 space-y-1' },
                    [
                        'div',
                        { class: 'flex flex-wrap items-center gap-1.5 text-xs' },
                        ...headerChildren,
                    ],
                ]

                if (item.branches.length > 0) {
                    const branchSpecs = item.branches.map(br => [
                        'li',
                        { class: 'flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-300' },
                        ['span', { class: 'text-purple-300 font-medium' }, br.label],
                        ['span', { class: 'text-zinc-500' }, '→'],
                        [
                            'span',
                            {
                                class: 'px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-200 border border-emerald-700/50 font-mono text-[10px]',
                            },
                            br.targetText || t('combat.target_paragraph') || 'Paragraf docelowy',
                        ],
                    ])
                    children.push([
                        'ul',
                        {
                            class: 'list-none pl-3 ml-1 border-l border-emerald-800/50 space-y-1 m-0',
                        },
                        ...branchSpecs,
                    ])
                }

                return children
            })

            listSpec = ['ul', { class: 'list-none space-y-1.5 pl-0 m-0' }, ...itemSpecs]
        } else {
            listSpec = [
                'div',
                {
                    class: 'py-2 px-3 rounded bg-zinc-900/50 border border-zinc-800 text-xs italic text-zinc-400 my-1',
                },
                t('exits.no_exits_defined') || 'Brak zdefiniowanych przeskoków.',
            ]
        }

        const exitsBadgeText = t('exits.badge') || 'Przeskoki'

        return [
            'div',
            mergeAttributes(
                {
                    class: 'exits-block-card my-4 p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/25 via-[#1b1c20] to-[#16171a] border border-emerald-600/40 shadow-sm select-none cursor-default font-sans text-zinc-200',
                    'data-exits-block': 'true',
                    'data-raw-exits': encodeURIComponent(rawMarkdown),
                    contenteditable: 'false',
                },
                HTMLAttributes
            ),
            // Header
            [
                'div',
                {
                    class: 'flex items-center justify-between gap-2 pb-2.5 border-b border-[#2e3037] mb-2.5',
                },
                [
                    'div',
                    { class: 'flex items-center gap-2 min-w-0' },
                    [
                        'span',
                        {
                            class: 'text-emerald-400 font-bold inline-flex items-center justify-center shrink-0 w-4 h-4',
                            'aria-hidden': 'true',
                        },
                        [
                            'svg',
                            {
                                class: 'w-4 h-4',
                                fill: 'none',
                                stroke: 'currentColor',
                                viewBox: '0 0 24 24',
                            },
                            [
                                'path',
                                {
                                    d: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
                                    'stroke-width': '1.8',
                                    'stroke-linecap': 'round',
                                    'stroke-linejoin': 'round',
                                },
                            ],
                        ],
                    ],
                    [
                        'span',
                        {
                            class: 'text-xs font-bold text-emerald-200 uppercase tracking-wide truncate',
                        },
                        data.title,
                    ],
                ],
                [
                    'span',
                    {
                        class: 'px-2 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-bold tracking-wider uppercase shrink-0',
                    },
                    exitsBadgeText,
                ],
            ],
            // Exits list
            listSpec,
            // Footer Note
            [
                'div',
                {
                    class: 'pt-2 mt-3 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-400',
                },
                [
                    'span',
                    {},
                    t('exits.editor_description') ||
                        'Edycja przeskoków, warunków i rzutów kością dostępna w panelu bocznym (Sekcja przeskoków).',
                ],
            ],
        ]
    },

    addStorage() {
        return {
            markdown: {
                serialize(
                    state: { write: (text: string) => void; closeBlock: (node: unknown) => void },
                    node: { attrs: { rawMarkdown?: string } }
                ): void {
                    const raw = node.attrs.rawMarkdown || ''
                    if (raw) {
                        state.write('\n\n' + raw.trim() + '\n\n')
                        state.closeBlock(node)
                    }
                },
                parse: {},
            },
        }
    },
})
