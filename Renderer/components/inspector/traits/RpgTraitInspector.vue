<script setup lang="ts">
import { computed, ref } from 'vue'

import type { Feature, FeatureKind } from '../../../../Model/Feature'
import type { Parameter, ParameterMode } from '../../../../Model/Parameter'
import type { Skill, SkillMode } from '../../../../Model/Skill'
import type { Stat, StatKind } from '../../../../Model/Stat'
import { evaluateParameterFormulaDetailed } from '../../../../Services/character/FormulaEvaluatorService'
import type { TranslationKey } from '../../../../Utils/i18n/translate'
import { useI18nViewModel, useInspectorViewModel, useProjectViewModel } from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'

const props = defineProps<{
    item: IHistoryItem
}>()

const { t } = useI18nViewModel()
const inspectorVm = useInspectorViewModel()
const projectVm = useProjectViewModel()

const newStatOption = ref<string>('')
const newFeatureOption = ref<string>('')

function tOrFallback(key: string, fallback: string): string {
    const translated = t(key as TranslationKey)
    return translated === key ? fallback : translated
}

const typeLabel = computed<string>(() => {
    if (props.item.type === 'stat') return t('details.type_stat')
    if (props.item.type === 'skill') return t('details.type_skill')
    if (props.item.type === 'parameter') return t('details.type_parameter')
    return t('details.type_feature')
})

const statEntity = computed(() => props.item.entity as Stat)
const skillEntity = computed(() => props.item.entity as Skill)
const paramEntity = computed(() => props.item.entity as Parameter)
const featureEntity = computed(() => props.item.entity as Feature)

const entityName = computed<string>(() => {
    void projectVm.revision.value
    const ent = props.item.entity as { getName?: () => string }
    return ent.getName?.() || ''
})

const descriptionSummary = computed<string>(() => {
    void projectVm.revision.value
    const ent = props.item.entity as {
        getDescription?: () => string | { getSummary?: () => string }
    }
    const desc = ent.getDescription?.()
    if (typeof desc === 'string') return desc
    return desc?.getSummary?.() || ''
})

// Reactive Stat schema getters
const statKind = computed<StatKind>(() => {
    void projectVm.revision.value
    return statEntity.value.getStatKind?.() === 'list' ? 'list' : 'numeric'
})

const statMin = computed<string>(() => {
    void projectVm.revision.value
    const v = statEntity.value.getMin?.()
    return v !== null && v !== undefined ? String(v) : ''
})

const statMax = computed<string>(() => {
    void projectVm.revision.value
    const v = statEntity.value.getMax?.()
    return v !== null && v !== undefined ? String(v) : ''
})

const statOptions = computed<string[]>(() => {
    void projectVm.revision.value
    return statEntity.value.getOptions?.() || []
})

// Reactive Parameter schema getters
const paramMode = computed<ParameterMode>(() => {
    void projectVm.revision.value
    return paramEntity.value.getMode?.() === 'formula' ? 'formula' : 'direct'
})

const paramFormula = computed<string>(() => {
    void projectVm.revision.value
    return paramEntity.value.getFormula?.() || ''
})

const paramMin = computed<string>(() => {
    void projectVm.revision.value
    const v = paramEntity.value.getMin?.()
    return v !== null && v !== undefined ? String(v) : ''
})

const paramMax = computed<string>(() => {
    void projectVm.revision.value
    const v = paramEntity.value.getMax?.()
    return v !== null && v !== undefined ? String(v) : ''
})

const projectStats = computed<Stat[]>(() => {
    void projectVm.revision.value
    return projectVm.stats.value
})

const formulaPreview = computed<{ result: number | null; error?: string }>(() => {
    void projectVm.revision.value
    const formula = paramFormula.value.trim()
    if (!formula) return { result: null }
    const sampleMap = new Map<string, number>()
    for (const s of projectStats.value) {
        const sName = s.getName().trim()
        if (!sName) continue
        const min = s.getMin?.()
        sampleMap.set(sName, min !== null && min !== undefined ? min : 10)
    }
    return evaluateParameterFormulaDetailed(formula, sampleMap)
})

// Reactive Skill schema getters
const skillMode = computed<SkillMode>(() => {
    void projectVm.revision.value
    return skillEntity.value.getMode?.() === 'stat_mod' ? 'stat_mod' : 'direct'
})

const skillStatName = computed<string>(() => {
    void projectVm.revision.value
    return skillEntity.value.getStatName?.() || ''
})

const skillMin = computed<string>(() => {
    void projectVm.revision.value
    const v = skillEntity.value.getMin?.()
    return v !== null && v !== undefined ? String(v) : ''
})

const skillMax = computed<string>(() => {
    void projectVm.revision.value
    const v = skillEntity.value.getMax?.()
    return v !== null && v !== undefined ? String(v) : ''
})

// Reactive Feature schema getters
const featureKind = computed<FeatureKind>(() => {
    void projectVm.revision.value
    return featureEntity.value.getFeatureKind?.() || 'flag'
})

const featureOptions = computed<string[]>(() => {
    void projectVm.revision.value
    return featureEntity.value.getOptions?.() || []
})

function updateName(e: Event): void {
    const nextVal = (e.target as HTMLInputElement).value
    const ent = props.item.entity as { getId?: () => string; setName?: (v: string) => void }
    const id = ent.getId?.() || props.item.id
    if (!id || !projectVm.renameGlobalRule(id, nextVal)) {
        ent.setName?.(nextVal)
    }
    inspectorVm.notifyMutated(false)
}

function updateSummary(e: Event): void {
    const val = (e.target as HTMLTextAreaElement).value
    const ent = props.item.entity as {
        getDescription?: () => string | { setSummary?: (v: string) => void }
        setDescription?: (v: string) => void
    }
    const desc = ent.getDescription?.()
    if (typeof desc === 'string' || !desc) {
        ent.setDescription?.(val)
    } else {
        desc.setSummary?.(val)
    }
    inspectorVm.notifyMutated(false)
}

function parseNullableNumber(raw: string): number | null {
    const trimmed = raw.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isNaN(parsed) ? null : parsed
}

// Stat actions
function setStatKind(kind: StatKind): void {
    statEntity.value.setStatKind(kind)
    projectVm.syncGlobalRuleSchema(statEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateStatMin(e: Event): void {
    statEntity.value.setMin(parseNullableNumber((e.target as HTMLInputElement).value))
    projectVm.syncGlobalRuleSchema(statEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateStatMax(e: Event): void {
    statEntity.value.setMax(parseNullableNumber((e.target as HTMLInputElement).value))
    projectVm.syncGlobalRuleSchema(statEntity.value)
    inspectorVm.notifyMutated(false)
}

function addStatOption(): void {
    const val = newStatOption.value.trim()
    if (!val) return
    statEntity.value.addOption(val)
    newStatOption.value = ''
    projectVm.syncGlobalRuleSchema(statEntity.value)
    inspectorVm.notifyMutated(false)
}

function removeStatOption(opt: string): void {
    statEntity.value.removeOption(opt)
    projectVm.syncGlobalRuleSchema(statEntity.value)
    inspectorVm.notifyMutated(false)
}

// Parameter actions
function setParamMode(mode: ParameterMode): void {
    paramEntity.value.setMode(mode)
    projectVm.syncGlobalRuleSchema(paramEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateParamFormula(e: Event): void {
    paramEntity.value.setFormula((e.target as HTMLInputElement).value)
    projectVm.syncGlobalRuleSchema(paramEntity.value)
    inspectorVm.notifyMutated(false)
}

function insertStatIntoFormula(statName: string): void {
    const current = paramEntity.value.getFormula() || ''
    const trimmedEnd = current.trimEnd()
    const needsSpace = trimmedEnd.length > 0 && !trimmedEnd.endsWith('(')
    const next = needsSpace ? `${trimmedEnd} ${statName}` : `${trimmedEnd}${statName}`
    paramEntity.value.setFormula(next)
    projectVm.syncGlobalRuleSchema(paramEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateParamMin(e: Event): void {
    paramEntity.value.setMin(parseNullableNumber((e.target as HTMLInputElement).value))
    projectVm.syncGlobalRuleSchema(paramEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateParamMax(e: Event): void {
    paramEntity.value.setMax(parseNullableNumber((e.target as HTMLInputElement).value))
    projectVm.syncGlobalRuleSchema(paramEntity.value)
    inspectorVm.notifyMutated(false)
}

// Skill actions
function setSkillMode(mode: SkillMode): void {
    skillEntity.value.setMode(mode)
    projectVm.syncGlobalRuleSchema(skillEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateSkillStat(e: Event): void {
    skillEntity.value.setStatName((e.target as HTMLSelectElement).value)
    projectVm.syncGlobalRuleSchema(skillEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateSkillMin(e: Event): void {
    skillEntity.value.setMin(parseNullableNumber((e.target as HTMLInputElement).value))
    projectVm.syncGlobalRuleSchema(skillEntity.value)
    inspectorVm.notifyMutated(false)
}

function updateSkillMax(e: Event): void {
    skillEntity.value.setMax(parseNullableNumber((e.target as HTMLInputElement).value))
    projectVm.syncGlobalRuleSchema(skillEntity.value)
    inspectorVm.notifyMutated(false)
}

// Feature actions
function setFeatureKind(kind: FeatureKind): void {
    featureEntity.value.setFeatureKind(kind)
    projectVm.syncGlobalRuleSchema(featureEntity.value)
    inspectorVm.notifyMutated(false)
}

function addFeatureOption(): void {
    const val = newFeatureOption.value.trim()
    if (!val) return
    featureEntity.value.addOption(val)
    newFeatureOption.value = ''
    projectVm.syncGlobalRuleSchema(featureEntity.value)
    inspectorVm.notifyMutated(false)
}

function removeFeatureOption(opt: string): void {
    featureEntity.value.removeOption(opt)
    projectVm.syncGlobalRuleSchema(featureEntity.value)
    inspectorVm.notifyMutated(false)
}
</script>

<template>
    <div class="p-3 space-y-4 text-xs text-zinc-200">
        <!-- Header & Name -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="text-[10px] uppercase tracking-wider text-blue-300 font-semibold">
                {{ typeLabel }}
            </div>
            <label class="block text-[11px] text-zinc-400">{{ t('details.name') }}</label>
            <input
                type="text"
                :value="entityName"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                @input="updateName"
            />
        </div>

        <!-- Stat Schema Config -->
        <div
            v-if="item.type === 'stat'"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-3"
        >
            <div class="space-y-1.5">
                <label class="block text-[11px] font-medium text-zinc-400">
                    {{ t('details.stat_type') }}
                </label>
                <div class="grid grid-cols-2 gap-1.5 bg-[#121215] p-1 rounded border border-[#27272a]">
                    <button
                        id="btn-stat-kind-numeric"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors"
                        :class="
                            statKind === 'numeric'
                                ? 'bg-amber-950/80 text-amber-300 border border-amber-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setStatKind('numeric')"
                    >
                        {{ t('details.stat_type_numeric') }}
                    </button>
                    <button
                        id="btn-stat-kind-list"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors"
                        :class="
                            statKind === 'list'
                                ? 'bg-amber-950/80 text-amber-300 border border-amber-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setStatKind('list')"
                    >
                        {{ t('details.stat_type_list') }}
                    </button>
                </div>
            </div>

            <!-- Numeric bounds -->
            <div v-if="statKind === 'numeric'" id="stat-numeric-block" class="space-y-2">
                <div class="grid grid-cols-2 gap-2">
                    <div class="space-y-1">
                        <label class="block text-[10px] text-zinc-400">{{ t('details.stat_min') }}</label>
                        <input
                            id="details-stat-min-input"
                            type="number"
                            :value="statMin"
                            class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                            @input="updateStatMin"
                        />
                    </div>
                    <div class="space-y-1">
                        <label class="block text-[10px] text-zinc-400">{{ t('details.stat_max') }}</label>
                        <input
                            id="details-stat-max-input"
                            type="number"
                            :value="statMax"
                            class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                            @input="updateStatMax"
                        />
                    </div>
                </div>
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.trait_value_per_character_hint',
                            'Konkretna wartość jest przypisywana indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>

            <!-- List options -->
            <div v-else id="stat-list-block" class="space-y-2">
                <label class="block text-[11px] text-zinc-400">{{ t('details.stat_options') }}</label>
                <div id="stat-options-list" class="flex flex-wrap gap-1.5 min-h-[24px]">
                    <span
                        v-for="opt in statOptions"
                        :key="opt"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200 text-[11px]"
                    >
                        <span>{{ opt }}</span>
                        <button
                            type="button"
                            class="btn-remove-stat-option text-amber-300/70 hover:text-rose-400 cursor-pointer leading-none"
                            @click="removeStatOption(opt)"
                        >
                            &times;
                        </button>
                    </span>
                    <span v-if="statOptions.length === 0" class="text-[11px] text-zinc-500 italic">
                        {{ t('details.stat_no_options') }}
                    </span>
                </div>
                <div class="flex gap-1.5">
                    <input
                        id="details-stat-new-option-input"
                        v-model="newStatOption"
                        type="text"
                        :placeholder="t('details.stat_option_placeholder')"
                        class="flex-1 min-w-0 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                        @keydown.enter.prevent="addStatOption"
                    />
                    <button
                        id="btn-details-stat-add-option"
                        type="button"
                        class="px-2.5 py-1 rounded bg-amber-600/80 hover:bg-amber-600 text-white text-xs font-medium cursor-pointer shrink-0"
                        @click="addStatOption"
                    >
                        {{ t('details.stat_add_option') }}
                    </button>
                </div>
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.trait_value_per_character_hint',
                            'Konkretna wartość jest przypisywana indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>
        </div>

        <!-- Parameter Schema Config -->
        <div
            v-else-if="item.type === 'parameter'"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-3"
        >
            <div class="space-y-1.5">
                <label class="block text-[11px] font-medium text-zinc-400">
                    {{ t('details.parameter_mode') }}
                </label>
                <div class="grid grid-cols-1 gap-1.5 bg-[#121215] p-1 rounded border border-[#27272a]">
                    <button
                        id="btn-param-mode-direct"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            paramMode === 'direct'
                                ? 'bg-blue-950/80 text-blue-200 border border-blue-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setParamMode('direct')"
                    >
                        {{
                            tOrFallback(
                                'details.param_mode_direct_schema',
                                'Stała / indywidualna wartość'
                            )
                        }}
                    </button>
                    <button
                        id="btn-param-mode-formula"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            paramMode === 'formula'
                                ? 'bg-blue-950/80 text-blue-200 border border-blue-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setParamMode('formula')"
                    >
                        {{
                            tOrFallback(
                                'details.param_mode_formula_schema',
                                'Zależna od cechy / wzór'
                            )
                        }}
                    </button>
                </div>
            </div>

            <!-- Direct mode hint -->
            <div v-if="paramMode === 'direct'" class="p-2 rounded bg-[#141517] border border-[#27272a]">
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.param_direct_per_character_hint',
                            'Wartość parametru wpisywana indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>

            <!-- Formula mode -->
            <div v-else class="space-y-2">
                <label class="block text-[11px] text-zinc-400">
                    {{ t('details.parameter_formula') }}
                </label>
                <input
                    id="details-param-formula-input"
                    type="text"
                    :value="paramFormula"
                    :placeholder="t('npc.vital_formula_placeholder')"
                    class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
                    @input="updateParamFormula"
                />

                <!-- Stat insertion chips -->
                <div v-if="projectStats.length > 0" class="space-y-1">
                    <div class="text-[10px] text-zinc-500">{{ t('left_panel.stats_section') }}:</div>
                    <div class="flex flex-wrap gap-1">
                        <button
                            v-for="st in projectStats"
                            :key="st.getId()"
                            type="button"
                            class="px-2 py-0.5 rounded bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/35 text-blue-200 text-[10px] cursor-pointer transition-colors"
                            @click="insertStatIntoFormula(st.getName())"
                        >
                            + {{ st.getName() }}
                        </button>
                    </div>
                </div>

                <!-- Live syntax validation preview -->
                <div v-if="paramFormula.trim()" class="text-[11px]">
                    <div
                        v-if="formulaPreview.result !== null"
                        class="px-2 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-mono"
                    >
                        {{ t('details.calculated_preview') }} (test): = {{ formulaPreview.result }}
                    </div>
                    <div
                        v-else-if="formulaPreview.error"
                        class="px-2 py-1 rounded bg-rose-950/60 border border-rose-500/40 text-rose-300"
                    >
                        {{ formulaPreview.error }}
                    </div>
                </div>

                <p class="text-[10px] text-zinc-500 leading-relaxed">
                    {{ t('npc.vital_formula_hint') }}
                </p>
            </div>

            <!-- Parameter Min / Max bounds (always shown) -->
            <div class="grid grid-cols-2 gap-2 pt-1 border-t border-[#27272a]">
                <div class="space-y-1">
                    <label class="block text-[10px] text-zinc-400">{{ t('details.param_min') }}</label>
                    <input
                        id="details-param-min-input"
                        type="number"
                        :value="paramMin"
                        class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
                        @input="updateParamMin"
                    />
                </div>
                <div class="space-y-1">
                    <label class="block text-[10px] text-zinc-400">{{ t('details.param_max') }}</label>
                    <input
                        id="details-param-max-input"
                        type="number"
                        :value="paramMax"
                        class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
                        @input="updateParamMax"
                    />
                </div>
            </div>
        </div>

        <!-- Skill Schema Config -->
        <div
            v-else-if="item.type === 'skill'"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-3"
        >
            <div class="space-y-1.5">
                <label class="block text-[11px] font-medium text-zinc-400">
                    {{ t('details.skill_mode') }}
                </label>
                <div class="grid grid-cols-1 gap-1.5 bg-[#121215] p-1 rounded border border-[#27272a]">
                    <button
                        id="btn-skill-mode-direct"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            skillMode === 'direct'
                                ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setSkillMode('direct')"
                    >
                        {{
                            tOrFallback(
                                'details.skill_mode_direct_schema',
                                'Stała / indywidualna wartość'
                            )
                        }}
                    </button>
                    <button
                        id="btn-skill-mode-stat"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            skillMode === 'stat_mod'
                                ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setSkillMode('stat_mod')"
                    >
                        {{ t('details.mode_stat_mod') }}
                    </button>
                </div>
            </div>

            <!-- Direct mode hint -->
            <div v-if="skillMode === 'direct'" class="p-2 rounded bg-[#141517] border border-[#27272a]">
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.skill_direct_per_character_hint',
                            'Wartość umiejętności wpisywana indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>

            <!-- Stat-linked mode (base stat only, no rigid modifier) -->
            <div v-else class="space-y-2">
                <label class="block text-[11px] text-zinc-400">{{ t('details.skill_stat') }}</label>
                <select
                    id="details-skill-stat-select"
                    :value="skillStatName"
                    class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    @change="updateSkillStat"
                >
                    <option value="">{{ t('npc.select_stat_default') }}</option>
                    <option v-for="st in projectStats" :key="st.getId()" :value="st.getName()">
                        {{ st.getName() }}
                    </option>
                    <option
                        v-if="
                            skillStatName &&
                            !projectStats.some(
                                s => s.getName().toLowerCase() === skillStatName.toLowerCase()
                            )
                        "
                        :value="skillStatName"
                    >
                        {{ skillStatName }}
                    </option>
                </select>
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.skill_mod_per_character_hint',
                            'Modyfikator umiejętności wpisywany indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>

            <!-- Skill Min / Max bounds (always shown) -->
            <div class="grid grid-cols-2 gap-2 pt-1 border-t border-[#27272a]">
                <div class="space-y-1">
                    <label class="block text-[10px] text-zinc-400">{{ t('details.skill_min') }}</label>
                    <input
                        id="details-skill-min-input"
                        type="number"
                        :value="skillMin"
                        class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                        @input="updateSkillMin"
                    />
                </div>
                <div class="space-y-1">
                    <label class="block text-[10px] text-zinc-400">{{ t('details.skill_max') }}</label>
                    <input
                        id="details-skill-max-input"
                        type="number"
                        :value="skillMax"
                        class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                        @input="updateSkillMax"
                    />
                </div>
            </div>
        </div>

        <!-- Feature Schema Config -->
        <div
            v-else-if="item.type === 'feature'"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-3"
        >
            <div class="space-y-1.5">
                <label class="block text-[11px] font-medium text-zinc-400">
                    {{ t('details.feature_type') }}
                </label>
                <div class="grid grid-cols-1 gap-1.5 bg-[#121215] p-1 rounded border border-[#27272a]">
                    <button
                        id="btn-feature-kind-flag"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            featureKind === 'flag'
                                ? 'bg-purple-950/80 text-purple-200 border border-purple-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setFeatureKind('flag')"
                    >
                        {{ t('details.feature_type_flag') }}
                    </button>
                    <button
                        id="btn-feature-kind-value"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            featureKind === 'value'
                                ? 'bg-purple-950/80 text-purple-200 border border-purple-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setFeatureKind('value')"
                    >
                        {{ t('details.feature_type_value') }}
                    </button>
                    <button
                        id="btn-feature-kind-list"
                        type="button"
                        class="py-1.5 px-2 rounded text-xs font-medium cursor-pointer transition-colors text-left"
                        :class="
                            featureKind === 'list'
                                ? 'bg-purple-950/80 text-purple-200 border border-purple-500/50'
                                : 'text-zinc-400 hover:text-white border border-transparent'
                        "
                        @click="setFeatureKind('list')"
                    >
                        {{ t('details.feature_type_list') }}
                    </button>
                </div>
            </div>

            <!-- Flag hint -->
            <div
                v-if="featureKind === 'flag'"
                id="feature-flag-block"
                class="p-2 rounded bg-[#141517] border border-[#27272a]"
            >
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{ t('details.feature_flag_hint') }}
                </p>
            </div>

            <!-- Value hint (no rigid default value) -->
            <div
                v-else-if="featureKind === 'value'"
                id="feature-value-block"
                class="p-2 rounded bg-[#141517] border border-[#27272a]"
            >
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.feature_value_per_character_hint',
                            'Wartość przymiotu wpisywana indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>

            <!-- Options list -->
            <div v-else id="feature-list-block" class="space-y-2">
                <label class="block text-[11px] text-zinc-400">{{ t('details.feature_options') }}</label>
                <div id="feature-options-list" class="flex flex-wrap gap-1.5 min-h-[24px]">
                    <span
                        v-for="opt in featureOptions"
                        :key="opt"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/40 text-purple-200 text-[11px]"
                    >
                        <span>{{ opt }}</span>
                        <button
                            type="button"
                            class="btn-remove-feature-option text-purple-300/70 hover:text-rose-400 cursor-pointer leading-none"
                            @click="removeFeatureOption(opt)"
                        >
                            &times;
                        </button>
                    </span>
                    <span v-if="featureOptions.length === 0" class="text-[11px] text-zinc-500 italic">
                        {{ t('details.feature_no_options') }}
                    </span>
                </div>
                <div class="flex gap-1.5">
                    <input
                        id="details-feature-new-option-input"
                        v-model="newFeatureOption"
                        type="text"
                        :placeholder="t('details.feature_option_placeholder')"
                        class="flex-1 min-w-0 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                        @keydown.enter.prevent="addFeatureOption"
                    />
                    <button
                        id="btn-details-feature-add-option"
                        type="button"
                        class="px-2.5 py-1 rounded bg-purple-600/80 hover:bg-purple-600 text-white text-xs font-medium cursor-pointer shrink-0"
                        @click="addFeatureOption"
                    >
                        {{ t('details.feature_add_option') }}
                    </button>
                </div>
                <p class="text-[11px] text-zinc-400 italic leading-relaxed">
                    {{
                        tOrFallback(
                            'details.trait_value_per_character_hint',
                            'Konkretna wartość jest przypisywana indywidualnie na karcie każdego bohatera lub NPC.'
                        )
                    }}
                </p>
            </div>
        </div>

        <!-- Description -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <label class="block text-[11px] text-zinc-400">{{ t('details.summary') }}</label>
            <textarea
                rows="3"
                :value="descriptionSummary"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                @input="updateSummary"
            ></textarea>
        </div>
    </div>
</template>
