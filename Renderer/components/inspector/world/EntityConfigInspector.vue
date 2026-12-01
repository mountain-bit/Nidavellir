<script setup lang="ts">
import { computed } from 'vue'

import type { Location } from '../../../../Model/Location'
import type { Scene } from '../../../../Model/Scene'
import type { Tag } from '../../../../Model/Tag'
import { EntityLinkUpdateService } from '../../../../Services/markdown/EntityLinkUpdateService'
import { useI18nViewModel, useInspectorViewModel, useProjectViewModel } from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'

const props = defineProps<{
    item: IHistoryItem
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const inspectorVm = useInspectorViewModel()

const presetColors = ['#4a5b6d', '#245842', '#69563c', '#643c42', '#55425a']

const isScene = computed<boolean>(() => props.item.type === 'scene')
const isTag = computed<boolean>(() => props.item.type === 'tag')
const isLocation = computed<boolean>(() => props.item.type === 'location')

const displayName = computed<string>(() => {
    void projectVm.revision.value
    const ent = props.item.entity as { getName?: () => string }
    return ent.getName?.() || ''
})

const currentColor = computed<string>(() => {
    void projectVm.revision.value
    const ent = props.item.entity as { getColor?: () => string }
    return ent.getColor?.() || '#4a5b6d'
})

const assignedTags = computed<Tag[]>(() => {
    void projectVm.revision.value
    const ent = props.item.entity as { getTags?: () => Tag[] }
    return ent.getTags?.() || []
})

const availableTags = computed<Tag[]>(() => {
    const existingIds = new Set(assignedTags.value.map(tg => tg.getId()))
    return projectVm.tags.value.filter(tg => !existingIds.has(tg.getId()))
})

function updateName(e: Event): void {
    const val = (e.target as HTMLInputElement).value
    const ent = props.item.entity as { setName?: (v: string) => void }
    const oldName = displayName.value
    if (isTag.value) {
        if (!projectVm.renameTag(props.item.id || oldName, val)) {
            ent.setName?.(val)
        }
    } else {
        ent.setName?.(val)
        const trimmed = val.trim()
        if (oldName && trimmed && oldName !== trimmed) {
            EntityLinkUpdateService.updateEntityReferences(
                {
                    id: props.item.id,
                    oldName,
                    newName: trimmed,
                    type: props.item.type,
                },
                projectVm.project.value
            )
        }
    }
    inspectorVm.notifyMutated(isScene.value)
}

function updateColor(color: string): void {
    const ent = props.item.entity as { setColor?: (c: string) => void }
    ent.setColor?.(color)
    inspectorVm.notifyMutated(true)
}

function updateSummary(e: Event): void {
    const ent = props.item.entity as {
        getDescription?: () => { setSummary: (v: string) => void }
    }
    ent.getDescription?.().setSummary((e.target as HTMLTextAreaElement).value)
    inspectorVm.notifyMutated(false)
}

function addTag(e: Event): void {
    const sel = e.target as HTMLSelectElement
    const tagId = sel.value
    if (!tagId) return
    const tag = projectVm.tags.value.find(tg => tg.getId() === tagId)
    const ent = props.item.entity as { addTag?: (tg: Tag) => void }
    if (tag && typeof ent.addTag === 'function') {
        ent.addTag(tag)
        inspectorVm.notifyMutated(isScene.value)
    }
    sel.value = ''
}

function removeTag(tagId: string): void {
    const ent = props.item.entity as { removeTag?: (id: string) => void }
    ent.removeTag?.(tagId)
    inspectorVm.notifyMutated(isScene.value)
}

function deleteEntity(): void {
    const id = props.item.id
    if (isScene.value) projectVm.removeScene(id)
    else if (isLocation.value) projectVm.removeLocation(id)
    else if (isTag.value) {
        projectVm.project.value.removeTag(id)
        projectVm.notifyMutated()
    }
    inspectorVm.closeHistoryItem(id)
    inspectorVm.notifyMutated(true)
}
</script>

<template>
    <div class="p-3 space-y-4 text-xs text-zinc-200">
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{
                    isScene
                        ? t('details.type_scene')
                        : isTag
                          ? t('details.type_tag')
                          : t('details.type_location')
                }}
            </div>
            <label class="block text-[11px] text-zinc-400">{{ t('details.name') }}</label>
            <input
                type="text"
                :value="displayName"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white"
                @input="updateName"
            />
        </div>

        <div
            v-if="isScene || isTag"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2"
        >
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('details.color') }}
            </div>
            <div class="flex items-center gap-2">
                <button
                    v-for="col in presetColors"
                    :key="col"
                    type="button"
                    class="w-6 h-6 rounded-full border cursor-pointer"
                    :class="currentColor === col ? 'border-white scale-110' : 'border-white/20'"
                    :style="{ backgroundColor: col }"
                    @click="updateColor(col)"
                ></button>
                <input
                    type="color"
                    :value="currentColor"
                    class="w-8 h-6 bg-transparent border-0 cursor-pointer"
                    @input="updateColor(($event.target as HTMLInputElement).value)"
                />
            </div>
        </div>

        <div
            v-if="isScene || isLocation"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2"
        >
            <div class="flex items-center justify-between">
                <span class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                    {{ t('details.summary') }}
                </span>
                <button
                    type="button"
                    class="text-[11px] text-blue-400 hover:underline cursor-pointer"
                    @click="inspectorVm.openEntityMarkdown(item.entity as Scene | Location)"
                >
                    {{ t('details.open_description_file') }}
                </button>
            </div>
            <textarea
                rows="3"
                :value="(item.entity as Scene | Location).getDescription().getSummary()"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1.5 text-xs text-white"
                @input="updateSummary"
            ></textarea>
        </div>

        <!-- Tags Section for Scene / Location -->
        <div
            v-if="isScene || isLocation"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2"
        >
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('details.tags') }}
            </div>
            <div class="flex flex-wrap gap-1">
                <span
                    v-for="tg in assignedTags"
                    :key="tg.getId()"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium text-white"
                    :style="{ backgroundColor: tg.getColor() || '#4f46e5' }"
                >
                    <span>{{ tg.getName() }}</span>
                    <button
                        type="button"
                        class="hover:text-rose-200 cursor-pointer font-bold"
                        @click="removeTag(tg.getId())"
                    >
                        ×
                    </button>
                </span>
                <span v-if="assignedTags.length === 0" class="text-[11px] italic text-zinc-500">
                    {{ t('details.no_tags') }}
                </span>
            </div>
            <select
                v-if="availableTags.length > 0"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs text-zinc-200"
                @change="addTag"
            >
                <option value="">+ {{ t('context_menu.add_tag') }}</option>
                <option v-for="tg in availableTags" :key="tg.getId()" :value="tg.getId()">
                    {{ tg.getName() }}
                </option>
            </select>
        </div>

        <div
            v-if="isScene"
            class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-1"
        >
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('left_panel.paragraphs') }} ({{ (item.entity as Scene).getParagraphs().length }})
            </div>
            <div
                v-for="p in (item.entity as Scene).getParagraphs()"
                :key="p.getId()"
                class="text-zinc-300 truncate"
            >
                • {{ p.getTitle() || p.getId() }}
            </div>
        </div>

        <button
            type="button"
            class="w-full py-1.5 rounded bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/40 cursor-pointer"
            @click="deleteEntity"
        >
            {{ t('context_menu.delete') }}
        </button>
    </div>
</template>
