import type { Choice, ChoiceDiceCheck, DiceBranch } from '../../Model/Choice'
import type { Paragraph } from '../../Model/Paragraph'
import { t } from '../../Utils/i18n/translate'
import {
    EXITS_BLOCK_GLOBAL_REGEX,
    EXITS_BLOCK_REGEX,
    EXITS_END_TAG,
    EXITS_START_TAG,
} from '../helpers/MarkdownPatterns'

export interface IExitsMarkdownContext {
    projectParagraphs?: Paragraph[]
    projectData?: {
        projectParagraphs?: Paragraph[]
    }
}

export type ExitsMarkdownContext = IExitsMarkdownContext

function formatDiceFormula(dc: ChoiceDiceCheck): string {
    const dice = dc.dice || '1k6'
    const stat = (dc.stat || '').trim()
    const mode = dc.formulaMode || (stat ? 'stat_plus_dice' : 'dice_only')
    const mod = typeof dc.modifier === 'number' && dc.modifier !== 0 ? dc.modifier : 0
    const modStr = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : ''

    if (mode === 'stat_plus_dice' && stat) return `${stat} + ${dice}${modStr}`
    if (mode === 'stat_minus_dice' && stat) return `${stat} - ${dice}${modStr}`
    if (mode === 'dice_vs_stat' && stat) return `${dice}${modStr} vs ${stat}`
    return `${dice}${modStr}`
}

function formatBranchRule(br: DiceBranch): string {
    const resultPrefix = t('exits.dice_result_prefix') || 'Wynik'
    if (br.mode === 'comparison') {
        const op = br.operator || '>='
        const rhs = br.compareToStat?.trim()
            ? br.compareToStat.trim()
            : String(br.threshold ?? br.min ?? 0)
        return `${resultPrefix} ${op} ${rhs}`
    }
    return `${resultPrefix} ${br.min ?? 1}–${br.max ?? 6}`
}

function formatTargetLink(targetParagraphId: string, allParagraphs: Paragraph[]): string {
    if (!targetParagraphId) {
        return t('combat.target_paragraph') || 'Paragraf docelowy'
    }
    const targetP = allParagraphs.find(p => p.getId() === targetParagraphId)
    const targetNum = targetP ? targetP.getDisplayNumber() : '?'
    const targetTitle = targetP ? targetP.getTitle() : ''
    const pLinkText = targetTitle ? `§ ${targetNum} ${targetTitle}` : `§ ${targetNum}`
    return `[${pLinkText}](entity://paragraph/${targetParagraphId})`
}

function formatChoiceMetadata(choice: Choice): string {
    const parts: string[] = []

    const cond = choice.getCondition?.()
    const condText = cond?.getSummary?.()?.trim?.() || ''
    if (condText) {
        const label = t('details.exit_badge_condition') || 'Warunek'
        parts.push(`*(${label}: ${condText})*`)
    }

    if (choice.hasCosts?.()) {
        const costs = choice.getCosts?.() || []
        if (costs.length > 0) {
            const label = t('details.exit_badge_cost') || 'Koszt'
            const str = costs
                .map(c => `-${Math.max(1, Math.abs(Number(c.value) || 1))} ${c.name}`)
                .join(', ')
            parts.push(`*(${label}: ${str})*`)
        }
    }

    if (choice.hasRewards?.()) {
        const rewards = choice.getRewards?.() || []
        if (rewards.length > 0) {
            const label = t('details.exit_badge_reward') || 'Nagroda'
            const str = rewards
                .map(r => `+${Math.max(1, Math.abs(Number(r.value) || 1))} ${r.name}`)
                .join(', ')
            parts.push(`*(${label}: ${str})*`)
        }
    }

    return parts.length > 0 ? ' ' + parts.join(' ') : ''
}

/**
 * Service responsible for generating and formatting optional Exits (Jumps) Markdown blocks
 * and managing their insertion, removal, and TipTap editor serialization.
 */
export class ExitsMarkdownService {
    public static readonly EXITS_START_TAG = EXITS_START_TAG
    public static readonly EXITS_END_TAG = EXITS_END_TAG
    public static readonly EXITS_REGEX = EXITS_BLOCK_REGEX

    /**
     * Checks whether the given markdown string already contains an exits block.
     */
    public static hasExitsBlock(markdown: string | undefined | null): boolean {
        if (!markdown || typeof markdown !== 'string') return false
        return this.EXITS_REGEX.test(markdown)
    }

    /**
     * Generates a formatted Markdown block listing the paragraph's jumps/exits.
     */
    public static generateMarkdown(entity: Paragraph, ctx: ExitsMarkdownContext = {}): string {
        const allParagraphs = ctx.projectParagraphs || ctx.projectData?.projectParagraphs || []
        const hasCombat = Boolean(entity.getHasCombat?.())
        const rawChoices = entity.getChoices ? entity.getChoices() : []

        // Exclude combat outcome choices when the paragraph already has an active combat block
        const visibleChoices = hasCombat
            ? rawChoices.filter(ch => !ch.getIsCombatOutcome?.())
            : rawChoices

        const sectionTitle = t('exits.markdown_title') || 'Przeskoki'
        const defaultExitLabel = t('exits.markdown_default_choice') || 'Dalej'
        const noExitsText = t('exits.markdown_no_exits') || '*Brak zdefiniowanych przeskoków.*'
        const diceLabel = t('details.exit_badge_dice') || 'Rzut'

        let exitsMd = ''
        if (visibleChoices.length === 0) {
            exitsMd = noExitsText
        } else {
            const lines: string[] = []
            for (const ch of visibleChoices) {
                const name = ch.getName?.()?.trim() || ch.getTitle?.()?.trim() || defaultExitLabel
                const metaStr = formatChoiceMetadata(ch)
                const dc = ch.hasDiceCheck?.() ? ch.getDiceCheck?.() : null

                if (dc && Array.isArray(dc.branches) && dc.branches.length > 0) {
                    const formula = formatDiceFormula(dc)
                    lines.push(`- **${name}**${metaStr} *(${diceLabel}: ${formula})*`)
                    for (const br of dc.branches) {
                        const rule = formatBranchRule(br)
                        const descPart = br.description?.trim() ? ` (${br.description.trim()})` : ''
                        const link = formatTargetLink(br.targetParagraphId, allParagraphs)
                        lines.push(`  - ${rule}${descPart} → ${link}`)
                    }
                } else {
                    const dicePart = dc ? ` *(${diceLabel}: ${formatDiceFormula(dc)})*` : ''
                    const link = formatTargetLink(ch.getToParagraphId?.() || '', allParagraphs)
                    lines.push(`- **${name}**${metaStr}${dicePart} → ${link}`)
                }
            }
            exitsMd = lines.join('\n')
        }

        return [
            this.EXITS_START_TAG,
            '',
            '---',
            '',
            `### ${sectionTitle}`,
            '',
            exitsMd,
            '',
            this.EXITS_END_TAG,
        ].join('\n')
    }

    /**
     * Injects, updates in-place, or removes the exits Markdown block from content text.
     */
    public static updateContentWithExits(
        currentText: string,
        exitsMarkdown: string,
        includeExits: boolean,
        defaultTitle: string = ''
    ): string {
        let text = currentText || ''

        if (includeExits) {
            if (!text.trim()) {
                text = defaultTitle ? `# ${defaultTitle}\n\n` : ''
            }
            let updated: string
            if (this.EXITS_REGEX.test(text)) {
                updated = text.replace(this.EXITS_REGEX, exitsMarkdown.trim())
            } else {
                updated = (text.trimEnd() + '\n\n' + exitsMarkdown.trim()).trim() + '\n'
            }
            return updated
                .replace(/\n*<!--\s*EXITS_START\s*-->/gi, `\n\n${this.EXITS_START_TAG}`)
                .replace(/\n{3,}/g, '\n\n')
        }

        // Remove exits block if present
        if (this.EXITS_REGEX.test(text)) {
            text = text
                .replace(new RegExp(this.EXITS_REGEX.source, 'gi'), '')
                .replace(/\n{3,}/g, '\n\n')
                .trim()
            if (text) text += '\n'
        }
        return text
    }

    /**
     * Protects exits markdown blocks from ProseMirror list flattening and HTML comment stripping
     * by converting them into `<div data-exits-block="true" ...>` placeholders before TipTap parsing.
     */
    public static preprocessExitsForEditor(markdown: string): string {
        if (!markdown || typeof markdown !== 'string') return ''
        return markdown.replace(EXITS_BLOCK_GLOBAL_REGEX, (rawExitsMatch: string) => {
            let cleanRaw = rawExitsMatch.trim()
            cleanRaw = cleanRaw
                .replace(/(?:<p>)?\{\{exits:start\}\}(?:<\/p>)?/gi, this.EXITS_START_TAG)
                .replace(/(?:<p>)?\{\{exits:end\}\}(?:<\/p>)?/gi, this.EXITS_END_TAG)
            if (!cleanRaw.includes(this.EXITS_START_TAG)) {
                cleanRaw = `${this.EXITS_START_TAG}\n${cleanRaw}`
            }
            if (!cleanRaw.includes(this.EXITS_END_TAG)) {
                cleanRaw = `${cleanRaw}\n${this.EXITS_END_TAG}`
            }
            return `\n\n<div data-exits-block="true" data-raw-exits="${encodeURIComponent(cleanRaw)}"></div>\n\n`
        })
    }

    /**
     * Restores exits markdown blocks and comments from TipTap HTML placeholders or serialized markers.
     */
    public static postprocessExitsFromEditor(content: string): string {
        if (!content || typeof content !== 'string') return ''
        const exitsDivRegex =
            /<div[^>]*data-exits-block="true"[^>]*data-raw-exits="([^"]+)"[^>]*><\/div>/gi
        const result = content.replace(exitsDivRegex, (_match, encoded: string) => {
            try {
                return '\n\n' + decodeURIComponent(encoded).trim() + '\n\n'
            } catch {
                return '\n\n' + encoded.trim() + '\n\n'
            }
        })

        return result
            .replace(/(?:<p>)?\{\{exits:start\}\}(?:<\/p>)?/gi, this.EXITS_START_TAG)
            .replace(/(?:<p>)?\{\{exits:end\}\}(?:<\/p>)?/gi, this.EXITS_END_TAG)
            .replace(/\n*<!--\s*EXITS_START\s*-->\s*\n*/gi, `\n\n${this.EXITS_START_TAG}\n`)
            .replace(/\n*<!--\s*EXITS_END\s*-->\s*\n*/gi, `\n${this.EXITS_END_TAG}\n\n`)
            .replace(/\n{3,}/g, '\n\n')
    }
}
