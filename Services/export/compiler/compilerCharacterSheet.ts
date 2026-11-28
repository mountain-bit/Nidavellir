/**
 * Compiler Character Sheet - Compiles PlayerCharacter domain models or plain objects into print sheets.
 */

export interface ICompiledSheetStat {
    name: string
    value: string | number
}

export interface ICompiledSheetParameter {
    name: string
    value: string | number
    currentValue?: string | number
    maxValue?: string | number
}

export interface ICompiledSheetSkill {
    name: string
    value: string | number
}

export interface ICompiledSheetFeature {
    name: string
    description: string
}

export interface ICompiledSheetItem {
    name: string
    description?: string
}

export interface ICompiledSheetInventory {
    id: string
    name: string
    capacity: number
    items: ICompiledSheetItem[]
}

export interface ICompiledCharacterSheet {
    id: string
    name: string
    characterClass: string
    summary: string
    avatar: string
    stats: ICompiledSheetStat[]
    parameters: ICompiledSheetParameter[]
    skills: ICompiledSheetSkill[]
    features: ICompiledSheetFeature[]
    items: ICompiledSheetItem[]
    inventories: ICompiledSheetInventory[]
    tags: string[]
}

type LooseRecord = Record<string, unknown>

function asRecord(value: unknown): LooseRecord | null {
    return value && typeof value === 'object' ? (value as LooseRecord) : null
}

function callGetter(obj: LooseRecord | null, method: string): unknown {
    if (!obj) return undefined
    const fn = obj[method]
    if (typeof fn === 'function') {
        return (fn as () => unknown).call(obj)
    }
    return undefined
}

function asString(value: unknown): string {
    if (typeof value === 'string') return value
    if (value === null || value === undefined) return ''
    return String(value)
}

function asScalar(value: unknown): string | number {
    if (typeof value === 'number' || typeof value === 'string') return value
    if (value === null || value === undefined) return ''
    return String(value)
}

/**
 * Compiles a comprehensive character sheet object from a PlayerCharacter domain model or raw object.
 * Extracts actual stats, skills, parameters/vitals, features, items, inventories, and tags.
 */
export function compileCharacterSheet(hero: unknown): ICompiledCharacterSheet | null {
    const rec = asRecord(hero)
    if (!rec) return null

    const rawName =
        callGetter(rec, 'getName') ?? rec.name ?? rec.imie ?? rec.title ?? rec.label ?? ''
    const rawId = callGetter(rec, 'getId') ?? rec.id ?? ''
    const idStr = asString(rawId).trim()
    const name = asString(rawName).trim() || (idStr ? `Bohater (${idStr})` : 'Bohater')

    const charClassObj = callGetter(rec, 'getCharacterClass') ?? rec.characterClass
    const charClassRec = asRecord(charClassObj)
    const characterClass = asString(
        callGetter(charClassRec, 'getName') ??
            charClassRec?.name ??
            (typeof charClassObj === 'string' ? charClassObj : '')
    ).trim()

    const descRec = asRecord(callGetter(rec, 'getDescription') ?? rec.description)
    const summary = asString(
        callGetter(rec, 'getSummary') ??
            rec.summary ??
            callGetter(descRec, 'getSummary') ??
            descRec?.summary ??
            ''
    ).trim()

    const avatar = asString(callGetter(rec, 'getAvatar') ?? rec.avatar ?? '')

    const rawStats = callGetter(rec, 'getStats') ?? rec.stats
    const stats: ICompiledSheetStat[] = (Array.isArray(rawStats) ? rawStats : [])
        .map(raw => {
            const s = asRecord(raw)
            return {
                name: asString(callGetter(s, 'getName') ?? s?.name ?? ''),
                value: asScalar(callGetter(s, 'getValue') ?? s?.value ?? ''),
            }
        })
        .filter(s => s.name.trim() !== '')

    const rawParams = callGetter(rec, 'getParameters') ?? rec.parameters
    const parameters: ICompiledSheetParameter[] = (Array.isArray(rawParams) ? rawParams : [])
        .map(raw => {
            const p = asRecord(raw)
            return {
                name: asString(callGetter(p, 'getName') ?? p?.name ?? ''),
                value: asScalar(callGetter(p, 'getValue') ?? p?.value ?? ''),
                currentValue: asScalar(callGetter(p, 'getCurrentValue') ?? p?.currentValue ?? ''),
                maxValue: asScalar(callGetter(p, 'getMaxValue') ?? p?.maxValue ?? ''),
            }
        })
        .filter(p => p.name.trim() !== '')

    const rawSkills = callGetter(rec, 'getSkills') ?? rec.skills
    const skills: ICompiledSheetSkill[] = (Array.isArray(rawSkills) ? rawSkills : [])
        .map(raw => {
            const sk = asRecord(raw)
            return {
                name: asString(callGetter(sk, 'getName') ?? sk?.name ?? ''),
                value: asScalar(callGetter(sk, 'getValue') ?? sk?.value ?? ''),
            }
        })
        .filter(sk => sk.name.trim() !== '')

    const rawFeatures = callGetter(rec, 'getFeatures') ?? rec.features
    const features: ICompiledSheetFeature[] = (Array.isArray(rawFeatures) ? rawFeatures : [])
        .map(raw => {
            const f = asRecord(raw)
            const fDescRaw = callGetter(f, 'getDescription') ?? f?.description
            const fDescRec = asRecord(fDescRaw)
            const description = fDescRec
                ? asString(
                      callGetter(fDescRec, 'getText') ??
                          callGetter(fDescRec, 'getSummary') ??
                          fDescRec.text ??
                          fDescRec.summary ??
                          ''
                  )
                : asString(fDescRaw ?? '')
            return {
                name: asString(callGetter(f, 'getName') ?? f?.name ?? ''),
                description,
            }
        })
        .filter(f => f.name.trim() !== '')

    const rawItems = callGetter(rec, 'getItems') ?? rec.items
    const items: ICompiledSheetItem[] = (Array.isArray(rawItems) ? rawItems : [])
        .map(raw => {
            const it = asRecord(raw)
            return {
                name: asString(callGetter(it, 'getName') ?? it?.name ?? ''),
            }
        })
        .filter(it => it.name.trim() !== '')

    const rawInventories = callGetter(rec, 'getInventories') ?? rec.inventories
    const inventories: ICompiledSheetInventory[] = (
        Array.isArray(rawInventories) ? rawInventories : []
    )
        .map(raw => {
            const inv = asRecord(raw)
            const invName = asString(callGetter(inv, 'getName') ?? inv?.name ?? '')
            const invCap = callGetter(inv, 'getCapacity') ?? inv?.capacity ?? 0
            const invItemsRaw = callGetter(inv, 'getItems') ?? inv?.items
            const invItems: ICompiledSheetItem[] = (Array.isArray(invItemsRaw) ? invItemsRaw : [])
                .map(rawItem => {
                    const it = asRecord(rawItem)
                    const itDesc = callGetter(it, 'getDescription') ?? it?.description
                    const itDescRec = asRecord(itDesc)
                    return {
                        name: asString(callGetter(it, 'getName') ?? it?.name ?? ''),
                        description: itDescRec
                            ? asString(
                                  callGetter(itDescRec, 'getSummary') ??
                                      callGetter(itDescRec, 'getText') ??
                                      ''
                              )
                            : asString(itDesc ?? ''),
                    }
                })
                .filter(it => it.name.trim() !== '')

            return {
                id: asString(callGetter(inv, 'getId') ?? inv?.id ?? ''),
                name: invName,
                capacity: Number(invCap) || 0,
                items: invItems,
            }
        })
        .filter(inv => inv.name.trim() !== '')

    const rawTags = callGetter(rec, 'getTags') ?? rec.tags
    const tags: string[] = (Array.isArray(rawTags) ? rawTags : [])
        .map(rawTag => {
            const tr = asRecord(rawTag)
            if (tr) {
                return asString(callGetter(tr, 'getName') ?? tr.name ?? '')
            }
            return asString(rawTag)
        })
        .filter(tag => tag.trim() !== '')

    return {
        id: idStr || name || 'hero',
        name,
        characterClass,
        summary,
        avatar,
        stats,
        parameters,
        skills,
        features,
        items,
        inventories,
        tags,
    }
}
