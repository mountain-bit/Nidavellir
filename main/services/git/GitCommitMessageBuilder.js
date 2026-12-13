// @ts-check
const fs = require('fs')
const path = require('path')

/**
 * Mapping of canonical & legacy entity directory names to logical domain scopes.
 */
const FOLDER_TO_SCOPE = Object.freeze({
    paragraphs: 'paragraphs',
    paragrafy: 'paragraphs',
    npc: 'npc',
    postacie: 'npc',
    items: 'items',
    przedmioty: 'items',
    locations: 'locations',
    lokacje: 'locations',
    templates: 'templates',
    szablony: 'templates',
    characterclasses: 'classes',
    klasypostaci: 'classes',
    rules: 'rules',
    zasady: 'rules',
    playercharacter: 'hero',
    postacgracza: 'hero',
})

const SCOPE_LABELS_PL = Object.freeze({
    paragraphs: {
        singular: 'paragraf',
        genitiveSingular: 'paragrafu',
        pluralFew: 'paragrafy',
        pluralMany: 'paragrafów',
    },
    npc: {
        singular: 'postać',
        genitiveSingular: 'postaci',
        pluralFew: 'postacie',
        pluralMany: 'postaci',
    },
    items: {
        singular: 'przedmiot',
        genitiveSingular: 'przedmiotu',
        pluralFew: 'przedmioty',
        pluralMany: 'przedmiotów',
    },
    locations: {
        singular: 'lokację',
        genitiveSingular: 'lokacji',
        pluralFew: 'lokacje',
        pluralMany: 'lokacji',
    },
    templates: {
        singular: 'szablon NPC',
        genitiveSingular: 'szablonu NPC',
        pluralFew: 'szablony NPC',
        pluralMany: 'szablonów NPC',
    },
    classes: {
        singular: 'klasę postaci',
        genitiveSingular: 'klasy postaci',
        pluralFew: 'klasy postaci',
        pluralMany: 'klas postaci',
    },
    rules: {
        singular: 'zasadę gry',
        genitiveSingular: 'zasady gry',
        pluralFew: 'zasady gry',
        pluralMany: 'zasad gry',
    },
    hero: {
        singular: 'kartę bohatera',
        genitiveSingular: 'karty bohatera',
        pluralFew: 'karty bohatera',
        pluralMany: 'kart bohatera',
    },
    assets: {
        singular: 'obraz',
        genitiveSingular: 'obrazu',
        pluralFew: 'obrazy',
        pluralMany: 'obrazów',
    },
})

const TRIGGER_PREFIX_PL = Object.freeze({
    init: '[Start]',
    init_legacy: '[Start]',
    init_zip: '[Start]',
    checkpoint: '[Punkt kontrolny]',
    manual_save: '[Zapis]',
    auto_save: '[Auto-zapis]',
    session_close: '[Zapis]',
    assets: '[Zasoby]',
    layout: '[Układ grafu]',
    safety: '[Bezpieczeństwo]',
    restore: '[Przywrócenie]',
})

/**
 * Formats Polish plural noun count ("2 paragrafy", "5 paragrafów").
 *
 * @param {number} count
 * @param {{ singular: string, pluralFew: string, pluralMany: string }} forms
 * @returns {string}
 */
function formatPolishCount(count, forms) {
    if (count === 1) return `1 ${forms.singular}`
    const mod10 = count % 10
    const mod100 = count % 100
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return `${count} ${forms.pluralFew}`
    }
    return `${count} ${forms.pluralMany}`
}

/**
 * Classifies a project-relative POSIX path into a semantic domain group.
 *
 * @param {string} relPath
 * @returns {{ scope: string, categoryFolder: string | null, entitySlug: string | null, fileKind: 'element_json' | 'markdown' | 'meta_json' | 'project_json' | 'asset' | 'config' | 'other' }}
 */
function classifyProjectPath(relPath) {
    const clean = relPath.replace(/\\/g, '/').replace(/^\.\//, '')
    const parts = clean.split('/').filter(Boolean)

    if (clean === 'project.json') {
        return {
            scope: 'project',
            categoryFolder: null,
            entitySlug: null,
            fileKind: 'project_json',
        }
    }

    if (clean === '.gitignore' || clean === '.gitattributes') {
        return {
            scope: 'config',
            categoryFolder: null,
            entitySlug: null,
            fileKind: 'config',
        }
    }

    if (clean.startsWith('Assets/Images/') && parts.length >= 3) {
        return {
            scope: 'assets',
            categoryFolder: 'Assets/Images',
            entitySlug: parts.slice(2).join('/'),
            fileKind: 'asset',
        }
    }

    if (parts.length >= 2) {
        const topLower = parts[0].toLowerCase()
        const mappedScope = FOLDER_TO_SCOPE[topLower]
        if (mappedScope) {
            if (parts.length === 2 && parts[1].toLowerCase() === 'meta.json') {
                return {
                    scope: mappedScope,
                    categoryFolder: parts[0],
                    entitySlug: null,
                    fileKind: 'meta_json',
                }
            }
            if (parts.length >= 3) {
                const slug = parts[1]
                const fileName = parts[parts.length - 1]
                const isElementJson = fileName.toLowerCase() === 'element.json'
                const isMd = fileName.toLowerCase().endsWith('.md')
                return {
                    scope: mappedScope,
                    categoryFolder: parts[0],
                    entitySlug: slug,
                    fileKind: isElementJson ? 'element_json' : isMd ? 'markdown' : 'other',
                }
            }
        }
    }

    if (clean.toLowerCase().endsWith('.md')) {
        return {
            scope: 'docs',
            categoryFolder: null,
            entitySlug: clean,
            fileKind: 'markdown',
        }
    }

    return {
        scope: 'other',
        categoryFolder: null,
        entitySlug: clean,
        fileKind: 'other',
    }
}

/**
 * Strips volatile layout/geometry fields from an entity or project JSON object
 * to detect whether a change is purely visual graph repositioning.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
function stripGeometryFields(value) {
    if (Array.isArray(value)) {
        return value.map(stripGeometryFields)
    }
    if (value && typeof value === 'object') {
        /** @type {Record<string, unknown>} */
        const result = {}
        for (const key of Object.keys(value).sort()) {
            if (key === 'position' || key === 'width' || key === 'height') continue
            result[key] = stripGeometryFields(/** @type {Record<string, unknown>} */ (value)[key])
        }
        return result
    }
    return value
}

/**
 * Checks whether all changed files represent purely graph node/scene coordinate movements.
 *
 * @param {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} changes
 * @param {(filepath: string) => Promise<string | null>} readOldText
 * @param {(filepath: string) => Promise<string | null>} readNewText
 * @returns {Promise<{ isLayoutOnly: boolean, movedCount: number }>}
 */
async function detectLayoutOnlyChanges(changes, readOldText, readNewText) {
    if (!changes || changes.length === 0 || changes.length > 80) {
        return { isLayoutOnly: false, movedCount: 0 }
    }

    let movedCount = 0

    for (const change of changes) {
        if (change.status !== 'modified') {
            return { isLayoutOnly: false, movedCount: 0 }
        }

        const cls = classifyProjectPath(change.filepath)
        if (cls.fileKind !== 'element_json' && cls.fileKind !== 'project_json') {
            return { isLayoutOnly: false, movedCount: 0 }
        }

        try {
            const [oldRaw, newRaw] = await Promise.all([
                readOldText(change.filepath),
                readNewText(change.filepath),
            ])
            if (!oldRaw || !newRaw) {
                return { isLayoutOnly: false, movedCount: 0 }
            }
            const oldParsed = JSON.parse(oldRaw)
            const newParsed = JSON.parse(newRaw)
            const oldStripped = JSON.stringify(stripGeometryFields(oldParsed))
            const newStripped = JSON.stringify(stripGeometryFields(newParsed))
            if (oldStripped !== newStripped) {
                return { isLayoutOnly: false, movedCount: 0 }
            }
            movedCount += 1
        } catch {
            return { isLayoutOnly: false, movedCount: 0 }
        }
    }

    return { isLayoutOnly: movedCount > 0, movedCount }
}

/**
 * Reads an entity's human-readable display name from disk or from the previous Git commit blob.
 *
 * @param {string} projectDir
 * @param {string} categoryFolder
 * @param {string} entitySlug
 * @param {((filepath: string) => Promise<string | null>) | undefined} readOldText
 * @returns {Promise<string>}
 */
async function resolveEntityDisplayName(projectDir, categoryFolder, entitySlug, readOldText) {
    const relElementPath = `${categoryFolder}/${entitySlug}/element.json`
    const diskPath = path.join(projectDir, categoryFolder, entitySlug, 'element.json')

    if (fs.existsSync(diskPath)) {
        try {
            const data = JSON.parse(fs.readFileSync(diskPath, 'utf8'))
            const label = data.title || data.name || data.tytul || data.nazwa
            if (typeof label === 'string' && label.trim()) {
                return label.trim()
            }
        } catch {
            // fallback to old blob
        }
    }

    if (typeof readOldText === 'function') {
        try {
            const oldJson = await readOldText(relElementPath)
            if (oldJson) {
                const data = JSON.parse(oldJson)
                const label = data.title || data.name || data.tytul || data.nazwa
                if (typeof label === 'string' && label.trim()) {
                    return label.trim()
                }
            }
        } catch {
            // fallback to slug
        }
    }

    return entitySlug
}

/**
 * Reads the current project name from `project.json` on disk.
 *
 * @param {string} projectDir
 * @returns {string}
 */
function readProjectDisplayName(projectDir) {
    const projectFile = path.join(projectDir, 'project.json')
    if (fs.existsSync(projectFile)) {
        try {
            const data = JSON.parse(fs.readFileSync(projectFile, 'utf8'))
            const name = (data.name || data.nazwa || '').trim()
            if (name) return name
        } catch {
            // ignore
        }
    }
    return path.basename(projectDir)
}

/**
 * Builds a structured, author-friendly commit message with Nidavellir metadata trailers.
 *
 * @param {object} options
 * @param {string} options.projectDir
 * @param {string} options.trigger - 'init' | 'init_legacy' | 'init_zip' | 'checkpoint' | 'manual_save' | 'auto_save' | 'session_close' | 'assets' | 'safety' | 'restore'
 * @param {Array<{ filepath: string, status: 'added' | 'modified' | 'deleted' }>} options.changes
 * @param {string} [options.customTitle]
 * @param {string} [options.customDescription]
 * @param {(filepath: string) => Promise<string | null>} [options.readOldText]
 * @param {(filepath: string) => Promise<string | null>} [options.readNewText]
 * @returns {Promise<{ message: string, subject: string, effectiveTrigger: string, scopes: string[], isLayoutOnly: boolean, stats: { added: number, modified: number, deleted: number } }>}
 */
async function buildCommitMessage({
    projectDir,
    trigger,
    changes,
    customTitle,
    customDescription,
    readOldText,
    readNewText,
}) {
    const stats = { added: 0, modified: 0, deleted: 0 }
    for (const c of changes) {
        if (c.status === 'added') stats.added += 1
        else if (c.status === 'deleted') stats.deleted += 1
        else stats.modified += 1
    }

    let effectiveTrigger = trigger || 'manual_save'
    let isLayoutOnly = false

    if (
        (effectiveTrigger === 'manual_save' ||
            effectiveTrigger === 'auto_save' ||
            effectiveTrigger === 'session_close') &&
        !customTitle &&
        readOldText &&
        readNewText
    ) {
        const layoutCheck = await detectLayoutOnlyChanges(changes, readOldText, readNewText)
        if (layoutCheck.isLayoutOnly) {
            isLayoutOnly = true
        }
    }

    const prefixKey = isLayoutOnly ? 'layout' : effectiveTrigger
    const prefix = TRIGGER_PREFIX_PL[prefixKey] || '[Zapis]'
    const projectName = readProjectDisplayName(projectDir)

    /** @type {Set<string>} */
    const scopeSet = new Set()

    /**
     * Map of `<scope>:<slug>` -> `{ scope, categoryFolder, slug, statuses: Set, hasMarkdown: boolean, hasElementJson: boolean }`
     * @type {Map<string, { scope: string, categoryFolder: string | null, slug: string, statuses: Set<string>, hasMarkdown: boolean, hasElementJson: boolean }>}
     */
    const entityGroups = new Map()
    let hasProjectManifestChange = false
    /** @type {string[]} */
    const docFiles = []

    for (const c of changes) {
        const cls = classifyProjectPath(c.filepath)
        if (cls.fileKind === 'meta_json' || cls.fileKind === 'config') continue

        scopeSet.add(cls.scope)

        if (cls.fileKind === 'project_json') {
            hasProjectManifestChange = true
            continue
        }

        if (cls.scope === 'docs' && cls.entitySlug) {
            docFiles.push(cls.entitySlug)
            continue
        }

        if (cls.entitySlug) {
            const key = `${cls.scope}:${cls.entitySlug}`
            let grp = entityGroups.get(key)
            if (!grp) {
                grp = {
                    scope: cls.scope,
                    categoryFolder: cls.categoryFolder,
                    slug: cls.entitySlug,
                    statuses: new Set(),
                    hasMarkdown: false,
                    hasElementJson: false,
                }
                entityGroups.set(key, grp)
            }
            grp.statuses.add(c.status)
            if (cls.fileKind === 'markdown') grp.hasMarkdown = true
            if (cls.fileKind === 'element_json') grp.hasElementJson = true
        }
    }

    const scopes = Array.from(scopeSet)
    let summaryText = ''

    if (customTitle && customTitle.trim()) {
        summaryText = customTitle.trim()
    } else if (effectiveTrigger === 'init') {
        summaryText = `Utworzono projekt „${projectName}”`
    } else if (effectiveTrigger === 'init_legacy') {
        summaryText = `Utworzono bazową migawkę projektu „${projectName}”`
    } else if (effectiveTrigger === 'init_zip') {
        summaryText = `Zaimportowano projekt „${projectName}” z archiwum ZIP`
    } else if (isLayoutOnly) {
        const count = Math.max(1, entityGroups.size || changes.length)
        summaryText = `Przesunięto elementy na mapie historii (${count})`
    } else {
        summaryText = await buildSemanticSummary(
            projectDir,
            entityGroups,
            hasProjectManifestChange,
            docFiles,
            readOldText
        )
    }

    const subject = summaryText.startsWith('[') ? summaryText : `${prefix} ${summaryText}`
    const trailers = [
        `Nidavellir-Trigger: ${isLayoutOnly ? `${effectiveTrigger}_layout` : effectiveTrigger}`,
        `Nidavellir-Scope: ${scopes.length > 0 ? scopes.join(',') : 'project'}`,
        `Nidavellir-Summary: +${stats.added}/~${stats.modified}/-${stats.deleted}`,
    ]

    const bodyParts = [subject]
    if (customDescription && customDescription.trim()) {
        bodyParts.push('', customDescription.trim())
    }
    bodyParts.push('', trailers.join('\n'))

    return {
        message: bodyParts.join('\n'),
        subject,
        effectiveTrigger,
        scopes,
        isLayoutOnly,
        stats,
    }
}

/**
 * Generates a concise Polish summary describing changed entities, assets, and documents.
 *
 * @param {string} projectDir
 * @param {Map<string, { scope: string, categoryFolder: string | null, slug: string, statuses: Set<string>, hasMarkdown: boolean, hasElementJson: boolean }>} entityGroups
 * @param {boolean} hasProjectManifestChange
 * @param {string[]} docFiles
 * @param {((filepath: string) => Promise<string | null>) | undefined} readOldText
 * @returns {Promise<string>}
 */
async function buildSemanticSummary(
    projectDir,
    entityGroups,
    hasProjectManifestChange,
    docFiles,
    readOldText
) {
    const groups = Array.from(entityGroups.values())

    // Single entity / asset changed — describe it explicitly by name!
    if (groups.length === 1 && !hasProjectManifestChange && docFiles.length === 0) {
        const g = groups[0]
        const forms = SCOPE_LABELS_PL[g.scope]
        const displayName =
            g.scope === 'assets' || !g.categoryFolder
                ? g.slug
                : await resolveEntityDisplayName(projectDir, g.categoryFolder, g.slug, readOldText)

        const isAdded =
            g.statuses.has('added') && !g.statuses.has('modified') && !g.statuses.has('deleted')
        const isDeleted =
            g.statuses.has('deleted') && !g.statuses.has('added') && !g.statuses.has('modified')

        if (forms) {
            if (isAdded) {
                return `Dodano ${forms.singular} „${displayName}”`
            }
            if (isDeleted) {
                return `Usunięto ${forms.singular} „${displayName}”`
            }
            if (g.hasMarkdown && !g.hasElementJson) {
                return `Edycja treści ${forms.genitiveSingular} „${displayName}”`
            }
            return `Edycja ${forms.genitiveSingular} „${displayName}”`
        }
        return `Zmodyfikowano „${displayName}”`
    }

    // Group entities by scope without reading all element.json files upfront (lazy name lookup for large saves)
    /** @type {Map<string, Array<{ categoryFolder: string | null, slug: string, scope: string, action: 'added' | 'deleted' | 'modified' }>>} */
    const byScope = new Map()
    for (const g of groups) {
        const action =
            g.statuses.has('added') && !g.statuses.has('modified') && !g.statuses.has('deleted')
                ? 'added'
                : g.statuses.has('deleted') &&
                    !g.statuses.has('added') &&
                    !g.statuses.has('modified')
                  ? 'deleted'
                  : 'modified'
        const list = byScope.get(g.scope) || []
        list.push({
            categoryFolder: g.categoryFolder,
            slug: g.slug,
            scope: g.scope,
            action,
        })
        byScope.set(g.scope, list)
    }

    /**
     * @param {{ categoryFolder: string | null, slug: string, scope: string }} item
     * @returns {Promise<string>}
     */
    const getDisplayName = async item =>
        item.scope === 'assets' || !item.categoryFolder
            ? item.slug
            : resolveEntityDisplayName(projectDir, item.categoryFolder, item.slug, readOldText)

    // Single scope with multiple items
    if (byScope.size === 1 && !hasProjectManifestChange && docFiles.length === 0) {
        const [scope, list] = Array.from(byScope.entries())[0]
        const forms = SCOPE_LABELS_PL[scope]
        if (forms) {
            const allAdded = list.every(i => i.action === 'added')
            const allDeleted = list.every(i => i.action === 'deleted')
            const verb = allAdded ? 'Dodano' : allDeleted ? 'Usunięto' : 'Zmodyfikowano'
            const sampleResolved = await Promise.all(list.slice(0, 2).map(getDisplayName))
            const sampleNames = sampleResolved.map(n => `„${n}”`).join(', ')
            const extra = list.length > 2 ? `, +${list.length - 2}` : ''
            return `${verb} ${formatPolishCount(list.length, forms)} (${sampleNames}${extra})`
        }
    }

    // Multi-scope summary
    /** @type {string[]} */
    const fragments = []
    for (const [scope, list] of byScope.entries()) {
        const forms = SCOPE_LABELS_PL[scope]
        if (!forms) continue
        if (list.length === 1) {
            const singleName = await getDisplayName(list[0])
            fragments.push(`${forms.singular} „${singleName}”`)
        } else {
            fragments.push(formatPolishCount(list.length, forms))
        }
    }

    if (docFiles.length > 0) {
        fragments.push(docFiles.length === 1 ? `plik „${docFiles[0]}”` : `${docFiles.length} pliki`)
    }

    if (hasProjectManifestChange) {
        fragments.push(
            fragments.length === 0 ? 'ustawienia i strukturę scen projektu' : 'scenę/ustawienia'
        )
    }

    if (fragments.length === 0) {
        return 'Zaktualizowano pliki projektu'
    }

    return `Zaktualizowano: ${fragments.slice(0, 3).join(', ')}${fragments.length > 3 ? ` (+${fragments.length - 3})` : ''}`
}

/**
 * Parses a raw Git commit message into structured subject, category, note, and Nidavellir trailers.
 *
 * @param {string} rawMessage
 * @returns {{ subject: string, cleanTitle: string, tag: string, description: string, trigger: string, scopes: string[], stats: { added: number, modified: number, deleted: number }, isCheckpoint: boolean, isProtected: boolean }}
 */
function parseCommitMessage(rawMessage) {
    const text = (rawMessage || '').trim()
    const lines = text.split(/\r?\n/)
    const subject = (lines[0] || '').trim()

    let tag = ''
    let cleanTitle = subject
    const tagMatch = subject.match(/^\[([^\]]+)\]\s*(.*)$/)
    if (tagMatch) {
        tag = tagMatch[1].trim()
        cleanTitle = tagMatch[2].trim() || subject
    }

    let trigger = 'manual_save'
    /** @type {string[]} */
    let scopes = []
    const stats = { added: 0, modified: 0, deleted: 0 }
    /** @type {string[]} */
    const bodyLines = []

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i]
        const triggerMatch = line.match(/^Nidavellir-Trigger:\s*(.+)$/i)
        if (triggerMatch) {
            trigger = triggerMatch[1].trim()
            continue
        }
        const scopeMatch = line.match(/^Nidavellir-Scope:\s*(.+)$/i)
        if (scopeMatch) {
            scopes = scopeMatch[1]
                .split(',')
                .map(s => s.trim())
                .filter(Boolean)
            continue
        }
        const summaryMatch = line.match(/^Nidavellir-Summary:\s*\+(\d+)\/~(\d+)\/-(\d+)$/i)
        if (summaryMatch) {
            stats.added = Number(summaryMatch[1]) || 0
            stats.modified = Number(summaryMatch[2]) || 0
            stats.deleted = Number(summaryMatch[3]) || 0
            continue
        }
        bodyLines.push(line)
    }

    if (!text.includes('Nidavellir-Trigger:')) {
        if (tag === 'Punkt kontrolny') trigger = 'checkpoint'
        else if (tag === 'Auto-zapis') trigger = 'auto_save'
        else if (tag === 'Start') trigger = 'init'
        else if (tag === 'Przywrócenie') trigger = 'restore'
        else if (tag === 'Bezpieczeństwo') trigger = 'safety'
        else if (tag === 'Zasoby') trigger = 'assets'
    }

    const description = bodyLines.join('\n').trim()
    const isCheckpoint = trigger === 'checkpoint'
    const isProtected =
        isCheckpoint ||
        trigger === 'init' ||
        trigger === 'init_legacy' ||
        trigger === 'init_zip' ||
        trigger === 'restore' ||
        trigger === 'safety'

    return {
        subject,
        cleanTitle,
        tag,
        description,
        trigger,
        scopes,
        stats,
        isCheckpoint,
        isProtected,
    }
}

module.exports = {
    FOLDER_TO_SCOPE,
    classifyProjectPath,
    stripGeometryFields,
    detectLayoutOnlyChanges,
    resolveEntityDisplayName,
    buildCommitMessage,
    parseCommitMessage,
}
