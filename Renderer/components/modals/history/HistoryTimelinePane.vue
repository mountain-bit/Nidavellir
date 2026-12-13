<script setup lang="ts">
import { computed } from 'vue'

import type { IGitCommitSummary } from '../../../../types/ipc'
import type { IconName } from '../../../../Utils/ui/icons'
import { useI18nViewModel } from '../../../../ViewModel'

interface ICommitTimelineSection {
    id: 'today' | 'yesterday' | 'older'
    labelKey: string
    items: IGitCommitSummary[]
}

const props = defineProps<{
    commits: IGitCommitSummary[]
    selectedOid: string | null
    hasWorkingChanges: boolean
    uncommittedCount: number
    isLoading: boolean
}>()

const emit = defineEmits<{
    (e: 'select', oid: string): void
}>()

const { locale, t } = useI18nViewModel()

const timelineSections = computed<ICommitTimelineSection[]>(() => {
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000

    const today: IGitCommitSummary[] = []
    const yesterday: IGitCommitSummary[] = []
    const older: IGitCommitSummary[] = []

    for (const c of props.commits) {
        if (c.timestamp >= startOfToday) {
            today.push(c)
        } else if (c.timestamp >= startOfYesterday) {
            yesterday.push(c)
        } else {
            older.push(c)
        }
    }

    const sections: ICommitTimelineSection[] = []
    if (today.length > 0) {
        sections.push({ id: 'today', labelKey: 'git_history.group_today', items: today })
    }
    if (yesterday.length > 0) {
        sections.push({
            id: 'yesterday',
            labelKey: 'git_history.group_yesterday',
            items: yesterday,
        })
    }
    if (older.length > 0) {
        sections.push({ id: 'older', labelKey: 'git_history.group_older', items: older })
    }
    return sections
})

function resolveCommitIcon(commit: IGitCommitSummary): IconName {
    if (commit.isCheckpoint) return 'flag'
    const trig = commit.trigger
    if (trig === 'restore' || trig === 'safety') return 'rotate-ccw'
    if (trig.startsWith('init')) return 'sparkles'
    if (trig === 'assets') return 'image'
    if (trig.endsWith('_layout')) return 'graph'
    if (trig.startsWith('manual_save') || trig === 'session_close') return 'save'
    return 'git-commit'
}

function resolveCommitBadgeClass(commit: IGitCommitSummary): string {
    if (commit.isCheckpoint) {
        return 'bg-amber-500/15 text-amber-300 border-amber-500/35'
    }
    if (commit.trigger === 'restore' || commit.trigger === 'safety') {
        return 'bg-purple-500/15 text-purple-300 border-purple-500/35'
    }
    if (commit.trigger.startsWith('init')) {
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
    }
    if (commit.trigger.startsWith('auto_save')) {
        return 'bg-zinc-800 text-zinc-400 border-zinc-700'
    }
    return 'bg-blue-500/15 text-blue-300 border-blue-500/30'
}

function formatCommitShortTime(ts: number): string {
    if (!ts) return ''
    try {
        return new Date(ts).toLocaleTimeString(locale.value || 'pl', {
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return ''
    }
}
</script>

<template>
    <aside
        id="history-timeline-list"
        class="w-80 lg:w-96 border-r border-[#2e3037] bg-[#151619] overflow-y-auto p-2.5 space-y-3 shrink-0"
    >
        <!-- Working Tree Uncommitted Changes Item -->
        <button
            v-if="hasWorkingChanges"
            id="history-working-tree-item"
            type="button"
            class="w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer"
            :class="
                selectedOid === 'WORKING_TREE'
                    ? 'bg-amber-500/15 border-amber-500/60 ring-1 ring-amber-500/30'
                    : 'bg-[#1b1c21] border-amber-500/30 hover:border-amber-500/50'
            "
            @click="emit('select', 'WORKING_TREE')"
        >
            <div class="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                <span class="truncate">{{ t('git_history.working_tree_title') }}</span>
            </div>
            <div class="text-[11px] text-zinc-400 mt-1">
                {{
                    t('git_history.working_tree_subtitle', {
                        count: Math.max(1, uncommittedCount),
                    })
                }}
            </div>
        </button>

        <!-- Empty Timeline State -->
        <div
            v-if="!isLoading && timelineSections.length === 0"
            id="history-empty-state"
            class="py-12 px-4 text-center text-xs text-zinc-500"
        >
            {{ t('git_history.empty_history') }}
        </div>

        <!-- Date-Grouped Commit Entries -->
        <div v-for="section in timelineSections" :key="section.id" class="space-y-1.5">
            <div class="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {{ t(section.labelKey as never) }}
            </div>

            <button
                v-for="commit in section.items"
                :key="commit.oid"
                type="button"
                :data-commit-oid="commit.oid"
                class="w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1.5"
                :class="
                    selectedOid === commit.oid
                        ? 'bg-blue-600/15 border-blue-500 ring-1 ring-blue-500/30'
                        : 'bg-[#1a1b20] border-[#2a2c34] hover:border-[#3f424e]'
                "
                @click="emit('select', commit.oid)"
            >
                <div class="flex items-center justify-between gap-1.5">
                    <span
                        v-if="commit.tag"
                        class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border"
                        :class="resolveCommitBadgeClass(commit)"
                    >
                        <app-icon :name="resolveCommitIcon(commit)" class="w-3 h-3"></app-icon>
                        <span>{{ commit.tag }}</span>
                    </span>
                    <span class="text-[10px] text-zinc-500 font-mono ml-auto">{{
                        formatCommitShortTime(commit.timestamp)
                    }}</span>
                </div>

                <div class="text-xs font-medium text-zinc-100 leading-snug line-clamp-2">
                    {{ commit.cleanTitle }}
                </div>

                <div class="flex items-center justify-between text-[10px] text-zinc-500">
                    <span class="truncate">{{ commit.authorName }}</span>
                    <div class="flex items-center gap-1.5 font-mono shrink-0">
                        <span v-if="commit.stats.added > 0" class="text-emerald-400"
                            >+{{ commit.stats.added }}</span
                        >
                        <span v-if="commit.stats.modified > 0" class="text-blue-400"
                            >~{{ commit.stats.modified }}</span
                        >
                        <span v-if="commit.stats.deleted > 0" class="text-rose-400"
                            >-{{ commit.stats.deleted }}</span
                        >
                    </div>
                </div>
            </button>
        </div>
    </aside>
</template>
