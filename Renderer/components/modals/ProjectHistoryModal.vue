<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { formatAssetSize } from '../../../Services/assets/AssetHelperService'
import type { GitHistoryFilter, IGitCommitSummary, IGitEntityDiffGroup } from '../../../types/ipc'
import type { IconName } from '../../../Utils/ui/icons'
import {
    useI18nViewModel,
    useModalCoordinator,
    useProjectActionsViewModel,
    useProjectHistoryViewModel,
    useProjectViewModel,
} from '../../../ViewModel'
import HistoryDiffViewer from './history/HistoryDiffViewer.vue'

interface ICommitTimelineSection {
    id: 'today' | 'yesterday' | 'older'
    labelKey: string
    items: IGitCommitSummary[]
}

type PendingRestoreState =
    | { mode: 'project'; oid: string; label: string }
    | { mode: 'entity'; group: IGitEntityDiffGroup }
    | null

const { locale, t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()
const projectActions = useProjectActionsViewModel()
const historyVm = useProjectHistoryViewModel()

const pendingRestore = ref<PendingRestoreState>(null)
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

const filterOptions: Array<{ id: GitHistoryFilter; labelKey: string }> = [
    { id: 'all', labelKey: 'git_history.filter_all' },
    { id: 'checkpoint', labelKey: 'git_history.filter_checkpoints' },
    { id: 'save', labelKey: 'git_history.filter_saves' },
    { id: 'auto_save', labelKey: 'git_history.filter_autosaves' },
    { id: 'restore', labelKey: 'git_history.filter_restores' },
]

const displayProjectName = computed<string>(() => {
    return projectVm.projectName.value?.trim() || 'Projekt'
})

const formattedRepoSize = computed<string>(() => {
    return formatAssetSize(historyVm.repoStatus.value?.gitSizeBytes ?? 0)
})

const hasWorkingChanges = computed<boolean>(() => {
    return historyVm.uncommittedCount.value > 0 || projectActions.isDirty()
})

const timelineSections = computed<ICommitTimelineSection[]>(() => {
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000

    const today: IGitCommitSummary[] = []
    const yesterday: IGitCommitSummary[] = []
    const older: IGitCommitSummary[] = []

    for (const c of historyVm.commits.value) {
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

watch(
    () => modalCoordinator.isProjectHistoryOpen.value,
    isOpen => {
        if (isOpen) {
            pendingRestore.value = null
            void historyVm.loadHistory(false)
        }
    }
)

function handleSearchInput(): void {
    if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer)
    }
    searchDebounceTimer = setTimeout(() => {
        void historyVm.loadHistory(true)
    }, 200)
}

async function handleCreateCheckpoint(): Promise<void> {
    await historyVm.createCheckpoint()
}

function requestFullProjectRestore(): void {
    const info = historyVm.selectedDetails.value?.commitInfo
    if (!info) return
    pendingRestore.value = {
        mode: 'project',
        oid: info.oid,
        label: info.subject,
    }
}

function requestEntityRestore(group: IGitEntityDiffGroup): void {
    pendingRestore.value = {
        mode: 'entity',
        group,
    }
}

function cancelPendingRestore(): void {
    pendingRestore.value = null
}

async function confirmPendingRestore(): Promise<void> {
    const target = pendingRestore.value
    if (!target) return
    pendingRestore.value = null

    if (target.mode === 'project') {
        await historyVm.restoreProjectToCommit(target.oid)
    } else {
        await historyVm.restoreSingleEntity(target.group)
    }
}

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

function formatCommitTimestamp(ts: number): string {
    if (!ts) return ''
    try {
        return new Date(ts).toLocaleString(locale.value || 'pl', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return ''
    }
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

function handleKeydown(e: KeyboardEvent): void {
    if (!modalCoordinator.isProjectHistoryOpen.value) return
    if (e.key === 'Escape') {
        if (pendingRestore.value) {
            pendingRestore.value = null
        } else {
            modalCoordinator.closeProjectHistory()
        }
    }
}

onMounted(() => {
    window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeydown)
    if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer)
    }
})
</script>

<template>
    <div
        v-if="modalCoordinator.isProjectHistoryOpen.value"
        id="project-history-modal"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-6xl h-[86vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <!-- TOP HEADER -->
            <div
                class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226] shrink-0"
            >
                <div class="flex items-center gap-2.5 min-w-0">
                    <app-icon name="history" class="w-4 h-4 text-blue-400 shrink-0"></app-icon>
                    <h3 class="text-sm font-semibold text-zinc-100 truncate">
                        {{ t('git_history.title') }}
                    </h3>
                    <span class="text-xs text-zinc-400 truncate hidden sm:inline">
                        — {{ t('git_history.subtitle_project', { name: displayProjectName }) }}
                    </span>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                    <span
                        id="history-repo-size-badge"
                        class="px-2 py-1 rounded bg-[#18191d] border border-[#2e3037] text-[11px] text-zinc-400 font-mono"
                    >
                        {{ t('git_history.repo_size_badge', { size: formattedRepoSize }) }}
                    </span>
                    <button
                        id="btn-history-prune"
                        type="button"
                        :disabled="historyVm.isBusy.value"
                        :title="t('git_history.prune_tooltip')"
                        class="px-2.5 py-1 rounded bg-[#27282e] hover:bg-[#32343c] border border-[#3a3c46] text-[11px] text-zinc-300 cursor-pointer disabled:opacity-50"
                        @click="historyVm.pruneRepository()"
                    >
                        {{ t('git_history.prune_btn') }}
                    </button>
                    <button
                        id="btn-close-project-history-modal"
                        type="button"
                        class="text-zinc-400 hover:text-white p-1 cursor-pointer"
                        @click="modalCoordinator.closeProjectHistory()"
                    >
                        <app-icon name="close" class="w-4 h-4"></app-icon>
                    </button>
                </div>
            </div>

            <!-- CHECKPOINT & FILTER TOOLBAR -->
            <div
                class="px-4 py-2.5 border-b border-[#2e3037] bg-[#18191d] flex flex-col gap-2 shrink-0"
            >
                <!-- Manual Checkpoint Bar -->
                <div class="flex items-center gap-2">
                    <input
                        id="history-checkpoint-input"
                        v-model="historyVm.checkpointTitle.value"
                        type="text"
                        :disabled="historyVm.isBusy.value"
                        :placeholder="t('git_history.checkpoint_placeholder')"
                        class="flex-1 bg-[#121316] border border-[#363842] rounded px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                        @keydown.enter.prevent="handleCreateCheckpoint"
                    />
                    <button
                        id="btn-history-create-checkpoint"
                        type="button"
                        :disabled="historyVm.isBusy.value"
                        class="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-xs text-white font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                        @click="handleCreateCheckpoint"
                    >
                        <app-icon name="flag" class="w-3.5 h-3.5"></app-icon>
                        <span>{{ t('git_history.checkpoint_create_btn') }}</span>
                    </button>
                </div>

                <!-- Search & Category Filters -->
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="relative flex-1 min-w-[200px] max-w-sm">
                        <input
                            id="history-search-input"
                            v-model="historyVm.searchQuery.value"
                            type="text"
                            :placeholder="t('git_history.search_placeholder')"
                            class="w-full bg-[#121316] border border-[#363842] rounded px-3 py-1 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                            @input="handleSearchInput"
                        />
                    </div>

                    <div id="history-filter-bar" class="flex flex-wrap items-center gap-1">
                        <button
                            v-for="f in filterOptions"
                            :key="f.id"
                            type="button"
                            :data-history-filter="f.id"
                            class="px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer"
                            :class="
                                historyVm.activeFilter.value === f.id
                                    ? 'bg-blue-600/25 text-blue-300 border-blue-500/50'
                                    : 'bg-[#141517] text-zinc-400 border-[#2e3037] hover:text-zinc-200'
                            "
                            @click="historyVm.setFilter(f.id)"
                        >
                            {{ t(f.labelKey as never) }}
                        </button>
                    </div>
                </div>
            </div>

            <!-- MASTER-DETAIL SPLIT WORKSPACE -->
            <div class="flex-1 min-h-0 flex overflow-hidden">
                <!-- LEFT COLUMN: VERSION TIMELINE -->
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
                            historyVm.selectedOid.value === 'WORKING_TREE'
                                ? 'bg-amber-500/15 border-amber-500/60 ring-1 ring-amber-500/30'
                                : 'bg-[#1b1c21] border-amber-500/30 hover:border-amber-500/50'
                        "
                        @click="historyVm.selectEntry('WORKING_TREE')"
                    >
                        <div class="flex items-center gap-2 text-xs font-semibold text-amber-300">
                            <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                            <span class="truncate">{{ t('git_history.working_tree_title') }}</span>
                        </div>
                        <div class="text-[11px] text-zinc-400 mt-1">
                            {{
                                t('git_history.working_tree_subtitle', {
                                    count: Math.max(1, historyVm.uncommittedCount.value),
                                })
                            }}
                        </div>
                    </button>

                    <!-- Empty Timeline State -->
                    <div
                        v-if="!historyVm.isLoadingHistory.value && timelineSections.length === 0"
                        id="history-empty-state"
                        class="py-12 px-4 text-center text-xs text-zinc-500"
                    >
                        {{ t('git_history.empty_history') }}
                    </div>

                    <!-- Date-Grouped Commit Entries -->
                    <div v-for="section in timelineSections" :key="section.id" class="space-y-1.5">
                        <div
                            class="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
                        >
                            {{ t(section.labelKey as never) }}
                        </div>

                        <button
                            v-for="commit in section.items"
                            :key="commit.oid"
                            type="button"
                            :data-commit-oid="commit.oid"
                            class="w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1.5"
                            :class="
                                historyVm.selectedOid.value === commit.oid
                                    ? 'bg-blue-600/15 border-blue-500 ring-1 ring-blue-500/30'
                                    : 'bg-[#1a1b20] border-[#2a2c34] hover:border-[#3f424e]'
                            "
                            @click="historyVm.selectEntry(commit.oid)"
                        >
                            <div class="flex items-center justify-between gap-1.5">
                                <span
                                    v-if="commit.tag"
                                    class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border"
                                    :class="resolveCommitBadgeClass(commit)"
                                >
                                    <app-icon
                                        :name="resolveCommitIcon(commit)"
                                        class="w-3 h-3"
                                    ></app-icon>
                                    <span>{{ commit.tag }}</span>
                                </span>
                                <span class="text-[10px] text-zinc-500 font-mono ml-auto">{{
                                    formatCommitShortTime(commit.timestamp)
                                }}</span>
                            </div>

                            <div
                                class="text-xs font-medium text-zinc-100 leading-snug line-clamp-2"
                            >
                                {{ commit.cleanTitle }}
                            </div>

                            <div
                                class="flex items-center justify-between text-[10px] text-zinc-500"
                            >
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

                <!-- RIGHT COLUMN: DIFF PREVIEW & RESTORATION -->
                <section
                    id="history-detail-pane"
                    class="flex-1 min-w-0 flex flex-col overflow-hidden bg-[#121316]"
                >
                    <div
                        v-if="!historyVm.selectedDetails.value"
                        class="flex-1 flex items-center justify-center p-8 text-xs text-zinc-500 text-center"
                    >
                        {{ t('git_history.select_commit_prompt') }}
                    </div>

                    <template v-else>
                        <!-- Detail Header Bar -->
                        <div
                            class="px-5 py-3.5 border-b border-[#2e3037] bg-[#17181c] space-y-2.5 shrink-0"
                        >
                            <div class="flex flex-wrap items-start justify-between gap-3">
                                <div class="min-w-0 space-y-1">
                                    <div class="text-sm font-semibold text-zinc-100">
                                        {{
                                            historyVm.selectedDetails.value.isWorkingTree
                                                ? t('git_history.working_tree_title')
                                                : historyVm.selectedDetails.value.commitInfo
                                                      ?.subject
                                        }}
                                    </div>
                                    <div
                                        v-if="historyVm.selectedDetails.value.commitInfo"
                                        class="text-[11px] text-zinc-400 flex flex-wrap items-center gap-2"
                                    >
                                        <span>{{
                                            formatCommitTimestamp(
                                                historyVm.selectedDetails.value.commitInfo.timestamp
                                            )
                                        }}</span>
                                        <span>•</span>
                                        <span
                                            >{{ t('git_history.author_label') }}:
                                            {{
                                                historyVm.selectedDetails.value.commitInfo
                                                    .authorName
                                            }}</span
                                        >
                                        <span>•</span>
                                        <span
                                            class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#22242b] text-zinc-300"
                                            >#{{
                                                historyVm.selectedDetails.value.commitInfo.shortOid
                                            }}</span
                                        >
                                    </div>
                                </div>

                                <div class="flex items-center gap-2 shrink-0">
                                    <!-- View Mode Switcher -->
                                    <div
                                        class="inline-flex rounded border border-[#343640] bg-[#121316] p-0.5"
                                    >
                                        <button
                                            id="btn-history-view-author"
                                            type="button"
                                            class="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer"
                                            :class="
                                                historyVm.diffViewMode.value === 'author'
                                                    ? 'bg-blue-600 text-white'
                                                    : 'text-zinc-400 hover:text-zinc-200'
                                            "
                                            @click="historyVm.diffViewMode.value = 'author'"
                                        >
                                            {{ t('git_history.view_author') }}
                                        </button>
                                        <button
                                            id="btn-history-view-raw"
                                            type="button"
                                            class="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer"
                                            :class="
                                                historyVm.diffViewMode.value === 'raw'
                                                    ? 'bg-blue-600 text-white'
                                                    : 'text-zinc-400 hover:text-zinc-200'
                                            "
                                            @click="historyVm.diffViewMode.value = 'raw'"
                                        >
                                            {{ t('git_history.view_raw') }}
                                        </button>
                                    </div>

                                    <!-- Full Project Restore Button -->
                                    <button
                                        v-if="!historyVm.selectedDetails.value.isWorkingTree"
                                        id="btn-history-restore-project"
                                        type="button"
                                        :disabled="historyVm.isBusy.value"
                                        class="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                        @click="requestFullProjectRestore"
                                    >
                                        <app-icon name="rotate-ccw" class="w-3.5 h-3.5"></app-icon>
                                        <span>{{ t('git_history.restore_project_btn') }}</span>
                                    </button>
                                </div>
                            </div>

                            <!-- Inline Safe Restore Confirmation Banner -->
                            <div
                                v-if="pendingRestore"
                                id="history-restore-confirm-box"
                                class="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3"
                            >
                                <div class="space-y-0.5 max-w-2xl">
                                    <div class="text-xs font-semibold text-amber-300">
                                        {{
                                            pendingRestore.mode === 'project'
                                                ? t('git_history.confirm_restore_project_title')
                                                : t('git_history.confirm_restore_entity_title', {
                                                      name: pendingRestore.group.displayName,
                                                  })
                                        }}
                                    </div>
                                    <div class="text-[11px] text-zinc-300">
                                        {{
                                            pendingRestore.mode === 'project'
                                                ? t('git_history.confirm_restore_project_desc')
                                                : t('git_history.confirm_restore_entity_desc')
                                        }}
                                    </div>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <button
                                        id="btn-history-cancel-restore"
                                        type="button"
                                        class="px-2.5 py-1 rounded bg-[#272930] hover:bg-[#32353e] text-xs text-zinc-300 cursor-pointer"
                                        @click="cancelPendingRestore"
                                    >
                                        {{ t('git_history.confirm_cancel_action') }}
                                    </button>
                                    <button
                                        id="btn-history-confirm-restore"
                                        type="button"
                                        :disabled="historyVm.isBusy.value"
                                        class="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-xs text-white font-semibold cursor-pointer disabled:opacity-50"
                                        @click="confirmPendingRestore"
                                    >
                                        {{ t('git_history.confirm_restore_action') }}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Scrollable Diff Viewer -->
                        <div class="flex-1 overflow-y-auto p-4 space-y-3">
                            <div
                                class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
                            >
                                {{
                                    t('git_history.changed_elements_count', {
                                        count:
                                            historyVm.diffViewMode.value === 'author'
                                                ? historyVm.selectedDetails.value.entityGroups
                                                      .length
                                                : historyVm.selectedDetails.value.rawFiles.length,
                                    })
                                }}
                            </div>

                            <HistoryDiffViewer
                                :details="historyVm.selectedDetails.value"
                                :view-mode="historyVm.diffViewMode.value"
                                :is-busy="historyVm.isBusy.value"
                                @request-restore-entity="requestEntityRestore"
                            />
                        </div>
                    </template>
                </section>
            </div>
        </div>
    </div>
</template>
