export type RuleValidationErrorCode = 'NOT_A_NUMBER' | 'BELOW_MIN' | 'ABOVE_MAX' | 'INVALID_OPTION'

export interface IRuleValidationResult {
    valid: boolean
    errorCode?: RuleValidationErrorCode
    min?: number
    max?: number
    options?: string[]
}

export function validateNumericRuleValue(
    val: string | number | null | undefined,
    min: number | null,
    max: number | null
): IRuleValidationResult {
    if (val === '' || val === null || val === undefined) {
        return { valid: true }
    }
    const normalized = typeof val === 'string' ? val.trim() : val
    if (normalized === '') {
        return { valid: true }
    }
    const num = Number(normalized)
    if (Number.isNaN(num)) {
        return { valid: false, errorCode: 'NOT_A_NUMBER' }
    }
    if (min !== null && num < min) {
        return { valid: false, errorCode: 'BELOW_MIN', min }
    }
    if (max !== null && num > max) {
        return { valid: false, errorCode: 'ABOVE_MAX', max }
    }
    return { valid: true }
}

export function validateListRuleValue(
    val: string | number | null | undefined,
    options: string[]
): IRuleValidationResult {
    const strVal = String(val ?? '').trim()
    if (!strVal) {
        return { valid: true }
    }
    if (options.length > 0 && !options.includes(strVal)) {
        return { valid: false, errorCode: 'INVALID_OPTION', options: [...options] }
    }
    return { valid: true }
}
