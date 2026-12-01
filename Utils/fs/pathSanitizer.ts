/* eslint-disable no-control-regex */
/**
 * ESM/TypeScript path sanitizer for Renderer/Model/Services.
 * Shares canonical character maps and limits with the CommonJS main-process bridge
 * (`pathSanitizerCjs.js`) via `./pathSanitizerConfig.json`.
 */
import sanitizerConfig from './pathSanitizerConfig.json'

export const FORBIDDEN_CHARS_REGEX = /[<>:"/\\|?*\x00-\x1F]/g
export const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export const DIACRITICS_MAP: Readonly<Record<string, string>> = Object.freeze({
    ...sanitizerConfig.diacriticsMap,
})

const DIACRITICS_REGEX = new RegExp(`[${Object.keys(DIACRITICS_MAP).join('')}]`, 'g')

export const MAX_SLUG_ATTEMPTS: number = sanitizerConfig.maxSlugAttempts

export const CATEGORY_SINGULAR_MAP: Readonly<Record<string, string>> = Object.freeze({
    ...sanitizerConfig.categorySingularMap,
})

export function removeDiacritics(str: string): string {
    if (!str || typeof str !== 'string') return ''
    return str.replace(DIACRITICS_REGEX, (char: string): string => DIACRITICS_MAP[char] || char)
}

export function sanitizeFileName(name: string, fallback: string = 'element'): string {
    if (!name || typeof name !== 'string') return fallback

    let sanitized = name
        .replace(FORBIDDEN_CHARS_REGEX, '_')
        .replace(/[. ]+$/, '')
        .trim()

    if (RESERVED_WINDOWS_NAMES.test(sanitized)) {
        sanitized = `${sanitized}_file`
    }

    return sanitized || fallback
}

export function slugifyEntityName(name: string, fallback: string = 'element'): string {
    if (!name || typeof name !== 'string') return fallback

    const withoutDiacritics = removeDiacritics(name.trim().toLowerCase())
    let slug = withoutDiacritics.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')

    if (RESERVED_WINDOWS_NAMES.test(slug)) {
        slug = `${slug}_elem`
    }

    return slug || fallback
}

export function generateUniqueSlug(
    baseSlug: string,
    existingSlugsOrChecker: string[] | ((candidate: string) => boolean)
): string {
    const isCollision =
        typeof existingSlugsOrChecker === 'function'
            ? existingSlugsOrChecker
            : (candidate: string): boolean => existingSlugsOrChecker.includes(candidate)

    if (!isCollision(baseSlug)) {
        return baseSlug
    }

    let counter = 1
    let candidate = `${baseSlug}_${counter}`
    while (isCollision(candidate) && counter < MAX_SLUG_ATTEMPTS) {
        counter++
        candidate = `${baseSlug}_${counter}`
    }

    if (counter >= MAX_SLUG_ATTEMPTS && isCollision(candidate)) {
        return `${baseSlug}_${Date.now()}`
    }

    return candidate
}

export function formatDescriptionFileName(category: string, entityName: string): string {
    const normalizedKey = (category || '').trim().toLowerCase()
    const cat =
        CATEGORY_SINGULAR_MAP[normalizedKey] ||
        (category ? category.charAt(0).toUpperCase() + category.slice(1) : 'Entity')
    const rawClean = sanitizeFileName(entityName, 'element')
    const cleanName = removeDiacritics(rawClean)
        .replace(/[\s-]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
    return `Description_${cat}_${cleanName || 'element'}.md`
}

/**
 * Normalizes a relative project file path to forward slashes without leading `./`.
 */
export function normalizeRelativeFilePath(filePath: string): string {
    if (!filePath || typeof filePath !== 'string') return ''
    return filePath.replace(/\\/g, '/').replace(/^\.\//, '').trim()
}

/**
 * Looks up a markdown file in a filesCache map using flexible path normalization
 * (exact key, stripped `./`, `./`-prefixed, or basename fallback).
 */
export function lookupFileInCache(
    filesCache: Record<string, string> | null | undefined,
    filePath: string | null | undefined
): string | undefined {
    if (!filesCache || !filePath) return undefined
    if (filesCache[filePath] !== undefined) return filesCache[filePath]

    const norm = normalizeRelativeFilePath(filePath)
    if (!norm) return undefined
    if (filesCache[norm] !== undefined) return filesCache[norm]
    if (filesCache[`./${norm}`] !== undefined) return filesCache[`./${norm}`]

    const base = norm.split('/').pop() || ''
    if (base && filesCache[base] !== undefined) return filesCache[base]

    for (const [k, v] of Object.entries(filesCache)) {
        const nk = normalizeRelativeFilePath(k)
        if (nk === norm || (base && nk.endsWith(`/${base}`))) {
            return v
        }
    }

    return undefined
}
