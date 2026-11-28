<script setup lang="ts">
import type { SupportedLanguage } from '../../../Utils/i18n/translate'
import { useI18nViewModel } from '../../../ViewModel/useI18nViewModel'

defineProps<{
    isOpen: boolean
    activeLocale: SupportedLanguage
}>()

const emit = defineEmits<{
    toggle: []
    selectLocale: [locale: SupportedLanguage]
}>()

const { t } = useI18nViewModel()
</script>

<template>
    <div class="relative" @click.stop>
        <button
            id="btn-settings"
            type="button"
            class="hover:text-zinc-300 transition-colors cursor-pointer"
            @click="emit('toggle')"
        >
            {{ t('start_window.settings') }}
        </button>

        <div
            id="settings-dropdown"
            :class="[
                isOpen ? '' : 'hidden',
                'absolute bottom-7 right-0 w-40 rounded-lg border border-zinc-700 bg-zinc-900 shadow-xl overflow-hidden z-50',
            ]"
        >
            <div class="px-3 py-2 border-b border-zinc-800">
                <span class="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    {{ t('start_window.language') }}
                </span>
            </div>

            <button
                id="btn-lang-pl"
                type="button"
                :class="[
                    'flex items-center gap-2 w-full px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 transition-colors cursor-pointer',
                    activeLocale === 'pl' ? 'text-blue-400' : '',
                ]"
                @click="emit('selectLocale', 'pl')"
            >
                <span class="text-base">PL</span>
                <span>{{ t('start_window.language_pl') }}</span>
            </button>

            <button
                id="btn-lang-en"
                type="button"
                :class="[
                    'flex items-center gap-2 w-full px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 transition-colors cursor-pointer',
                    activeLocale === 'en' ? 'text-blue-400' : '',
                ]"
                @click="emit('selectLocale', 'en')"
            >
                <span class="text-base">EN</span>
                <span>{{ t('start_window.language_en') }}</span>
            </button>

            <button
                id="btn-lang-de"
                type="button"
                :class="[
                    'flex items-center gap-2 w-full px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 transition-colors cursor-pointer',
                    activeLocale === 'de' ? 'text-blue-400' : '',
                ]"
                @click="emit('selectLocale', 'de')"
            >
                <span class="text-base">DE</span>
                <span>{{ t('start_window.language_de') }}</span>
            </button>
        </div>
    </div>
</template>
