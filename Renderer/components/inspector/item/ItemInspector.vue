<script setup lang="ts">
import { computed, ref } from 'vue'

import type { IItemModifier, Item } from '../../../../Model/Item'
import type { Tag } from '../../../../Model/Tag'
import { ItemExportService } from '../../../../Services'
import { toast } from '../../../../Utils/ui/toast'
import {
    useI18nViewModel,
    useInspectorViewModel,
    useProjectViewModel,
} from '../../../../ViewModel'
import type { IHistoryItem } from '../../../../ViewModel/MainWindowViewModel'

const props = defineProps<{
    item: IHistoryItem
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const inspectorVm = useInspectorViewModel()

const entity = computed<Item>(() => {
    void projectVm.revision.value
    return props.item.entity as Item
})
const newModTarget = ref<string>('')
const newModValue = ref<string>('+1')

const assignedTags = computed<Tag[]>(() => {
    void projectVm.revision.value
    return entity.value.getTags()
})

const availableTags = computed<Tag[]>(() => {
    const existingIds = new Set(assignedTags.value.map(tg => tg.getId()))
    return projectVm.tags.value.filter(tg => !existingIds.has(tg.getId()))
})

function addTag(e: Event): void {
    const sel = e.target as HTMLSelectElement
    const tagId = sel.value
    if (!tagId) return
    const tag = projectVm.tags.value.find(tg => tg.getId() === tagId)
    if (tag) {
        entity.value.addTag(tag)
        inspectorVm.notifyMutated(false)
    }
    sel.value = ''
}

function removeTag(tagId: string): void {
    entity.value.removeTag(tagId)
    inspectorVm.notifyMutated(false)
}

const usages = computed(() => {
    const id = entity.value.getId()
    return projectVm.paragraphs.value.filter(p =>
        p.getItemActions().some(a => a.itemId === id)
    )
})

function updateName(e: Event): void {
    const nextVal = (e.target as HTMLInputElement).value
    const id = entity.value.getId()
    if (!id || !projectVm.renameItem(id, nextVal)) {
        entity.value.setName(nextVal)
    }
    inspectorVm.notifyMutated(false)
}

function updateSummary(e: Event): void {
    entity.value.getDescription().setSummary((e.target as HTMLTextAreaElement).value)
    inspectorVm.notifyMutated(false)
}

function updateCategory(e: Event): void {
    entity.value.setCategory((e.target as HTMLSelectElement).value)
    inspectorVm.notifyMutated(false)
}

function toggleConsumable(e: Event): void {
    entity.value.setIsConsumable((e.target as HTMLInputElement).checked)
    inspectorVm.notifyMutated(false)
}

function toggleStartingInventory(e: Event): void {
    entity.value.setInStartingInventory((e.target as HTMLInputElement).checked)
    inspectorVm.notifyMutated(false)
}

function addModifier(): void {
    const targetName = newModTarget.value.trim()
    if (!targetName) return
    const mod: IItemModifier = {
        id: `imod_${Date.now()}`,
        targetType: 'stat',
        targetName,
        value: newModValue.value.trim() || '1',
        operator: '+',
    }
    entity.value.addModifier(mod)
    newModTarget.value = ''
    inspectorVm.notifyMutated(false)
}

function removeModifier(id: string): void {
    entity.value.removeModifier(id)
    inspectorVm.notifyMutated(false)
}

function exportItem(format: 'json' | 'md'): void {
    const safeName = (entity.value.getName() || 'item').replace(/[^a-zA-Z0-9_-]/g, '_')
    const opts = {
        includeParagraphUsages: true,
        paragraphs: projectVm.paragraphs.value,
        projectTitle: projectVm.projectName.value,
    }
    if (format === 'json') {
        const content = ItemExportService.exportToJSON([entity.value], opts)
        ItemExportService.downloadFile(content, `${safeName}.json`, 'application/json')
    } else {
        const content = ItemExportService.exportToMarkdown([entity.value], opts)
        ItemExportService.downloadFile(content, `${safeName}.md`, 'text/markdown')
    }
    toast.success(t('common.item_export_success'))
}
</script>

<template>
    <div class="p-3 space-y-4 text-xs text-zinc-200">
        <!-- Name & Category -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                {{ t('details.type_item') }}
            </div>
            <label class="block text-[11px] text-zinc-400">{{ t('details.name') }}</label>
            <input
                type="text"
                :value="entity.getName()"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white"
                @input="updateName"
            />

            <label class="block text-[11px] text-zinc-400 pt-1">{{ t('details.item_category_label') }}</label>
            <select
                :value="entity.getCategory()"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-white"
                @change="updateCategory"
            >
                <option value="weapon">{{ t('details.item_category_weapon') }}</option>
                <option value="armor">{{ t('details.item_category_armor') }}</option>
                <option value="consumable">{{ t('details.item_category_consumable') }}</option>
                <option value="quest">{{ t('details.item_category_quest') }}</option>
                <option value="misc">{{ t('details.item_category_misc') }}</option>
            </select>
        </div>

        <!-- Description -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="flex items-center justify-between">
                <span class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold"
                    >{{ t('details.item_summary_label') }}</span
                >
                <button
                    type="button"
                    class="text-[11px] text-blue-400 hover:underline cursor-pointer"
                    @click="inspectorVm.openEntityMarkdown(entity)"
                >
                    {{ t('details.open_description_markdown') }}
                </button>
            </div>
            <textarea
                rows="3"
                :value="entity.getDescription().getSummary()"
                :placeholder="t('details.item_summary_placeholder')"
                class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1.5 text-xs text-white"
                @input="updateSummary"
            ></textarea>
        </div>

        <!-- Inventory Config -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('details.item_inv_config') }}
            </div>
            <div class="grid grid-cols-2 gap-2">
                <div>
                    <label class="block text-[10px] text-zinc-400">{{ t('details.item_slots_occupied') }}</label>
                    <input
                        type="number"
                        min="0"
                        :value="entity.getSlotSize()"
                        class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs"
                        @input="
                            entity.setSlotSize(
                                Number(($event.target as HTMLInputElement).value) || 0
                            );
                            inspectorVm.notifyMutated(false)
                        "
                    />
                </div>
                <div>
                    <label class="block text-[10px] text-zinc-400">{{ t('details.item_weight_label') }}</label>
                    <input
                        type="number"
                        min="0"
                        step="0.1"
                        :value="entity.getWeight()"
                        class="w-full bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs"
                        @input="
                            entity.setWeight(
                                Number(($event.target as HTMLInputElement).value) || 0
                            );
                            inspectorVm.notifyMutated(false)
                        "
                    />
                </div>
            </div>
            <label class="flex items-center gap-2 cursor-pointer pt-1">
                <input
                    type="checkbox"
                    :checked="entity.isConsumable()"
                    class="rounded accent-blue-500"
                    @change="toggleConsumable"
                />
                <span>{{ t('details.item_consumable_label') }}</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
                <input
                    type="checkbox"
                    :checked="entity.isInStartingInventory()"
                    class="rounded accent-blue-500"
                    @change="toggleStartingInventory"
                />
                <span>{{ t('details.item_in_starting_inventory') }}</span>
            </label>
        </div>

        <!-- Modifiers -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('details.item_modifiers') }}
            </div>
            <div
                v-for="m in entity.getModifiers()"
                :key="m.id"
                class="flex items-center justify-between px-2 py-1 rounded bg-[#202023] border border-[#32333a]"
            >
                <span>{{ m.targetName }} ({{ m.value }})</span>
                <button
                    type="button"
                    class="text-rose-400 cursor-pointer"
                    @click="removeModifier(m.id)"
                >
                    ×
                </button>
            </div>
            <div class="flex gap-1">
                <input
                    v-model="newModTarget"
                    type="text"
                    :placeholder="t('details.item_mod_target_placeholder')"
                    class="flex-1 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs"
                />
                <input
                    v-model="newModValue"
                    type="text"
                    class="w-14 bg-[#202023] border border-[#3f3f46] rounded px-2 py-1 text-xs"
                />
                <button
                    type="button"
                    class="px-2 py-1 rounded bg-blue-600 text-white cursor-pointer"
                    @click="addModifier"
                >
                    +
                </button>
            </div>
        </div>

        <!-- Tags -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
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

        <!-- Usages -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-1">
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('details.item_usages_title') }} ({{ usages.length }})
            </div>
            <p v-if="usages.length === 0" class="text-zinc-500 italic">
                {{ t('details.item_usages_empty') }}
            </p>
            <div v-for="p in usages" :key="p.getId()" class="text-zinc-300 truncate">
                • {{ p.getTitle() || p.getId() }}
            </div>
        </div>

        <!-- Export Item -->
        <div class="p-2.5 rounded-lg bg-[#18181b] border border-[#2e3037] space-y-2">
            <div class="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {{ t('details.item_export_title') }}
            </div>
            <div class="flex gap-2">
                <button
                    type="button"
                    class="flex-1 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                    @click="exportItem('md')"
                >
                    Markdown
                </button>
                <button
                    type="button"
                    class="flex-1 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                    @click="exportItem('json')"
                >
                    JSON
                </button>
            </div>
        </div>
    </div>
</template>
