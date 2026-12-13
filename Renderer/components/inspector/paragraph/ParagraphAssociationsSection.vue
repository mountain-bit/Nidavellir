<script setup lang="ts">
import { computed, ref } from 'vue'

import { Combat, type IParagraphItemAction, type Item, type Paragraph } from '../../../../Model'
import { CombatSyncService } from '../../../../Services/combat/CombatSyncService'
import type { TranslationKey } from '../../../../Utils/i18n/translate'
import { toast } from '../../../../Utils/ui/toast'
import {
    useI18nViewModel,
    useInspectorViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../../ViewModel'
import CombatInspector from '../combat/CombatInspector.vue'

const props = defineProps<{
    entity: Paragraph
}>()

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const inspectorVm = useInspectorViewModel()

function tr(key: string, fallback: string): string {
    const val = t(key as TranslationKey)
    return val && val !== key ? val : fallback
}

const selectedTagId = ref<string>('')
const selectedLocationId = ref<string>('')
const selectedCharacterId = ref<string>('')

const showAddItemForm = ref<boolean>(false)
const selectedItemId = ref<string>('')
const selectedItemAction = ref<'give' | 'require' | 'remove'>('give')
const selectedItemQuantity = ref<number>(1)

const assignedTags = computed(() => {
    void projectVm.revision.value
    return props.entity.getTags?.() || []
})

const assignedLocations = computed(() => {
    void projectVm.revision.value
    return props.entity.getLocations?.() || []
})

const assignedCharacters = computed(() => {
    void projectVm.revision.value
    return props.entity.getCharacters?.() || []
})

const itemActions = computed<IParagraphItemAction[]>(() => {
    void projectVm.revision.value
    return props.entity.getItemActions?.() || []
})

const hasCombat = computed<boolean>(() => {
    void projectVm.revision.value
    return Boolean(props.entity.getHasCombat?.())
})

const availableTags = computed(() => {
    void projectVm.revision.value
    const ids = new Set(assignedTags.value.map(x => x.getId()))
    return projectVm.tags.value.filter(x => !ids.has(x.getId()))
})

const availableLocations = computed(() => {
    void projectVm.revision.value
    const ids = new Set(assignedLocations.value.map(x => x.getId()))
    return projectVm.locations.value.filter(x => !ids.has(x.getId()))
})

const availableCharacters = computed(() => {
    void projectVm.revision.value
    const ids = new Set(assignedCharacters.value.map(x => x.getId()))
    return projectVm.characters.value.filter(x => !ids.has(x.getId()))
})

function addTag(): void {
    const tag = projectVm.tags.value.find(x => x.getId() === selectedTagId.value)
    if (!tag) return
    props.entity.addTag?.(tag)
    selectedTagId.value = ''
    inspectorVm.notifyMutated(true)
}

function removeTag(id: string): void {
    props.entity.removeTag?.(id)
    inspectorVm.notifyMutated(true)
}

function addLocation(): void {
    const loc = projectVm.locations.value.find(x => x.getId() === selectedLocationId.value)
    if (!loc) return
    props.entity.addLocation?.(loc)
    selectedLocationId.value = ''
    inspectorVm.notifyMutated(true)
}

function removeLocation(id: string): void {
    props.entity.removeLocation?.(id)
    inspectorVm.notifyMutated(true)
}

function addCharacter(): void {
    const ch = projectVm.characters.value.find(x => x.getId() === selectedCharacterId.value)
    if (!ch) return
    props.entity.addCharacter?.(ch)
    selectedCharacterId.value = ''
    inspectorVm.notifyMutated(true)
}

function removeCharacter(id: string): void {
    props.entity.removeCharacter?.(id)
    inspectorVm.notifyMutated(true)
}

function findProjectItem(itemId: string): Item | undefined {
    return projectVm.items.value.find(i => i.getId() === itemId || i.getName() === itemId)
}

function resolveItemName(ia: IParagraphItemAction): string {
    const found = findProjectItem(ia.itemId)
    return found?.getName?.() || ia.itemName || ia.itemId
}

function inspectItem(ia: IParagraphItemAction): void {
    const found = findProjectItem(ia.itemId)
    if (!found) return
    workspaceVm.coreVm.selection.selectElement(found, 'item')
    inspectorVm.expand()
}

function getActionMeta(ia: IParagraphItemAction): {
    badgeText: string
    label: string
    badgeClass: string
} {
    const qty = Math.max(1, Math.abs(ia.quantity || 1))
    switch (ia.action) {
        case 'remove':
            return {
                badgeText: `-${qty}`,
                label: t('details.action_badge_remove'),
                badgeClass: 'bg-rose-950/70 text-rose-300 border-rose-600/50',
            }
        case 'require':
            return {
                badgeText: `? x${qty}`,
                label: t('details.action_badge_require'),
                badgeClass: 'bg-amber-950/70 text-amber-300 border-amber-600/50',
            }
        case 'give':
        default:
            return {
                badgeText: `+${qty}`,
                label: t('details.action_badge_give'),
                badgeClass: 'bg-emerald-950/70 text-emerald-300 border-emerald-600/50',
            }
    }
}

function addItemAction(): void {
    if (!selectedItemId.value) return
    const found = findProjectItem(selectedItemId.value)
    const qty = Math.max(1, Math.floor(Math.abs(Number(selectedItemQuantity.value) || 1)))
    props.entity.addItemAction?.({
        id: `ia_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        itemId: selectedItemId.value,
        itemName: found?.getName?.() || selectedItemId.value,
        action: selectedItemAction.value,
        quantity: qty,
    })
    selectedItemId.value = ''
    selectedItemQuantity.value = 1
    showAddItemForm.value = false
    inspectorVm.notifyMutated(true)
}

function updateItemActionType(ia: IParagraphItemAction, nextAction: string): void {
    const safeAction: 'give' | 'require' | 'remove' =
        nextAction === 'require' || nextAction === 'remove' ? nextAction : 'give'
    ia.action = safeAction
    props.entity.addItemAction?.(ia)
    inspectorVm.notifyMutated(true)
}

function updateItemActionQuantity(ia: IParagraphItemAction, rawValue: string): void {
    const parsed = parseInt(rawValue, 10)
    ia.quantity = Number.isFinite(parsed) && parsed > 0 ? parsed : 1
    props.entity.addItemAction?.(ia)
    inspectorVm.notifyMutated(true)
}

function removeItemAction(ia: IParagraphItemAction): void {
    props.entity.removeItemAction?.(ia.id || ia.itemId || '')
    inspectorVm.notifyMutated(true)
}

function toggleCombat(enabled: boolean): void {
    let combat = props.entity.getCombat?.()
    if (!combat) {
        combat = new Combat(
            `combat_${props.entity.getId() || Date.now()}`,
            props.entity.getTitle?.() || ''
        )
        props.entity.setCombat?.(combat)
    }

    if (enabled) {
        props.entity.setHasCombat?.(true)
        CombatSyncService.syncParagraphCombatChoices(props.entity, workspaceVm.coreVm)
        inspectorVm.syncCombatMarkdown(props.entity)
        inspectorVm.notifyMutated(true)
        toast.success(t('combat.enable'))
    } else {
        props.entity.setHasCombat?.(false)
        CombatSyncService.cleanupCombatChoices(
            props.entity,
            combat,
            projectVm.paragraphs.value,
            workspaceVm.coreVm
        )
        inspectorVm.syncCombatMarkdown(props.entity)
        inspectorVm.notifyMutated(true)
        toast.info(t('combat.disable'))
    }
}
</script>

<template>
    <div class="divide-y divide-[#333338]">
        <!-- Tags -->
        <div class="p-3 space-y-2">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="tag" class="w-3.5 h-3.5 text-amber-400"></app-icon>
                    {{ t('details.tags') }}
                </span>
                <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                    {{ assignedTags.length }}
                </span>
            </div>
            <div v-if="assignedTags.length > 0" class="flex flex-wrap gap-1.5">
                <span
                    v-for="tag in assignedTags"
                    :key="tag.getId()"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-zinc-800 border border-zinc-700 text-zinc-200"
                >
                    <span
                        class="w-2 h-2 rounded-full"
                        :style="{ backgroundColor: tag.getColor?.() || '#60a5fa' }"
                    ></span>
                    <span>{{ tag.getName() }}</span>
                    <button
                        type="button"
                        class="text-zinc-400 hover:text-red-400 cursor-pointer"
                        @click="removeTag(tag.getId())"
                    >
                        &times;
                    </button>
                </span>
            </div>
            <div class="flex gap-1">
                <select
                    v-model="selectedTagId"
                    class="flex-1 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none"
                >
                    <option value="">-- {{ t('details.select_tag') }} --</option>
                    <option v-for="tg in availableTags" :key="tg.getId()" :value="tg.getId()">
                        {{ tg.getName() }}
                    </option>
                </select>
                <button
                    type="button"
                    class="px-2 py-1 rounded bg-[#2e2e33] hover:bg-[#38383f] text-xs text-white cursor-pointer disabled:opacity-40"
                    :disabled="!selectedTagId"
                    @click="addTag"
                >
                    +
                </button>
            </div>
        </div>

        <!-- Locations -->
        <div class="p-3 space-y-2">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="location" class="w-3.5 h-3.5 text-rose-400"></app-icon>
                    {{ t('details.locations') }}
                </span>
                <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                    {{ assignedLocations.length }}
                </span>
            </div>
            <div v-if="assignedLocations.length > 0" class="space-y-1">
                <div
                    v-for="loc in assignedLocations"
                    :key="loc.getId()"
                    class="flex items-center justify-between px-2 py-1 rounded bg-[#18181b] border border-[#27272a] text-xs"
                >
                    <span class="truncate text-zinc-200">{{ loc.getName() }}</span>
                    <button
                        type="button"
                        class="text-zinc-400 hover:text-red-400 cursor-pointer"
                        @click="removeLocation(loc.getId())"
                    >
                        &times;
                    </button>
                </div>
            </div>
            <div class="flex gap-1">
                <select
                    id="details-add-location-select"
                    v-model="selectedLocationId"
                    class="flex-1 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none"
                >
                    <option value="">-- {{ t('details.select_location') }} --</option>
                    <option v-for="loc in availableLocations" :key="loc.getId()" :value="loc.getId()">
                        {{ loc.getName() }}
                    </option>
                </select>
                <button
                    type="button"
                    class="px-2 py-1 rounded bg-[#2e2e33] hover:bg-[#38383f] text-xs text-white cursor-pointer disabled:opacity-40"
                    :disabled="!selectedLocationId"
                    @click="addLocation"
                >
                    +
                </button>
            </div>
        </div>

        <!-- Characters -->
        <div class="p-3 space-y-2">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="character" class="w-3.5 h-3.5 text-purple-400"></app-icon>
                    {{ t('details.characters') }}
                </span>
                <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                    {{ assignedCharacters.length }}
                </span>
            </div>
            <div v-if="assignedCharacters.length > 0" class="space-y-1">
                <div
                    v-for="ch in assignedCharacters"
                    :key="ch.getId()"
                    class="flex items-center justify-between px-2 py-1 rounded bg-[#18181b] border border-[#27272a] text-xs"
                >
                    <span class="truncate text-zinc-200">{{ ch.getName() }}</span>
                    <button
                        type="button"
                        class="text-zinc-400 hover:text-red-400 cursor-pointer"
                        @click="removeCharacter(ch.getId())"
                    >
                        &times;
                    </button>
                </div>
            </div>
            <div class="flex gap-1">
                <select
                    v-model="selectedCharacterId"
                    class="flex-1 bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none"
                >
                    <option value="">-- {{ t('details.select_character') }} --</option>
                    <option v-for="ch in availableCharacters" :key="ch.getId()" :value="ch.getId()">
                        {{ ch.getName() }}
                    </option>
                </select>
                <button
                    type="button"
                    class="px-2 py-1 rounded bg-[#2e2e33] hover:bg-[#38383f] text-xs text-white cursor-pointer disabled:opacity-40"
                    :disabled="!selectedCharacterId"
                    @click="addCharacter"
                >
                    +
                </button>
            </div>
        </div>

        <!-- Item Actions -->
        <div class="p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                    <app-icon name="item" class="w-3.5 h-3.5 text-amber-400 shrink-0"></app-icon>
                    <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide truncate">
                        {{ t('details.items') }}
                    </span>
                    <span class="px-1.5 py-0.2 rounded text-[10px] bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                        {{ itemActions.length }}
                    </span>
                </div>
                <button
                    id="btn-toggle-add-item-action"
                    type="button"
                    class="px-2 py-0.5 rounded bg-amber-600/80 hover:bg-amber-500 text-[11px] text-white font-medium cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                    @click="showAddItemForm = !showAddItemForm"
                >
                    <app-icon name="plus" class="w-3 h-3"></app-icon>
                    <span>{{ tr('details.add_item_action', 'Dodaj akcję') }}</span>
                </button>
            </div>

            <!-- Add Item Action Form (Progressive Disclosure) -->
            <div
                v-if="showAddItemForm"
                class="p-2.5 rounded bg-[#18181b] border border-[#3f3f46] space-y-2"
            >
                <div class="space-y-1">
                    <label
                        for="details-add-item-select"
                        class="block text-[10px] uppercase font-semibold text-zinc-400"
                    >
                        {{ t('details.type_item') }}
                    </label>
                    <select
                        id="details-add-item-select"
                        v-model="selectedItemId"
                        class="w-full bg-[#111113] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                    >
                        <option value="">-- {{ t('details.select_item') }} --</option>
                        <option v-for="it in projectVm.items.value" :key="it.getId()" :value="it.getId()">
                            {{ it.getName() }}
                        </option>
                    </select>
                </div>

                <div class="grid grid-cols-3 gap-1.5">
                    <div class="col-span-2 space-y-1">
                        <label
                            for="details-add-item-action-select"
                            class="block text-[10px] uppercase font-semibold text-zinc-400"
                        >
                            {{ t('details.type') }}
                        </label>
                        <select
                            id="details-add-item-action-select"
                            v-model="selectedItemAction"
                            class="w-full bg-[#111113] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                        >
                            <option value="give">+ {{ t('details.action_badge_give') }}</option>
                            <option value="require">? {{ t('details.action_badge_require') }}</option>
                            <option value="remove">- {{ t('details.action_badge_remove') }}</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label
                            for="details-add-item-qty"
                            class="block text-[10px] uppercase font-semibold text-zinc-400"
                        >
                            {{ t('details.item_quantity') }}
                        </label>
                        <input
                            id="details-add-item-qty"
                            v-model.number="selectedItemQuantity"
                            type="number"
                            min="1"
                            max="999"
                            class="w-full bg-[#111113] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white font-mono text-center focus:outline-none focus:border-amber-500"
                        />
                    </div>
                </div>

                <div class="flex items-center justify-end gap-1.5 pt-1">
                    <button
                        type="button"
                        class="px-2.5 py-1 rounded bg-[#27272a] hover:bg-[#323238] text-xs text-zinc-300 cursor-pointer"
                        @click="showAddItemForm = false"
                    >
                        {{ t('buttons.cancel') }}
                    </button>
                    <button
                        id="btn-details-add-item"
                        type="button"
                        class="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-xs text-white font-medium cursor-pointer disabled:opacity-40"
                        :disabled="!selectedItemId"
                        @click="addItemAction"
                    >
                        {{ t('buttons.add') }}
                    </button>
                </div>
            </div>

            <!-- Empty state -->
            <div
                v-if="itemActions.length === 0"
                class="text-xs text-gray-500 italic py-2 text-center bg-[#18181b]/50 rounded border border-[#27272a] border-dashed"
            >
                {{ t('details.no_items') }}
            </div>

            <!-- Added Item Action Cards -->
            <div v-else id="details-items-list" class="space-y-1.5">
                <div
                    v-for="ia in itemActions"
                    :key="ia.id || `${ia.itemId}_${ia.action}`"
                    class="item-action-card p-2 rounded bg-[#18181b] border border-[#27272a] hover:border-zinc-700 space-y-1.5 transition-colors"
                >
                    <div class="flex items-center justify-between gap-1.5">
                        <div class="flex items-center gap-1.5 min-w-0 flex-1">
                            <span
                                class="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono border shrink-0"
                                :class="getActionMeta(ia).badgeClass"
                            >
                                {{ getActionMeta(ia).badgeText }}
                            </span>
                            <button
                                type="button"
                                class="font-semibold text-white hover:text-amber-300 truncate text-left cursor-pointer transition-colors"
                                :title="resolveItemName(ia)"
                                @click="inspectItem(ia)"
                            >
                                {{ resolveItemName(ia) }}
                            </button>
                        </div>
                        <button
                            type="button"
                            class="text-zinc-400 hover:text-red-400 p-0.5 rounded cursor-pointer shrink-0 transition-colors"
                            :title="t('buttons.delete')"
                            @click="removeItemAction(ia)"
                        >
                            <app-icon name="trash" class="w-3 h-3"></app-icon>
                        </button>
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800/80">
                        <div class="flex items-center gap-1.5 min-w-0 flex-1">
                            <select
                                :value="ia.action"
                                class="bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[10px] font-medium text-zinc-200 focus:outline-none focus:border-amber-500 truncate max-w-full"
                                @change="
                                    updateItemActionType(
                                        ia,
                                        ($event.target as HTMLSelectElement).value
                                    )
                                "
                            >
                                <option value="give">+ {{ t('details.action_badge_give') }}</option>
                                <option value="require">? {{ t('details.action_badge_require') }}</option>
                                <option value="remove">- {{ t('details.action_badge_remove') }}</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <span class="text-[10px] text-zinc-500 font-mono">
                                {{ t('details.item_quantity') }}:
                            </span>
                            <input
                                type="number"
                                min="1"
                                max="999"
                                :value="ia.quantity || 1"
                                class="w-12 bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-[11px] font-mono text-center text-white focus:outline-none focus:border-amber-500"
                                @change="
                                    updateItemActionQuantity(
                                        ia,
                                        ($event.target as HTMLInputElement).value
                                    )
                                "
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Inline Combat Section -->
        <div class="p-3 space-y-2.5">
            <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[#a1a1aa] uppercase tracking-wide flex items-center gap-1.5">
                    <app-icon name="swords" class="w-3.5 h-3.5 text-rose-400"></app-icon>
                    {{ t('combat.title') }}
                </span>
                <label class="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer select-none">
                    <input
                        id="btn-toggle-combat-state"
                        type="checkbox"
                        :checked="hasCombat"
                        class="rounded bg-[#18181b] border-[#3f3f46] accent-rose-500 cursor-pointer"
                        @change="toggleCombat(($event.target as HTMLInputElement).checked)"
                    />
                    <span
                        class="px-1.5 py-0.5 rounded text-[10px] font-semibold border"
                        :class="
                            hasCombat
                                ? 'bg-rose-950/70 text-rose-300 border-rose-700/60'
                                : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                        "
                    >
                        {{ hasCombat ? t('combat.badge') : t('combat.badge_off') }}
                    </span>
                </label>
            </div>

            <p v-if="!hasCombat" class="text-[11px] text-zinc-400 leading-relaxed">
                {{ t('combat.description') }}
            </p>

            <CombatInspector v-else :paragraph="entity" :inline="true" />
        </div>
    </div>
</template>
