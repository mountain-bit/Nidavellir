<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'

import { formatAssetSize } from '../../../Services/assets/AssetHelperService'
import type { GitCommitMode } from '../../../types/ipc'
import {
    useI18nViewModel,
    useModalCoordinator,
    useProjectActionsViewModel,
    useProjectHistoryViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'

const workspaceVm = useWorkspaceViewModel()
const projectActions = useProjectActionsViewModel()
const modalCoordinator = useModalCoordinator()
const historyVm = useProjectHistoryViewModel()
const { locale, t } = useI18nViewModel()

const gitFormattedSize = computed<string>(() => {
    const bytes = historyVm.repoStatus.value?.gitSizeBytes ?? 0
    return formatAssetSize(bytes)
})

const gitLastSavedText = computed<string>(() => {
    const ts = historyVm.repoStatus.value?.lastCommit?.timestamp
    if (!ts) return ''
    try {
        return new Date(ts).toLocaleString(locale.value || 'pl', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        })
    } catch {
        return ''
    }
})

function handleOpenHistoryModal(): void {
    modalCoordinator.openProjectHistory()
}

function handleGitEnabledChange(e: Event): void {
    const enabled = (e.target as HTMLInputElement).checked
    void historyVm.updateSettings({ enabled })
}

function handleGitCommitModeChange(e: Event): void {
    const commitMode = (e.target as HTMLSelectElement).value as GitCommitMode
    void historyVm.updateSettings({ commitMode })
}

function handleGitTrackAssetsChange(e: Event): void {
    const trackAssets = (e.target as HTMLInputElement).checked
    void historyVm.updateSettings({ trackAssets })
}

watch(
    () => workspaceVm.activeLeftTab.value,
    tab => {
        if (tab === 'settings') {
            void historyVm.refreshStatus()
        }
    }
)

watch(
    () => projectActions.saveVisualState.value,
    state => {
        if (state === 'saved' && workspaceVm.activeLeftTab.value === 'settings') {
            void historyVm.refreshStatus()
        }
    }
)

onMounted(() => {
    if (workspaceVm.activeLeftTab.value === 'settings') {
        void historyVm.refreshStatus()
    }
})
</script>

<template>
    <div id="settings-git-section" class="pt-2.5 space-y-2.5 border-t border-[#2d2d32]">
        <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-[#d4d4d8] flex items-center gap-1.5">
                <app-icon name="history" class="w-3.5 h-3.5 text-blue-400"></app-icon>
                <span>{{
                    t('settings.git_section_title') || 'Historia zmian projektu (Git)'
                }}</span>
            </span>
            <span
                class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border"
                :class="
                    historyVm.gitSettings.value.enabled
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                "
            >
                <span
                    class="w-1.5 h-1.5 rounded-full"
                    :class="
                        historyVm.gitSettings.value.enabled ? 'bg-emerald-400' : 'bg-zinc-500'
                    "
                ></span>
                {{
                    historyVm.gitSettings.value.enabled
                        ? t('settings.git_status_active') || 'Aktywna'
                        : t('settings.git_status_paused') || 'Wstrzymana'
                }}
            </span>
        </div>

        <div
            v-if="historyVm.repoStatus.value"
            id="settings-git-status-summary"
            class="p-2 rounded bg-[#18181b] border border-[#2e3037] text-[11px] space-y-0.5"
        >
            <div class="flex items-center justify-between text-zinc-300">
                <span>{{
                    t('settings.git_versions_count', {
                        count: historyVm.totalCommits.value,
                    })
                }}</span>
                <span class="font-mono text-[10px] text-zinc-400">{{ gitFormattedSize }}</span>
            </div>
            <div v-if="gitLastSavedText" class="text-[10px] text-zinc-500 truncate">
                {{ t('settings.git_last_saved', { time: gitLastSavedText }) }}
            </div>
        </div>

        <button
            id="btn-settings-open-history"
            type="button"
            class="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition-colors cursor-pointer"
            @click="handleOpenHistoryModal"
        >
            <app-icon name="history" class="w-3.5 h-3.5"></app-icon>
            <span>{{ t('settings.git_open_history_btn') || 'Otwórz panel historii zmian' }}</span>
        </button>

        <div class="space-y-1">
            <label class="flex items-center gap-2 cursor-pointer">
                <input
                    id="settings-git-enabled"
                    type="checkbox"
                    :checked="historyVm.gitSettings.value.enabled"
                    class="rounded accent-blue-500 cursor-pointer"
                    @change="handleGitEnabledChange"
                />
                <span class="text-[#d4d4d8]">{{
                    t('settings.git_enabled_label') || 'Automatyczna historia zmian'
                }}</span>
            </label>
            <p class="text-[10px] text-[#71717a] leading-tight ml-5">
                {{
                    t('settings.git_enabled_help') ||
                    'Automatycznie tworzy czyste migawki Git podczas zapisywania projektu.'
                }}
            </p>
        </div>

        <div class="space-y-1">
            <label for="settings-git-commit-mode" class="block font-medium text-[#d4d4d8]">
                {{ t('settings.git_commit_mode_label') || 'Tryb grupowania zapisów' }}
            </label>
            <select
                id="settings-git-commit-mode"
                :value="historyVm.gitSettings.value.commitMode"
                :disabled="!historyVm.gitSettings.value.enabled"
                class="w-full bg-[#18181b] border border-[#3f3f46] rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-50"
                @change="handleGitCommitModeChange"
            >
                <option value="smart">
                    {{ t('settings.git_mode_smart') || 'Inteligentne grupowanie (zalecane)' }}
                </option>
                <option value="every_save">
                    {{ t('settings.git_mode_every_save') || 'Każdy zapis osobno' }}
                </option>
                <option value="checkpoints_and_autosave">
                    {{ t('settings.git_mode_checkpoints') || 'Tylko punkty kontrolne i auto-zapis' }}
                </option>
            </select>
        </div>

        <label class="flex items-center gap-2 cursor-pointer">
            <input
                id="settings-git-track-assets"
                type="checkbox"
                :checked="historyVm.gitSettings.value.trackAssets"
                class="rounded accent-blue-500 cursor-pointer"
                @change="handleGitTrackAssetsChange"
            />
            <span class="text-[#d4d4d8]">{{
                t('settings.git_track_assets_label') || 'Śledź zmiany w plikach graficznych'
            }}</span>
        </label>
    </div>
</template>
