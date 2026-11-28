<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { formatAssetSize } from '../../../Services/assets/AssetHelperService'
import { toast } from '../../../Utils/ui/toast'
import { useI18nViewModel, useModalCoordinator, useProjectViewModel } from '../../../ViewModel'

export interface IProjectAssetItem {
    relativePath: string
    fileName: string
    assetUrl: string
    size?: number
    modifiedAt?: number
    extension?: string
}

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()

const assets = ref<IProjectAssetItem[]>([])
const selectedAsset = ref<IProjectAssetItem | null>(null)
const searchQuery = ref<string>('')
const renameValue = ref<string>('')
const isRenaming = ref<boolean>(false)
const isLoading = ref<boolean>(false)

const filteredAssets = computed<IProjectAssetItem[]>(() => {
    const q = searchQuery.value.trim().toLowerCase()
    return q ? assets.value.filter(a => a.fileName.toLowerCase().includes(q)) : assets.value
})

async function loadAssets(): Promise<void> {
    if (!window.electronAPI?.listImages) return
    isLoading.value = true
    try {
        const res = await window.electronAPI.listImages(projectVm.projectPath.value)
        if (res.success && Array.isArray(res.assets)) {
            assets.value = res.assets
            if (selectedAsset.value) {
                selectedAsset.value =
                    assets.value.find(a => a.relativePath === selectedAsset.value?.relativePath) ||
                    null
            }
        }
    } finally {
        isLoading.value = false
    }
}

watch(
    () => modalCoordinator.isAssetManagerOpen.value,
    open => {
        if (open) {
            selectedAsset.value = null
            isRenaming.value = false
            void loadAssets()
        }
    }
)

async function handleImport(): Promise<void> {
    if (!window.electronAPI?.importImage) return
    const res = await window.electronAPI.importImage(projectVm.projectPath.value)
    if (res.success && !res.canceled) {
        toast.success('Zaimportowano grafikę')
        await loadAssets()
    }
}

async function handleDelete(asset: IProjectAssetItem): Promise<void> {
    if (!window.electronAPI?.deleteAsset) return
    const res = await window.electronAPI.deleteAsset(
        asset.relativePath,
        projectVm.projectPath.value
    )
    if (res.success) {
        toast.success('Usunięto plik')
        selectedAsset.value = null
        await loadAssets()
    }
}

function startRename(asset: IProjectAssetItem): void {
    renameValue.value = asset.fileName
    isRenaming.value = true
}

async function submitRename(): Promise<void> {
    if (!selectedAsset.value || !renameValue.value.trim() || !window.electronAPI?.renameAsset) {
        return
    }
    const res = await window.electronAPI.renameAsset(
        selectedAsset.value.relativePath,
        renameValue.value.trim(),
        projectVm.projectPath.value
    )
    if (res.success) {
        isRenaming.value = false
        toast.success('Zmieniono nazwę pliku')
        await loadAssets()
    }
}

function openImageEditor(asset: IProjectAssetItem): void {
    modalCoordinator.openImageEditor({
        src: asset.assetUrl,
        originalRelativePath: asset.relativePath,
        onSave: () => {
            void loadAssets()
        },
    })
}
</script>

<template>
    <div
        v-if="modalCoordinator.isAssetManagerOpen.value"
        id="asset-manager-modal"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <div class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 class="text-sm font-semibold text-zinc-100">{{ t('asset_manager.title') }}</h3>
                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        class="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-medium cursor-pointer"
                        @click="handleImport"
                    >
                        + {{ t('asset_manager.add_assets') }}
                    </button>
                    <button
                        id="btn-close-asset-manager-modal"
                        type="button"
                        class="text-zinc-400 hover:text-white p-1 cursor-pointer"
                        @click="modalCoordinator.closeAssetManager()"
                    >
                        <app-icon name="close" class="w-4 h-4"></app-icon>
                    </button>
                </div>
            </div>

            <div class="p-3 border-b border-[#2e3037] flex items-center gap-3">
                <input
                    id="asset-manager-search"
                    v-model="searchQuery"
                    type="text"
                    class="flex-1 bg-[#141517] border border-[#3f3f46] rounded px-3 py-1.5 text-xs text-white"
                    :placeholder="t('asset_manager.search_placeholder')"
                />
                <span id="asset-manager-count-badge" class="text-xs text-zinc-400">{{
                    t('asset_manager.files_count', { count: filteredAssets.length, size: '' }).replace(' ()', '')
                }}</span>
            </div>

            <div class="flex-1 min-h-0 flex overflow-hidden">
                <div
                    id="asset-manager-grid"
                    class="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 content-start"
                >
                    <button
                        v-for="asset in filteredAssets"
                        :key="asset.relativePath"
                        :data-asset-path="asset.relativePath"
                        type="button"
                        class="group text-left rounded-lg border p-2 bg-[#141517] hover:border-blue-500/60 transition-colors cursor-pointer"
                        :class="
                            selectedAsset?.relativePath === asset.relativePath
                                ? 'border-blue-500 ring-1 ring-blue-500/40'
                                : 'border-[#2e3037]'
                        "
                        @click="selectedAsset = asset"
                    >
                        <div class="aspect-square bg-[#0e0f11] rounded overflow-hidden flex items-center justify-center mb-1.5">
                            <img :src="asset.assetUrl" :alt="asset.fileName" class="max-w-full max-h-full object-contain" />
                        </div>
                        <div class="text-xs font-medium truncate text-zinc-200">{{ asset.fileName }}</div>
                        <div class="text-[10px] text-zinc-500">{{ formatAssetSize(asset.size) }}</div>
                    </button>
                    <div
                        v-if="!isLoading && filteredAssets.length === 0"
                        id="asset-manager-empty"
                        class="col-span-full text-center py-12 text-xs text-zinc-500"
                    >
                        {{ t('asset_manager.empty_title') }}
                    </div>
                </div>

                <div
                    v-if="selectedAsset"
                    id="asset-detail-content"
                    class="w-72 border-l border-[#2e3037] bg-[#16171a] p-4 flex flex-col gap-3 shrink-0"
                >
                    <div class="aspect-video bg-[#0e0f11] rounded border border-[#2e3037] flex items-center justify-center overflow-hidden">
                        <img :src="selectedAsset.assetUrl" :alt="selectedAsset.fileName" class="max-w-full max-h-full object-contain" />
                    </div>
                    <div id="asset-detail-name" class="text-xs font-semibold break-all">{{ selectedAsset.fileName }}</div>
                    <div id="asset-detail-size" class="text-[11px] text-zinc-400">
                        {{ t('asset_manager.label_size') }} {{ formatAssetSize(selectedAsset.size) }}
                    </div>

                    <div v-if="isRenaming" id="asset-rename-dialog" class="space-y-1.5">
                        <input
                            id="asset-rename-input"
                            v-model="renameValue"
                            type="text"
                            class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white"
                        />
                        <div class="flex gap-1">
                            <button
                                id="btn-confirm-asset-rename"
                                type="button"
                                class="flex-1 py-1 rounded bg-blue-600 text-xs text-white cursor-pointer"
                                @click="submitRename"
                            >
                                {{ t('buttons.save') }}
                            </button>
                            <button
                                id="btn-cancel-asset-rename"
                                type="button"
                                class="px-2 py-1 rounded bg-zinc-700 text-xs cursor-pointer"
                                @click="isRenaming = false"
                            >
                                {{ t('buttons.cancel') }}
                            </button>
                        </div>
                    </div>

                    <div class="flex flex-col gap-1.5 mt-auto">
                        <button
                            type="button"
                            class="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white cursor-pointer"
                            @click="openImageEditor(selectedAsset)"
                        >
                            {{ t('asset_manager.action_edit_image') }}
                        </button>
                        <button
                            id="btn-asset-action-rename"
                            type="button"
                            class="w-full py-1.5 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                            @click="startRename(selectedAsset)"
                        >
                            {{ t('asset_manager.action_rename') }}
                        </button>
                        <button
                            id="btn-asset-action-delete"
                            type="button"
                            class="w-full py-1.5 rounded bg-rose-950/60 hover:bg-rose-800/80 text-rose-200 text-xs cursor-pointer"
                            @click="handleDelete(selectedAsset)"
                        >
                            {{ t('asset_manager.action_delete') }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
