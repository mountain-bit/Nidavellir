<script setup lang="ts">
import { useI18nViewModel } from '../../../ViewModel/useI18nViewModel'

defineProps<{
    projects: IRecentProject[]
    formatDate: (isoDate: string) => string
}>()

const emit = defineEmits<{
    openProject: [path: string]
}>()

const { t } = useI18nViewModel()
</script>

<template>
    <div
        id="recent-projects-list"
        class="flex flex-col gap-2 overflow-y-auto pr-2 custom-scrollbar"
        style="-webkit-app-region: no-drag"
    >
        <span v-if="projects.length === 0" class="text-sm text-zinc-500">
            {{ t('start_window.no_recent_projects') }}
        </span>

        <button
            v-for="project in projects"
            :key="project.path"
            type="button"
            class="group flex flex-col items-start gap-1.5 rounded-lg border border-transparent p-3 text-left transition-all hover:bg-zinc-800/60 hover:border-zinc-700/50 cursor-pointer"
            @click="emit('openProject', project.path)"
        >
            <div class="flex items-center gap-2 w-full">
                <app-icon
                    name="open"
                    class="w-3.5 h-3.5 text-zinc-500 group-hover:text-blue-400 transition-colors shrink-0"
                />
                <span class="text-sm font-medium text-zinc-300 group-hover:text-zinc-100 truncate">
                    {{ project.name }}
                </span>
            </div>
            <span class="text-xs text-zinc-500 truncate w-full pl-6">
                {{ project.path }}
            </span>
            <span class="text-[10px] text-zinc-600 mt-0.5 pl-6">
                {{ t('start_window.last_opened') }} {{ formatDate(project.lastOpened) }}
            </span>
        </button>
    </div>
</template>
