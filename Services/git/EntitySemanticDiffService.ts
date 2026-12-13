export type SemanticChangeKind = 'added' | 'removed' | 'changed'

export interface ISemanticPropertyChange {
    id: string
    labelKey: string
    fallbackLabel: string
    kind: SemanticChangeKind
    oldValue?: string
    newValue?: string
}

type JsonRecord = Record<string, unknown>

function parseSafeObject(raw: string | null | undefined): JsonRecord | null {
    if (!raw) return null
    try {
        const parsed: unknown = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as JsonRecord
        }
        return null
    } catch {
        return null
    }
}

function asString(val: unknown): string {
    if (val === null || val === undefined) return ''
    if (typeof val === 'string') return val.trim()
    if (typeof val === 'number' || typeof val === 'boolean') return String(val)
    return ''
}

function extractSummary(obj: JsonRecord | null): string {
    if (!obj) return ''
    const desc = obj.description ?? obj.content ?? obj.opis
    if (desc && typeof desc === 'object' && !Array.isArray(desc)) {
        const rec = desc as JsonRecord
        return asString(rec.summary ?? rec.streszczenie)
    }
    return ''
}

function extractNamedMap(list: unknown, nameKey: string = 'name'): Map<string, JsonRecord> {
    const map = new Map<string, JsonRecord>()
    if (!Array.isArray(list)) return map
    list.forEach((entry, index) => {
        if (!entry || typeof entry !== 'object') {
            if (typeof entry === 'string' && entry.trim()) {
                map.set(entry.trim(), { name: entry.trim() })
            }
            return
        }
        const rec = entry as JsonRecord
        const key =
            asString(rec.id) ||
            asString(rec[nameKey]) ||
            asString(rec.title) ||
            asString(rec.name) ||
            asString(rec.itemName) ||
            `#${index + 1}`
        map.set(key, rec)
    })
    return map
}

function formatNamedRecordLabel(rec: JsonRecord): string {
    return (
        asString(rec.name) ||
        asString(rec.title) ||
        asString(rec.itemName) ||
        asString(rec.targetName) ||
        asString(rec.id) ||
        '—'
    )
}

function compareScalar(
    changes: ISemanticPropertyChange[],
    id: string,
    labelKey: string,
    fallbackLabel: string,
    oldVal: string,
    newVal: string
): void {
    if (oldVal === newVal) return
    if (!oldVal && newVal) {
        changes.push({ id, labelKey, fallbackLabel, kind: 'added', newValue: newVal })
    } else if (oldVal && !newVal) {
        changes.push({ id, labelKey, fallbackLabel, kind: 'removed', oldValue: oldVal })
    } else {
        changes.push({
            id,
            labelKey,
            fallbackLabel,
            kind: 'changed',
            oldValue: oldVal,
            newValue: newVal,
        })
    }
}

function compareCollectionByIdentity(
    changes: ISemanticPropertyChange[],
    prefix: string,
    labelKey: string,
    fallbackLabel: string,
    oldArr: unknown,
    newArr: unknown,
    describeRecord?: (rec: JsonRecord) => string
): void {
    const oldMap = extractNamedMap(oldArr)
    const newMap = extractNamedMap(newArr)
    const formatRec = (rec: JsonRecord): string =>
        describeRecord ? describeRecord(rec) : formatNamedRecordLabel(rec)

    for (const [key, newRec] of newMap.entries()) {
        const oldRec = oldMap.get(key)
        if (!oldRec) {
            changes.push({
                id: `${prefix}:add:${key}`,
                labelKey,
                fallbackLabel,
                kind: 'added',
                newValue: formatRec(newRec),
            })
        } else {
            const oldStr = formatRec(oldRec)
            const newStr = formatRec(newRec)
            if (oldStr !== newStr || JSON.stringify(oldRec) !== JSON.stringify(newRec)) {
                changes.push({
                    id: `${prefix}:chg:${key}`,
                    labelKey,
                    fallbackLabel,
                    kind: 'changed',
                    oldValue: oldStr,
                    newValue: newStr,
                })
            }
        }
    }

    for (const [key, oldRec] of oldMap.entries()) {
        if (!newMap.has(key)) {
            changes.push({
                id: `${prefix}:rem:${key}`,
                labelKey,
                fallbackLabel,
                kind: 'removed',
                oldValue: formatRec(oldRec),
            })
        }
    }
}

function formatChoiceSummary(rec: JsonRecord): string {
    const label = asString(rec.name) || asString(rec.id) || 'Wybór'
    const target = asString(rec.toParagraphId ?? rec.targetParagraphId ?? rec.targetId)
    return target ? `${label} → ${target}` : label
}

function formatTraitValueSummary(rec: JsonRecord): string {
    const name = formatNamedRecordLabel(rec)
    const val = asString(rec.value ?? rec.formula ?? rec.modifier)
    return val ? `${name}: ${val}` : name
}

/**
 * Translates structural differences between two `element.json` or `project.json` snapshots
 * into human-readable property change cards for gamebook authors.
 */
export function computeEntitySemanticDiff(
    oldJsonText: string | null | undefined,
    newJsonText: string | null | undefined,
    scope: string
): ISemanticPropertyChange[] {
    const oldObj = parseSafeObject(oldJsonText)
    const newObj = parseSafeObject(newJsonText)

    if (!oldObj && !newObj) return []

    // Brand new or deleted entity — summarize key identity traits briefly
    if (!oldObj && newObj) {
        const changes: ISemanticPropertyChange[] = []
        const title = asString(newObj.title ?? newObj.name ?? newObj.nazwa)
        if (title) {
            changes.push({
                id: 'name',
                labelKey: 'git_history.prop.title_or_name',
                fallbackLabel: 'Nazwa / Tytuł',
                kind: 'added',
                newValue: title,
            })
        }
        const summary = extractSummary(newObj)
        if (summary) {
            changes.push({
                id: 'summary',
                labelKey: 'git_history.prop.summary',
                fallbackLabel: 'Streszczenie',
                kind: 'added',
                newValue: summary,
            })
        }
        return changes
    }

    if (oldObj && !newObj) {
        const changes: ISemanticPropertyChange[] = []
        const title = asString(oldObj.title ?? oldObj.name ?? oldObj.nazwa)
        if (title) {
            changes.push({
                id: 'name',
                labelKey: 'git_history.prop.title_or_name',
                fallbackLabel: 'Nazwa / Tytuł',
                kind: 'removed',
                oldValue: title,
            })
        }
        return changes
    }

    const a = oldObj!
    const b = newObj!
    const changes: ISemanticPropertyChange[] = []

    // 1. Name / Title & Summary
    compareScalar(
        changes,
        'title',
        'git_history.prop.title_or_name',
        'Nazwa / Tytuł',
        asString(a.title ?? a.name ?? a.nazwa),
        asString(b.title ?? b.name ?? b.nazwa)
    )
    compareScalar(
        changes,
        'summary',
        'git_history.prop.summary',
        'Streszczenie',
        extractSummary(a),
        extractSummary(b)
    )

    // 2. Project-level fields
    if (scope === 'project') {
        compareScalar(
            changes,
            'author',
            'git_history.prop.author',
            'Autor',
            asString(a.author ?? a.autor),
            asString(b.author ?? b.autor)
        )
        compareScalar(
            changes,
            'version',
            'git_history.prop.version',
            'Wersja',
            asString(a.version ?? a.wersja),
            asString(b.version ?? b.wersja)
        )
        const oldScenes = (a.graph as JsonRecord | undefined)?.scenes
        const newScenes = (b.graph as JsonRecord | undefined)?.scenes
        compareCollectionByIdentity(
            changes,
            'scene',
            'git_history.prop.scene',
            'Scena',
            oldScenes,
            newScenes
        )
    }

    // 3. Paragraph-specific fields
    if (scope === 'paragraphs') {
        compareScalar(
            changes,
            'number',
            'git_history.prop.paragraph_number',
            'Numer paragrafu',
            asString(a.number),
            asString(b.number)
        )
        if (Boolean(a.isStart) !== Boolean(b.isStart)) {
            changes.push({
                id: 'isStart',
                labelKey: 'git_history.prop.start_node',
                fallbackLabel: 'Paragraf startowy',
                kind: 'changed',
                oldValue: a.isStart ? 'Tak' : 'Nie',
                newValue: b.isStart ? 'Tak' : 'Nie',
            })
        }
        if (Boolean(a.isEnd) !== Boolean(b.isEnd)) {
            changes.push({
                id: 'isEnd',
                labelKey: 'git_history.prop.end_node',
                fallbackLabel: 'Paragraf końcowy',
                kind: 'changed',
                oldValue: a.isEnd ? 'Tak' : 'Nie',
                newValue: b.isEnd ? 'Tak' : 'Nie',
            })
        }
        compareCollectionByIdentity(
            changes,
            'choice',
            'git_history.prop.choice',
            'Wybór / przeskok',
            a.choices,
            b.choices,
            formatChoiceSummary
        )
        if (
            Boolean(a.hasCombat) !== Boolean(b.hasCombat) ||
            JSON.stringify(a.combat ?? null) !== JSON.stringify(b.combat ?? null)
        ) {
            changes.push({
                id: 'combat',
                labelKey: 'git_history.prop.combat',
                fallbackLabel: 'Konfiguracja walki',
                kind:
                    !a.hasCombat && b.hasCombat
                        ? 'added'
                        : a.hasCombat && !b.hasCombat
                          ? 'removed'
                          : 'changed',
                oldValue: a.hasCombat ? 'Aktywna' : 'Wyłączona',
                newValue: b.hasCombat ? 'Aktywna' : 'Wyłączona',
            })
        }
        compareCollectionByIdentity(
            changes,
            'itemAction',
            'git_history.prop.paragraph_items',
            'Przedmioty w paragrafie',
            a.itemActions ?? a.items,
            b.itemActions ?? b.items
        )
        compareCollectionByIdentity(
            changes,
            'characters',
            'git_history.prop.associated_npcs',
            'Powiązane postacie',
            a.characters,
            b.characters
        )
        compareCollectionByIdentity(
            changes,
            'locations',
            'git_history.prop.associated_locations',
            'Powiązane lokacje',
            a.locations,
            b.locations
        )
    }

    // 4. Character / Hero / Template / Class traits
    if (scope === 'npc' || scope === 'hero' || scope === 'templates' || scope === 'classes') {
        compareScalar(
            changes,
            'avatar',
            'git_history.prop.avatar',
            'Portret / Awatar',
            asString(a.avatar),
            asString(b.avatar)
        )
        compareCollectionByIdentity(
            changes,
            'stat',
            'git_history.prop.stats',
            'Cecha',
            a.stats,
            b.stats,
            formatTraitValueSummary
        )
        compareCollectionByIdentity(
            changes,
            'skill',
            'git_history.prop.skills',
            'Umiejętność',
            a.skills,
            b.skills,
            formatTraitValueSummary
        )
        compareCollectionByIdentity(
            changes,
            'parameter',
            'git_history.prop.parameters',
            'Parametr',
            a.parameters,
            b.parameters,
            formatTraitValueSummary
        )
        compareCollectionByIdentity(
            changes,
            'feature',
            'git_history.prop.features',
            'Przymiot',
            a.features,
            b.features,
            formatTraitValueSummary
        )
    }

    // 5. Item fields
    if (scope === 'items') {
        compareScalar(
            changes,
            'category',
            'git_history.prop.category',
            'Kategoria',
            asString(a.category),
            asString(b.category)
        )
        compareScalar(
            changes,
            'weight',
            'git_history.prop.weight',
            'Waga',
            asString(a.weight),
            asString(b.weight)
        )
        compareScalar(
            changes,
            'slotSize',
            'git_history.prop.slot_size',
            'Rozmiar w ekwipunku',
            asString(a.slotSize),
            asString(b.slotSize)
        )
        compareCollectionByIdentity(
            changes,
            'modifier',
            'git_history.prop.modifiers',
            'Modyfikator przedmiotu',
            a.modifiers,
            b.modifiers,
            formatTraitValueSummary
        )
    }

    // 6. Rules fields
    if (scope === 'rules') {
        compareScalar(
            changes,
            'ruleValue',
            'git_history.prop.value',
            'Wartość / Formuła',
            asString(a.formula || a.value),
            asString(b.formula || b.value)
        )
    }

    // 7. Tags across any entity
    compareCollectionByIdentity(changes, 'tag', 'git_history.prop.tags', 'Tag', a.tags, b.tags)

    // 8. Position / Layout on Story Graph
    const oldPos = a.position as JsonRecord | null | undefined
    const newPos = b.position as JsonRecord | null | undefined
    if (JSON.stringify(oldPos ?? null) !== JSON.stringify(newPos ?? null)) {
        const fmtPos = (p: JsonRecord | null | undefined): string =>
            p && typeof p.x === 'number' && typeof p.y === 'number'
                ? `(${Math.round(p.x)}, ${Math.round(p.y)})`
                : '—'
        changes.push({
            id: 'position',
            labelKey: 'git_history.prop.graph_position',
            fallbackLabel: 'Pozycja na grafie',
            kind: 'changed',
            oldValue: fmtPos(oldPos),
            newValue: fmtPos(newPos),
        })
    }

    return changes
}
