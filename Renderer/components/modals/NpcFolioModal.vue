<script setup lang="ts">
import { computed, ref, shallowReactive, shallowRef, watch } from 'vue'

import { Feature } from '../../../Model/Feature'
import { NPC } from '../../../Model/NPC'
import { NPC_Template } from '../../../Model/NPC_Template'
import { Parameter } from '../../../Model/Parameter'
import { Skill } from '../../../Model/Skill'
import { Stat } from '../../../Model/Stat'
import type { Tag } from '../../../Model/Tag'
import { mergeTemplateIntoNpc } from '../../../Services/character/TemplateMergerService'
import { toast } from '../../../Utils/ui/toast'
import {
    markProjectDirty,
    useI18nViewModel,
    useModalCoordinator,
    useProjectViewModel,
} from '../../../ViewModel'
import FolioAvatarPicker from './character/FolioAvatarPicker.vue'
import FolioTagsSection from './character/FolioTagsSection.vue'
import FolioTraitsSection, { type ITraitDraft } from './character/FolioTraitsSection.vue'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()

const name = ref<string>('')
const summary = ref<string>('')
const avatarId = ref<string>('bandit')
const selectedTemplateId = ref<string>('')
const appliedTemplates = ref<Array<{ id: string; name: string }>>([])
const draftTags = shallowRef<Tag[]>([])
const draft = shallowReactive<ITraitDraft>({
    stats: [],
    parameters: [],
    skills: [],
    features: [],
})

const isTemplateMode = computed<boolean>(
    () => modalCoordinator.npcModalOptions.value.mode === 'template'
)

function cloneAndReconcileTraits(source: {
    getStats: () => Stat[]
    getParameters: () => Parameter[]
    getSkills: () => Skill[]
    getFeatures: () => Feature[]
}): void {
    draft.stats = source.getStats().map(s => {
        const cloned = Stat.fromJSON(s.toJSON())
        const def = projectVm.stats.value.find(
            g => g.getName().trim().toLowerCase() === cloned.getName().trim().toLowerCase()
        )
        if (def) {
            cloned.setStatKind(def.getStatKind())
            if (cloned.getMin() === null) cloned.setMin(def.getMin())
            if (cloned.getMax() === null) cloned.setMax(def.getMax())
            if (cloned.getOptions().length === 0 && def.getOptions().length > 0) {
                cloned.setOptions([...def.getOptions()])
            }
        }
        return cloned
    })
    draft.parameters = source.getParameters().map(p => Parameter.fromJSON(p.toJSON()))
    draft.skills = source.getSkills().map(sk => Skill.fromJSON(sk.toJSON()))
    draft.features = source.getFeatures().map(ft => {
        const cloned = Feature.fromJSON(ft.toJSON())
        const def = projectVm.features.value.find(
            g => g.getName().trim().toLowerCase() === cloned.getName().trim().toLowerCase()
        )
        if (def) {
            cloned.setFeatureKind(def.getFeatureKind())
            if (cloned.getOptions().length === 0 && def.getOptions().length > 0) {
                cloned.setOptions([...def.getOptions()])
            }
        }
        return cloned
    })
}

function registerNewGlobalTraits(): void {
    const proj = projectVm.project.value

    const existingStats = new Set(proj.getGlobalStats().map(s => s.getName().trim().toLowerCase()))
    for (const s of draft.stats) {
        const key = s.getName().trim().toLowerCase()
        if (key && !existingStats.has(key)) {
            const globalStat = Stat.fromJSON(s.toJSON())
            globalStat.setId(`st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
            globalStat.setValue('')
            proj.addGlobalStat(globalStat)
            existingStats.add(key)
        }
    }

    const existingParams = new Set(
        proj.getGlobalParameters().map(p => p.getName().trim().toLowerCase())
    )
    for (const p of draft.parameters) {
        const key = p.getName().trim().toLowerCase()
        if (key && !existingParams.has(key)) {
            const globalParam = Parameter.fromJSON(p.toJSON())
            globalParam.setId(`pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
            globalParam.setValue('')
            proj.addGlobalParameter(globalParam)
            existingParams.add(key)
        }
    }

    const existingSkills = new Set(
        proj.getGlobalSkills().map(sk => sk.getName().trim().toLowerCase())
    )
    for (const sk of draft.skills) {
        const key = sk.getName().trim().toLowerCase()
        if (key && !existingSkills.has(key)) {
            const globalSkill = Skill.fromJSON(sk.toJSON())
            globalSkill.setId(`sk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
            globalSkill.setValue('')
            globalSkill.setModifier('')
            proj.addGlobalSkill(globalSkill)
            existingSkills.add(key)
        }
    }

    const existingFeatures = new Set(
        proj.getGlobalFeatures().map(ft => ft.getName().trim().toLowerCase())
    )
    for (const ft of draft.features) {
        const key = ft.getName().trim().toLowerCase()
        if (key && !existingFeatures.has(key)) {
            const globalFeature = Feature.fromJSON(ft.toJSON())
            globalFeature.setId(`ft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
            globalFeature.setValue('')
            proj.addGlobalFeature(globalFeature)
            existingFeatures.add(key)
        }
    }
}

function applyTemplateInstance(tpl: NPC_Template): void {
    const tempNpc = new NPC('tmp', name.value)
    tempNpc.setStats(draft.stats.map(s => Stat.fromJSON(s.toJSON())))
    tempNpc.setParameters(draft.parameters.map(p => Parameter.fromJSON(p.toJSON())))
    tempNpc.setSkills(draft.skills.map(sk => Skill.fromJSON(sk.toJSON())))
    tempNpc.setFeatures(draft.features.map(ft => Feature.fromJSON(ft.toJSON())))
    tempNpc.setTags([...draftTags.value])
    mergeTemplateIntoNpc(tempNpc, tpl)
    draft.stats = tempNpc.getStats()
    draft.parameters = tempNpc.getParameters()
    draft.skills = tempNpc.getSkills()
    draft.features = tempNpc.getFeatures()
    draftTags.value = [...tempNpc.getTags()]
    if (!avatarId.value || avatarId.value === 'bandit') {
        avatarId.value = tpl.getAvatar?.() || avatarId.value
    }
    if (!appliedTemplates.value.some(item => item.id === tpl.getId())) {
        appliedTemplates.value = [
            ...appliedTemplates.value,
            { id: tpl.getId(), name: tpl.getName() },
        ]
    }
}

watch(
    () => modalCoordinator.isNpcModalOpen.value,
    open => {
        if (!open) return
        appliedTemplates.value = []
        const opts = modalCoordinator.npcModalOptions.value
        const edit = opts.editEntity
        if (edit) {
            name.value = edit.getName() || ''
            summary.value = edit.getDescription().getSummary() || ''
            avatarId.value = edit.getAvatar?.() || 'bandit'
            draftTags.value = [...(edit.getTags?.() || [])]
            cloneAndReconcileTraits(edit)
        } else {
            name.value = ''
            summary.value = ''
            avatarId.value = 'bandit'
            draftTags.value = []
            draft.stats = []
            draft.parameters = []
            draft.skills = []
            draft.features = []
            if (opts.applyTemplate) {
                applyTemplateInstance(opts.applyTemplate)
            }
        }
        selectedTemplateId.value = ''
    }
)

function applyTemplate(): void {
    const tpl = projectVm.templates.value.find(item => item.getId() === selectedTemplateId.value)
    if (!tpl) return
    applyTemplateInstance(tpl)
    selectedTemplateId.value = ''
    toast.success(t('common.template_applied', { name: tpl.getName() }))
}

function registerNewGlobalTags(): void {
    const projectTagList = projectVm.project.value.getTagList()
    const existingIds = new Set(projectTagList.map(tg => tg.getId()))
    const existingNames = new Set(
        projectTagList.map(tg => tg.getName().trim().toLowerCase())
    )
    for (const tg of draftTags.value) {
        const nameKey = tg.getName().trim().toLowerCase()
        if (!existingIds.has(tg.getId()) && nameKey && !existingNames.has(nameKey)) {
            projectVm.addTag(tg)
            existingIds.add(tg.getId())
            existingNames.add(nameKey)
        }
    }
}

function addTagToDraft(tag: Tag): void {
    const nameKey = tag.getName().trim().toLowerCase()
    const exists = draftTags.value.some(
        tg =>
            (tag.getId() !== '' && tg.getId() === tag.getId()) ||
            (nameKey !== '' && tg.getName().trim().toLowerCase() === nameKey)
    )
    if (!exists) {
        draftTags.value = [...draftTags.value, tag]
    }
}

function removeTagFromDraft(tagIdOrName: string): void {
    draftTags.value = draftTags.value.filter(
        tg => tg.getId() !== tagIdOrName && tg.getName() !== tagIdOrName
    )
}

function handleSave(): void {
    const cleanName =
        name.value.trim() ||
        (isTemplateMode.value ? t('common.new_template_default') : t('common.new_character_default'))
    const statsCopy = draft.stats.map(s => Stat.fromJSON(s.toJSON()))
    const paramsCopy = draft.parameters.map(p => Parameter.fromJSON(p.toJSON()))
    const skillsCopy = draft.skills.map(sk => Skill.fromJSON(sk.toJSON()))
    const featuresCopy = draft.features.map(ft => Feature.fromJSON(ft.toJSON()))
    const tagsCopy = [...draftTags.value]

    const edit = modalCoordinator.npcModalOptions.value.editEntity
    if (edit) {
        edit.setName(cleanName)
        edit.getDescription().setSummary(summary.value)
        edit.setAvatar?.(avatarId.value)
        edit.setStats(statsCopy)
        edit.setParameters(paramsCopy)
        edit.setSkills(skillsCopy)
        edit.setFeatures(featuresCopy)
        edit.setTags?.(tagsCopy)
    } else if (isTemplateMode.value) {
        const tpl = new NPC_Template(`tpl_${Date.now()}`, cleanName)
        tpl.getDescription().setSummary(summary.value)
        tpl.setAvatar?.(avatarId.value)
        tpl.setStats(statsCopy)
        tpl.setParameters(paramsCopy)
        tpl.setSkills(skillsCopy)
        tpl.setFeatures(featuresCopy)
        tpl.setTags?.(tagsCopy)
        projectVm.project.value.addTemplate(tpl)
    } else {
        const npc = new NPC(`npc_${Date.now()}`, cleanName)
        npc.getDescription().setSummary(summary.value)
        npc.setAvatar?.(avatarId.value)
        npc.setStats(statsCopy)
        npc.setParameters(paramsCopy)
        npc.setSkills(skillsCopy)
        npc.setFeatures(featuresCopy)
        npc.setTags?.(tagsCopy)
        projectVm.addCharacter(npc)
    }
    registerNewGlobalTraits()
    registerNewGlobalTags()
    markProjectDirty(projectVm)
    projectVm.notifyMutated()
    toast.success(isTemplateMode.value ? t('common.template_saved') : t('common.npc_saved'))
    modalCoordinator.closeNpcFolio()
}
</script>

<template>
    <div
        v-if="modalCoordinator.isNpcModalOpen.value"
        id="npc-create-modal"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <div class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 class="text-sm font-semibold text-zinc-100">
                    {{ isTemplateMode ? t('npc.template_modal_title') : t('npc.modal_title') }}
                </h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="modalCoordinator.closeNpcFolio()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <div class="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                <div class="flex items-start gap-4">
                    <FolioAvatarPicker
                        v-model="avatarId"
                        asset-prefix="npc_avatar"
                        trigger-id="npc-avatar-trigger"
                        picker-modal-id="npc-avatar-picker-modal"
                        :title="t('npc.avatar_title')"
                        :select-portrait-title="t('npc.select_portrait')"
                    />
                    <div class="flex-1 space-y-2">
                        <label class="block text-zinc-400">{{ t('npc.name_label') }}</label>
                        <input
                            id="npc-name-input"
                            v-model="name"
                            type="text"
                            class="w-full bg-[#141517] border border-[#3f3f46] rounded px-3 py-1.5 text-sm font-semibold text-white"
                            :placeholder="t('npc.name_placeholder')"
                        />
                        <div
                            v-if="!isTemplateMode && projectVm.templates.value.length > 0"
                            class="space-y-1.5 pt-1"
                        >
                            <div class="flex gap-2">
                                <select
                                    id="npc-template-select"
                                    v-model="selectedTemplateId"
                                    class="flex-1 bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                                >
                                    <option value="">{{ t('common.select_template_placeholder') }}</option>
                                    <option
                                        v-for="tpl in projectVm.templates.value"
                                        :key="tpl.getId()"
                                        :value="tpl.getId()"
                                    >
                                        {{ tpl.getName() }}
                                    </option>
                                </select>
                                <button
                                    id="btn-apply-npc-template"
                                    type="button"
                                    :disabled="!selectedTemplateId"
                                    class="px-3 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] cursor-pointer disabled:opacity-40"
                                    @click="applyTemplate"
                                >
                                    {{ t('common.apply') }}
                                </button>
                            </div>
                            <div
                                v-if="appliedTemplates.length > 0"
                                id="npc-applied-templates-list"
                                class="flex flex-wrap gap-1.5"
                            >
                                <span
                                    v-for="tpl in appliedTemplates"
                                    :key="tpl.id"
                                    :data-template-id="tpl.id"
                                    class="npc-applied-template-chip inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-purple-950/70 border border-purple-500/40 text-purple-200 text-[11px] font-medium"
                                >
                                    <app-icon name="template" class="w-3 h-3 text-purple-400 shrink-0"></app-icon>
                                    <span>{{ tpl.name }}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div>
                    <label class="block text-zinc-400 mb-1">{{ t('npc.summary_label') }}</label>
                    <textarea
                        v-model="summary"
                        rows="3"
                        class="w-full bg-[#141517] border border-[#3f3f46] rounded px-3 py-2 text-white"
                    ></textarea>
                </div>

                <!-- Tags Section -->
                <FolioTagsSection
                    :tags="draftTags"
                    :title="t('details.tags')"
                    :empty-text="t('details.no_tags')"
                    input-id="npc-tag-search-input"
                    picker-id="npc-tag-list-picker"
                    @add="addTagToDraft"
                    @remove="removeTagFromDraft"
                />

                <FolioTraitsSection :draft="draft" />
            </div>

            <div class="px-5 py-3.5 border-t border-[#2e3037] bg-[#141517] flex justify-end gap-2">
                <button
                    type="button"
                    class="px-3.5 py-1.5 rounded bg-[#222429] hover:bg-[#2c2e35] text-xs cursor-pointer"
                    @click="modalCoordinator.closeNpcFolio()"
                >
                    {{ t('buttons.cancel') }}
                </button>
                <button
                    id="btn-save-npc-modal"
                    type="button"
                    class="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold cursor-pointer"
                    @click="handleSave"
                >
                    {{ t('buttons.save') }}
                </button>
            </div>
        </div>
    </div>
</template>
