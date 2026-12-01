<script setup lang="ts">
import { computed } from 'vue'

import type { PlayerCharacter } from '../../../../Model/PlayerCharacter'
import { evaluateParameterFormula, getAvatarById } from '../../../../Services'
import { useI18nViewModel, useModalCoordinator, useProjectViewModel } from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'

const props = defineProps<{
    item: IHistoryItem
}>()

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()

const entity = computed(() => {
    void projectVm.revision.value
    return props.item.entity as Record<string, unknown>
})

const isHero = computed<boolean>(() =>
    ['hero', 'player_character', 'playerCharacter', 'main-character'].includes(props.item.type)
)

const isTemplate = computed<boolean>(() => props.item.type === 'template')

const displayName = computed<string>(() => {
    const e = entity.value as { getName?: () => string; name?: string }
    return e.getName?.() || e.name || t('common.untitled')
})

const avatarInfo = computed(() => {
    const e = entity.value as { getAvatar?: () => string; avatar?: string }
    return getAvatarById(e.getAvatar?.() || e.avatar || 'warrior')
})

const summaryText = computed<string>(() => {
    const e = entity.value as { getDescription?: () => { getSummary?: () => string } }
    return e.getDescription?.()?.getSummary?.() || ''
})

const stats = computed(() => {
    const e = entity.value as {
        getStats?: () => Array<{
            getId: () => string
            getName: () => string
            getValue: () => string | number
        }>
    }
    return e.getStats?.() || []
})

const parameters = computed(() => {
    const e = entity.value as {
        getParameters?: () => Array<{
            getId: () => string
            getName: () => string
            getMode: () => string
            getFormula: () => string
            getValue: () => string | number
        }>
    }
    return e.getParameters?.() || []
})

const skills = computed(() => {
    const e = entity.value as {
        getSkills?: () => Array<{
            getId: () => string
            getName: () => string
            getMode?: () => string
            getStatName?: () => string
            getModifier?: () => string
            getValue: () => string | number
        }>
    }
    return e.getSkills?.() || []
})

const features = computed(() => {
    const e = entity.value as {
        getFeatures?: () => Array<{
            getId: () => string
            getName: () => string
            getFeatureKind?: () => string
            getValue: () => string
        }>
    }
    return e.getFeatures?.() || []
})

const tags = computed(() => {
    const e = entity.value as {
        getTags?: () => Array<{ getId: () => string; getName: () => string; getColor: () => string }>
    }
    return e.getTags?.() || []
})

const customAttributes = computed(() => {
    const e = entity.value as {
        getCustomAttributes?: () => Array<{ name: string; value: string }>
    }
    return e.getCustomAttributes?.() || []
})

const items = computed(() => {
    const e = entity.value as {
        getItems?: () => Array<{ getId: () => string; getName: () => string }>
    }
    return e.getItems?.() || []
})

function resolveParamValue(p: {
    getMode: () => string
    getFormula: () => string
    getValue: () => string | number
}): string | number {
    if (p.getMode() === 'formula' && p.getFormula()) {
        const res = evaluateParameterFormula(p.getFormula(), stats.value)
        if (res !== null) return res
    }
    return p.getValue()
}

function formatSkillValue(sk: {
    getMode?: () => string
    getStatName?: () => string
    getModifier?: () => string
    getValue: () => string | number
}): string | number {
    if (sk.getMode?.() === 'stat_mod') {
        const statName = (sk.getStatName?.() || '').trim()
        const modifier = (sk.getModifier?.() || '').trim()
        if (statName && modifier) {
            const hasSign = modifier.startsWith('+') || modifier.startsWith('-')
            return hasSign ? `${statName} ${modifier}` : `${statName} + ${modifier}`
        }
        if (statName) return statName
        if (modifier) return modifier
    }
    return sk.getValue()
}

function isFlagFeature(f: { getFeatureKind?: () => string }): boolean {
    return f.getFeatureKind?.() === 'flag'
}

function openEditorModal(): void {
    if (isHero.value) {
        modalCoordinator.openHeroFolio({
            editEntity: entity.value as unknown as PlayerCharacter,
        })
    } else {
        modalCoordinator.openNpcFolio({
            mode: isTemplate.value ? 'template' : 'character',
            editEntity: entity.value as never,
        })
    }
}
</script>

<template>
    <div class="p-3 space-y-4 text-xs text-zinc-200">
        <!-- Header Card -->
        <div class="flex items-center gap-3 p-3 rounded-lg bg-[#18181b] border border-[#2e3037]">
            <div
                class="w-11 h-11 rounded-lg flex items-center justify-center shrink-0 p-1.5 border"
                :style="{
                    color: avatarInfo.color,
                    backgroundColor: avatarInfo.bgColor,
                    borderColor: avatarInfo.borderColor,
                }"
                v-html="avatarInfo.svg"
            ></div>
            <div class="min-w-0 flex-1">
                <div class="text-[10px] uppercase tracking-wider text-zinc-400">
                    {{
                        isHero
                            ? t('details.type_player_character')
                            : isTemplate
                              ? t('details.type_template')
                              : t('details.type_character')
                    }}
                </div>
                <div class="text-sm font-bold text-white truncate">{{ displayName }}</div>
            </div>
        </div>

        <button
            type="button"
            class="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            @click="openEditorModal"
        >
            <app-icon name="edit" class="w-3.5 h-3.5"></app-icon>
            <span>{{
                isHero
                    ? t('details.edit_hero')
                    : isTemplate
                      ? t('details.edit_template')
                      : t('details.edit_character')
            }}</span>
        </button>

        <div v-if="summaryText" class="p-2.5 rounded bg-[#18181b] border border-[#2a2b30] text-zinc-300 italic">
            {{ summaryText }}
        </div>

        <!-- Tags -->
        <div v-if="tags.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{{ t('details.tags') }}</div>
            <div class="flex flex-wrap gap-1">
                <span
                    v-for="tg in tags"
                    :key="tg.getId()"
                    class="px-2 py-0.5 rounded-full text-[10px] font-medium text-white"
                    :style="{ backgroundColor: tg.getColor() }"
                >
                    {{ tg.getName() }}
                </span>
            </div>
        </div>

        <!-- Stats -->
        <div v-if="stats.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {{ t('left_panel.stats_section') }} ({{ stats.length }})
            </div>
            <div class="grid grid-cols-2 gap-1.5">
                <div
                    v-for="s in stats"
                    :key="s.getId()"
                    class="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#18181b] border border-[#2a2b30]"
                >
                    <span class="truncate text-zinc-400">{{ s.getName() }}</span>
                    <span class="font-mono font-semibold text-blue-300 shrink-0">{{ s.getValue() }}</span>
                </div>
            </div>
        </div>

        <!-- Parameters -->
        <div v-if="parameters.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {{ t('details.parameters') }} ({{ parameters.length }})
            </div>
            <div class="space-y-1">
                <div
                    v-for="p in parameters"
                    :key="p.getId()"
                    class="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#18181b] border border-[#2a2b30]"
                >
                    <span class="truncate text-zinc-400">{{ p.getName() }}</span>
                    <span class="font-mono font-semibold text-amber-300 shrink-0">{{
                        resolveParamValue(p)
                    }}</span>
                </div>
            </div>
        </div>

        <!-- Skills -->
        <div v-if="skills.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {{ t('details.skills') }} ({{ skills.length }})
            </div>
            <div class="space-y-1">
                <div
                    v-for="sk in skills"
                    :key="sk.getId()"
                    class="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#18181b] border border-[#2a2b30]"
                >
                    <span class="truncate text-zinc-400">{{ sk.getName() }}</span>
                    <span class="font-mono text-emerald-300 shrink-0">{{ formatSkillValue(sk) }}</span>
                </div>
            </div>
        </div>

        <!-- Features -->
        <div v-if="features.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {{ t('details.features') }} ({{ features.length }})
            </div>
            <div class="space-y-1">
                <div
                    v-for="f in features"
                    :key="f.getId()"
                    class="px-2 py-1 rounded bg-[#18181b] border border-[#2a2b30] text-purple-200"
                >
                    <span>{{ f.getName() }}</span>
                    <span v-if="!isFlagFeature(f) && f.getValue()" class="text-zinc-400">
                        : {{ f.getValue() }}
                    </span>
                </div>
            </div>
        </div>

        <!-- Custom Attributes -->
        <div v-if="customAttributes.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {{ t('details.custom_attributes') }}
            </div>
            <div class="space-y-1">
                <div
                    v-for="(attr, idx) in customAttributes"
                    :key="`${attr.name}-${idx}`"
                    class="flex items-center justify-between px-2 py-1 rounded bg-[#18181b] border border-[#2a2b30]"
                >
                    <span class="text-zinc-400">{{ attr.name }}</span>
                    <span class="text-zinc-200">{{ attr.value }}</span>
                </div>
            </div>
        </div>

        <!-- Hero Inventory Items -->
        <div v-if="isHero && items.length > 0" class="space-y-1.5">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {{ t('details.items') }} ({{ items.length }})
            </div>
            <div class="space-y-1">
                <div
                    v-for="it in items"
                    :key="it.getId()"
                    class="px-2 py-1 rounded bg-[#18181b] border border-[#2a2b30] text-amber-200"
                >
                    {{ it.getName() }}
                </div>
            </div>
        </div>
    </div>
</template>
