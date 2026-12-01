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
const filterType = ref<string>('all')
const sortMode = ref<'newest' | 'name-asc' | 'name-desc' | 'size-desc'>('newest')
const renameValue = ref<string>('')
const isRenaming = ref<boolean>(false)
const isDeleting = ref<boolean>(false)
const isLoading = ref<boolean>(false)

function resolveExtension(asset: IProjectAssetItem): string {
    if (asset.extension) return asset.extension.toLowerCase()
    const idx = asset.fileName.lastIndexOf('.')
    return idx >= 0 ? asset.fileName.slice(idx + 1).toLowerCase() : ''
}

const filteredAssets = computed<IProjectAssetItem[]>(() => {
    const q = searchQuery.value.trim().toLowerCase()
    const ft = filterType.value.toLowerCase()

    const list = assets.value.filter(a => {
        if (q && !a.fileName.toLowerCase().includes(q)) return false
        if (ft !== 'all') {
            const ext = resolveExtension(a)
            if (ft === 'jpg') {
                if (ext !== 'jpg' && ext !== 'jpeg') return false
            } else if (ext !== ft) {
                return false
            }
        }
        return true
    })

    const sorted = [...list]
    if (sortMode.value === 'name-asc') {
        sorted.sort((a, b) => a.fileName.localeCompare(b.fileName))
    } else if (sortMode.value === 'name-desc') {
        sorted.sort((a, b) => b.fileName.localeCompare(a.fileName))
    } else if (sortMode.value === 'size-desc') {
        sorted.sort((a, b) => (b.size || 0) - (a.size || 0))
    } else {
        sorted.sort((a, b) => (b.modifiedAt || 0) - (a.modifiedAt || 0))
    }
    return sorted
})

async function loadAssets(preferredRelativePath?: string): Promise<void> {
    if (!window.electronAPI?.listImages) return
    isLoading.value = true
    try {
        const res = await window.electronAPI.listImages(projectVm.projectPath.value)
        if (res.success && Array.isArray(res.assets)) {
            assets.value = res.assets
            const targetPath = preferredRelativePath ?? selectedAsset.value?.relativePath
            if (targetPath) {
                selectedAsset.value =
                    assets.value.find(a => a.relativePath === targetPath) || null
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
            isDeleting.value = false
            void loadAssets()
        }
    }
)

function selectAssetItem(asset: IProjectAssetItem): void {
    selectedAsset.value = asset
    isRenaming.value = false
    isDeleting.value = false
}

async function handleImport(): Promise<void> {
    if (!window.electronAPI?.importImage) return
    const res = await window.electronAPI.importImage(projectVm.projectPath.value)
    if (res.success && !res.canceled) {
        toast.success(
            t('asset_manager.import_success_single', { name: res.fileName || '' })
        )
        await loadAssets(res.relativePath)
    }
}

function requestDelete(): void {
    if (!selectedAsset.value) return
    isRenaming.value = false
    isDeleting.value = true
}

async function confirmDelete(): Promise<void> {
    const asset = selectedAsset.value
    if (!asset || !window.electronAPI?.deleteAsset) return
    const res = await window.electronAPI.deleteAsset(
        asset.relativePath,
        projectVm.projectPath.value
    )
    if (res.success) {
        isDeleting.value = false
        selectedAsset.value = null
        toast.success(t('asset_manager.delete_success'))
        await loadAssets()
    } else if (res.error) {
        toast.error(res.error || t('asset_manager.delete_failed'))
    }
}

function startRename(asset: IProjectAssetItem): void {
    const dotIdx = asset.fileName.lastIndexOf('.')
    renameValue.value = dotIdx > 0 ? asset.fileName.slice(0, dotIdx) : asset.fileName
    isDeleting.value = false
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
        toast.success(t('asset_manager.rename_success'))
        await loadAssets(res.newRelativePath)
    } else if (res.error) {
        toast.error(res.error || t('asset_manager.rename_failed'))
    }
}

async function copyMarkdownTag(asset: IProjectAssetItem): Promise<void> {
    const mdTag = `![${asset.fileName}](${asset.relativePath})`
    try {
        await navigator.clipboard.writeText(mdTag)
        toast.success(t('asset_manager.copied_markdown_toast'))
    } catch {
        toast.info(`Markdown: ${mdTag}`)
    }
}

function openImageEditor(asset: IProjectAssetItem): void {
    modalCoordinator.openImageEditor({
        src: asset.assetUrl,
        originalRelativePath: asset.relativePath,
        onSave: () => {
            void loadAssets(asset.relativePath)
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
                        id="btn-asset-manager-upload"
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

            <div class="p-3 border-b border-[#2e3037] flex flex-wrap items-center gap-2.5">
                <input
                    id="asset-manager-search"
                    v-model="searchQuery"
                    type="text"
                    class="flex-1 min-w-[180px] bg-[#141517] border border-[#3f3f46] rounded px-3 py-1.5 text-xs text-white"
                    :placeholder="t('asset_manager.search_placeholder')"
                />
                <select
                    id="asset-manager-filter-type"
                    v-model="filterType"
                    class="bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-zinc-200"
                >
                    <option value="all">{{ t('asset_manager.filter_all') }}</option>
                    <option value="png">PNG</option>
                    <option value="jpg">JPG / JPEG</option>
                    <option value="webp">WEBP</option>
                    <option value="gif">GIF</option>
                    <option value="svg">SVG</option>
                </select>
                <select
                    id="asset-manager-sort"
                    v-model="sortMode"
                    class="bg-[#141517] border border-[#3f3f46] rounded px-2.5 py-1.5 text-xs text-zinc-200"
                >
                    <option value="newest">{{ t('asset_manager.sort_newest') }}</option>
                    <option value="name-asc">{{ t('asset_manager.sort_name_asc') }}</option>
                    <option value="name-desc">{{ t('asset_manager.sort_name_desc') }}</option>
                    <option value="size-desc">{{ t('asset_manager.sort_size_desc') }}</option>
                </select>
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
                        @click="selectAssetItem(asset)"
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

                <!-- Detail Panel: Placeholder when no asset is selected -->
                <div
                    v-if="!selectedAsset"
                    id="asset-detail-placeholder"
                    class="w-72 border-l border-[#2e3037] bg-[#16171a] p-6 flex flex-col items-center justify-center text-center text-xs text-zinc-500 shrink-0"
                >
                    {{ t('asset_manager.select_to_preview') }}
                </div>

                <!-- Detail Panel: Selected Asset Details -->
                <div
                    v-else
                    id="asset-detail-content"
                    class="w-72 border-l border-[#2e3037] bg-[#16171a] p-4 flex flex-col gap-3 shrink-0 overflow-y-auto"
                >
                    <div class="aspect-video bg-[#0e0f11] rounded border border-[#2e3037] flex items-center justify-center overflow-hidden shrink-0">
                        <img :src="selectedAsset.assetUrl" :alt="selectedAsset.fileName" class="max-w-full max-h-full object-contain" />
                    </div>
                    <div id="asset-detail-name" class="text-xs font-semibold break-all">{{ selectedAsset.fileName }}</div>
                    <div id="asset-detail-size" class="text-[11px] text-zinc-400">
                        {{ t('asset_manager.label_size') }} {{ formatAssetSize(selectedAsset.size) }}
                    </div>
                    <div class="text-[11px] text-zinc-400 space-y-0.5">
                        <div>{{ t('asset_manager.label_path') }}</div>
                        <div id="asset-detail-path" class="font-mono text-[10px] text-zinc-300 break-all">
                            {{ selectedAsset.relativePath }}
                        </div>
                    </div>

                    <div v-if="isRenaming" id="asset-rename-dialog" class="space-y-1.5 p-2.5 rounded bg-[#141517] border border-[#2e3037]">
                        <label class="block text-[10px] text-zinc-400">{{ t('asset_manager.rename_label') }}</label>
                        <input
                            id="asset-rename-input"
                            v-model="renameValue"
                            type="text"
                            class="w-full bg-[#1b1c20] border border-[#3f3f46] rounded px-2 py-1 text-xs text-white"
                            @keydown.enter.prevent="submitRename"
                        />
                        <div class="flex gap-1">
                            <button
                                id="btn-confirm-asset-rename"
                                type="button"
                                class="flex-1 py-1 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white cursor-pointer"
                                @click="submitRename"
                            >
                                {{ t('buttons.save') }}
                            </button>
                            <button
                                id="btn-cancel-asset-rename"
                                type="button"
                                class="px-2 py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-xs cursor-pointer"
                                @click="isRenaming = false"
                            >
                                {{ t('buttons.cancel') }}
                            </button>
                        </div>
                    </div>

                    <div v-if="isDeleting" id="asset-delete-dialog" class="space-y-2 p-2.5 rounded bg-rose-950/30 border border-rose-800/50">
                        <div class="text-xs font-medium text-rose-200">{{ t('asset_manager.delete_message') }}</div>
                        <div class="flex gap-1">
                            <button
                                id="btn-confirm-asset-delete"
                                type="button"
                                class="flex-1 py-1 rounded bg-rose-600 hover:bg-rose-500 text-xs text-white font-semibold cursor-pointer"
                                @click="confirmDelete"
                            >
                                {{ t('asset_manager.btn_delete_permanently') }}
                            </button>
                            <button
                                id="btn-cancel-asset-delete"
                                type="button"
                                class="px-2 py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-xs cursor-pointer"
                                @click="isDeleting = false"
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
                            id="btn-asset-action-copy-markdown"
                            type="button"
                            class="w-full py-1.5 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                            @click="copyMarkdownTag(selectedAsset)"
                        >
                            {{ t('asset_manager.action_copy_markdown') }}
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
                            @click="requestDelete"
                        >
                            {{ t('asset_manager.action_delete') }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
