<script setup lang="ts">
import { computed, ref } from 'vue'

import { Feature, type FeatureKind } from '../../../../Model/Feature'
import { Parameter, type ParameterMode } from '../../../../Model/Parameter'
import { Skill, type SkillMode } from '../../../../Model/Skill'
import { Stat } from '../../../../Model/Stat'
import { evaluateParameterFormulaDetailed } from '../../../../Services/character/FormulaEvaluatorService'
import { useI18nViewModel, useProjectViewModel } from '../../../../ViewModel'
import TraitPickerDropdown, { type ITraitPickerOption } from './TraitPickerDropdown.vue'

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()

export interface ITraitDraft {
    stats: Stat[]
    parameters: Parameter[]
    skills: Skill[]
    features: Feature[]
}

const props = defineProps<{
    draft: ITraitDraft
}>()

const emit = defineEmits<{
    changed: []
}>()

// Local revision counter so class-instance mutations immediately refresh formula previews & dropdowns
const rev = ref<number>(0)
function bump(): void {
    rev.value += 1
    emit('changed')
}

// Add-form state
const newStatName = ref<string>('')
const newStatVal = ref<string>('10')

const newParamName = ref<string>('')
const newParamMode = ref<ParameterMode>('direct')
const newParamVal = ref<string>('100')
const newParamFormula = ref<string>('')

const newSkillName = ref<string>('')
const newSkillMode = ref<SkillMode>('direct')
const newSkillVal = ref<string>('+1')
const newSkillStatName = ref<string>('')
const newSkillMod = ref<string>('+1')

const newFeatureName = ref<string>('')
const newFeatureKind = ref<FeatureKind>('flag')
const newFeatureVal = ref<string>('')
const newFeatureOptionsRaw = ref<string>('')

// Project-level suggestions (excluding already added by case-insensitive name)
const suggestedStats = computed<Stat[]>(() => {
    void rev.value
    const existing = new Set(props.draft.stats.map(s => s.getName().trim().toLowerCase()))
    return projectVm.stats.value.filter(s => !existing.has(s.getName().trim().toLowerCase()))
})

const suggestedParameters = computed<Parameter[]>(() => {
    void rev.value
    const existing = new Set(props.draft.parameters.map(p => p.getName().trim().toLowerCase()))
    return projectVm.parameters.value.filter(p => !existing.has(p.getName().trim().toLowerCase()))
})

const suggestedSkills = computed<Skill[]>(() => {
    void rev.value
    const existing = new Set(props.draft.skills.map(sk => sk.getName().trim().toLowerCase()))
    return projectVm.skills.value.filter(sk => !existing.has(sk.getName().trim().toLowerCase()))
})

const suggestedFeatures = computed<Feature[]>(() => {
    void rev.value
    const existing = new Set(props.draft.features.map(ft => ft.getName().trim().toLowerCase()))
    return projectVm.features.value.filter(ft => !existing.has(ft.getName().trim().toLowerCase()))
})

const statPickerOptions = computed<ITraitPickerOption[]>(() =>
    suggestedStats.value.map(s => ({
        id: s.getId(),
        name: s.getName(),
        badge:
            s.getStatKind() === 'list'
                ? t('details.feature_type_list')
                : getStatRangeHint(s) || undefined,
    }))
)

const parameterPickerOptions = computed<ITraitPickerOption[]>(() =>
    suggestedParameters.value.map(p => ({
        id: p.getId(),
        name: p.getName(),
        badge:
            p.getMode() === 'formula' ? t('details.mode_formula') : t('details.mode_direct'),
    }))
)

const skillPickerOptions = computed<ITraitPickerOption[]>(() =>
    suggestedSkills.value.map(sk => ({
        id: sk.getId(),
        name: sk.getName(),
        badge:
            sk.getMode() === 'stat_mod'
                ? sk.getStatName() || t('details.mode_stat_mod')
                : t('details.mode_direct'),
    }))
)

const featurePickerOptions = computed<ITraitPickerOption[]>(() =>
    suggestedFeatures.value.map(ft => ({
        id: ft.getId(),
        name: ft.getName(),
        badge:
            ft.getFeatureKind() === 'list'
                ? t('details.feature_type_list')
                : ft.getFeatureKind() === 'value'
                  ? t('details.feature_type_value')
                  : t('details.feature_type_flag'),
    }))
)

function selectStatById(id: string): void {
    const def = suggestedStats.value.find(s => s.getId() === id)
    if (def) addStatFromProject(def)
}

function selectParameterById(id: string): void {
    const def = suggestedParameters.value.find(p => p.getId() === id)
    if (def) addParameterFromProject(def)
}

function selectSkillById(id: string): void {
    const def = suggestedSkills.value.find(sk => sk.getId() === id)
    if (def) addSkillFromProject(def)
}

function selectFeatureById(id: string): void {
    const def = suggestedFeatures.value.find(ft => ft.getId() === id)
    if (def) addFeatureFromProject(def)
}

const availableCharacterStatNames = computed<string[]>(() => {
    void rev.value
    const names = new Set<string>()
    props.draft.stats.forEach(s => {
        const n = s.getName().trim()
        if (n) names.add(n)
    })
    projectVm.stats.value.forEach(s => {
        const n = s.getName().trim()
        if (n) names.add(n)
    })
    return Array.from(names)
})

function findGlobalStatDef(stat: Stat): Stat | undefined {
    const key = stat.getName().trim().toLowerCase()
    return projectVm.stats.value.find(
        g => g.getId() === stat.getId() || g.getName().trim().toLowerCase() === key
    )
}

function getEffectiveStatKind(stat: Stat): 'numeric' | 'list' {
    void rev.value
    const def = findGlobalStatDef(stat)
    if (def && def.getStatKind() === 'list') return 'list'
    return stat.getStatKind()
}

function getEffectiveStatOptions(stat: Stat): string[] {
    void rev.value
    const localOpts = stat.getOptions()
    if (localOpts.length > 0) return localOpts
    return findGlobalStatDef(stat)?.getOptions() || []
}

function isStatValueInvalid(stat: Stat): boolean {
    void rev.value
    const kind = getEffectiveStatKind(stat)
    if (kind === 'list') return false
    const val = stat.getValue()
    if (val === '' || val === null || val === undefined) return false
    const num = Number(val)
    if (Number.isNaN(num)) return false
    const def = findGlobalStatDef(stat)
    const min = stat.getMin() ?? def?.getMin() ?? null
    const max = stat.getMax() ?? def?.getMax() ?? null
    if (min !== null && num < min) return true
    if (max !== null && num > max) return true
    return false
}

function getStatRangeHint(stat: Stat): string {
    const def = findGlobalStatDef(stat)
    const min = stat.getMin() ?? def?.getMin() ?? null
    const max = stat.getMax() ?? def?.getMax() ?? null
    if (min !== null && max !== null) return `${min}..${max}`
    if (min !== null) return `≥${min}`
    if (max !== null) return `≤${max}`
    return ''
}

function findGlobalFeatureDef(ft: Feature): Feature | undefined {
    const key = ft.getName().trim().toLowerCase()
    return projectVm.features.value.find(
        g => g.getId() === ft.getId() || g.getName().trim().toLowerCase() === key
    )
}

function getEffectiveFeatureKind(ft: Feature): FeatureKind {
    void rev.value
    const def = findGlobalFeatureDef(ft)
    if (def) return def.getFeatureKind()
    return ft.getFeatureKind()
}

function getEffectiveFeatureOptions(ft: Feature): string[] {
    void rev.value
    const localOpts = ft.getOptions()
    if (localOpts.length > 0) return localOpts
    return findGlobalFeatureDef(ft)?.getOptions() || []
}

function evaluateParamPreview(param: Parameter): { result: number | null; error?: string } {
    void rev.value
    const formula = param.getFormula().trim()
    if (!formula) return { result: null }
    const evaluated = evaluateParameterFormulaDetailed(formula, props.draft.stats)
    param.setCalculatedValue(evaluated.result)
    return evaluated
}

// --- Add from project definition chips ---
function addStatFromProject(def: Stat): void {
    const cloned = Stat.fromJSON(def.toJSON())
    cloned.setId(`st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    if (cloned.getStatKind() === 'list') {
        const opts = cloned.getOptions()
        cloned.setValue(opts[0] || '')
    } else if (cloned.getValue() === '' || cloned.getValue() === null || cloned.getValue() === undefined) {
        const min = cloned.getMin()
        cloned.setValue(min !== null ? min : 10)
    }
    props.draft.stats.push(cloned)
    bump()
}

function addParameterFromProject(def: Parameter): void {
    const cloned = Parameter.fromJSON(def.toJSON())
    cloned.setId(`pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    if (cloned.getMode() === 'direct' && (cloned.getValue() === '' || cloned.getValue() === undefined)) {
        cloned.setValue(cloned.getMin() ?? 100)
    }
    props.draft.parameters.push(cloned)
    bump()
}

function addSkillFromProject(def: Skill): void {
    const cloned = Skill.fromJSON(def.toJSON())
    cloned.setId(`sk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    if (cloned.getMode() === 'stat_mod' && !cloned.getStatName() && props.draft.stats.length > 0) {
        cloned.setStatName(props.draft.stats[0].getName())
    }
    props.draft.skills.push(cloned)
    bump()
}

function addFeatureFromProject(def: Feature): void {
    const cloned = Feature.fromJSON(def.toJSON())
    cloned.setId(`ft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    if (cloned.getFeatureKind() === 'list' && !cloned.getValue()) {
        const opts = cloned.getOptions()
        if (opts.length > 0) cloned.setValue(opts[0])
    } else if (cloned.getFeatureKind() === 'flag') {
        cloned.setValue('')
    }
    props.draft.features.push(cloned)
    bump()
}

// --- Custom add handlers ---
function addStat(): void {
    const name = newStatName.value.trim()
    if (!name) return
    const existingDef = projectVm.stats.value.find(
        g => g.getName().trim().toLowerCase() === name.toLowerCase()
    )
    const s = existingDef
        ? Stat.fromJSON(existingDef.toJSON())
        : new Stat(`st_${Date.now()}`, name)
    s.setId(`st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    s.setName(name)
    const rawVal = String(newStatVal.value).trim()
    s.setValue(rawVal !== '' && !Number.isNaN(Number(rawVal)) ? Number(rawVal) : rawVal)
    props.draft.stats.push(s)
    newStatName.value = ''
    newStatVal.value = '10'
    bump()
}

function removeStat(id: string): void {
    const idx = props.draft.stats.findIndex(x => x.getId() === id)
    if (idx >= 0) {
        props.draft.stats.splice(idx, 1)
        bump()
    }
}

function addParameter(): void {
    const name = newParamName.value.trim()
    if (!name) return
    const p = new Parameter(`pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name)
    p.setMode(newParamMode.value)
    if (newParamMode.value === 'formula') {
        p.setFormula(newParamFormula.value.trim())
        p.setValue('')
    } else {
        const raw = newParamVal.value.trim()
        p.setValue(raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw)
        p.setFormula('')
    }
    props.draft.parameters.push(p)
    newParamName.value = ''
    newParamVal.value = '100'
    newParamFormula.value = ''
    bump()
}

function removeParameter(id: string): void {
    const idx = props.draft.parameters.findIndex(x => x.getId() === id)
    if (idx >= 0) {
        props.draft.parameters.splice(idx, 1)
        bump()
    }
}

function addSkill(): void {
    const name = newSkillName.value.trim()
    if (!name) return
    const sk = new Skill(`sk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name)
    sk.setMode(newSkillMode.value)
    if (newSkillMode.value === 'stat_mod') {
        sk.setStatName(newSkillStatName.value || availableCharacterStatNames.value[0] || '')
        sk.setModifier(newSkillMod.value.trim() || '+0')
        sk.setValue('')
    } else {
        sk.setValue(newSkillVal.value.trim() || '+1')
        sk.setStatName('')
        sk.setModifier('')
    }
    props.draft.skills.push(sk)
    newSkillName.value = ''
    newSkillVal.value = '+1'
    newSkillMod.value = '+1'
    bump()
}

function removeSkill(id: string): void {
    const idx = props.draft.skills.findIndex(x => x.getId() === id)
    if (idx >= 0) {
        props.draft.skills.splice(idx, 1)
        bump()
    }
}

function addFeature(): void {
    const name = newFeatureName.value.trim()
    if (!name) return
    const opts =
        newFeatureKind.value === 'list'
            ? newFeatureOptionsRaw.value
                  .split(',')
                  .map(o => o.trim())
                  .filter(Boolean)
            : []
    const val =
        newFeatureKind.value === 'flag'
            ? ''
            : newFeatureKind.value === 'list'
              ? newFeatureVal.value.trim() || opts[0] || ''
              : newFeatureVal.value.trim()
    const ft = new Feature(
        `ft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name
    )
    ft.setFeatureKind(newFeatureKind.value)
    ft.setValue(val)
    ft.setOptions(opts)
    props.draft.features.push(ft)
    newFeatureName.value = ''
    newFeatureVal.value = ''
    newFeatureOptionsRaw.value = ''
    bump()
}

function removeFeature(id: string): void {
    const idx = props.draft.features.findIndex(x => x.getId() === id)
    if (idx >= 0) {
        props.draft.features.splice(idx, 1)
        bump()
    }
}
</script>

<template>
    <div class="space-y-4 text-xs">
        <!-- STATS SECTION (2-column compact grid + project suggestion chips) -->
        <div class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-amber-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <app-icon name="stat" class="w-3.5 h-3.5"></app-icon>
                    <span>{{ t('hero.stats_title') }} ({{ draft.stats.length }})</span>
                </span>
                <TraitPickerDropdown
                    picker-id="stat-list-picker"
                    :items="statPickerOptions"
                    accent-class="text-amber-200 border-amber-700/50 hover:border-amber-400"
                    @select="selectStatById"
                />
            </div>

            <!-- Project Stat Suggestions -->
            <div v-if="suggestedStats.length > 0" class="flex flex-wrap items-center gap-1 pb-1">
                <span class="text-[10px] text-zinc-500 mr-1">{{ t('left_panel.traits') }}:</span>
                <button
                    v-for="sDef in suggestedStats"
                    :key="sDef.getId()"
                    type="button"
                    :data-preset-name="sDef.getName()"
                    class="npc-stat-preset-chip px-2 py-0.5 rounded-full bg-amber-950/50 hover:bg-amber-900/70 border border-amber-700/50 text-amber-200 text-[10px] cursor-pointer transition-colors"
                    @click="addStatFromProject(sDef)"
                >
                    + {{ sDef.getName() }}
                </button>
            </div>

            <p v-if="draft.stats.length === 0" class="italic text-zinc-500 text-[11px]">
                {{ t('hero.empty_stats') }}
            </p>

            <!-- Compact 2-column grid so Name & Value sit right next to each other -->
            <div id="npc-stats-list" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div
                    v-for="s in draft.stats"
                    :key="s.getId()"
                    :data-stat-name="s.getName()"
                    class="flex items-center gap-1.5 px-2 py-1.5 rounded-md bg-[#1b1c20] border transition-colors"
                    :class="
                        isStatValueInvalid(s)
                            ? 'border-rose-500/80 bg-rose-950/20'
                            : 'border-[#2e3037]'
                    "
                >
                    <span class="sr-only">{{ s.getName() }}</span>
                    <input
                        data-stat-field="name"
                        type="text"
                        :value="s.getName()"
                        class="flex-1 min-w-0 bg-transparent text-zinc-100 font-medium focus:outline-none focus:bg-[#141517] rounded px-1 py-0.5 text-xs"
                        @input="
                            s.setName(($event.target as HTMLInputElement).value);
                            bump()
                        "
                    />
                    <span
                        v-if="getStatRangeHint(s)"
                        class="text-[9px] font-mono text-zinc-500 shrink-0"
                    >
                        ({{ getStatRangeHint(s) }})
                    </span>
                    <select
                        v-if="getEffectiveStatKind(s) === 'list'"
                        data-stat-field="value"
                        :value="String(s.getValue())"
                        class="w-28 bg-[#141517] border border-[#3f3f46] rounded px-1.5 py-0.5 text-white text-xs shrink-0"
                        @change="
                            s.setValue(($event.target as HTMLSelectElement).value);
                            bump()
                        "
                    >
                        <option
                            v-for="opt in getEffectiveStatOptions(s)"
                            :key="opt"
                            :value="opt"
                        >
                            {{ opt }}
                        </option>
                    </select>
                    <input
                        v-else
                        data-stat-field="value"
                        type="text"
                        :value="s.getValue()"
                        class="w-20 bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 text-center font-mono text-white text-xs shrink-0"
                        @input="
                            const v = ($event.target as HTMLInputElement).value;
                            s.setValue(v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v);
                            bump()
                        "
                    />
                    <button
                        type="button"
                        class="text-zinc-500 hover:text-rose-400 cursor-pointer px-1 shrink-0"
                        :title="t('buttons.delete')"
                        @click="removeStat(s.getId())"
                    >
                        &times;
                    </button>
                </div>
            </div>

            <!-- Add custom stat -->
            <div class="flex items-center gap-1.5 pt-1.5 border-t border-[#26272e]">
                <input
                    id="npc-new-stat-name"
                    v-model="newStatName"
                    type="text"
                    :placeholder="t('left_panel.trait_name_placeholder')"
                    class="flex-1 min-w-0 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @keyup.enter="addStat"
                />
                <input
                    id="npc-new-stat-value"
                    v-model="newStatVal"
                    type="text"
                    placeholder="10"
                    class="w-20 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-center font-mono text-white"
                    @keyup.enter="addStat"
                />
                <button
                    id="btn-confirm-npc-stat"
                    type="button"
                    class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer shrink-0"
                    @click="addStat"
                >
                    + {{ t('buttons.add') }}
                </button>
            </div>
        </div>

        <!-- PARAMETERS SECTION (Project chips + full inline editing + live formula preview) -->
        <div class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-rose-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <app-icon name="heart" class="w-3.5 h-3.5"></app-icon>
                    <span>{{ t('hero.vitals_title') }} ({{ draft.parameters.length }})</span>
                </span>
                <TraitPickerDropdown
                    picker-id="parameter-list-picker"
                    :items="parameterPickerOptions"
                    accent-class="text-rose-200 border-rose-700/50 hover:border-rose-400"
                    @select="selectParameterById"
                />
            </div>

            <!-- Project Parameter Suggestions -->
            <div v-if="suggestedParameters.length > 0" class="flex flex-wrap items-center gap-1 pb-1">
                <span class="text-[10px] text-zinc-500 mr-1">{{ t('left_panel.type_parameter') }}:</span>
                <button
                    v-for="pDef in suggestedParameters"
                    :key="pDef.getId()"
                    type="button"
                    :data-preset-name="pDef.getName()"
                    class="npc-vital-preset-chip px-2 py-0.5 rounded-full bg-rose-950/50 hover:bg-rose-900/70 border border-rose-700/50 text-rose-200 text-[10px] cursor-pointer transition-colors"
                    @click="addParameterFromProject(pDef)"
                >
                    + {{ pDef.getName() }}
                </button>
            </div>

            <p v-if="draft.parameters.length === 0" class="italic text-zinc-500 text-[11px]">
                {{ t('hero.empty_vitals') }}
            </p>

            <div class="space-y-1.5">
                <div
                    v-for="p in draft.parameters"
                    :key="p.getId()"
                    class="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1b1c20] border border-[#2e3037]"
                >
                    <input
                        type="text"
                        :value="p.getName()"
                        class="w-36 sm:w-44 bg-transparent text-zinc-100 font-medium focus:outline-none focus:bg-[#141517] rounded px-1 py-0.5 text-xs"
                        @input="
                            p.setName(($event.target as HTMLInputElement).value);
                            bump()
                        "
                    />
                    <select
                        :value="p.getMode()"
                        class="bg-[#141517] border border-[#3f3f46] rounded px-1.5 py-0.5 text-[11px] text-zinc-200"
                        @change="
                            p.setMode(($event.target as HTMLSelectElement).value as ParameterMode);
                            bump()
                        "
                    >
                        <option value="direct">{{ t('details.mode_direct') }}</option>
                        <option value="formula">{{ t('details.mode_formula') }}</option>
                    </select>

                    <template v-if="p.getMode() === 'formula'">
                        <input
                            type="text"
                            :value="p.getFormula()"
                            :placeholder="t('details.parameter_formula')"
                            class="flex-1 min-w-[120px] bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 font-mono text-white text-xs"
                            @input="
                                p.setFormula(($event.target as HTMLInputElement).value);
                                bump()
                            "
                        />
                        <span
                            v-if="evaluateParamPreview(p).result !== null"
                            class="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 font-mono font-semibold text-[11px] shrink-0"
                        >
                            = {{ evaluateParamPreview(p).result }}
                        </span>
                        <span
                            v-else-if="evaluateParamPreview(p).error"
                            class="px-2 py-0.5 rounded bg-rose-950/70 border border-rose-700/50 text-rose-300 text-[10px] shrink-0"
                            :title="evaluateParamPreview(p).error"
                        >
                            ! {{ evaluateParamPreview(p).error }}
                        </span>
                    </template>
                    <template v-else>
                        <input
                            type="text"
                            :value="p.getValue()"
                            class="w-28 bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 font-mono text-white text-xs"
                            @input="
                                const v = ($event.target as HTMLInputElement).value;
                                p.setValue(v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v);
                                bump()
                            "
                        />
                    </template>

                    <button
                        type="button"
                        class="ml-auto text-zinc-500 hover:text-rose-400 cursor-pointer px-1 shrink-0"
                        :title="t('buttons.delete')"
                        @click="removeParameter(p.getId())"
                    >
                        &times;
                    </button>
                </div>
            </div>

            <!-- Add custom parameter -->
            <div class="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#26272e]">
                <input
                    v-model="newParamName"
                    type="text"
                    :placeholder="t('npc.vital_name_placeholder')"
                    class="flex-1 min-w-[120px] bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @keyup.enter="addParameter"
                />
                <select
                    v-model="newParamMode"
                    class="bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-zinc-200"
                >
                    <option value="direct">{{ t('details.mode_direct') }}</option>
                    <option value="formula">{{ t('details.mode_formula') }}</option>
                </select>
                <input
                    v-if="newParamMode === 'formula'"
                    v-model="newParamFormula"
                    type="text"
                    :placeholder="t('details.parameter_formula')"
                    class="w-40 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 font-mono text-white"
                    @keyup.enter="addParameter"
                />
                <input
                    v-else
                    v-model="newParamVal"
                    type="text"
                    :placeholder="t('left_panel.trait_value_placeholder')"
                    class="w-24 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 font-mono text-white"
                    @keyup.enter="addParameter"
                />
                <button
                    type="button"
                    class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer shrink-0"
                    @click="addParameter"
                >
                    + {{ t('buttons.add') }}
                </button>
            </div>
        </div>

        <!-- SKILLS SECTION (Project chips + stat linking + direct/stat_mod inline edit) -->
        <div class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-blue-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <app-icon name="skill" class="w-3.5 h-3.5"></app-icon>
                    <span>{{ t('hero.skills_title') }} ({{ draft.skills.length }})</span>
                </span>
                <TraitPickerDropdown
                    picker-id="skill-list-picker"
                    :items="skillPickerOptions"
                    accent-class="text-blue-200 border-blue-700/50 hover:border-blue-400"
                    @select="selectSkillById"
                />
            </div>

            <!-- Project Skill Suggestions -->
            <div v-if="suggestedSkills.length > 0" class="flex flex-wrap items-center gap-1 pb-1">
                <span class="text-[10px] text-zinc-500 mr-1">{{ t('left_panel.type_skill') }}:</span>
                <button
                    v-for="skDef in suggestedSkills"
                    :key="skDef.getId()"
                    type="button"
                    :data-preset-name="skDef.getName()"
                    class="npc-skill-preset-chip px-2 py-0.5 rounded-full bg-blue-950/50 hover:bg-blue-900/70 border border-blue-700/50 text-blue-200 text-[10px] cursor-pointer transition-colors"
                    @click="addSkillFromProject(skDef)"
                >
                    + {{ skDef.getName() }}
                </button>
            </div>

            <p v-if="draft.skills.length === 0" class="italic text-zinc-500 text-[11px]">
                {{ t('hero.empty_skills') }}
            </p>

            <div class="space-y-1.5">
                <div
                    v-for="sk in draft.skills"
                    :key="sk.getId()"
                    class="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1b1c20] border border-[#2e3037]"
                >
                    <input
                        type="text"
                        :value="sk.getName()"
                        class="w-36 sm:w-44 bg-transparent text-zinc-100 font-medium focus:outline-none focus:bg-[#141517] rounded px-1 py-0.5 text-xs"
                        @input="
                            sk.setName(($event.target as HTMLInputElement).value);
                            bump()
                        "
                    />
                    <select
                        :value="sk.getMode()"
                        class="bg-[#141517] border border-[#3f3f46] rounded px-1.5 py-0.5 text-[11px] text-zinc-200"
                        @change="
                            sk.setMode(($event.target as HTMLSelectElement).value as SkillMode);
                            bump()
                        "
                    >
                        <option value="direct">{{ t('details.mode_direct') }}</option>
                        <option value="stat_mod">{{ t('details.mode_stat_mod') }}</option>
                    </select>

                    <template v-if="sk.getMode() === 'stat_mod'">
                        <select
                            :value="sk.getStatName()"
                            class="bg-[#141517] border border-[#3f3f46] rounded px-1.5 py-0.5 text-xs text-blue-200"
                            @change="
                                sk.setStatName(($event.target as HTMLSelectElement).value);
                                bump()
                            "
                        >
                            <option value="">{{ t('hero.no_stat_selected') }}</option>
                            <option
                                v-if="
                                    sk.getStatName() &&
                                    !availableCharacterStatNames.includes(sk.getStatName())
                                "
                                :value="sk.getStatName()"
                            >
                                {{ sk.getStatName() }}
                            </option>
                            <option
                                v-for="statName in availableCharacterStatNames"
                                :key="statName"
                                :value="statName"
                            >
                                {{ statName }}
                            </option>
                        </select>
                        <span class="text-zinc-500 font-mono text-xs">+</span>
                        <input
                            type="text"
                            :value="sk.getModifier()"
                            placeholder="+2"
                            class="w-20 bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 font-mono text-white text-xs"
                            @input="
                                sk.setModifier(($event.target as HTMLInputElement).value);
                                bump()
                            "
                        />
                    </template>
                    <template v-else>
                        <input
                            type="text"
                            :value="sk.getValue()"
                            placeholder="+1 / 1k6"
                            class="w-28 bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 font-mono text-white text-xs"
                            @input="
                                sk.setValue(($event.target as HTMLInputElement).value);
                                bump()
                            "
                        />
                    </template>

                    <button
                        type="button"
                        class="ml-auto text-zinc-500 hover:text-rose-400 cursor-pointer px-1 shrink-0"
                        :title="t('buttons.delete')"
                        @click="removeSkill(sk.getId())"
                    >
                        &times;
                    </button>
                </div>
            </div>

            <!-- Add custom skill -->
            <div class="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#26272e]">
                <input
                    v-model="newSkillName"
                    type="text"
                    :placeholder="t('details.type_skill')"
                    class="flex-1 min-w-[120px] bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @keyup.enter="addSkill"
                />
                <select
                    v-model="newSkillMode"
                    class="bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-zinc-200"
                >
                    <option value="direct">{{ t('details.mode_direct') }}</option>
                    <option value="stat_mod">{{ t('details.mode_stat_mod') }}</option>
                </select>
                <template v-if="newSkillMode === 'stat_mod'">
                    <select
                        v-model="newSkillStatName"
                        class="bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-blue-200"
                    >
                        <option value="">{{ t('hero.no_stat_selected') }}</option>
                        <option
                            v-for="statName in availableCharacterStatNames"
                            :key="statName"
                            :value="statName"
                        >
                            {{ statName }}
                        </option>
                    </select>
                    <input
                        v-model="newSkillMod"
                        type="text"
                        placeholder="+2"
                        class="w-16 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 font-mono text-white"
                        @keyup.enter="addSkill"
                    />
                </template>
                <input
                    v-else
                    v-model="newSkillVal"
                    type="text"
                    placeholder="+1"
                    class="w-20 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 font-mono text-white"
                    @keyup.enter="addSkill"
                />
                <button
                    type="button"
                    class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer shrink-0"
                    @click="addSkill"
                >
                    + {{ t('buttons.add') }}
                </button>
            </div>
        </div>

        <!-- FEATURES SECTION (Project chips + flag/value/list rendering & editing) -->
        <div class="p-3 rounded-lg bg-[#141517] border border-[#2e3037] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-purple-300 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <app-icon name="feature" class="w-3.5 h-3.5"></app-icon>
                    <span>{{ t('details.features') }} ({{ draft.features.length }})</span>
                </span>
                <TraitPickerDropdown
                    picker-id="feature-list-picker"
                    :items="featurePickerOptions"
                    accent-class="text-purple-200 border-purple-700/50 hover:border-purple-400"
                    @select="selectFeatureById"
                />
            </div>

            <!-- Project Feature Suggestions -->
            <div v-if="suggestedFeatures.length > 0" class="flex flex-wrap items-center gap-1 pb-1">
                <span class="text-[10px] text-zinc-500 mr-1">{{ t('left_panel.type_feature') }}:</span>
                <button
                    v-for="fDef in suggestedFeatures"
                    :key="fDef.getId()"
                    type="button"
                    :data-preset-name="fDef.getName()"
                    class="npc-preset-chip px-2 py-0.5 rounded-full bg-purple-950/50 hover:bg-purple-900/70 border border-purple-700/50 text-purple-200 text-[10px] cursor-pointer transition-colors"
                    @click="addFeatureFromProject(fDef)"
                >
                    + {{ fDef.getName() }}
                </button>
            </div>

            <p v-if="draft.features.length === 0" class="italic text-zinc-500 text-[11px]">
                {{ t('hero.empty_attributes') }}
            </p>

            <div class="space-y-1.5">
                <div
                    v-for="ft in draft.features"
                    :key="ft.getId()"
                    :data-feature-name="ft.getName()"
                    class="npc-attribute-row flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#1b1c20] border border-[#2e3037]"
                >
                    <span class="sr-only">{{ ft.getName() }}</span>
                    <input
                        data-attr-field="name"
                        type="text"
                        :value="ft.getName()"
                        class="w-40 sm:w-48 bg-transparent text-zinc-100 font-medium focus:outline-none focus:bg-[#141517] rounded px-1 py-0.5 text-xs"
                        @input="
                            ft.setName(($event.target as HTMLInputElement).value);
                            bump()
                        "
                    />

                    <template v-if="getEffectiveFeatureKind(ft) === 'flag'">
                        <span
                            data-feature-kind="flag"
                            class="px-2 py-0.5 rounded bg-purple-950/70 border border-purple-700/50 text-purple-200 text-[10px]"
                        >
                            {{ t('details.feature_type_flag') }}
                        </span>
                    </template>
                    <template v-else-if="getEffectiveFeatureKind(ft) === 'list'">
                        <select
                            data-attr-field="value"
                            :value="ft.getValue()"
                            class="flex-1 min-w-[120px] bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 text-white text-xs"
                            @change="
                                ft.setValue(($event.target as HTMLSelectElement).value);
                                bump()
                            "
                        >
                            <option value="">—</option>
                            <option
                                v-for="opt in getEffectiveFeatureOptions(ft)"
                                :key="opt"
                                :value="opt"
                            >
                                {{ opt }}
                            </option>
                        </select>
                    </template>
                    <template v-else>
                        <input
                            data-attr-field="value"
                            type="text"
                            :value="ft.getValue()"
                            :placeholder="t('left_panel.trait_value_placeholder')"
                            class="flex-1 min-w-[120px] bg-[#141517] border border-[#3f3f46] rounded px-2 py-0.5 text-white text-xs"
                            @input="
                                ft.setValue(($event.target as HTMLInputElement).value);
                                bump()
                            "
                        />
                    </template>

                    <button
                        type="button"
                        class="ml-auto text-zinc-500 hover:text-rose-400 cursor-pointer px-1 shrink-0"
                        :title="t('buttons.delete')"
                        @click="removeFeature(ft.getId())"
                    >
                        &times;
                    </button>
                </div>
            </div>

            <!-- Add custom feature -->
            <div class="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#26272e]">
                <input
                    v-model="newFeatureName"
                    type="text"
                    :placeholder="t('details.add_feature_placeholder')"
                    class="flex-1 min-w-[120px] bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @keyup.enter="addFeature"
                />
                <select
                    v-model="newFeatureKind"
                    class="bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-zinc-200"
                >
                    <option value="flag">{{ t('details.feature_type_flag') }}</option>
                    <option value="value">{{ t('details.feature_type_value') }}</option>
                    <option value="list">{{ t('details.feature_type_list') }}</option>
                </select>
                <input
                    v-if="newFeatureKind === 'value'"
                    v-model="newFeatureVal"
                    type="text"
                    :placeholder="t('left_panel.trait_value_placeholder')"
                    class="w-32 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @keyup.enter="addFeature"
                />
                <input
                    v-if="newFeatureKind === 'list'"
                    v-model="newFeatureOptionsRaw"
                    type="text"
                    placeholder="Opcja 1, Opcja 2..."
                    class="w-40 bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @keyup.enter="addFeature"
                />
                <button
                    type="button"
                    class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer shrink-0"
                    @click="addFeature"
                >
                    + {{ t('buttons.add') }}
                </button>
            </div>
        </div>
    </div>
</template>
