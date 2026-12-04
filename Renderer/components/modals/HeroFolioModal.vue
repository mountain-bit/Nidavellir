<script setup lang="ts">
import { ref, shallowReactive, shallowRef, watch } from 'vue'

import { Feature } from '../../../Model/Feature'
import { Parameter } from '../../../Model/Parameter'
import { Skill } from '../../../Model/Skill'
import { Stat } from '../../../Model/Stat'
import type { Tag } from '../../../Model/Tag'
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
const avatarId = ref<string>('warrior')
const draftTags = shallowRef<Tag[]>([])
const draft = shallowReactive<ITraitDraft>({
    stats: [],
    parameters: [],
    skills: [],
    features: [],
})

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

watch(
    () => modalCoordinator.isHeroModalOpen.value,
    open => {
        if (!open) return
        const hero =
            modalCoordinator.heroModalOptions.value.editEntity || projectVm.playerCharacter.value
        name.value = hero.getName() || t('common.default_hero_name')
        summary.value = hero.getDescription().getSummary() || ''
        avatarId.value = hero.getAvatar?.() || 'warrior'
        draftTags.value = [...(hero.getTags?.() || [])]
        cloneAndReconcileTraits(hero)
    }
)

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
    const hero =
        modalCoordinator.heroModalOptions.value.editEntity || projectVm.playerCharacter.value
    if (!hero.hasId?.()) {
        hero.setId?.(`hero_${Date.now()}`)
    }
    hero.setName(name.value.trim() || t('common.default_hero_name'))
    hero.getDescription().setSummary(summary.value)
    hero.setAvatar?.(avatarId.value)
    hero.setStats(draft.stats.map(s => Stat.fromJSON(s.toJSON())))
    hero.setParameters(draft.parameters.map(p => Parameter.fromJSON(p.toJSON())))
    hero.setSkills(draft.skills.map(sk => Skill.fromJSON(sk.toJSON())))
    hero.setFeatures(draft.features.map(ft => Feature.fromJSON(ft.toJSON())))
    hero.setTags?.([...draftTags.value])
    projectVm.setPlayerCharacter(hero)
    registerNewGlobalTraits()
    registerNewGlobalTags()
    markProjectDirty(projectVm)
    projectVm.notifyMutated()
    toast.success(t('common.hero_saved'))
    modalCoordinator.closeHeroFolio()
}
</script>

<template>
    <div
        v-if="modalCoordinator.isHeroModalOpen.value"
        id="hero-create-modal"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <div class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 class="text-sm font-semibold text-zinc-100">{{ t('hero.modal_title') }}</h3>
                <button
                    id="btn-close-hero-modal"
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="modalCoordinator.closeHeroFolio()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <div class="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                <div class="flex items-start gap-4">
                    <FolioAvatarPicker v-model="avatarId" />
                    <div class="flex-1 space-y-2">
                        <label class="block text-zinc-400">{{ t('hero.name_label') }}</label>
                        <input
                            id="hero-name-input"
                            v-model="name"
                            type="text"
                            class="w-full bg-[#141517] border border-[#3f3f46] rounded px-3 py-1.5 text-sm font-semibold text-white"
                        />
                    </div>
                </div>

                <div>
                    <label class="block text-zinc-400 mb-1">{{ t('hero.summary_label') }}</label>
                    <textarea
                        v-model="summary"
                        rows="3"
                        class="w-full bg-[#141517] border border-[#3f3f46] rounded px-3 py-2 text-white"
                    ></textarea>
                </div>

                <!-- Tags Section -->
                <FolioTagsSection
                    :tags="draftTags"
                    :title="t('hero.tags_title')"
                    :empty-text="t('hero.empty_tags')"
                    @add="addTagToDraft"
                    @remove="removeTagFromDraft"
                />

                <FolioTraitsSection :draft="draft" />
            </div>

            <div class="px-5 py-3.5 border-t border-[#2e3037] bg-[#141517] flex justify-end gap-2">
                <button
                    type="button"
                    class="px-3.5 py-1.5 rounded bg-[#222429] hover:bg-[#2c2e35] text-xs cursor-pointer"
                    @click="modalCoordinator.closeHeroFolio()"
                >
                    {{ t('hero.btn_cancel') }}
                </button>
                <button
                    id="btn-save-hero-modal"
                    type="button"
                    class="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-semibold cursor-pointer"
                    @click="handleSave"
                >
                    {{ t('hero.btn_save') }}
                </button>
            </div>
        </div>
    </div>
</template>
