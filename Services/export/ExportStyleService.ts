/**
 * Export Style Service
 * Manages built-in presets and user custom styles for PDF and DOCX book export.
 */

export interface IExportStyleMargins {
    top: number
    bottom: number
    left: number
    right: number
}

export type ExportPageFormat = 'A5' | 'A4' | 'B5'
export type ExportPageOrientation = 'portrait' | 'landscape'
export type ExportColumns = 1 | 2
export type ExportSeparatorType = 'ornament' | 'page-break' | 'line' | 'space'
export type ExportChoiceStyle = 'italic' | 'bold' | 'box' | 'bullet'

export interface IExportStyleConfig {
    id: string
    name: string
    description?: string
    isBuiltIn: boolean
    pageFormat: ExportPageFormat
    pageOrientation: ExportPageOrientation
    columns: ExportColumns
    margins: IExportStyleMargins
    bodyFont: string
    fontFamily: string
    bodyFontSize: number
    fontSize: number
    lineHeight: number
    paragraphIndent: number
    paragraphSpacing: number
    headerFont: string
    headerFontFamily: string
    headerFontSize: number
    textColor: string
    accentColor: string
    backgroundColor: string
    separatorType: ExportSeparatorType
    separatorOrnament: string
    customSeparator: string
    choiceStyle: ExportChoiceStyle
    choicePrefix: string
    grayscaleImages?: boolean
    showRunningHeader?: boolean
    showPageNumbers?: boolean
    textAlign?: 'justify' | 'left'
    [key: string]: unknown
}

export const BUILT_IN_STYLES: IExportStyleConfig[] = [
    {
        id: 'classic-fantasy',
        name: 'Klasyczne Fantasy',
        description:
            'Tradycyjny układ książkowy z czcionką szeryfową, ozdobnymi winietami i rubinowymi akcentami.',
        isBuiltIn: true,
        pageFormat: 'A5',
        pageOrientation: 'portrait',
        columns: 1,
        margins: { top: 15, bottom: 15, left: 18, right: 15 },
        bodyFont: 'Georgia, "Times New Roman", serif',
        fontFamily: 'Georgia, "Times New Roman", serif',
        bodyFontSize: 10,
        fontSize: 10,
        lineHeight: 1.45,
        paragraphIndent: 4,
        paragraphSpacing: 4,
        textColor: '#1a1a1a',
        accentColor: '#8b1e1e',
        backgroundColor: '#ffffff',
        headerFont: 'Cinzel, Georgia, serif',
        headerFontFamily: 'Cinzel, Georgia, serif',
        headerFontSize: 13,
        choiceStyle: 'italic',
        choicePrefix: '→ ',
        separatorType: 'ornament',
        separatorOrnament: '❖ ❖ ❖',
        customSeparator: '❖ ❖ ❖',
        grayscaleImages: false,
        showRunningHeader: true,
        showPageNumbers: true,
        textAlign: 'justify',
    },
    {
        id: 'dark-grimoire',
        name: 'Mroczny Grymuar',
        description:
            'Gotycka atmosfera, sepia pergaminu, ozdobne liście bluszczu i głęboki burgund.',
        isBuiltIn: true,
        pageFormat: 'A5',
        pageOrientation: 'portrait',
        columns: 1,
        margins: { top: 16, bottom: 16, left: 18, right: 16 },
        bodyFont: 'Baskerville, "Times New Roman", serif',
        fontFamily: 'Baskerville, "Times New Roman", serif',
        bodyFontSize: 10,
        fontSize: 10,
        lineHeight: 1.4,
        paragraphIndent: 5,
        paragraphSpacing: 4,
        textColor: '#24211e',
        accentColor: '#5c1926',
        backgroundColor: '#fbf8f2',
        headerFont: 'Cinzel, Georgia, serif',
        headerFontFamily: 'Cinzel, Georgia, serif',
        headerFontSize: 14,
        choiceStyle: 'bold',
        choicePrefix: '▶ ',
        separatorType: 'ornament',
        separatorOrnament: '❦',
        customSeparator: '❦',
        grayscaleImages: true,
        showRunningHeader: true,
        showPageNumbers: true,
        textAlign: 'justify',
    },
    {
        id: 'modern-minimal',
        name: 'Nowoczesny Minimalizm',
        description:
            'Czysta, bezszeryfowa typografia, geometryczne linie i niebieskie akcenty technologiczne.',
        isBuiltIn: true,
        pageFormat: 'A5',
        pageOrientation: 'portrait',
        columns: 1,
        margins: { top: 14, bottom: 14, left: 14, right: 14 },
        bodyFont: 'Inter, system-ui, -apple-system, sans-serif',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        bodyFontSize: 9.5,
        fontSize: 9.5,
        lineHeight: 1.5,
        paragraphIndent: 0,
        paragraphSpacing: 8,
        textColor: '#111827',
        accentColor: '#2563eb',
        backgroundColor: '#ffffff',
        headerFont: 'Inter, system-ui, sans-serif',
        headerFontFamily: 'Inter, system-ui, sans-serif',
        headerFontSize: 12.5,
        choiceStyle: 'box',
        choicePrefix: '[►] ',
        separatorType: 'line',
        separatorOrnament: '—',
        customSeparator: '—',
        grayscaleImages: false,
        showRunningHeader: true,
        showPageNumbers: true,
        textAlign: 'justify',
    },
    {
        id: 'eco-print',
        name: 'Druk Ekonomiczny (B&W / E-ink)',
        description:
            'Dwukolumnowy układ oszczędzający papier, maksymalny kontrast dla drukarek domowych i czytników.',
        isBuiltIn: true,
        pageFormat: 'A5',
        pageOrientation: 'portrait',
        columns: 2,
        margins: { top: 12, bottom: 12, left: 12, right: 12 },
        bodyFont: '"Times New Roman", Times, serif',
        fontFamily: '"Times New Roman", Times, serif',
        bodyFontSize: 9,
        fontSize: 9,
        lineHeight: 1.3,
        paragraphIndent: 3,
        paragraphSpacing: 2,
        textColor: '#000000',
        accentColor: '#000000',
        backgroundColor: '#ffffff',
        headerFont: '"Times New Roman", Times, serif',
        headerFontFamily: '"Times New Roman", Times, serif',
        headerFontSize: 11,
        choiceStyle: 'bullet',
        choicePrefix: '• ',
        separatorType: 'line',
        separatorOrnament: '—',
        customSeparator: '—',
        grayscaleImages: true,
        showRunningHeader: false,
        showPageNumbers: true,
        textAlign: 'justify',
    },
]

const STORAGE_KEY = 'sgp_user_export_styles'

/**
 * Ensures canonical and legacy-compatible style fields remain synchronized.
 */
export function normalizeExportStyleConfig(
    raw: Partial<IExportStyleConfig> | null | undefined,
    fallback: IExportStyleConfig = BUILT_IN_STYLES[0]
): IExportStyleConfig {
    const src = raw || {}
    const resolvedBodyFont =
        src.bodyFont || src.fontFamily || fallback.bodyFont || 'Georgia, "Times New Roman", serif'
    const resolvedBodyFontSize =
        typeof src.bodyFontSize === 'number' && !Number.isNaN(src.bodyFontSize)
            ? src.bodyFontSize
            : typeof src.fontSize === 'number' && !Number.isNaN(src.fontSize)
              ? src.fontSize
              : fallback.bodyFontSize
    const resolvedHeaderFont =
        src.headerFont || src.headerFontFamily || fallback.headerFont || 'Cinzel, Georgia, serif'
    const resolvedHeaderFontSize =
        typeof src.headerFontSize === 'number' && !Number.isNaN(src.headerFontSize)
            ? src.headerFontSize
            : fallback.headerFontSize
    const resolvedOrnament =
        src.separatorOrnament ?? src.customSeparator ?? fallback.separatorOrnament ?? '❖ ❖ ❖'
    const pageFormat: ExportPageFormat =
        src.pageFormat === 'A4' || src.pageFormat === 'B5' || src.pageFormat === 'A5'
            ? src.pageFormat
            : fallback.pageFormat
    const pageOrientation: ExportPageOrientation =
        src.pageOrientation === 'landscape' ? 'landscape' : 'portrait'
    const columns: ExportColumns = Number(src.columns) === 2 ? 2 : 1
    const separatorType: ExportSeparatorType =
        src.separatorType === 'page-break' ||
        src.separatorType === 'line' ||
        src.separatorType === 'space' ||
        src.separatorType === 'ornament'
            ? src.separatorType
            : fallback.separatorType
    const choiceStyle: ExportChoiceStyle =
        src.choiceStyle === 'bold' ||
        src.choiceStyle === 'box' ||
        src.choiceStyle === 'bullet' ||
        src.choiceStyle === 'italic'
            ? src.choiceStyle
            : fallback.choiceStyle

    const rawMargins = src.margins || fallback.margins
    const margins: IExportStyleMargins = {
        top:
            typeof rawMargins?.top === 'number' && !Number.isNaN(rawMargins.top)
                ? rawMargins.top
                : fallback.margins.top,
        bottom:
            typeof rawMargins?.bottom === 'number' && !Number.isNaN(rawMargins.bottom)
                ? rawMargins.bottom
                : fallback.margins.bottom,
        left:
            typeof rawMargins?.left === 'number' && !Number.isNaN(rawMargins.left)
                ? rawMargins.left
                : fallback.margins.left,
        right:
            typeof rawMargins?.right === 'number' && !Number.isNaN(rawMargins.right)
                ? rawMargins.right
                : fallback.margins.right,
    }

    return {
        ...fallback,
        ...src,
        id: typeof src.id === 'string' ? src.id : fallback.id,
        name:
            typeof src.name === 'string' && src.name.trim()
                ? src.name
                : fallback.name || 'Nienazwany Styl',
        description: typeof src.description === 'string' ? src.description : fallback.description,
        isBuiltIn: Boolean(src.isBuiltIn),
        pageFormat,
        pageOrientation,
        columns,
        margins,
        bodyFont: resolvedBodyFont,
        fontFamily: resolvedBodyFont,
        bodyFontSize: resolvedBodyFontSize,
        fontSize: resolvedBodyFontSize,
        lineHeight:
            typeof src.lineHeight === 'number' && !Number.isNaN(src.lineHeight)
                ? src.lineHeight
                : fallback.lineHeight,
        paragraphIndent:
            typeof src.paragraphIndent === 'number' && !Number.isNaN(src.paragraphIndent)
                ? src.paragraphIndent
                : fallback.paragraphIndent,
        paragraphSpacing:
            typeof src.paragraphSpacing === 'number' && !Number.isNaN(src.paragraphSpacing)
                ? src.paragraphSpacing
                : fallback.paragraphSpacing,
        headerFont: resolvedHeaderFont,
        headerFontFamily: resolvedHeaderFont,
        headerFontSize: resolvedHeaderFontSize,
        textColor: src.textColor || fallback.textColor,
        accentColor: src.accentColor || fallback.accentColor,
        backgroundColor: src.backgroundColor || fallback.backgroundColor,
        separatorType,
        separatorOrnament: resolvedOrnament,
        customSeparator: resolvedOrnament,
        choiceStyle,
        choicePrefix: src.choicePrefix ?? fallback.choicePrefix,
        grayscaleImages: src.grayscaleImages ?? fallback.grayscaleImages ?? false,
        showRunningHeader: src.showRunningHeader ?? fallback.showRunningHeader ?? true,
        showPageNumbers: src.showPageNumbers ?? fallback.showPageNumbers ?? true,
        textAlign: src.textAlign === 'left' ? 'left' : 'justify',
    }
}

/**
 * Loads all user-defined styles from localStorage.
 */
export function getUserStyles(): IExportStyleConfig[] {
    try {
        if (typeof localStorage === 'undefined') return []
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return []
        const parsed: unknown = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return parsed
            .filter((item): item is Partial<IExportStyleConfig> =>
                Boolean(item && typeof item === 'object')
            )
            .map(item => normalizeExportStyleConfig({ ...item, isBuiltIn: false }))
    } catch {
        return []
    }
}

/**
 * Returns all available styles (built-in + user created).
 */
export function getAllStyles(): IExportStyleConfig[] {
    const builtIns = BUILT_IN_STYLES.map(s => normalizeExportStyleConfig(s, s))
    const userStyles = getUserStyles()
    return [...builtIns, ...userStyles]
}

/**
 * Finds a style by its unique identifier, falling back to classic-fantasy.
 */
export function getStyleById(id?: string | null): IExportStyleConfig {
    const all = getAllStyles()
    if (id) {
        const match = all.find(s => s.id === id)
        if (match) return normalizeExportStyleConfig(match, match)
    }
    return normalizeExportStyleConfig(BUILT_IN_STYLES[0], BUILT_IN_STYLES[0])
}

/**
 * Creates a new editable custom style template based on an existing style (or classic-fantasy).
 */
export function createNewCustomStyleTemplate(
    baseStyle?: Partial<IExportStyleConfig> | null
): IExportStyleConfig {
    const base = normalizeExportStyleConfig(baseStyle || BUILT_IN_STYLES[0])
    return {
        ...base,
        margins: { ...base.margins },
        id: '',
        name: `${base.name} (Kopia)`,
        description: base.description || '',
        isBuiltIn: false,
    }
}

/**
 * Saves a new custom style or updates an existing one in localStorage.
 */
export function saveCustomStyle(styleConfig: Partial<IExportStyleConfig>): IExportStyleConfig {
    const userStyles = getUserStyles()
    const normalized = normalizeExportStyleConfig({
        ...styleConfig,
        isBuiltIn: false,
    })

    let savedStyle: IExportStyleConfig
    const isExistingCustom =
        Boolean(normalized.id) &&
        !normalized.id.startsWith('builtin-') &&
        !BUILT_IN_STYLES.some(b => b.id === normalized.id)

    if (isExistingCustom) {
        savedStyle = { ...normalized, isBuiltIn: false }
        const index = userStyles.findIndex(s => s.id === savedStyle.id)
        if (index >= 0) {
            userStyles[index] = savedStyle
        } else {
            userStyles.push(savedStyle)
        }
    } else {
        const newId = `user-style-${Date.now()}`
        savedStyle = {
            ...normalized,
            id: newId,
            isBuiltIn: false,
        }
        userStyles.push(savedStyle)
    }

    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(userStyles))
        }
    } catch {
        // Ignore storage quota errors in restricted environments
    }

    return savedStyle
}

/**
 * Deletes a custom style by id. Built-in styles cannot be deleted.
 */
export function deleteCustomStyle(id: string): boolean {
    if (!id || BUILT_IN_STYLES.some(b => b.id === id)) {
        return false
    }
    const userStyles = getUserStyles().filter(s => s.id !== id)
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(userStyles))
        }
    } catch {
        // Ignore storage errors
    }
    return true
}
