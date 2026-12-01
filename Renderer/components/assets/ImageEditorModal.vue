<script setup lang="ts">
import { ref, watch } from 'vue'

import {
    DEFAULT_ADJUSTMENTS,
    DEFAULT_TRANSFORM,
    type IImageAdjustments,
    type ITransformOptions,
    processImageToCanvas,
    processImageToDataUrl,
} from '../../../Modules/ImageEditor'
import { detectMimeAndQuality } from '../../../Services'
import { toast } from '../../../Utils/ui/toast'
import { useI18nViewModel, useModalCoordinator, useProjectViewModel } from '../../../ViewModel'
import ImageEditorControls from './ImageEditorControls.vue'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
const projectVm = useProjectViewModel()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const loadedImg = ref<HTMLImageElement | null>(null)
const adjustments = ref<IImageAdjustments>({ ...DEFAULT_ADJUSTMENTS })
const transform = ref<ITransformOptions>({ ...DEFAULT_TRANSFORM })
const targetWidth = ref<number>(512)
const targetHeight = ref<number>(512)

function resetEditorState(): void {
    adjustments.value = { ...DEFAULT_ADJUSTMENTS }
    transform.value = { ...DEFAULT_TRANSFORM }
}

function redrawCanvas(): void {
    const canvas = canvasRef.value
    const img = loadedImg.value
    if (!canvas || !img) return
    const processed = processImageToCanvas(img, {
        transform: transform.value,
        adjustments: adjustments.value,
        resize: { width: targetWidth.value, height: targetHeight.value },
    })
    canvas.width = processed.width
    canvas.height = processed.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(processed, 0, 0)
}

watch(
    () => modalCoordinator.isImageEditorOpen.value,
    open => {
        if (!open) return
        const opts = modalCoordinator.imageEditorOptions.value
        if (!opts?.src) return
        resetEditorState()
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = (): void => {
            loadedImg.value = img
            targetWidth.value = img.naturalWidth || 512
            targetHeight.value = img.naturalHeight || 512
            redrawCanvas()
        }
        img.src = opts.src
    }
)

watch([adjustments, transform, targetWidth, targetHeight], () => {
    redrawCanvas()
})

async function handleSave(overwrite: boolean): Promise<void> {
    const img = loadedImg.value
    const canvas = canvasRef.value
    const opts = modalCoordinator.imageEditorOptions.value
    if ((!img && !canvas) || !window.electronAPI?.saveEditedImage) return
    const { mime, quality } = detectMimeAndQuality(opts?.originalRelativePath || 'image.png')
    const dataUrl = img
        ? processImageToDataUrl(img, {
              transform: transform.value,
              adjustments: adjustments.value,
              resize: { width: targetWidth.value, height: targetHeight.value },
              mimeType: mime,
              quality,
          })
        : canvas!.toDataURL(mime, quality)
    const res = await window.electronAPI.saveEditedImage({
        projectPath: projectVm.projectPath.value,
        dataUrl,
        originalRelativePath: opts?.originalRelativePath,
        overwrite,
    })
    if (res.success && res.relativePath && res.assetUrl && res.fileName) {
        toast.success(t('image_editor.success_saved'))
        opts?.onSave?.({
            relativePath: res.relativePath,
            fileName: res.fileName,
            assetUrl: res.assetUrl,
        })
        modalCoordinator.closeImageEditor()
    }
}
</script>

<template>
    <div
        v-if="modalCoordinator.isImageEditorOpen.value"
        id="image-editor-modal"
        class="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden text-zinc-200"
        >
            <div class="px-5 py-3.5 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]">
                <h3 class="text-sm font-semibold text-zinc-100">{{ t('image_editor.title') }}</h3>
                <button
                    type="button"
                    class="text-zinc-400 hover:text-white cursor-pointer"
                    @click="modalCoordinator.closeImageEditor()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <div class="flex-1 min-h-0 flex overflow-hidden">
                <div class="flex-1 bg-[#0e0f11] flex items-center justify-center p-6 overflow-auto">
                    <canvas ref="canvasRef" class="max-w-full max-h-full border border-[#2e3037]"></canvas>
                </div>
                <ImageEditorControls
                    v-model:adjustments="adjustments"
                    v-model:transform="transform"
                    v-model:target-width="targetWidth"
                    v-model:target-height="targetHeight"
                    @reset="resetEditorState"
                />
            </div>

            <div class="px-5 py-3 border-t border-[#2e3037] bg-[#141517] flex justify-end gap-2">
                <button
                    type="button"
                    class="px-3 py-1.5 rounded bg-[#222429] hover:bg-[#2c2e35] text-xs cursor-pointer"
                    @click="modalCoordinator.closeImageEditor()"
                >
                    {{ t('buttons.cancel') }}
                </button>
                <button
                    type="button"
                    class="px-3 py-1.5 rounded bg-zinc-700 hover:bg-zinc-600 text-xs text-white cursor-pointer"
                    @click="handleSave(false)"
                >
                    {{ t('image_editor.save_as_copy') }}
                </button>
                <button
                    type="button"
                    class="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs text-white font-medium cursor-pointer"
                    @click="handleSave(true)"
                >
                    {{ t('image_editor.overwrite') }}
                </button>
            </div>
        </div>
    </div>
</template>
