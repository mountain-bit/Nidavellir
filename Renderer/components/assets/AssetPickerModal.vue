<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useI18nViewModel, useModalCoordinator, useProjectViewModel } from '../../../ViewModel'
import type { IProjectAssetItem } from './AssetManagerModal.vue'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()

const assets = ref<IProjectAssetItem[]>([])
const query = ref<string>('')

const filtered = computed<IProjectAssetItem[]>(() => {
    const q = query.value.trim().toLowerCase()
    return q ? assets.value.filter(a => a.fileName.toLowerCase().includes(q)) : assets.value
})

async function loadAssets(): Promise<void> {
    if (!window.electronAPI?.listImages) return
    const res = await window.electronAPI.listImages(projectVm.projectPath.value)
    if (res.success && Array.isArray(res.assets)) {
        assets.value = res.assets
    }
}

watch(
    () => modalCoordinator.isAssetPickerOpen.value,
    open => {
        if (open) {
            query.value = ''
            void loadAssets()
        }
    }
)

function pick(asset: IProjectAssetItem): void {
    modalCoordinator.resolveAssetPick({
        relativePath: asset.relativePath,
        fileName: asset.fileName,
        assetUrl: asset.assetUrl,
    })
}

async function importNew(): Promise<void> {
    if (!window.electronAPI?.importImage) return
    const res = await window.electronAPI.importImage(
        projectVm.projectPath.value,
        modalCoordinator.assetPickerOptions.value.prefix
    )
    if (res.success && !res.canceled && res.relativePath && res.assetUrl && res.fileName) {
        modalCoordinator.resolveAssetPick({
            relativePath: res.relativePath,
            fileName: res.fileName,
            assetUrl: res.assetUrl,
        })
    }
}
</script>

<template>
    <div
        v-if="modalCoordinator.isAssetPickerOpen.value"
        id="asset-picker-modal"
        class="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <div class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 class="text-sm font-semibold text-zinc-100">
                    {{ modalCoordinator.assetPickerOptions.value.title || t('asset_picker.title') }}
                </h3>
                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        class="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white cursor-pointer"
                        @click="importNew"
                    >
                        + {{ t('asset_picker.upload_new') }}
                    </button>
                    <button
                        type="button"
                        class="text-zinc-400 hover:text-white cursor-pointer"
                        @click="modalCoordinator.resolveAssetPick(null)"
                    >
                        <app-icon name="close" class="w-4 h-4"></app-icon>
                    </button>
                </div>
            </div>
            <div class="p-3 border-b border-[#2e3037]">
                <input
                    v-model="query"
                    type="text"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-3 py-1.5 text-xs text-white"
                    :placeholder="t('asset_picker.search_placeholder')"
                />
            </div>
            <div class="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                    v-for="asset in filtered"
                    :key="asset.relativePath"
                    type="button"
                    class="text-left rounded-lg border border-[#2e3037] hover:border-blue-500 p-2 bg-[#141517] cursor-pointer"
                    @click="pick(asset)"
                >
                    <div class="aspect-square bg-[#0e0f11] rounded overflow-hidden flex items-center justify-center mb-1">
                        <img :src="asset.assetUrl" :alt="asset.fileName" class="max-w-full max-h-full object-contain" />
                    </div>
                    <div class="text-xs truncate">{{ asset.fileName }}</div>
                </button>
                <div
                    v-if="filtered.length === 0"
                    class="col-span-full text-center py-10 text-xs text-zinc-500"
                >
                    {{ t('asset_picker.empty_title') }}
                </div>
            </div>
        </div>
    </div>
</template>
