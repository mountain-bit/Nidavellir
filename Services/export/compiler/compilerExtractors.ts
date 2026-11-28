/**
 * Compiler Extractors - Resolves entity text and extracts available player characters.
 */

import type { Project } from '../../../Model/Project'

export interface ICompilerContext {
    project?: Project | Record<string, unknown> | null
    files?: Record<string, string>
    projectPath?: string
    getProjectPath?: () => string | null | undefined
    projectData?: {
        projectParagraphs?: unknown[]
        projectLocations?: unknown[]
        locations?: unknown[]
        projectCharacters?: unknown[]
        npcs?: unknown[]
        projectItems?: unknown[]
        items?: unknown[]
        projectTags?: unknown[]
        tags?: unknown[]
        rules?: unknown[]
        projectRules?: unknown[]
        files?: Record<string, string>
        author?: string
        playerCharacter?: unknown
        playerCharacters?: unknown[]
        entities?: {
            PlayerCharacter?: unknown[]
            PostacGracza?: unknown[]
            [key: string]: unknown
        }
        [key: string]: unknown
    }
    projectParagraphs?: unknown[]
    projectLocations?: unknown[]
    projectCharacters?: unknown[]
    projectItems?: unknown[]
    projectTags?: unknown[]
    playerCharacter?: unknown
    playerCharacters?: unknown[]
    entities?: {
        PlayerCharacter?: unknown[]
        PostacGracza?: unknown[]
        [key: string]: unknown
    }
    vm?: {
        project?: Project | Record<string, unknown> | null
        [key: string]: unknown
    }
    [key: string]: unknown
}

type LooseRecord = Record<string, unknown>

function asRecord(value: unknown): LooseRecord | null {
    return value && typeof value === 'object' ? (value as LooseRecord) : null
}

function callStringGetter(obj: LooseRecord | null, method: string): string {
    if (!obj) return ''
    const fn = obj[method]
    if (typeof fn === 'function') {
        const res = (fn as () => unknown).call(obj)
        return typeof res === 'string' ? res : ''
    }
    return ''
}

function callUnknownGetter(obj: LooseRecord | null, method: string): unknown {
    if (!obj) return undefined
    const fn = obj[method]
    if (typeof fn === 'function') {
        return (fn as () => unknown).call(obj)
    }
    return undefined
}

/**
 * Resolves full narrative markdown content for an entity (Paragraph, Location, NPC, Item).
 * Strictly prioritizes actual Markdown files from ctx.files or disk over short summaries.
 */
export function extractText(entityOrDesc: unknown, ctx: ICompilerContext | null = null): string {
    return extractEntityMarkdown(entityOrDesc, ctx)
}

export function extractEntityMarkdown(
    entity: unknown,
    ctx: ICompilerContext | null = null
): string {
    if (!entity) return ''
    if (typeof entity === 'string') return entity.trim()

    const entRec = asRecord(entity)
    if (!entRec) return ''

    // 1. Resolve Description object or content container
    const contentFromGetter = callUnknownGetter(entRec, 'getContent')
    const descFromGetter = callUnknownGetter(entRec, 'getDescription')
    const desc =
        asRecord(contentFromGetter) ||
        asRecord(descFromGetter) ||
        asRecord(entRec.content) ||
        asRecord(entRec.description) ||
        null

    const rawFilePath =
        callStringGetter(desc, 'getFilePath') ||
        (desc && typeof desc.filePath === 'string' ? desc.filePath : '') ||
        (desc && typeof desc.textPath === 'string' ? desc.textPath : '') ||
        callStringGetter(entRec, 'getFilePath') ||
        (typeof entRec.filePath === 'string' ? entRec.filePath : '') ||
        ''

    const files = ctx?.files || ctx?.projectData?.files || {}
    const title =
        callStringGetter(entRec, 'getTitle') ||
        callStringGetter(entRec, 'getName') ||
        (typeof entRec.title === 'string' ? entRec.title : '') ||
        (typeof entRec.name === 'string' ? entRec.name : '') ||
        callStringGetter(entRec, 'getId') ||
        (typeof entRec.id === 'string' ? entRec.id : '') ||
        ''

    // 2. Check in files map using various path representations
    if (rawFilePath && files && typeof files === 'object') {
        const norm = rawFilePath.replace(/\\/g, '/')
        const base = norm.split('/').pop() || norm
        const baseNoExt = base.replace(/\.md$/i, '')

        const candidates = [
            rawFilePath,
            norm,
            norm.startsWith('./') ? norm.slice(2) : `./${norm}`,
            base,
            `${baseNoExt}.md`,
        ]

        for (const candidate of candidates) {
            if (typeof files[candidate] === 'string' && files[candidate].trim()) {
                return files[candidate].trim()
            }
        }
    }

    // 3. Check in files map by entity title or standard naming convention
    if (title && files && typeof files === 'object') {
        const cleanName = String(title)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[\s-]+/g, '_')
            .replace(/[^a-zA-Z0-9_]/g, '')
            .replace(/_+/g, '_')
            .replace(/^_+|_+$/g, '')

        const possibleNames = [
            `${title}.md`,
            `${cleanName}.md`,
            `Description_Paragraph_${cleanName}.md`,
            `Description_NPC_${cleanName}.md`,
            `Description_Location_${cleanName}.md`,
            `Description_Item_${cleanName}.md`,
        ]

        for (const fn of possibleNames) {
            if (typeof files[fn] === 'string' && files[fn].trim()) {
                return files[fn].trim()
            }
        }

        // Fuzzy search in files keys
        const lowerClean = cleanName.toLowerCase()
        if (lowerClean) {
            for (const [k, val] of Object.entries(files)) {
                if (typeof val === 'string' && val.trim() && k.toLowerCase().endsWith('.md')) {
                    const normK = k.toLowerCase().replace(/[^a-z0-9]/g, '')
                    if (normK.includes(lowerClean)) {
                        return val.trim()
                    }
                }
            }
        }
    }

    // 4. Look for narrative text on desc.getText() / entity.text
    // Explicitly avoid returning summary/streszczenie as narrative markdown when narrative text is absent.
    const summaryStr = (
        callStringGetter(desc, 'getSummary') ||
        (desc && typeof desc.summary === 'string' ? desc.summary : '') ||
        callStringGetter(entRec, 'getSummary') ||
        (typeof entRec.summary === 'string' ? entRec.summary : '') ||
        ''
    ).trim()

    let narrativeText = ''
    const descTextGetter = callStringGetter(desc, 'getText')
    if (descTextGetter.trim()) {
        narrativeText = descTextGetter.trim()
    } else if (desc && typeof desc.text === 'string' && desc.text.trim()) {
        narrativeText = desc.text.trim()
    } else {
        const entTextGetter = callStringGetter(entRec, 'getText')
        if (entTextGetter.trim()) {
            narrativeText = entTextGetter.trim()
        } else if (typeof entRec.text === 'string' && entRec.text.trim()) {
            narrativeText = entRec.text.trim()
        }
    }

    if (narrativeText && narrativeText !== summaryStr) {
        return narrativeText
    }

    if (narrativeText) {
        return narrativeText
    }

    return ''
}

/**
 * Resolves all available player characters in the current project context.
 * Deduplicates by ID or name and filters out empty or unconfigured entries.
 */
export function getAvailablePlayerCharacters(ctx: ICompilerContext | null | undefined): unknown[] {
    if (!ctx) return []
    const heroes: unknown[] = []
    const seenIds = new Set<string>()

    const addHero = (h: unknown): void => {
        const rec = asRecord(h)
        if (!rec) return

        const rawName =
            callUnknownGetter(rec, 'getName') ??
            rec.name ??
            rec.imie ??
            rec.title ??
            rec.label ??
            ''
        const name = typeof rawName === 'string' ? rawName.trim() : String(rawName || '').trim()

        const rawId = callUnknownGetter(rec, 'getId') ?? rec.id ?? rec.identifier ?? rec.uuid ?? ''
        const id = rawId !== undefined && rawId !== null ? String(rawId).trim() : ''

        const statsArr = callUnknownGetter(rec, 'getStats') ?? rec.stats
        const paramsArr = callUnknownGetter(rec, 'getParameters') ?? rec.parameters
        const skillsArr = callUnknownGetter(rec, 'getSkills') ?? rec.skills
        const itemsArr = callUnknownGetter(rec, 'getItems') ?? rec.items
        const invArr = callUnknownGetter(rec, 'getInventories') ?? rec.inventories
        const charClass = callUnknownGetter(rec, 'getCharacterClass') ?? rec.characterClass

        const hasStats =
            (Array.isArray(statsArr) && statsArr.length > 0) ||
            (Array.isArray(paramsArr) && paramsArr.length > 0) ||
            (Array.isArray(skillsArr) && skillsArr.length > 0) ||
            (Array.isArray(itemsArr) && itemsArr.length > 0) ||
            (Array.isArray(invArr) && invArr.length > 0) ||
            Boolean(charClass)

        if (!name && !id && !hasStats) return

        const effectiveKey = id || name || `hero_${heroes.length}`
        if (seenIds.has(effectiveKey)) return
        seenIds.add(effectiveKey)
        heroes.push(h)
    }

    const vmProjectRec = asRecord(ctx.vm?.project)
    const directProjectRec = asRecord(ctx.project)

    const candidateSources: unknown[] = [
        ctx.projectData?.entities?.PlayerCharacter,
        ctx.projectData?.entities?.PostacGracza,
        ctx.entities?.PlayerCharacter,
        ctx.entities?.PostacGracza,
        ctx.projectData?.playerCharacters,
        ctx.playerCharacters,
        callUnknownGetter(vmProjectRec, 'getPlayerCharacters'),
        callUnknownGetter(directProjectRec, 'getPlayerCharacters'),
        ctx.projectData?.playerCharacter,
        ctx.playerCharacter,
        callUnknownGetter(vmProjectRec, 'getPlayerCharacter'),
        callUnknownGetter(directProjectRec, 'getPlayerCharacter'),
    ]

    for (const src of candidateSources) {
        if (!src) continue
        if (Array.isArray(src)) {
            for (const item of src) {
                addHero(item)
            }
        } else {
            addHero(src)
        }
    }

    return heroes
}
