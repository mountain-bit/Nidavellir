import type { IFontDefinition } from '../../../Model/types/editorMetadata'
import {
    availableLanguages,
    type SupportedLanguage,
    t,
    type TranslationKey,
} from '../../../Utils/i18n/translate'
import { IFontCatalogItem } from '../types'
import { OFFLINE_FONTS_CATALOG } from './fontCatalogData'
import { TAG_CANONICAL_MAP } from './fontTagCanonicalMap'

export { type IFontDefinition, OFFLINE_FONTS_CATALOG, TAG_CANONICAL_MAP }

/**
 * Zwraca zlokalizowaną nazwę kategorii dla wybranego kroju na podstawie aktywnego języka.
 * Korzysta bezpośrednio z centralnego systemu tłumaczeń t(). Dzięki temu po dodaniu
 * dowolnego nowego języka w Locales (np. fr, es, it) kategorie działają od razu bez modyfikacji kodu.
 */
export function getCuratedFontCategory(fontKey: string, fallback = ''): string {
    const key = fontKey.toLowerCase().replace(/[^a-z0-9]/g, '_')
    const translationKey = `editor.styles.font_cat_${key}` as TranslationKey
    try {
        const translated = t(translationKey)
        if (translated && translated !== (translationKey as string)) {
            return translated
        }
    } catch {
        // Fallback w środowiskach bez i18n
    }
    return fallback
}

/**
 * Zwraca kanoniczny (angielski) identyfikator tagu.
 */
export function getCanonicalFontTag(tag: string): string {
    if (!tag) return ''
    const normalized = tag.toLowerCase().trim()
    return TAG_CANONICAL_MAP[normalized] || normalized
}

/**
 * Zwraca zlokalizowaną nazwę tagu czcionki na podstawie bieżącego języka (i18n).
 */
export function getLocalizedFontTag(tag: string, fallback?: string): string {
    if (!tag) return ''
    const canonical = getCanonicalFontTag(tag)
    const key = canonical.toLowerCase().replace(/[^a-z0-9_]/g, '_')
    const translationKey = `editor.font_tags.${key}` as TranslationKey
    try {
        const translated = t(translationKey)
        if (translated && translated !== (translationKey as string)) {
            return translated
        }
    } catch {
        // Fallback w środowiskach bez i18n
    }
    return fallback ?? tag
}

/**
 * Podstawowa lista wyselekcjonowanych krojów pism z dynamicznymi kategoriami wielojęzycznymi.
 */
export const CURATED_FONTS: IFontDefinition[] = [
    {
        name: 'Cinzel',
        categoryKey: 'editor.styles.font_cat_cinzel',
        get category(): string {
            return getCuratedFontCategory('cinzel', 'Inscriptions / Antique')
        },
        googleFont: true,
    },
    {
        name: 'MedievalSharp',
        categoryKey: 'editor.styles.font_cat_medievalsharp',
        get category(): string {
            return getCuratedFontCategory('medievalsharp', 'Medieval / Fantasy')
        },
        googleFont: true,
    },
    {
        name: 'Playfair Display',
        categoryKey: 'editor.styles.font_cat_playfair_display',
        get category(): string {
            return getCuratedFontCategory('playfair_display', 'Elegant / Novel')
        },
        googleFont: true,
    },
    {
        name: 'Almendra',
        categoryKey: 'editor.styles.font_cat_almendra',
        get category(): string {
            return getCuratedFontCategory('almendra', 'Gothic / Fairy Tale')
        },
        googleFont: true,
    },
    {
        name: 'Caveat',
        categoryKey: 'editor.styles.font_cat_caveat',
        get category(): string {
            return getCuratedFontCategory('caveat', 'Handwritten / Letters')
        },
        googleFont: true,
    },
    {
        name: 'Courier Prime',
        categoryKey: 'editor.styles.font_cat_courier_prime',
        get category(): string {
            return getCuratedFontCategory('courier_prime', 'Typewriter / Reports')
        },
        googleFont: true,
    },
    {
        name: 'EB Garamond',
        categoryKey: 'editor.styles.font_cat_eb_garamond',
        get category(): string {
            return getCuratedFontCategory('eb_garamond', 'Classic Book Print')
        },
        googleFont: true,
    },
]

/**
 * Konfiguracja i znaki testowe dla obsługiwanych języków aplikacji.
 */
export interface ILanguageCharsetRule {
    code: SupportedLanguage
    name: string
    testChars: string
    requiredSubsets: string[]
}

export const LANGUAGE_CHARSET_RULES: Record<SupportedLanguage, ILanguageCharsetRule> = {
    pl: {
        code: 'pl',
        name: 'Polski',
        testChars: 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ',
        requiredSubsets: ['latin-ext'],
    },
    de: {
        code: 'de',
        name: 'Deutsch',
        testChars: 'äöüßÄÖÜẞ',
        requiredSubsets: ['latin', 'latin-ext'],
    },
    en: {
        code: 'en',
        name: 'English',
        testChars: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
        requiredSubsets: ['latin'],
    },
}

/**
 * Sprawdza, czy dana czcionka obsługuje wskazany język.
 * Weryfikacja bazuje na wymaganych subsetach czcionki (np. 'latin-ext' dla języka polskiego).
 */
export function fontSupportsLanguage(
    font: Partial<IFontCatalogItem> & {
        subsets?: string[]
        supportsPolish?: boolean
    },
    langCode?: string
): boolean {
    if (!langCode || langCode === 'all') return true
    const target = langCode.toLowerCase().trim()

    if (target === 'pl') {
        return Boolean(font.supportsPolish || font.subsets?.includes('latin-ext'))
    }

    if (target === 'de') {
        if (font.subsets?.includes('latin-ext')) return true
        if (font.subsets?.includes('latin')) {
            const id = (font.id || font.family || '').toLowerCase().replace(/[^a-z0-9]/g, '')
            const asciiOnlyFonts = [
                'cinzel',
                'cinzeldecorative',
                'uncialantiqua',
                'jimnightshade',
                'creepster',
                'specialelite',
                'caesardressing',
                'mysteryquest',
            ]
            return !asciiOnlyFonts.includes(id)
        }
        return false
    }

    if (target === 'en') {
        return Boolean(font.subsets?.includes('latin') || font.subsets?.includes('latin-ext'))
    }

    return Boolean(
        font.subsets?.includes(target) ||
        font.subsets?.includes('latin-ext') ||
        font.subsets?.includes('latin')
    )
}

/**
 * Zwraca listę obsługiwanych języków spośród dostępnych w projekcie (availableLanguages).
 * Jeśli aplikacja nie obsługuje danego języka, nie jest on zwracany.
 */
export function getFontSupportedLanguages(
    font: Partial<IFontCatalogItem> & {
        subsets?: string[]
        supportsPolish?: boolean
    }
): SupportedLanguage[] {
    return availableLanguages.filter(lang => fontSupportsLanguage(font, lang))
}
