<script setup lang="ts">
import { useI18nViewModel, useInspectorViewModel } from '../../../ViewModel'

const { t } = useI18nViewModel()
const inspectorVm = useInspectorViewModel()

function getTypeIcon(type: string): string {
    if (type === 'paragraph') return 'paragraph'
    if (type === 'scene') return 'scene'
    if (type === 'choice') return 'choice'
    if (type === 'location') return 'location'
    if (type === 'item') return 'item'
    if (type === 'tag') return 'tag'
    if (
        type === 'character' ||
        type === 'template' ||
        type === 'hero' ||
        type === 'player_character' ||
        type === 'playerCharacter' ||
        type === 'main-character'
    ) {
        return 'character'
    }
    return 'trait'
}
</script>

<template>
    <div
        id="history-tabs-container"
        class="flex items-center gap-1 border-b border-[#2d2d32] bg-[#1a1a1d] px-2 py-1.5 overflow-x-auto shrink-0 no-scrollbar"
    >
        <span
            v-if="inspectorVm.history.value.length === 0"
            class="text-[11px] text-zinc-500 italic px-1"
            >{{ t('details.history_empty') }}</span
        >
        <div
            v-for="item in inspectorVm.history.value"
            :key="`${item.type}-${item.id}`"
            class="group flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border cursor-pointer shrink-0 max-w-[140px]"
            :class="
                inspectorVm.selectedItem.value?.id === item.id &&
                inspectorVm.selectedItem.value?.type === item.type
                    ? 'bg-[#2a2d36] border-blue-500/50 text-white'
                    : 'bg-[#212227] border-[#2e3037] text-zinc-400 hover:text-zinc-200'
            "
            @click="inspectorVm.selectHistoryItem(item)"
        >
            <app-icon :name="getTypeIcon(item.type)" class="w-3 h-3 shrink-0"></app-icon>
            <span class="truncate">{{ item.name || item.id }}</span>
            <button
                type="button"
                class="ml-0.5 text-zinc-500 hover:text-white opacity-70 group-hover:opacity-100 cursor-pointer"
                :title="t('common.close_tab')"
                @click.stop="inspectorVm.closeHistoryItem(item.id)"
            >
                ×
            </button>
        </div>

        <button
            v-if="inspectorVm.history.value.length > 1"
            id="btn-close-all-history"
            type="button"
            class="ml-auto px-1.5 py-0.5 rounded text-[10px] text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0 cursor-pointer"
            :title="t('details.close_all')"
            @click="inspectorVm.closeAllHistory()"
        >
            {{ t('common.clear') }}
        </button>
    </div>
</template>
