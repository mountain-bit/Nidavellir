import type { Project } from '../../Model/Project'
import {
    getAllProjectObjects,
    getEntityText,
    highlightMatch,
    type IQuickSearchCandidate,
    type IQuickSearchSource,
    type QuickSearchCategory,
    type QuickSearchEntityType,
} from './QuickSearchIndexer'

export {
    getAllProjectObjects,
    getEntityText,
    highlightMatch,
    type IQuickSearchCandidate,
    type IQuickSearchSource,
    type QuickSearchCategory,
    type QuickSearchEntityType,
}

export interface ICandidateScore {
    matched: boolean
    tier: number
    score: number
}

const WORD_BOUNDARY_REGEX = /[\s,.\-_/()§#[\]"':;]+/

export function scoreCandidate(
    candidate: Partial<IQuickSearchCandidate>,
    rawQuery: string
): ICandidateScore {
    const q = (rawQuery || '').trim().toLowerCase()
    if (!q) {
        return { matched: true, tier: 10, score: 0 }
    }

    const titleLower = (candidate.title || '').toLowerCase()
    const descLower = (candidate.description || '').toLowerCase()
    const idLower = (candidate.id || '').toLowerCase()
    const numberStr = candidate.number != null ? String(candidate.number) : ''

    if (titleLower === q || numberStr === q) {
        return { matched: true, tier: 1, score: 0 }
    }

    if (
        titleLower.startsWith(q) ||
        numberStr.startsWith(q) ||
        `§ ${numberStr}`.toLowerCase().startsWith(q)
    ) {
        return { matched: true, tier: 1, score: 10 + titleLower.length * 0.1 }
    }

    if (titleLower.includes(q)) {
        const titleWords = titleLower.split(WORD_BOUNDARY_REGEX).filter(Boolean)
        const wordPrefixIndex = titleWords.findIndex(w => w.startsWith(q))
        if (wordPrefixIndex !== -1) {
            return {
                matched: true,
                tier: 1,
                score: 20 + wordPrefixIndex * 2 + titleLower.length * 0.1,
            }
        }

        const pos = titleLower.indexOf(q)
        return { matched: true, tier: 2, score: 100 + pos + titleLower.length * 0.1 }
    }

    if (descLower.includes(q)) {
        const descWords = descLower.split(WORD_BOUNDARY_REGEX).filter(Boolean)
        const descPrefixIndex = descWords.findIndex(w => w.startsWith(q))
        if (descPrefixIndex !== -1) {
            return { matched: true, tier: 3, score: 200 + descPrefixIndex * 2 }
        }

        const pos = descLower.indexOf(q)
        return { matched: true, tier: 4, score: 300 + pos * 0.1 }
    }

    if (idLower.startsWith(q)) {
        return { matched: true, tier: 5, score: 400 }
    }
    if (idLower.includes(q)) {
        return { matched: true, tier: 5, score: 450 }
    }

    const tagsList = Array.isArray(candidate.tags) ? candidate.tags : []
    if (tagsList.length > 0) {
        let hasPrefix = false
        let hasSub = false
        for (let i = 0; i < tagsList.length; i++) {
            const tLower = (tagsList[i] || '').toLowerCase()
            if (tLower.startsWith(q)) {
                hasPrefix = true
                break
            }
            if (tLower.includes(q)) {
                hasSub = true
            }
        }
        if (hasPrefix) return { matched: true, tier: 5, score: 500 }
        if (hasSub) return { matched: true, tier: 5, score: 550 }
    }

    const loc = (candidate.locationName || '').toLowerCase()
    if (loc && (loc.startsWith(q) || loc.includes(q))) {
        return { matched: true, tier: 5, score: 600 }
    }

    const modifiersList = Array.isArray(candidate.modifiers) ? candidate.modifiers : []
    if (modifiersList.some(m => (m || '').toLowerCase().includes(q))) {
        return { matched: true, tier: 5, score: 650 }
    }

    return { matched: false, tier: 999, score: 9999 }
}

export function searchProjectObjects(
    source: IQuickSearchSource | Project | IQuickSearchCandidate[] | null | undefined,
    query: string,
    categoryFilter: string = 'all'
): IQuickSearchCandidate[] {
    const allObjects = Array.isArray(source) ? source : getAllProjectObjects(source)
    const trimmedQuery = (query || '').trim()

    let filtered = allObjects
    if (categoryFilter && categoryFilter !== 'all') {
        filtered = filtered.filter(item => item.category === categoryFilter)
    }

    const scored: Array<{ item: IQuickSearchCandidate; tier: number; score: number }> = []
    for (let i = 0; i < filtered.length; i++) {
        const item = filtered[i]
        const result = scoreCandidate(item, trimmedQuery)
        if (result.matched) {
            scored.push({
                item,
                tier: result.tier,
                score: result.score,
            })
        }
    }

    scored.sort((a, b) => {
        if (a.tier !== b.tier) {
            return a.tier - b.tier
        }
        return a.score - b.score
    })

    const results = new Array<IQuickSearchCandidate>(scored.length)
    for (let i = 0; i < scored.length; i++) {
        results[i] = scored[i].item
    }
    return results
}
