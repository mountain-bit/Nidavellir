import { computed, type ComputedRef, ref } from 'vue'

import {
    availableLanguages,
    getLanguage,
    initTranslations,
    initTranslationsWithLocale,
    onLanguageChanged,
    setLanguage,
    type SupportedLanguage,
    t as translateStatic,
    type TranslationKey,
} from '../Utils/i18n/translate'

const activeLocale = ref<SupportedLanguage>(getLanguage())
const localeRevision = ref<number>(0)

onLanguageChanged((nextLocale: SupportedLanguage): void => {
    activeLocale.value = nextLocale
    localeRevision.value += 1
})

export interface II18nViewModel {
    locale: ComputedRef<SupportedLanguage>
    supportedLocales: readonly SupportedLanguage[]
    t: (key: TranslationKey, options?: Record<string, unknown>) => string
    init: () => Promise<void>
    initWithLocale: (locale: SupportedLanguage) => Promise<void>
    changeLocale: (locale: SupportedLanguage) => Promise<boolean>
}

export function useI18nViewModel(): II18nViewModel {
    const locale = computed<SupportedLanguage>(() => activeLocale.value)

    function t(key: TranslationKey, options?: Record<string, unknown>): string {
        // Odczyt reaktywnych referencji zapewnia automatyczne przerysowanie komponentów Vue po zmianie języka
        void activeLocale.value
        void localeRevision.value
        return translateStatic(key, options)
    }

    async function init(): Promise<void> {
        await initTranslations()
        activeLocale.value = getLanguage()
    }

    async function initWithLocale(targetLocale: SupportedLanguage): Promise<void> {
        await initTranslationsWithLocale(targetLocale)
        activeLocale.value = getLanguage()
    }

    async function changeLocale(targetLocale: SupportedLanguage): Promise<boolean> {
        const changed = await setLanguage(targetLocale)
        if (changed) {
            activeLocale.value = getLanguage()
        }
        return changed
    }

    return {
        locale,
        supportedLocales: availableLanguages,
        t,
        init,
        initWithLocale,
        changeLocale,
    }
}
