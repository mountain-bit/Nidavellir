<script setup lang="ts">
import { computed } from 'vue'

import { useI18nViewModel, useWorkspaceViewModel } from '../../../ViewModel'
import MarkdownEditorWorkspace from './MarkdownEditorWorkspace.vue'
import StoryGraphWorkspace from './StoryGraphWorkspace.vue'

const workspaceVm = useWorkspaceViewModel()
const { t } = useI18nViewModel()

const isGraphMode = computed<boolean>(() => workspaceVm.mainViewMode.value === 'graph')
</script>

<template>
    <main
        class="flex-1 flex flex-col min-w-0 bg-[#18181b] overflow-hidden"
        aria-label="Obszar roboczy"
    >
        <div
            id="workspace-top-bar"
            class="flex items-center justify-between bg-[#202023] border-b border-[#333338] h-9 px-3 shrink-0"
        >
            <div
                id="workspace-mode-title-container"
                class="flex items-center gap-2 text-xs text-[#a1a1aa]"
            >
                <span
                    id="workspace-mode-title"
                    class="font-medium text-white flex items-center gap-1.5"
                >
                    <app-icon
                        :name="isGraphMode ? 'graph' : 'markdown'"
                        class="w-3.5 h-3.5"
                        :class="isGraphMode ? 'text-blue-400' : 'text-amber-400'"
                    ></app-icon>
                    <span>{{
                        isGraphMode
                            ? t('graph.title') || 'Graf historii'
                            : t('view_mode.text') || 'Edytor tekstu'
                    }}</span>
                </span>
                <span class="text-[#52525b]">/</span>
                <span class="text-[11px] text-[#71717a]">{{
                    isGraphMode
                        ? t('graph.instruction') ||
                          'Przeciągaj węzły, aby uporządkować sceny i połączenia'
                        : t('editor.empty_state_hint') || 'Edytuj treść i formatowanie Markdown'
                }}</span>
            </div>

            <div class="flex items-center gap-1">
                <button
                    id="view-mode-graph-btn"
                    class="px-2.5 py-1 text-xs rounded flex items-center gap-1.5 cursor-pointer"
                    :class="
                        isGraphMode
                            ? 'bg-[#2e2e33] text-white'
                            : 'bg-transparent text-[#a1a1aa] hover:bg-[#2e2e33] hover:text-white'
                    "
                    type="button"
                    title="Widok Grafu Historii"
                    @click="workspaceVm.setMainViewMode('graph')"
                >
                    <app-icon name="graph" class="w-3.5 h-3.5 text-blue-400"></app-icon>
                    <span>{{ t('view_mode.graph') || 'Graf' }}</span>
                </button>
                <button
                    id="view-mode-markdown-btn"
                    class="px-2.5 py-1 text-xs rounded flex items-center gap-1.5 cursor-pointer"
                    :class="
                        !isGraphMode
                            ? 'bg-[#2e2e33] text-white'
                            : 'bg-transparent text-[#a1a1aa] hover:bg-[#2e2e33] hover:text-white'
                    "
                    type="button"
                    title="Widok Edytora Markdown"
                    @click="workspaceVm.setMainViewMode('markdown')"
                >
                    <app-icon name="markdown" class="w-3.5 h-3.5 text-gray-400"></app-icon>
                    <span>{{ t('view_mode.text') || 'Tekst' }}</span>
                </button>
            </div>
        </div>
        <StoryGraphWorkspace v-show="isGraphMode" />
        <MarkdownEditorWorkspace v-show="!isGraphMode" />
    </main>
</template>
