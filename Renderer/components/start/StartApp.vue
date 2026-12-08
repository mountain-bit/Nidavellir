<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { version as appVersion } from '../../../package.json'
import { useI18nViewModel } from '../../../ViewModel/useI18nViewModel'
import {
    type IStartWindowReactiveViewModel,
    useStartWindowViewModel,
} from '../../../ViewModel/useStartWindowViewModel'
import CreateProjectModal from './CreateProjectModal.vue'
import LanguageDropdown from './LanguageDropdown.vue'
import RecentProjectsList from './RecentProjectsList.vue'

const props = defineProps<{
    vm?: IStartWindowReactiveViewModel
}>()

const viewModel = props.vm ?? useStartWindowViewModel()
const { t } = useI18nViewModel()

function handleDocumentClick(): void {
    viewModel.closeSettingsDropdown()
}

function handleDocumentKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
        viewModel.closeNewProjectModal()
        viewModel.closeSettingsDropdown()
    }
}

onMounted(async () => {
    document.addEventListener('click', handleDocumentClick)
    document.addEventListener('keydown', handleDocumentKeydown)
    await viewModel.init()
})

onBeforeUnmount(() => {
    document.removeEventListener('click', handleDocumentClick)
    document.removeEventListener('keydown', handleDocumentKeydown)
})
</script>

<template>
    <div
        class="flex w-full max-w-4xl h-[550px] rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden relative"
    >
        <button
            id="btn-close-app"
            type="button"
            class="absolute top-4 right-4 text-zinc-500 hover:text-red-400 transition-colors z-50 cursor-pointer"
            :aria-label="t('common.close_app')"
            style="-webkit-app-region: no-drag"
            @click="viewModel.closeApp()"
        >
            <app-icon name="close" class="w-5 h-5" />
        </button>

        <div
            class="relative flex w-1/2 flex-col p-10 border-r border-zinc-800 bg-zinc-950/80 z-10"
            style="-webkit-app-region: no-drag"
        >
            <div class="flex items-center gap-4 mb-12">
                <div
                    class="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-900 border border-zinc-700 text-[#8fa8c2] text-2xl font-bold shadow-sm"
                >
                    §
                </div>
                <div>
                    <h1 class="text-2xl font-semibold tracking-tight text-zinc-50">Nidavellir</h1>
                    <p class="text-xs text-zinc-400">
                        {{ t('start_window.app_subtitle') }}
                    </p>
                </div>
            </div>

            <div class="flex-1">
                <h2 class="mb-5 text-xs font-semibold text-zinc-500 uppercase tracking-widest">
                    {{ t('start_window.get_started') }}
                </h2>

                <div class="flex flex-col gap-3">
                    <button
                        id="btn-create-project"
                        type="button"
                        class="inline-flex h-10 items-center justify-start rounded-md bg-zinc-50 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-200 focus:outline-none focus:ring-2 focus:ring-zinc-400 focus:ring-offset-2 focus:ring-offset-zinc-950 w-full gap-3 shadow-sm cursor-pointer"
                        @click="viewModel.openNewProjectModal()"
                    >
                        <app-icon name="plus" class="w-4 h-4 text-zinc-700" />
                        <span>{{ t('start_window.create_project') }}</span>
                    </button>

                    <button
                        id="btn-open-project"
                        type="button"
                        class="inline-flex h-10 items-center justify-start rounded-md border border-zinc-800 bg-zinc-900 px-4 text-sm font-medium transition-colors hover:bg-zinc-800 hover:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-400 focus:ring-offset-2 focus:ring-offset-zinc-950 w-full gap-3 text-zinc-300 cursor-pointer"
                        @click="viewModel.openProject()"
                    >
                        <app-icon name="open" class="w-4 h-4 text-zinc-400" />
                        <span>{{ t('start_window.open_project') }}</span>
                    </button>

                    <button
                        id="btn-restore-project"
                        type="button"
                        class="inline-flex h-10 items-center justify-start rounded-md border border-zinc-800 bg-zinc-900 px-4 text-sm font-medium transition-colors hover:bg-zinc-800 hover:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-400 focus:ring-offset-2 focus:ring-offset-zinc-950 w-full gap-3 text-zinc-300 cursor-pointer"
                        @click="viewModel.restoreProjectZip()"
                    >
                        <app-icon name="import" class="w-4 h-4 text-amber-400" />
                        <span>{{ t('start_window.restore_project') }}</span>
                    </button>
                </div>
            </div>

            <div class="mt-auto flex items-center justify-between text-xs text-zinc-500">
                <div>
                    <span>{{ t('start_window.version') }}</span>
                    <span id="app-version"> {{ appVersion }}</span>
                </div>

                <LanguageDropdown
                    :is-open="viewModel.isSettingsDropdownOpen.value"
                    :active-locale="viewModel.locale.value"
                    @toggle="viewModel.toggleSettingsDropdown()"
                    @select-locale="loc => viewModel.changeLocale(loc)"
                />
            </div>
        </div>

        <div class="relative flex w-1/2 flex-col p-10 bg-zinc-900/40 z-10">
            <h2 class="mb-5 text-xs font-semibold text-zinc-500 uppercase tracking-widest">
                {{ t('start_window.recent_projects') }}
            </h2>

            <RecentProjectsList
                :projects="viewModel.recentProjects.value"
                :format-date="viewModel.formatLastOpened"
                @open-project="path => viewModel.openProject(path)"
            />
        </div>
    </div>

    <CreateProjectModal
        :is-open="viewModel.isNewProjectModalOpen.value"
        :project-name="viewModel.projectName.value"
        :selected-folder="viewModel.selectedProjectPath.value"
        :can-submit="viewModel.canSubmitNewProject.value"
        @close="viewModel.closeNewProjectModal()"
        @browse-folder="viewModel.chooseFolder()"
        @update-name="name => viewModel.setProjectName(name)"
        @submit="viewModel.submitNewProject()"
    />
</template>
