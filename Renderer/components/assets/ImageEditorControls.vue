<script setup lang="ts">
import type { IImageAdjustments, ITransformOptions } from '../../../Modules/ImageEditor'
import { useI18nViewModel } from '../../../ViewModel'

const { t } = useI18nViewModel()

defineProps<{
    adjustments: IImageAdjustments
    transform: ITransformOptions
    targetWidth: number
    targetHeight: number
}>()

const emit = defineEmits<{
    'update:adjustments': [value: IImageAdjustments]
    'update:transform': [value: ITransformOptions]
    'update:targetWidth': [value: number]
    'update:targetHeight': [value: number]
    reset: []
}>()
</script>

<template>
    <div class="w-72 border-l border-[#2e3037] bg-[#16171a] p-4 flex flex-col gap-3 overflow-y-auto text-xs">
        <div class="font-semibold text-zinc-300 uppercase tracking-wider text-[10px]">
            {{ t('image_editor.tab_resize') }}
        </div>
        <div class="grid grid-cols-2 gap-2">
            <div>
                <label class="block text-[10px] text-zinc-400">{{ t('image_editor.width') }}</label>
                <input
                    type="number"
                    min="1"
                    :value="targetWidth"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @input="emit('update:targetWidth', Number(($event.target as HTMLInputElement).value) || 1)"
                />
            </div>
            <div>
                <label class="block text-[10px] text-zinc-400">{{ t('image_editor.height') }}</label>
                <input
                    type="number"
                    min="1"
                    :value="targetHeight"
                    class="w-full bg-[#141517] border border-[#3f3f46] rounded px-2 py-1 text-white"
                    @input="emit('update:targetHeight', Number(($event.target as HTMLInputElement).value) || 1)"
                />
            </div>
        </div>

        <div class="font-semibold text-zinc-300 uppercase tracking-wider text-[10px] pt-2">
            {{ t('image_editor.tab_adjust') }}
        </div>
        <label class="space-y-1">
            <span class="flex justify-between text-zinc-400">
                <span>{{ t('image_editor.brightness') }}</span><span>{{ adjustments.brightness }}%</span>
            </span>
            <input
                type="range"
                min="0"
                max="200"
                :value="adjustments.brightness"
                class="w-full"
                @input="
                    emit('update:adjustments', {
                        ...adjustments,
                        brightness: Number(($event.target as HTMLInputElement).value),
                    })
                "
            />
        </label>
        <label class="space-y-1">
            <span class="flex justify-between text-zinc-400">
                <span>{{ t('image_editor.contrast') }}</span><span>{{ adjustments.contrast }}%</span>
            </span>
            <input
                type="range"
                min="0"
                max="200"
                :value="adjustments.contrast"
                class="w-full"
                @input="
                    emit('update:adjustments', {
                        ...adjustments,
                        contrast: Number(($event.target as HTMLInputElement).value),
                    })
                "
            />
        </label>
        <label class="space-y-1">
            <span class="flex justify-between text-zinc-400">
                <span>{{ t('image_editor.saturation') }}</span><span>{{ adjustments.saturation }}%</span>
            </span>
            <input
                type="range"
                min="0"
                max="200"
                :value="adjustments.saturation"
                class="w-full"
                @input="
                    emit('update:adjustments', {
                        ...adjustments,
                        saturation: Number(($event.target as HTMLInputElement).value),
                    })
                "
            />
        </label>

        <div class="flex gap-2 pt-2">
            <button
                type="button"
                class="flex-1 py-1.5 rounded bg-[#2a2b32] hover:bg-[#34353e] cursor-pointer"
                @click="
                    emit('update:transform', {
                        ...transform,
                        rotation: (transform.rotation + 90) % 360,
                    })
                "
            >
                {{ t('image_editor.rotate_right') }}
            </button>
            <button
                type="button"
                class="flex-1 py-1.5 rounded bg-[#2a2b32] hover:bg-[#34353e] cursor-pointer"
                @click="emit('reset')"
            >
                {{ t('image_editor.reset_all') }}
            </button>
        </div>
    </div>
</template>
