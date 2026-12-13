export type DiffLineType = 'equal' | 'add' | 'remove'

export interface IDiffWordToken {
    type: DiffLineType
    text: string
}

export interface IDiffLine {
    type: DiffLineType
    oldLineNumber: number | null
    newLineNumber: number | null
    text: string
    tokens?: IDiffWordToken[]
}

export interface IDiffHunk {
    isCollapsedContext: boolean
    hiddenLineCount: number
    lines: IDiffLine[]
}

const MAX_LCS_LINES = 1200

/**
 * Splits text into normalized LF lines.
 */
function splitLines(text: string | null | undefined): string[] {
    if (!text) return []
    return text.replace(/\r\n/g, '\n').split('\n')
}

/**
 * Splits a single line into word and whitespace/punctuation tokens for inline highlighting.
 */
function tokenizeWords(line: string): string[] {
    if (!line) return []
    return line.match(/\S+|\s+/g) || []
}

/**
 * Computes inline word-level diff tokens between two modified lines.
 */
export function computeInlineWordDiff(
    oldLine: string,
    newLine: string
): {
    oldTokens: IDiffWordToken[]
    newTokens: IDiffWordToken[]
} {
    const a = tokenizeWords(oldLine)
    const b = tokenizeWords(newLine)

    if (a.length * b.length > 40000) {
        return {
            oldTokens: [{ type: 'remove', text: oldLine }],
            newTokens: [{ type: 'add', text: newLine }],
        }
    }

    const m = a.length
    const n = b.length
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))

    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            if (a[i] === b[j]) {
                dp[i][j] = dp[i + 1][j + 1] + 1
            } else {
                dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1])
            }
        }
    }

    const oldTokens: IDiffWordToken[] = []
    const newTokens: IDiffWordToken[] = []

    const pushMerged = (list: IDiffWordToken[], type: DiffLineType, text: string): void => {
        if (!text) return
        const prev = list[list.length - 1]
        if (prev && prev.type === type) {
            prev.text += text
        } else {
            list.push({ type, text })
        }
    }

    let i = 0
    let j = 0
    while (i < m && j < n) {
        if (a[i] === b[j]) {
            pushMerged(oldTokens, 'equal', a[i])
            pushMerged(newTokens, 'equal', b[j])
            i++
            j++
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
            pushMerged(oldTokens, 'remove', a[i])
            i++
        } else {
            pushMerged(newTokens, 'add', b[j])
            j++
        }
    }
    while (i < m) {
        pushMerged(oldTokens, 'remove', a[i++])
    }
    while (j < n) {
        pushMerged(newTokens, 'add', b[j++])
    }

    return { oldTokens, newTokens }
}

/**
 * Computes line-level diff between `oldText` and `newText` with optional inline word diffing
 * on adjacent removed/added line pairs.
 */
export function computeLineDiff(
    oldText: string | null | undefined,
    newText: string | null | undefined,
    withInlineTokens: boolean = true
): IDiffLine[] {
    const oldLines = splitLines(oldText)
    const newLines = splitLines(newText)

    if (oldLines.length === 0 && newLines.length === 0) {
        return []
    }

    if (oldLines.length === 0) {
        return newLines.map((line, idx) => ({
            type: 'add',
            oldLineNumber: null,
            newLineNumber: idx + 1,
            text: line,
        }))
    }

    if (newLines.length === 0) {
        return oldLines.map((line, idx) => ({
            type: 'remove',
            oldLineNumber: idx + 1,
            newLineNumber: null,
            text: line,
        }))
    }

    // Trim common prefix and suffix before running DP to handle large files quickly
    let prefixLen = 0
    const minLen = Math.min(oldLines.length, newLines.length)
    while (prefixLen < minLen && oldLines[prefixLen] === newLines[prefixLen]) {
        prefixLen++
    }

    let oldEnd = oldLines.length - 1
    let newEnd = newLines.length - 1
    while (oldEnd >= prefixLen && newEnd >= prefixLen && oldLines[oldEnd] === newLines[newEnd]) {
        oldEnd--
        newEnd--
    }

    const result: IDiffLine[] = []
    for (let k = 0; k < prefixLen; k++) {
        result.push({
            type: 'equal',
            oldLineNumber: k + 1,
            newLineNumber: k + 1,
            text: oldLines[k],
        })
    }

    const midOld = oldLines.slice(prefixLen, oldEnd + 1)
    const midNew = newLines.slice(prefixLen, newEnd + 1)

    if (midOld.length > 0 || midNew.length > 0) {
        if (midOld.length > MAX_LCS_LINES || midNew.length > MAX_LCS_LINES) {
            // Fallback for massive middle segments without quadratic blowup
            midOld.forEach((line, idx) => {
                result.push({
                    type: 'remove',
                    oldLineNumber: prefixLen + idx + 1,
                    newLineNumber: null,
                    text: line,
                })
            })
            midNew.forEach((line, idx) => {
                result.push({
                    type: 'add',
                    oldLineNumber: null,
                    newLineNumber: prefixLen + idx + 1,
                    text: line,
                })
            })
        } else {
            const m = midOld.length
            const n = midNew.length
            const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))

            for (let i = m - 1; i >= 0; i--) {
                for (let j = n - 1; j >= 0; j--) {
                    if (midOld[i] === midNew[j]) {
                        dp[i][j] = dp[i + 1][j + 1] + 1
                    } else {
                        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1])
                    }
                }
            }

            let i = 0
            let j = 0
            while (i < m && j < n) {
                if (midOld[i] === midNew[j]) {
                    result.push({
                        type: 'equal',
                        oldLineNumber: prefixLen + i + 1,
                        newLineNumber: prefixLen + j + 1,
                        text: midOld[i],
                    })
                    i++
                    j++
                } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                    result.push({
                        type: 'remove',
                        oldLineNumber: prefixLen + i + 1,
                        newLineNumber: null,
                        text: midOld[i],
                    })
                    i++
                } else {
                    result.push({
                        type: 'add',
                        oldLineNumber: null,
                        newLineNumber: prefixLen + j + 1,
                        text: midNew[j],
                    })
                    j++
                }
            }
            while (i < m) {
                result.push({
                    type: 'remove',
                    oldLineNumber: prefixLen + i + 1,
                    newLineNumber: null,
                    text: midOld[i],
                })
                i++
            }
            while (j < n) {
                result.push({
                    type: 'add',
                    oldLineNumber: null,
                    newLineNumber: prefixLen + j + 1,
                    text: midNew[j],
                })
                j++
            }
        }
    }

    const suffixCount = oldLines.length - 1 - oldEnd
    for (let k = 1; k <= suffixCount; k++) {
        result.push({
            type: 'equal',
            oldLineNumber: oldEnd + k + 1,
            newLineNumber: newEnd + k + 1,
            text: oldLines[oldEnd + k],
        })
    }

    if (withInlineTokens) {
        enrichAdjacentModifiedLines(result)
    }

    return result
}

/**
 * Pairs 1-to-1 remove/add blocks to compute inline word diff highlights.
 */
function enrichAdjacentModifiedLines(lines: IDiffLine[]): void {
    let idx = 0
    while (idx < lines.length) {
        if (lines[idx].type !== 'remove') {
            idx++
            continue
        }
        const remStart = idx
        while (idx < lines.length && lines[idx].type === 'remove') {
            idx++
        }
        const remEnd = idx
        const addStart = idx
        while (idx < lines.length && lines[idx].type === 'add') {
            idx++
        }
        const addEnd = idx

        const remCount = remEnd - remStart
        const addCount = addEnd - addStart
        if (remCount > 0 && remCount === addCount && remCount <= 8) {
            for (let offset = 0; offset < remCount; offset++) {
                const remLine = lines[remStart + offset]
                const addLine = lines[addStart + offset]
                const { oldTokens, newTokens } = computeInlineWordDiff(remLine.text, addLine.text)
                remLine.tokens = oldTokens
                addLine.tokens = newTokens
            }
        }
    }
}

/**
 * Collapses long stretches of unchanged lines into compact context hunks.
 */
export function buildContextualDiffHunks(
    lines: IDiffLine[],
    contextLines: number = 3
): IDiffHunk[] {
    if (lines.length === 0) return []

    const keep = new Uint8Array(lines.length)
    let hasChanges = false
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].type !== 'equal') {
            hasChanges = true
            const start = Math.max(0, i - contextLines)
            const end = Math.min(lines.length - 1, i + contextLines)
            for (let k = start; k <= end; k++) {
                keep[k] = 1
            }
        }
    }

    if (!hasChanges) {
        return [
            {
                isCollapsedContext: true,
                hiddenLineCount: lines.length,
                lines,
            },
        ]
    }

    const hunks: IDiffHunk[] = []
    let i = 0
    while (i < lines.length) {
        if (keep[i] === 1) {
            const chunk: IDiffLine[] = []
            while (i < lines.length && keep[i] === 1) {
                chunk.push(lines[i++])
            }
            hunks.push({
                isCollapsedContext: false,
                hiddenLineCount: 0,
                lines: chunk,
            })
        } else {
            const hiddenChunk: IDiffLine[] = []
            while (i < lines.length && keep[i] === 0) {
                hiddenChunk.push(lines[i++])
            }
            // Don't collapse a tiny 1-2 line gap
            if (hiddenChunk.length <= 2) {
                hunks.push({
                    isCollapsedContext: false,
                    hiddenLineCount: 0,
                    lines: hiddenChunk,
                })
            } else {
                hunks.push({
                    isCollapsedContext: true,
                    hiddenLineCount: hiddenChunk.length,
                    lines: hiddenChunk,
                })
            }
        }
    }

    return hunks
}
