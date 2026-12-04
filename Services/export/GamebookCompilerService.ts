/**
 * Gamebook Compiler Service - Orchestrates full gamebook compilation into
 * printable HTML and DOCX-ready book models.
 */

import type { ChoiceDiceCheck, ChoiceModifier } from '../../Model/Choice'
import type { Project } from '../../Model/Project'
import {
    compileCharacterSheet,
    type ICompiledCharacterSheet,
} from './compiler/compilerCharacterSheet'
import {
    type IParsedCombatBlock,
    type IParsedCombatOutcome,
    parseCombatBlock,
    renderCombatHtml,
} from './compiler/compilerCombat'
import {
    extractEntityMarkdown,
    extractText,
    getAvailablePlayerCharacters,
    type ICompilerContext,
} from './compiler/compilerExtractors'
import {
    escapeHtml,
    formatInlineMarkdown,
    markdownToHtml,
    type ParagraphNumberLookup,
    stripEmojis,
} from './compiler/compilerMarkdown'
import {
    compileGamebookPrintHtml,
    generatePrintHtml,
    type ICompiledDiceBranch,
    type ICompiledDiceCheck,
    type ICompiledSectionItemPrint,
    type ICompiledSectionPrint,
} from './compiler/compilerPrint'
import {
    type ExportSeparatorType,
    getStyleById,
    type IExportStyleConfig,
    normalizeExportStyleConfig,
} from './ExportStyleService'

export {
    compileCharacterSheet,
    compileGamebookPrintHtml,
    escapeHtml,
    extractEntityMarkdown,
    extractText,
    formatInlineMarkdown,
    generatePrintHtml,
    getAvailablePlayerCharacters,
    markdownToHtml,
    parseCombatBlock,
    renderCombatHtml,
    stripEmojis,
}

export type {
    ICompiledCharacterSheet,
    ICompiledDiceBranch,
    ICompiledDiceCheck,
    ICompilerContext,
    IParsedCombatBlock,
    IParsedCombatOutcome,
    ParagraphNumberLookup,
}

export type SectionPlacement = 'start' | 'end'
export type InlineChoiceDisplayMode = 'text_and_number' | 'number_only'

export interface IExportCompileOptions {
    title?: string
    author?: string
    format?: 'pdf' | 'docx' | 'zip'
    styleId?: string
    styleConfig?: Partial<IExportStyleConfig>
    includeCover?: boolean
    includeCoverPage?: boolean
    includeRules?: boolean
    includeCharacterSheet?: boolean
    selectedHeroIds?: string[]
    antiSpoiler?: boolean
    shuffleParagraphs?: boolean
    includeLocations?: boolean
    locationsPlacement?: SectionPlacement
    includeNpcs?: boolean
    includeNPCs?: boolean
    includeCharacters?: boolean
    npcsPlacement?: SectionPlacement
    includeItems?: boolean
    itemsPlacement?: SectionPlacement
    includeGlossary?: boolean
    glossaryPlacement?: SectionPlacement
    paragraphSeparator?: 'ornament' | 'page-break' | 'line' | 'space' | 'page'
    separatorType?: ExportSeparatorType
    inlineChoiceFormat?: InlineChoiceDisplayMode
    includeAssetsInZip?: boolean
    projectPath?: string
}

export interface ICompiledChoiceData {
    id: string
    name: string
    text: string
    targetParagraphId: string
    targetNumber: number | null
    targetDisplayNumber: string
    conditionSummary: string
    costs: Array<{ name: string; value: number; type?: string }>
    rewards: Array<{ name: string; value: number; type?: string }>
    diceCheck: ICompiledDiceCheck | null
}

export interface ICompiledParagraphData {
    id: string
    title: string
    displayNumber: number
    filePath: string
    text: string
    choices: ICompiledChoiceData[]
}

export type ICompiledBookSectionItem = ICompiledSectionItemPrint
export type ICompiledBookSection = ICompiledSectionPrint

export interface ICompiledBookData {
    title: string
    author: string
    includeCoverPage: boolean
    rulesContent: string
    paragraphMap: Record<string, number>
    paragraphs: ICompiledParagraphData[]
    startSections: ICompiledBookSection[]
    endSections: ICompiledBookSection[]
    characterSheet: ICompiledCharacterSheet | null
    characterSheets: ICompiledCharacterSheet[]
    styleConfig: IExportStyleConfig
    [key: string]: unknown
}

export interface ICompiledGamebook {
    title: string
    html: string
    bookData: ICompiledBookData
    paragraphCount: number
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

function isProjectInstance(input: unknown): input is Project {
    const rec = asRecord(input)
    return Boolean(rec && typeof rec.getParagraphs === 'function')
}

function getEntityFilePath(ent: unknown): string {
    const rec = asRecord(ent)
    if (!rec) return ''
    const desc =
        asRecord(callGetter(rec, 'getContent')) ||
        asRecord(callGetter(rec, 'getDescription')) ||
        asRecord(rec.content) ||
        asRecord(rec.description)
    return (
        asString(callGetter(desc, 'getFilePath')) ||
        asString(desc?.filePath) ||
        asString(desc?.textPath) ||
        asString(callGetter(rec, 'getFilePath')) ||
        asString(rec.filePath) ||
        ''
    )
}

function normalizeContext(
    ctxOrProject: Project | ICompilerContext | null | undefined,
    filesOverride?: Record<string, string>,
    projectPathOverride?: string
): ICompilerContext {
    if (isProjectInstance(ctxOrProject)) {
        return {
            project: ctxOrProject,
            files: filesOverride ? { ...filesOverride } : {},
            projectPath: projectPathOverride || '',
        }
    }
    const base = ctxOrProject || {}
    return {
        ...base,
        files: {
            ...(base.projectData?.files || {}),
            ...(base.files || {}),
            ...(filesOverride || {}),
        },
        projectPath: projectPathOverride || base.projectPath || '',
    }
}

function resolveArray(
    ctx: ICompilerContext,
    projectGetter: string,
    legacyKeys: string[]
): unknown[] {
    const projectRec = asRecord(ctx.project) || asRecord(ctx.vm?.project)
    const fromProject = callGetter(projectRec, projectGetter)
    if (Array.isArray(fromProject)) {
        return fromProject
    }

    for (const key of legacyKeys) {
        const pd = ctx.projectData as LooseRecord | undefined
        if (pd && Array.isArray(pd[key])) {
            return pd[key] as unknown[]
        }
        const direct = (ctx as LooseRecord)[key]
        if (Array.isArray(direct)) {
            return direct
        }
        if (projectRec && Array.isArray(projectRec[key])) {
            return projectRec[key] as unknown[]
        }
    }
    return []
}

const RULES_CANDIDATE_PATHS = [
    'Rules/GameRules.md',
    'GameRules.md',
    'rules.md',
    'Zasady.md',
] as const

/**
 * Preloads all entity and rules Markdown files from disk via window.electronAPI.readMarkdownFile
 * and merges them with in-memory filesCache (preserving unsaved in-memory edits).
 */
export async function preloadProjectMarkdownFiles(
    project: Project | null | undefined,
    filesCache: Record<string, string> = {},
    projectPath: string = ''
): Promise<Record<string, string>> {
    const merged: Record<string, string> = { ...filesCache }

    if (
        !project ||
        !projectPath ||
        typeof window === 'undefined' ||
        !window.electronAPI ||
        typeof window.electronAPI.readMarkdownFile !== 'function'
    ) {
        return merged
    }

    const entities: unknown[] = [
        ...(project.getParagraphs?.() || []),
        ...(project.getLocations?.() || []),
        ...(project.getCharacters?.() || []),
        ...(project.getItems?.() || []),
        ...(project.getAllTags?.() || []),
    ]

    const pathsToLoad = new Set<string>()
    for (const ent of entities) {
        const fp = getEntityFilePath(ent).trim()
        if (fp && (!merged[fp] || !merged[fp].trim())) {
            pathsToLoad.add(fp)
        }
    }

    await Promise.all(
        Array.from(pathsToLoad).map(async filePath => {
            try {
                const res = await window.electronAPI.readMarkdownFile(projectPath, filePath)
                if (
                    res &&
                    res.success &&
                    typeof res.content === 'string' &&
                    res.content.length > 0
                ) {
                    merged[filePath] = res.content
                    const base = filePath.replace(/\\/g, '/').split('/').pop()
                    if (base && !merged[base]) {
                        merged[base] = res.content
                    }
                }
            } catch {
                // Non-fatal: fallback to in-memory content
            }
        })
    )

    // Preload Game Rules file if not already in cache
    const hasCachedRules = RULES_CANDIDATE_PATHS.some(
        rp => typeof merged[rp] === 'string' && merged[rp].trim().length > 0
    )
    if (!hasCachedRules) {
        for (const rp of RULES_CANDIDATE_PATHS) {
            try {
                const res = await window.electronAPI.readMarkdownFile(projectPath, rp)
                if (
                    res &&
                    res.success &&
                    typeof res.content === 'string' &&
                    res.content.trim().length > 0
                ) {
                    merged[rp] = res.content
                    merged['Rules/GameRules.md'] = res.content
                    merged['GameRules.md'] = res.content
                    break
                }
            } catch {
                // Ignore missing rule file path
            }
        }
    }

    return merged
}

interface INormalizedRawChoice {
    id: string
    text: string
    targetId: string
    targetNumber: number | null
    conditionSummary: string
    costs: Array<{ name: string; value: number; type?: string }>
    rewards: Array<{ name: string; value: number; type?: string }>
    diceCheck: ChoiceDiceCheck | null
}

interface INormalizedRawParagraph {
    id: string
    title: string
    isLocked: boolean
    originalNum: number | null
    isStart: boolean
    text: string
    filePath: string
    choices: INormalizedRawChoice[]
}

/**
 * Normalizes and optionally shuffles paragraph numbering while respecting locks and START = §1.
 * Strictly guarantees numbers 1..N without dropping the start paragraph, no duplicates, and no gaps.
 */
function processParagraphs(
    paragraphs: unknown[],
    shuffle: boolean = false,
    ctx: ICompilerContext | null = null,
    inlineChoiceFormat: InlineChoiceDisplayMode = 'text_and_number'
): ICompiledParagraphData[] {
    if (!paragraphs || paragraphs.length === 0) return []

    const validParagraphs = paragraphs.filter(Boolean)
    const total = validParagraphs.length
    if (total === 0) return []

    const pList: INormalizedRawParagraph[] = validParagraphs.map((rawP, idx) => {
        const p = asRecord(rawP) || {}
        const id = asString(callGetter(p, 'getId') ?? p.id) || `p-${idx}`
        const title = asString(
            callGetter(p, 'getTitle') ?? callGetter(p, 'getName') ?? p.title ?? p.name
        )
        const isLocked = Boolean(callGetter(p, 'getIsNumberLocked') ?? p.isNumberLocked)
        const rawNum =
            callGetter(p, 'getDisplayNumber') ?? callGetter(p, 'getNumber') ?? p.number ?? idx + 1
        const currentNum =
            typeof rawNum === 'number' && Number.isInteger(rawNum) && rawNum > 0 ? rawNum : null

        const text = extractEntityMarkdown(rawP, ctx)
        const rawFilePath = getEntityFilePath(rawP)

        const rawChoicesVal = callGetter(p, 'getChoices') ?? p.choices
        const rawChoices = Array.isArray(rawChoicesVal) ? rawChoicesVal : []
        const choices: INormalizedRawChoice[] = rawChoices.map((rawCh, cIdx) => {
            const ch = asRecord(rawCh) || {}
            const cond = asRecord(callGetter(ch, 'getCondition') ?? ch.condition)
            const condSummary = asString(
                callGetter(cond, 'getSummary') ??
                    callGetter(cond, 'getName') ??
                    cond?.text ??
                    cond?.name ??
                    ''
            ).trim()

            const rawCosts = callGetter(ch, 'getCosts') ?? ch.costs
            const costs = (Array.isArray(rawCosts) ? rawCosts : []).map((co: unknown) => {
                const coRec = asRecord(co) as ChoiceModifier | LooseRecord | null
                return {
                    name: asString(coRec?.name || 'Koszt'),
                    value: Number(coRec?.value) || 1,
                    type: typeof coRec?.type === 'string' ? coRec.type : undefined,
                }
            })

            const rawRewards = callGetter(ch, 'getRewards') ?? ch.rewards
            const rewards = (Array.isArray(rawRewards) ? rawRewards : []).map((rw: unknown) => {
                const rwRec = asRecord(rw) as ChoiceModifier | LooseRecord | null
                return {
                    name: asString(rwRec?.name || 'Nagroda'),
                    value: Number(rwRec?.value) || 1,
                    type: typeof rwRec?.type === 'string' ? rwRec.type : undefined,
                }
            })

            const rawDiceCheck = (callGetter(ch, 'getDiceCheck') ?? ch.diceCheck) as
                ChoiceDiceCheck | null | undefined

            const choiceText =
                asString(callGetter(ch, 'getName')) ||
                asString(callGetter(ch, 'getTitle')) ||
                asString(callGetter(ch, 'getText')) ||
                asString(ch.name) ||
                asString(ch.title) ||
                asString(ch.text) ||
                'Wybierz'

            const targetId =
                asString(callGetter(ch, 'getToParagraphId')) ||
                asString(callGetter(ch, 'getTargetId')) ||
                asString(callGetter(ch, 'getTargetParagraphId')) ||
                asString(ch.toParagraphId) ||
                asString(ch.targetId) ||
                asString(ch.targetParagraphId) ||
                ''

            const rawTargetNumber = callGetter(ch, 'getTargetNumber') ?? ch.targetNumber
            const targetNumber =
                typeof rawTargetNumber === 'number' && Number.isInteger(rawTargetNumber)
                    ? rawTargetNumber
                    : null

            return {
                id: asString(callGetter(ch, 'getId') ?? ch.id) || `choice-${idx}-${cIdx}`,
                text: choiceText,
                targetId,
                targetNumber,
                conditionSummary: condSummary,
                costs,
                rewards,
                diceCheck: rawDiceCheck && typeof rawDiceCheck === 'object' ? rawDiceCheck : null,
            }
        })

        const isStart = Boolean(callGetter(p, 'getIsStart') ?? p.isStartNode ?? p.isStart)

        return {
            id,
            title,
            isLocked,
            originalNum: currentNum,
            isStart,
            text,
            filePath: rawFilePath,
            choices,
        }
    })

    const idToNewNumber = new Map<string, number>()
    const claimedNumbers = new Set<number>()

    // 1. Identify start node (must always receive number 1)
    let startIdx = pList.findIndex(p => p.isStart)
    if (startIdx < 0) {
        startIdx = 0
    }
    const startP = pList[startIdx]
    idToNewNumber.set(startP.id, 1)
    claimedNumbers.add(1)

    // 2. Process locked paragraphs whose locked numbers are valid integers within [1, total]
    pList.forEach(p => {
        if (p.id === startP.id) return
        if (p.isLocked && p.originalNum !== null) {
            if (
                p.originalNum >= 1 &&
                p.originalNum <= total &&
                !claimedNumbers.has(p.originalNum)
            ) {
                idToNewNumber.set(p.id, p.originalNum)
                claimedNumbers.add(p.originalNum)
            }
        }
    })

    // 3. Gather remaining available numbers strictly from 1 to total
    const availableNumbers: number[] = []
    for (let n = 1; n <= total; n++) {
        if (!claimedNumbers.has(n)) {
            availableNumbers.push(n)
        }
    }

    // 4. Shuffle available pool via Fisher-Yates if antiSpoiler/shuffle enabled
    if (shuffle) {
        for (let i = availableNumbers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            const tmp = availableNumbers[i]
            availableNumbers[i] = availableNumbers[j]
            availableNumbers[j] = tmp
        }
    }

    let availIdx = 0
    pList.forEach(p => {
        if (!idToNewNumber.has(p.id)) {
            const assignedNum = availableNumbers[availIdx++]
            idToNewNumber.set(p.id, assignedNum)
        }
    })

    // Fallback map of original numbers -> new numbers
    const oldNumToNewNum = new Map<number, number>()
    pList.forEach(p => {
        if (p.originalNum !== null && idToNewNumber.has(p.id)) {
            oldNumToNewNum.set(p.originalNum, idToNewNumber.get(p.id)!)
        }
    })

    // 5. Re-link choices and diceCheck branches to display numbers
    const finalParagraphs: ICompiledParagraphData[] = pList.map(p => {
        const myDisplayNumber = idToNewNumber.get(p.id) || 1
        const resolvedChoices: ICompiledChoiceData[] = p.choices.map(ch => {
            let targetNum: number | null = ch.targetNumber
            if (ch.targetId && idToNewNumber.has(ch.targetId)) {
                targetNum = idToNewNumber.get(ch.targetId)!
            } else if (targetNum !== null && oldNumToNewNum.has(targetNum)) {
                targetNum = oldNumToNewNum.get(targetNum)!
            }

            let resolvedDiceCheck: ICompiledDiceCheck | null = null
            if (ch.diceCheck && Array.isArray(ch.diceCheck.branches)) {
                resolvedDiceCheck = {
                    dice: ch.diceCheck.dice,
                    stat: ch.diceCheck.stat,
                    formulaMode: ch.diceCheck.formulaMode,
                    modifier: ch.diceCheck.modifier,
                    description: ch.diceCheck.description,
                    branches: ch.diceCheck.branches.map(rawB => {
                        const bRec = rawB as unknown as LooseRecord
                        const bTargetId = rawB.targetParagraphId || asString(bRec.targetId) || ''
                        const rawBTargetNum =
                            typeof bRec.targetNumber === 'number' ? bRec.targetNumber : null
                        let bTargetNum: number | null = null
                        if (bTargetId && idToNewNumber.has(bTargetId)) {
                            bTargetNum = idToNewNumber.get(bTargetId)!
                        } else if (rawBTargetNum !== null && oldNumToNewNum.has(rawBTargetNum)) {
                            bTargetNum = oldNumToNewNum.get(rawBTargetNum)!
                        } else {
                            bTargetNum = rawBTargetNum
                        }
                        return {
                            ...rawB,
                            targetParagraphId: bTargetId,
                            targetNumber: bTargetNum,
                        }
                    }),
                }
            }

            const targetP = pList.find(tp => tp.id === ch.targetId)
            const targetDisplayNumber =
                targetNum !== null ? String(targetNum) : targetP?.title || ch.targetId

            return {
                id: ch.id,
                name: ch.text,
                text: ch.text,
                targetParagraphId: ch.targetId,
                targetNumber: targetNum,
                targetDisplayNumber,
                conditionSummary: ch.conditionSummary,
                costs: ch.costs,
                rewards: ch.rewards,
                diceCheck: resolvedDiceCheck,
            }
        })

        // 5b. Rozpoznaj przeskoki oznaczone inline w treści .md ([tekst](entity://choice/id),
        // [tekst](entity://choice/id:branchKey) dla testów rzutem kością, lub [tekst](entity://paragraph/id)):
        // podczas eksportu wstawiamy numer docelowego paragrafu i pomijamy automatyczny wpis tego przeskoku pod paragrafem.
        const inlinedChoiceIds = new Set<string>()
        const inlinedBranchesByChoice = new Map<string, Set<number>>()

        const formatResolvedTargetLink = (
            rawLabel: string,
            targetParagraphId: string,
            targetNumber: number | null
        ): string => {
            if (inlineChoiceFormat === 'number_only') {
                if (targetParagraphId && targetNumber !== null) {
                    return `[§ ${targetNumber}](entity://paragraph/${targetParagraphId})`
                }
                if (targetNumber !== null) {
                    return `§ ${targetNumber}`
                }
                return rawLabel
            }
            if (targetParagraphId) {
                return `[${rawLabel}](entity://paragraph/${targetParagraphId})`
            }
            if (targetNumber !== null) {
                return `${rawLabel} (→ § ${targetNumber})`
            }
            return rawLabel
        }

        let compiledText = (p.text || '').replace(
            /\[([^\]]+)\]\(entity:\/\/choice\/([^/?#)]+)\)/g,
            (fullMatch, rawLabel: string, rawChoiceId: string) => {
                let decodedId = rawChoiceId.trim()
                try {
                    decodedId = decodeURIComponent(decodedId)
                } catch {
                    // zachowaj surowe ID
                }

                // Obsługa wariantu z konkretną gałęzią rzutu kością: choiceId:branchKey
                const colonIdx = decodedId.indexOf(':')
                const baseChoiceId = colonIdx >= 0 ? decodedId.slice(0, colonIdx) : decodedId
                const branchKey = colonIdx >= 0 ? decodedId.slice(colonIdx + 1) : null

                const matchedChoice =
                    resolvedChoices.find(c => c.id === decodedId) ||
                    resolvedChoices.find(c => c.id === baseChoiceId)
                if (!matchedChoice) {
                    return fullMatch
                }

                if (branchKey !== null && matchedChoice.diceCheck?.branches?.length) {
                    const branches = matchedChoice.diceCheck.branches
                    const branchIdx = branches.findIndex(
                        (b, idx) =>
                            (b.id && b.id === branchKey) ||
                            String(idx) === branchKey ||
                            b.targetParagraphId === branchKey
                    )
                    if (branchIdx >= 0) {
                        const branch = branches[branchIdx]
                        let set = inlinedBranchesByChoice.get(matchedChoice.id)
                        if (!set) {
                            set = new Set<number>()
                            inlinedBranchesByChoice.set(matchedChoice.id, set)
                        }
                        set.add(branchIdx)
                        return formatResolvedTargetLink(
                            rawLabel,
                            branch.targetParagraphId,
                            branch.targetNumber
                        )
                    }
                }

                inlinedChoiceIds.add(matchedChoice.id)
                return formatResolvedTargetLink(
                    rawLabel,
                    matchedChoice.targetParagraphId,
                    matchedChoice.targetNumber
                )
            }
        )

        // Sprawdź również bezpośrednie linki do paragrafu poza blokiem walki
        const combatBlockRegex =
            /(?:<!--\s*COMBAT_START\s*-->|\{\{combat:start\}\})[\s\S]*?(?:<!--\s*COMBAT_END\s*-->|\{\{combat:end\}\})/gi
        const textOutsideCombat = (p.text || '').replace(combatBlockRegex, '')
        const paragraphLinkRegex = /\[[^\]]+\]\(entity:\/\/paragraph\/([^/?#)]+)\)/g
        let pLinkMatch: RegExpExecArray | null
        const matchedDirectParagraphTargets = new Set<string>()
        while ((pLinkMatch = paragraphLinkRegex.exec(textOutsideCombat)) !== null) {
            let targetId = pLinkMatch[1].trim()
            try {
                targetId = decodeURIComponent(targetId)
            } catch {
                // zachowaj surowe ID
            }
            const matchingChoice = resolvedChoices.find(
                c => c.targetParagraphId === targetId && !inlinedChoiceIds.has(c.id)
            )
            if (matchingChoice) {
                inlinedChoiceIds.add(matchingChoice.id)
                matchedDirectParagraphTargets.add(targetId)
            } else {
                // Sprawdź również gałęzie rzutów kością kierujące na ten paragraf
                for (const ch of resolvedChoices) {
                    if (inlinedChoiceIds.has(ch.id) || !ch.diceCheck?.branches?.length) continue
                    const branchIdx = ch.diceCheck.branches.findIndex(
                        (b, idx) =>
                            b.targetParagraphId === targetId &&
                            !inlinedBranchesByChoice.get(ch.id)?.has(idx)
                    )
                    if (branchIdx >= 0) {
                        let set = inlinedBranchesByChoice.get(ch.id)
                        if (!set) {
                            set = new Set<number>()
                            inlinedBranchesByChoice.set(ch.id, set)
                        }
                        set.add(branchIdx)
                        matchedDirectParagraphTargets.add(targetId)
                        break
                    }
                }
            }
        }

        if (inlineChoiceFormat === 'number_only' && matchedDirectParagraphTargets.size > 0) {
            const combatBlocks: string[] = []
            const maskedText = compiledText.replace(combatBlockRegex, block => {
                const idx = combatBlocks.length
                combatBlocks.push(block)
                return `___COMBAT_MASK_${idx}___`
            })
            const updatedMasked = maskedText.replace(
                /\[([^\]]+)\]\(entity:\/\/paragraph\/([^/?#)]+)\)/g,
                (fullMatch, _rawLabel: string, rawTargetId: string) => {
                    let targetId = rawTargetId.trim()
                    try {
                        targetId = decodeURIComponent(targetId)
                    } catch {
                        // zachowaj surowe ID
                    }
                    if (!matchedDirectParagraphTargets.has(targetId)) return fullMatch
                    const targetNum = idToNewNumber.get(targetId)
                    return targetNum !== undefined
                        ? `[§ ${targetNum}](entity://paragraph/${targetId})`
                        : fullMatch
                }
            )
            compiledText = updatedMasked.replace(
                /___COMBAT_MASK_(\d+)___/g,
                (_m, idxStr: string) => combatBlocks[parseInt(idxStr, 10)] ?? ''
            )
        }

        const remainingChoices: ICompiledChoiceData[] = []
        for (const ch of resolvedChoices) {
            if (inlinedChoiceIds.has(ch.id)) continue
            const inlinedBranches = inlinedBranchesByChoice.get(ch.id)
            if (inlinedBranches && ch.diceCheck?.branches?.length) {
                const remainingBranches = ch.diceCheck.branches.filter(
                    (_b, idx) => !inlinedBranches.has(idx)
                )
                if (remainingBranches.length === 0) {
                    // Wszystkie gałęzie rzutu kością zostały już oznaczone inline
                    continue
                }
                remainingChoices.push({
                    ...ch,
                    diceCheck: {
                        ...ch.diceCheck,
                        branches: remainingBranches,
                    },
                })
                continue
            }
            remainingChoices.push(ch)
        }

        return {
            id: p.id,
            title: p.title,
            displayNumber: myDisplayNumber,
            filePath: p.filePath,
            text: compiledText,
            choices: remainingChoices,
        }
    })

    finalParagraphs.sort((a, b) => a.displayNumber - b.displayNumber)
    return finalParagraphs
}

/**
 * Extracts and consolidates glossary items from project tags and descriptions.
 */
function extractGlossary(ctx: ICompilerContext): ICompiledBookSectionItem[] {
    const items: ICompiledBookSectionItem[] = []
    const seen = new Set<string>()

    const tags = resolveArray(ctx, 'getAllTags', ['projectTags', 'tags'])
    tags.forEach(rawTag => {
        const t = asRecord(rawTag)
        const name = t ? asString(callGetter(t, 'getName') ?? t.name ?? t.tag) : asString(rawTag)
        if (name.trim() && !seen.has(name.trim().toLowerCase())) {
            seen.add(name.trim().toLowerCase())
            const descObj = t ? (callGetter(t, 'getDescription') ?? t.description) : null
            const descText =
                (descObj ? extractEntityMarkdown(descObj, ctx) : '') ||
                (t && typeof t.description === 'string' ? t.description : '') ||
                'Pojęcie kluczowe świata gry.'
            items.push({
                id: t ? asString(callGetter(t, 'getId') ?? t.id) : '',
                name: name.trim(),
                description: descText,
                filePath: t ? getEntityFilePath(t) : '',
            })
        }
    })

    items.sort((a, b) => a.name.localeCompare(b.name, 'pl'))
    return items
}

/**
 * Compiles project data according to user export options into a complete bookData model.
 */
export function compileGamebook(
    ctxOrProject: Project | ICompilerContext,
    options: IExportCompileOptions = {},
    styleConfigOverride?: Partial<IExportStyleConfig>
): ICompiledBookData {
    const ctx = normalizeContext(ctxOrProject, undefined, options.projectPath)
    const projectRec = asRecord(ctx.project) || asRecord(ctx.vm?.project)

    const rawParagraphs = resolveArray(ctx, 'getParagraphs', ['projectParagraphs', 'paragraphs'])
    const rawLocations = resolveArray(ctx, 'getLocations', ['projectLocations', 'locations'])
    const rawNpcs = resolveArray(ctx, 'getCharacters', ['projectCharacters', 'npcs', 'characters'])
    const rawItems = resolveArray(ctx, 'getItems', ['projectItems', 'items'])
    const rawRules = ctx.projectData?.rules || ctx.projectData?.projectRules || []

    const projectName =
        options.title ||
        asString(callGetter(projectRec, 'getName')) ||
        (typeof document !== 'undefined'
            ? document.getElementById('project-name-display')?.textContent?.trim() || ''
            : '') ||
        'Moja Gra Paragrafowa'

    const author =
        options.author ||
        asString(callGetter(projectRec, 'getAuthor')) ||
        ctx.projectData?.author ||
        'Autor'

    const baseStyle = getStyleById(options.styleId)
    const rawSep = options.separatorType || options.paragraphSeparator
    const mappedSep: ExportSeparatorType | undefined = rawSep === 'page' ? 'page-break' : rawSep
    const resolvedStyleConfig = normalizeExportStyleConfig(
        {
            ...baseStyle,
            ...(options.styleConfig || {}),
            ...(styleConfigOverride || {}),
            ...(mappedSep ? { separatorType: mappedSep } : {}),
        },
        baseStyle
    )

    // 1. Process paragraphs and numbering (keeping start node = §1!)
    const shouldShuffle = Boolean(options.antiSpoiler ?? options.shuffleParagraphs ?? false)
    const inlineChoiceFormat: InlineChoiceDisplayMode =
        options.inlineChoiceFormat || 'text_and_number'
    const compiledParagraphs = processParagraphs(
        rawParagraphs,
        shouldShuffle,
        ctx,
        inlineChoiceFormat
    )

    // 2. Entity sections: Locations, NPCs, Items, Glossary
    const startSections: ICompiledBookSection[] = []
    const endSections: ICompiledBookSection[] = []

    if (options.includeLocations && rawLocations.length > 0) {
        const locSection: ICompiledBookSection = {
            title: 'Atlas Świata i Lokacje',
            type: 'locations',
            items: rawLocations.map(rawLoc => {
                const l = asRecord(rawLoc)
                return {
                    id: asString(callGetter(l, 'getId') ?? l?.id),
                    name: asString(callGetter(l, 'getName') ?? l?.name) || 'Nieznana lokacja',
                    description: extractEntityMarkdown(rawLoc, ctx),
                    filePath: getEntityFilePath(rawLoc),
                }
            }),
        }
        if ((options.locationsPlacement || 'start') === 'start') {
            startSections.push(locSection)
        } else {
            endSections.push(locSection)
        }
    }

    const wantNpcs = Boolean(
        options.includeNpcs ?? options.includeNPCs ?? options.includeCharacters
    )
    if (wantNpcs && rawNpcs.length > 0) {
        const npcSection: ICompiledBookSection = {
            title: 'Dramatis Personae / Bestiariusz',
            type: 'npcs',
            items: rawNpcs.map(rawNpc => {
                const n = asRecord(rawNpc)
                return {
                    id: asString(callGetter(n, 'getId') ?? n?.id),
                    name: asString(callGetter(n, 'getName') ?? n?.name) || 'Postać',
                    description: extractEntityMarkdown(rawNpc, ctx),
                    filePath: getEntityFilePath(rawNpc),
                }
            }),
        }
        if (options.npcsPlacement === 'start') {
            startSections.push(npcSection)
        } else {
            endSections.push(npcSection)
        }
    }

    if (options.includeItems && rawItems.length > 0) {
        const itemSection: ICompiledBookSection = {
            title: 'Katalog Przedmiotów i Artefaktów',
            type: 'items',
            items: rawItems.map(rawIt => {
                const i = asRecord(rawIt)
                const invCfg = asRecord(i?.inventoryConfig)
                const category =
                    asString(callGetter(i, 'getCategory') ?? invCfg?.category ?? i?.category) ||
                    'misc'
                const slotSizeVal =
                    callGetter(i, 'getSlotSize') ?? invCfg?.slotSize ?? i?.slotSize ?? 1
                const weightVal = callGetter(i, 'getWeight') ?? invCfg?.weight ?? i?.weight ?? 1
                const isConsumable = Boolean(
                    callGetter(i, 'isConsumable') ?? invCfg?.isConsumable ?? i?.isConsumable
                )
                const rawTags = callGetter(i, 'getTags') ?? i?.tags
                const tags = (Array.isArray(rawTags) ? rawTags : [])
                    .map(rawT => {
                        const tr = asRecord(rawT)
                        return tr ? asString(callGetter(tr, 'getName') ?? tr.name) : asString(rawT)
                    })
                    .filter(Boolean)
                const rawMods = callGetter(i, 'getModifiers') ?? i?.modifiers
                const modifiers = (Array.isArray(rawMods) ? rawMods : []).map(rawM => {
                    const m = asRecord(rawM)
                    return {
                        targetName: asString(m?.targetName ?? m?.name ?? ''),
                        operator: typeof m?.operator === 'string' ? m.operator : '+',
                        value:
                            typeof m?.value === 'number' || typeof m?.value === 'string'
                                ? m.value
                                : 0,
                    }
                })

                return {
                    id: asString(callGetter(i, 'getId') ?? i?.id),
                    name: asString(callGetter(i, 'getName') ?? i?.name) || 'Przedmiot',
                    category,
                    slotSize: Number(slotSizeVal) || 0,
                    weight: Number(weightVal) || 0,
                    isConsumable,
                    tags,
                    modifiers,
                    description: extractEntityMarkdown(rawIt, ctx),
                    filePath: getEntityFilePath(rawIt),
                }
            }),
        }
        if (options.itemsPlacement === 'start') {
            startSections.push(itemSection)
        } else {
            endSections.push(itemSection)
        }
    }

    if (options.includeGlossary) {
        const glossaryItems = extractGlossary(ctx)
        if (glossaryItems.length > 0) {
            const glossarySection: ICompiledBookSection = {
                title: 'Glosariusz i Słowniczek Pojęć',
                type: 'glossary',
                items: glossaryItems,
            }
            if (options.glossaryPlacement === 'start') {
                startSections.push(glossarySection)
            } else {
                endSections.push(glossarySection)
            }
        }
    }

    // 3. Rules
    let rulesContent = ''
    if (options.includeRules) {
        const filesMap = ctx.files || {}
        const pdFiles = ctx.projectData?.files || {}
        let dedicatedRules = ''
        for (const rp of RULES_CANDIDATE_PATHS) {
            const candidate = filesMap[rp] || pdFiles[rp]
            if (typeof candidate === 'string' && candidate.trim().length > 0) {
                dedicatedRules = candidate.trim()
                break
            }
        }

        if (dedicatedRules) {
            rulesContent = dedicatedRules
        } else if (Array.isArray(rawRules) && rawRules.length > 0) {
            rulesContent = rawRules
                .map(rawR => {
                    const r = asRecord(rawR)
                    return `${asString(r?.title || r?.name || 'Zasada')}:\n${asString(r?.content || r?.description || '')}`
                })
                .join('\n\n')
        }
    }

    // 4. Character Sheet(s)
    const availableHeroes = getAvailablePlayerCharacters(ctx)
    let characterSheets: ICompiledCharacterSheet[] = []

    if (options.includeCharacterSheet && availableHeroes.length > 0) {
        if (Array.isArray(options.selectedHeroIds)) {
            const selIds = options.selectedHeroIds.map(String)
            const filtered = availableHeroes.filter(rawH => {
                const h = asRecord(rawH)
                const hId = callGetter(h, 'getId') ?? h?.id
                const hName = callGetter(h, 'getName') ?? h?.name
                return (
                    (hId !== undefined && hId !== null && selIds.includes(String(hId))) ||
                    (hName !== undefined && hName !== null && selIds.includes(String(hName)))
                )
            })
            characterSheets = filtered
                .map(compileCharacterSheet)
                .filter((s): s is ICompiledCharacterSheet => s !== null)
        } else {
            characterSheets = availableHeroes
                .map(compileCharacterSheet)
                .filter((s): s is ICompiledCharacterSheet => s !== null)
        }
    }

    const paragraphMap: Record<string, number> = {}
    for (const p of compiledParagraphs) {
        if (p.id) {
            paragraphMap[p.id] = p.displayNumber
        }
    }

    const includeCoverPage = options.includeCover ?? options.includeCoverPage ?? true

    return {
        title: projectName,
        author,
        includeCoverPage,
        rulesContent,
        characterSheet: characterSheets[0] || null,
        characterSheets,
        startSections,
        endSections,
        paragraphs: compiledParagraphs,
        paragraphMap,
        styleConfig: resolvedStyleConfig,
    }
}

/**
 * Backward-compatible high-level entry point compiling a Project + filesCache
 * into complete print-ready HTML and DOCX-ready bookData.
 */
export function compileGamebookHtml(
    project: Project,
    filesCache: Record<string, string> = {},
    options: IExportCompileOptions = {},
    styleConfigOverride?: Partial<IExportStyleConfig>
): ICompiledGamebook {
    const ctx: ICompilerContext = {
        project,
        files: filesCache,
        projectPath: options.projectPath || '',
    }

    const effectiveOptions: IExportCompileOptions = {
        includeCoverPage: options.includeCover ?? options.includeCoverPage ?? true,
        includeRules: options.includeRules ?? true,
        includeCharacterSheet: options.includeCharacterSheet ?? true,
        ...options,
    }

    const bookData = compileGamebook(ctx, effectiveOptions, styleConfigOverride)
    const html = generatePrintHtml(bookData, bookData.styleConfig)

    return {
        title: bookData.title,
        html,
        bookData,
        paragraphCount: bookData.paragraphs.length,
    }
}
