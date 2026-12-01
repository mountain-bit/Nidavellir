import type { Project } from '../../Model/Project'
import { lookupFileInCache } from '../../Utils/fs/pathSanitizer'
import { t, type TranslationKey } from '../../Utils/i18n/translate'
import { escapeHtml } from '../../Utils/ui/htmlTemplates'

export type QuickSearchCategory =
    'all' | 'paragraphs' | 'scenes' | 'characters' | 'locations' | 'items' | 'rules' | 'tags'

export type QuickSearchEntityType =
    | 'paragraph'
    | 'scene'
    | 'character'
    | 'template'
    | 'location'
    | 'item'
    | 'stat'
    | 'skill'
    | 'parameter'
    | 'feature'
    | 'tag'
    | 'player_character'

export interface IQuickSearchCandidate {
    id: string
    number?: number
    title: string
    description: string
    category: Exclude<QuickSearchCategory, 'all'>
    type: QuickSearchEntityType
    typeLabel: string
    icon: string
    badgeColor: string
    actionText: string
    tags?: string[]
    locationName?: string
    charNames?: string[]
    modifiers?: string[]
    entity: unknown
}

export interface IQuickSearchSource {
    project?: Project | { value?: Project }
    projectParagraphs?: unknown[]
    projectScenes?: unknown[]
    projectCharacters?: unknown[]
    projectTemplates?: unknown[]
    projectLocations?: unknown[]
    projectItems?: unknown[]
    items?: unknown[]
    projectStats?: unknown[]
    projectSkills?: unknown[]
    projectParameters?: unknown[]
    projectFeatures?: unknown[]
    projectTags?: unknown[]
    playerCharacter?: unknown
    projectData?: Record<string, unknown>
    files?: Record<string, string>
}

interface IDescriptionLike {
    getSummary?: () => string
    getFilePath?: () => string
    summary?: string
    filePath?: string
    textPath?: string
}

interface IEntityLike {
    id?: string
    name?: string
    title?: string
    number?: number
    color?: string
    category?: string
    content?: unknown
    description?: unknown
    tags?: unknown[]
    modifiers?: Array<{ targetName?: string; name?: string; operator?: string; value?: unknown }>
    getId?: () => string
    getName?: () => string
    getTitle?: () => string
    getNumber?: () => number
    getDisplayNumber?: () => number
    getIsStart?: () => boolean
    getIsEnd?: () => boolean
    getColor?: () => string
    getCategory?: () => string
    getContent?: () => unknown
    getDescription?: () => unknown
    getTags?: () => unknown[]
    getLocation?: () => IEntityLike | null
    getCharacters?: () => IEntityLike[]
    getModifiers?: () => Array<{
        targetName?: string
        name?: string
        operator?: string
        value?: unknown
    }>
}

export function getEntityText(desc: unknown, filesCache?: Record<string, string>): string {
    if (!desc) return ''
    if (typeof desc === 'string') return desc
    const d = desc as IDescriptionLike
    if (filesCache) {
        const filePath =
            typeof d.getFilePath === 'function' ? d.getFilePath() : d.filePath || d.textPath || ''
        if (filePath) {
            const fileText = lookupFileInCache(filesCache, filePath)
            if (fileText) return fileText
        }
    }
    if (typeof d.getSummary === 'function') {
        const summary = d.getSummary()
        if (summary) return summary
    }
    if (typeof d.summary === 'string' && d.summary) return d.summary
    return ''
}

export function highlightMatch(text: string, query: string): string {
    if (!text) return ''
    const safeText = escapeHtml(text)
    const trimmedQuery = (query || '').trim()
    if (!trimmedQuery) return safeText

    const escapedQuery = trimmedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    try {
        const regex = new RegExp(`(${escapedQuery})`, 'gi')
        return safeText.replace(
            regex,
            '<mark class="bg-blue-500/30 text-blue-200 font-semibold rounded px-0.5">$1</mark>'
        )
    } catch {
        return safeText
    }
}

function resolveText(key: string, fallback: string): string {
    const res = t(key as TranslationKey)
    if (res && res !== key) return res
    return fallback
}

function extractProjectInstance(source: IQuickSearchSource | Project): Project | null {
    if (typeof (source as Project).getParagraphs === 'function') {
        return source as Project
    }
    const maybeProj = (source as IQuickSearchSource).project
    if (!maybeProj) return null
    if (typeof (maybeProj as Project).getParagraphs === 'function') {
        return maybeProj as Project
    }
    const unwrapped = (maybeProj as { value?: Project }).value
    if (unwrapped && typeof unwrapped.getParagraphs === 'function') {
        return unwrapped
    }
    return null
}

function readList(
    source: IQuickSearchSource,
    key: keyof IQuickSearchSource,
    fallbackProjectGetter?: () => unknown[]
): IEntityLike[] {
    const direct = source[key]
    if (Array.isArray(direct)) return direct as IEntityLike[]
    const fromData = source.projectData?.[key as string]
    if (Array.isArray(fromData)) return fromData as IEntityLike[]
    if (fallbackProjectGetter) {
        return (fallbackProjectGetter() || []) as IEntityLike[]
    }
    return []
}

export function getAllProjectObjects(
    source: IQuickSearchSource | Project | null | undefined,
    filesCache?: Record<string, string>
): IQuickSearchCandidate[] {
    if (!source) return []

    const proj = extractProjectInstance(source)
    const ctx = source as IQuickSearchSource
    const effectiveFiles =
        filesCache ?? ctx.files ?? (ctx.projectData?.files as Record<string, string> | undefined)
    const items: IQuickSearchCandidate[] = []

    const paragraphLabel = resolveText('left_panel.paragraphs', 'Paragraf')
    const paragraphs = readList(ctx, 'projectParagraphs', () => proj?.getParagraphs() || [])
    for (const p of paragraphs) {
        if (!p) continue
        const isStart = Boolean(p.getIsStart?.())
        const isEnd = Boolean(p.getIsEnd?.())
        const title = isStart
            ? 'START'
            : p.getTitle?.() || p.getName?.() || `Paragraf ${p.getNumber?.() || p.getId?.() || ''}`
        const desc = getEntityText(
            p.getContent?.() ?? p.getDescription?.() ?? p.content,
            effectiveFiles
        )
        const tags = (p.getTags?.() || [])
            .map(tg => (tg as IEntityLike)?.getName?.() || (tg as IEntityLike)?.name || '')
            .filter(Boolean)
        const locObj = p.getLocation?.()
        const locationName = locObj ? locObj.getName?.() || locObj.name || '' : ''
        const charNames = (p.getCharacters?.() || [])
            .map(c => c?.getName?.() || c?.name || '')
            .filter(Boolean)
        const num =
            p.getDisplayNumber?.() ??
            (p.getNumber && p.getNumber() > 0 ? p.getNumber() : p.number || 1)

        items.push({
            id: p.getId ? p.getId() : String(p.id || ''),
            number: num,
            title: title || 'Paragraf',
            description: desc,
            category: 'paragraphs',
            type: 'paragraph',
            typeLabel: isStart ? 'Węzeł START' : isEnd ? 'Zakończenie (Koniec)' : paragraphLabel,
            icon: isStart ? 'play' : isEnd ? 'flag' : 'paragraph',
            badgeColor: isStart
                ? 'text-emerald-300 bg-emerald-500/20 border-emerald-500/40'
                : isEnd
                  ? 'text-rose-300 bg-rose-500/20 border-rose-500/40'
                  : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
            actionText: 'Przejdź na grafie',
            tags,
            locationName,
            charNames,
            entity: p,
        })
    }

    const sceneLabel = resolveText('left_panel.scenes', 'Scena')
    const scenes = readList(ctx, 'projectScenes', () => proj?.getScenes() || [])
    for (const s of scenes) {
        if (!s) continue
        items.push({
            id: s.getId ? s.getId() : String(s.id || ''),
            title: s.getName?.() || s.getTitle?.() || s.name || 'Scena',
            description: getEntityText(s.getDescription?.() ?? s.description, effectiveFiles),
            category: 'scenes',
            type: 'scene',
            typeLabel: sceneLabel,
            icon: 'scene',
            badgeColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
            actionText: 'Przejdź na grafie',
            entity: s,
        })
    }

    const characterLabel = resolveText('left_panel.characters', 'Postać (NPC)')
    const characters = readList(ctx, 'projectCharacters', () => proj?.getCharacters() || [])
    for (const c of characters) {
        if (!c) continue
        items.push({
            id: c.getId ? c.getId() : String(c.id || ''),
            title: c.getName?.() || c.name || 'Postać',
            description: getEntityText(c.getDescription?.() ?? c.description, effectiveFiles),
            category: 'characters',
            type: 'character',
            typeLabel: characterLabel,
            icon: 'character',
            badgeColor: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: c,
        })
    }

    const templateLabel = resolveText('left_panel.templates', 'Szablon NPC')
    const templates = readList(ctx, 'projectTemplates', () => proj?.getTemplates() || [])
    for (const tpl of templates) {
        if (!tpl) continue
        items.push({
            id: tpl.getId ? tpl.getId() : String(tpl.id || ''),
            title: tpl.getName?.() || tpl.name || 'Szablon',
            description: getEntityText(tpl.getDescription?.() ?? tpl.description, effectiveFiles),
            category: 'characters',
            type: 'template',
            typeLabel: templateLabel,
            icon: 'template',
            badgeColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: tpl,
        })
    }

    const locationLabel = resolveText('left_panel.locations', 'Lokacja')
    const locations = readList(ctx, 'projectLocations', () => proj?.getLocations() || [])
    for (const l of locations) {
        if (!l) continue
        items.push({
            id: l.getId ? l.getId() : String(l.id || ''),
            title: l.getName?.() || l.name || 'Lokacja',
            description: getEntityText(l.getDescription?.() ?? l.description, effectiveFiles),
            category: 'locations',
            type: 'location',
            typeLabel: locationLabel,
            icon: 'location',
            badgeColor: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: l,
        })
    }

    const itemsList =
        (Array.isArray(ctx.projectItems) && (ctx.projectItems as IEntityLike[])) ||
        (Array.isArray(ctx.projectData?.projectItems) &&
            (ctx.projectData?.projectItems as IEntityLike[])) ||
        (Array.isArray(ctx.projectData?.items) && (ctx.projectData?.items as IEntityLike[])) ||
        ((proj?.getItems() || []) as unknown as IEntityLike[])

    for (const it of itemsList) {
        if (!it) continue
        const category = it.getCategory?.() || it.category || ''
        const tags = (it.getTags?.() || it.tags || [])
            .map(tg => (tg as IEntityLike)?.getName?.() || (tg as IEntityLike)?.name || '')
            .filter(Boolean)
        const modifiers = (it.getModifiers?.() || it.modifiers || [])
            .map(m => `${m.targetName || m.name || ''} ${m.operator || ''}${m.value ?? ''}`.trim())
            .filter(Boolean)

        items.push({
            id: it.getId ? it.getId() : String(it.id || ''),
            title: it.getName?.() || it.name || it.id || 'Przedmiot',
            description: getEntityText(it.getDescription?.() ?? it.description, effectiveFiles),
            category: 'items',
            type: 'item',
            typeLabel: category ? `Przedmiot (${category})` : 'Przedmiot',
            icon: 'item',
            badgeColor: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
            actionText: 'Otwórz szczegóły i opis',
            tags,
            modifiers,
            entity: it,
        })
    }

    const stats = readList(ctx, 'projectStats', () => proj?.getGlobalStats() || [])
    for (const st of stats) {
        if (!st) continue
        items.push({
            id: st.getId ? st.getId() : String(st.id || ''),
            title: st.getName?.() || st.name || 'Cecha',
            description: getEntityText(st.getDescription?.() ?? st.description, effectiveFiles),
            category: 'rules',
            type: 'stat',
            typeLabel: 'Cecha',
            icon: 'stat',
            badgeColor: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: st,
        })
    }

    const skills = readList(ctx, 'projectSkills', () => proj?.getGlobalSkills() || [])
    for (const sk of skills) {
        if (!sk) continue
        items.push({
            id: sk.getId ? sk.getId() : String(sk.id || ''),
            title: sk.getName?.() || sk.name || 'Umiejętność',
            description: getEntityText(sk.getDescription?.() ?? sk.description, effectiveFiles),
            category: 'rules',
            type: 'skill',
            typeLabel: 'Umiejętność',
            icon: 'skill',
            badgeColor: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: sk,
        })
    }

    const params = readList(ctx, 'projectParameters', () => proj?.getGlobalParameters() || [])
    for (const pm of params) {
        if (!pm) continue
        items.push({
            id: pm.getId ? pm.getId() : String(pm.id || ''),
            title: pm.getName?.() || pm.name || 'Parametr',
            description: getEntityText(pm.getDescription?.() ?? pm.description, effectiveFiles),
            category: 'rules',
            type: 'parameter',
            typeLabel: 'Parametr',
            icon: 'parameter',
            badgeColor: 'text-red-400 bg-red-500/10 border-red-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: pm,
        })
    }

    const features = readList(ctx, 'projectFeatures', () => proj?.getGlobalFeatures() || [])
    for (const ft of features) {
        if (!ft) continue
        items.push({
            id: ft.getId ? ft.getId() : String(ft.id || ''),
            title: ft.getName?.() || ft.name || 'Przymiot',
            description: getEntityText(ft.getDescription?.() ?? ft.description, effectiveFiles),
            category: 'rules',
            type: 'feature',
            typeLabel: 'Przymiot',
            icon: 'feature',
            badgeColor: 'text-violet-400 bg-violet-500/10 border-violet-500/30',
            actionText: 'Otwórz szczegóły i opis',
            entity: ft,
        })
    }

    const tags = readList(ctx, 'projectTags', () => proj?.getTagList() || [])
    for (const tg of tags) {
        if (!tg) continue
        items.push({
            id: tg.getId ? tg.getId() : String(tg.id || ''),
            title: tg.getName?.() || tg.name || 'Tag',
            description: tg.getColor?.() || tg.color || '',
            category: 'tags',
            type: 'tag',
            typeLabel: 'Tag',
            icon: 'tag',
            badgeColor: 'text-zinc-300 bg-zinc-500/10 border-zinc-500/30',
            actionText: 'Otwórz szczegóły',
            entity: tg,
        })
    }

    const hero = (ctx.playerCharacter ??
        ctx.projectData?.playerCharacter ??
        (proj ? proj.getPlayerCharacter() : null)) as IEntityLike | null
    if (hero && (hero.getName?.() || hero.name)) {
        items.push({
            id: hero.getId ? hero.getId() : 'main_hero',
            title: hero.getName?.() || hero.name || 'Główny Bohater',
            description: getEntityText(hero.getDescription?.() ?? hero.description, effectiveFiles),
            category: 'characters',
            type: 'player_character',
            typeLabel: 'Bohater gracza',
            icon: 'character',
            badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
            actionText: 'Otwórz kartę bohatera',
            entity: hero,
        })
    }

    return items
}
