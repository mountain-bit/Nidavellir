import { t } from '../../Utils/i18n/translate'

export type IFormulaStatLike =
    | {
          getName: () => string
          getValue: () => number | string
      }
    | {
          getName?: () => string
          getValue?: () => number | string
          name?: string
          value?: number | string
      }

export interface IFormulaEvaluationResult {
    result: number | null
    error?: string
}

type FormulaToken =
    | { type: 'NUM'; value: number }
    | { type: 'OP'; value: string; precedence: number; rightAssoc: boolean; isUnary?: boolean }
    | { type: 'LPAREN' }
    | { type: 'RPAREN' }

/**
 * Safely parses a stat value string into a numerical value.
 * Supports numbers ("15", "12.5"), dice notation averages ("d6", "2d6", "2k6", "1d20+2", "3k8-1"),
 * or extracts a leading number.
 */
export function parseStatValueAsNumber(val: unknown): number | null {
    if (val === undefined || val === null) return null
    if (typeof val === 'number') {
        return Number.isFinite(val) ? val : null
    }
    const str = String(val).trim()
    if (!str) return null

    // Pure number
    if (/^-?\d+(\.\d+)?$/.test(str)) {
        return parseFloat(str)
    }

    // Dice notation: e.g. "d6", "k6", "2d6", "2k6", "1d20+5", "3k8-2"
    const diceMatch = str.match(/^(\d+)?[dk](\d+)([+-]\d+)?$/i)
    if (diceMatch) {
        const count = diceMatch[1] ? parseInt(diceMatch[1], 10) : 1
        const sides = parseInt(diceMatch[2], 10)
        if (sides <= 0) return null
        const bonus = diceMatch[3] ? parseInt(diceMatch[3], 10) : 0
        const avgPerDie = (sides + 1) / 2
        return count * avgPerDie + bonus
    }

    // Leading number
    const leadMatch = str.match(/^-?\d+(\.\d+)?/)
    if (leadMatch) {
        return parseFloat(leadMatch[0])
    }

    return null
}

function buildNormalizedStatsMap(
    statsOrMap?: readonly IFormulaStatLike[] | Map<string, number> | Record<string, string | number>
): Map<string, number> {
    const normalized = new Map<string, number>()
    if (!statsOrMap) return normalized

    if (statsOrMap instanceof Map) {
        statsOrMap.forEach((v, k) => {
            const key = String(k).trim().toLowerCase()
            const numVal = parseStatValueAsNumber(v)
            if (key && numVal !== null && !Number.isNaN(numVal)) {
                normalized.set(key, numVal)
            }
        })
    } else if (Array.isArray(statsOrMap)) {
        statsOrMap.forEach(s => {
            const plain = s as { name?: string; value?: number | string }
            const name = (typeof s.getName === 'function' ? s.getName() : plain.name) || ''
            const rawVal = typeof s.getValue === 'function' ? s.getValue() : plain.value
            const key = name.trim().toLowerCase()
            const numVal = parseStatValueAsNumber(rawVal)
            if (key && numVal !== null && !Number.isNaN(numVal)) {
                normalized.set(key, numVal)
            }
        })
    } else if (typeof statsOrMap === 'object') {
        Object.entries(statsOrMap).forEach(([k, v]) => {
            const key = k.trim().toLowerCase()
            const numVal = parseStatValueAsNumber(v)
            if (key && numVal !== null && !Number.isNaN(numVal)) {
                normalized.set(key, numVal)
            }
        })
    }

    return normalized
}

/**
 * Safely tokenizes and evaluates an arithmetic expression with stat variables via
 * Shunting-yard + RPN (zero eval / new Function).
 * Supports Polish identifiers (including multi-word stat names), %, decimals,
 * parentheses, unary +/-, and dice notation averages (e.g. 2k6, 1d20, k6, d20).
 */
export function evaluateParameterFormulaDetailed(
    formula: string,
    statsOrMap?: readonly IFormulaStatLike[] | Map<string, number> | Record<string, string | number>
): IFormulaEvaluationResult {
    if (!formula || typeof formula !== 'string' || !formula.trim()) {
        return { result: null }
    }

    const normalizedStats = buildNormalizedStatsMap(statsOrMap)
    const multiWordStatNames = Array.from(normalizedStats.keys())
        .filter(name => /\s/.test(name))
        .sort((a, b) => b.length - a.length)

    const str = formula.trim()
    const strLower = str.toLowerCase()
    const tokens: FormulaToken[] = []
    let i = 0

    function canBeUnary(): boolean {
        if (tokens.length === 0) return true
        const last = tokens[tokens.length - 1]
        return last.type === 'OP' || last.type === 'LPAREN'
    }

    while (i < str.length) {
        const char = str[i]

        // Whitespace
        if (/\s/.test(char)) {
            i++
            continue
        }

        // Dice literal with leading count: e.g. 2k6, 1d20, 3D8
        if (/\d/.test(char)) {
            const dicePrefixMatch = str.slice(i).match(/^(\d+)[dk](\d+)(?![\p{L}\p{N}_])/iu)
            if (dicePrefixMatch) {
                const count = parseInt(dicePrefixMatch[1], 10)
                const sides = parseInt(dicePrefixMatch[2], 10)
                if (sides <= 0) {
                    return {
                        result: null,
                        error: t('formula.invalid_number', { num: dicePrefixMatch[0] }),
                    }
                }
                tokens.push({ type: 'NUM', value: count * ((sides + 1) / 2) })
                i += dicePrefixMatch[0].length
                continue
            }
        }

        // Numbers (integers or decimals)
        if (/\d/.test(char) || (char === '.' && i + 1 < str.length && /\d/.test(str[i + 1]))) {
            let numStr = ''
            while (i < str.length && /[\d.]/.test(str[i])) {
                numStr += str[i]
                i++
            }
            if (!/^\d*(\.\d+)?$/.test(numStr) || numStr === '.') {
                return { result: null, error: t('formula.invalid_number', { num: numStr }) }
            }
            const parsed = parseFloat(numStr)
            if (Number.isNaN(parsed)) {
                return { result: null, error: t('formula.invalid_number', { num: numStr }) }
            }
            tokens.push({ type: 'NUM', value: parsed })
            continue
        }

        // Parentheses
        if (char === '(') {
            tokens.push({ type: 'LPAREN' })
            i++
            continue
        }
        if (char === ')') {
            tokens.push({ type: 'RPAREN' })
            i++
            continue
        }

        // Unary operators: - or +
        if ((char === '-' || char === '+') && canBeUnary()) {
            tokens.push({
                type: 'OP',
                value: char === '-' ? 'u-' : 'u+',
                precedence: 4,
                rightAssoc: true,
                isUnary: true,
            })
            i++
            continue
        }

        // Binary operators: +, -, *, /, %
        if ('+-*/%'.includes(char)) {
            const precedence = char === '*' || char === '/' || char === '%' ? 3 : 2
            tokens.push({ type: 'OP', value: char, precedence, rightAssoc: false })
            i++
            continue
        }

        // Variable identifiers (support unicode for Polish characters & multi-word stat names)
        if (/[\p{L}_]/u.test(char)) {
            // Check multi-word stat names first (longest match)
            let matchedMulti: string | null = null
            for (const statKey of multiWordStatNames) {
                if (strLower.startsWith(statKey, i)) {
                    const endIdx = i + statKey.length
                    if (endIdx === str.length || !/[\p{L}\p{N}_]/u.test(str[endIdx])) {
                        matchedMulti = statKey
                        break
                    }
                }
            }
            if (matchedMulti !== null) {
                tokens.push({ type: 'NUM', value: normalizedStats.get(matchedMulti)! })
                i += matchedMulti.length
                continue
            }

            let ident = ''
            while (i < str.length && /[\p{L}\p{N}_]/u.test(str[i])) {
                ident += str[i]
                i++
            }
            const identLower = ident.toLowerCase()
            if (normalizedStats.has(identLower)) {
                tokens.push({ type: 'NUM', value: normalizedStats.get(identLower)! })
                continue
            }

            // Single-die literal without count: e.g. d20, k6
            const singleDieMatch = identLower.match(/^[dk](\d+)$/)
            if (singleDieMatch) {
                const sides = parseInt(singleDieMatch[1], 10)
                if (sides > 0) {
                    tokens.push({ type: 'NUM', value: (sides + 1) / 2 })
                    continue
                }
                return { result: null, error: t('formula.invalid_number', { num: ident }) }
            }

            return { result: null, error: t('formula.missing_stat', { name: ident }) }
        }

        // Disallowed character
        return { result: null, error: t('formula.invalid_char', { char }) }
    }

    if (tokens.length === 0) return { result: null }

    // Shunting-yard to RPN
    const outputQueue: FormulaToken[] = []
    const opStack: FormulaToken[] = []

    for (const token of tokens) {
        if (token.type === 'NUM') {
            outputQueue.push(token)
        } else if (token.type === 'OP') {
            while (opStack.length > 0) {
                const top = opStack[opStack.length - 1]
                if (top.type === 'OP') {
                    if (
                        (!token.rightAssoc && token.precedence <= top.precedence) ||
                        (token.rightAssoc && token.precedence < top.precedence)
                    ) {
                        outputQueue.push(opStack.pop()!)
                        continue
                    }
                }
                break
            }
            opStack.push(token)
        } else if (token.type === 'LPAREN') {
            opStack.push(token)
        } else if (token.type === 'RPAREN') {
            let foundLparen = false
            while (opStack.length > 0) {
                const top = opStack.pop()!
                if (top.type === 'LPAREN') {
                    foundLparen = true
                    break
                }
                outputQueue.push(top)
            }
            if (!foundLparen) {
                return { result: null, error: t('formula.unbalanced_parens') }
            }
        }
    }

    while (opStack.length > 0) {
        const top = opStack.pop()!
        if (top.type === 'LPAREN' || top.type === 'RPAREN') {
            return { result: null, error: t('formula.unbalanced_parens') }
        }
        outputQueue.push(top)
    }

    // Evaluate RPN
    const evalStack: number[] = []
    for (const token of outputQueue) {
        if (token.type === 'NUM') {
            evalStack.push(token.value)
        } else if (token.type === 'OP') {
            if (token.isUnary) {
                if (evalStack.length < 1) {
                    return { result: null, error: t('formula.syntax_error') }
                }
                const a = evalStack.pop()!
                evalStack.push(token.value === 'u-' ? -a : a)
            } else {
                if (evalStack.length < 2) {
                    return { result: null, error: t('formula.syntax_error') }
                }
                const b = evalStack.pop()!
                const a = evalStack.pop()!
                let res = 0
                switch (token.value) {
                    case '+':
                        res = a + b
                        break
                    case '-':
                        res = a - b
                        break
                    case '*':
                        res = a * b
                        break
                    case '/':
                        if (b === 0) return { result: null, error: t('formula.div_zero') }
                        res = a / b
                        break
                    case '%':
                        if (b === 0) return { result: null, error: t('formula.div_zero') }
                        res = a % b
                        break
                    default:
                        return { result: null, error: t('formula.unknown_op') }
                }
                evalStack.push(res)
            }
        }
    }

    if (evalStack.length !== 1) {
        return { result: null, error: t('formula.syntax_error') }
    }

    const finalVal = evalStack[0]
    if (!Number.isFinite(finalVal)) {
        return { result: null, error: t('formula.syntax_error') }
    }

    const rounded = Math.round(finalVal * 100) / 100
    return { result: rounded }
}

/**
 * Evaluates a vital parameter formula (e.g. "Siła * 2 + 10") against a list of stats
 * or a prebuilt map of stat names to numeric values.
 * Returns null if the formula is invalid or cannot be evaluated safely.
 */
export function evaluateParameterFormula(
    formula: string,
    statsOrMap: readonly IFormulaStatLike[] | Map<string, number> | Record<string, string | number>
): number | null {
    return evaluateParameterFormulaDetailed(formula, statsOrMap).result
}
