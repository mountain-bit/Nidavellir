<script setup lang="ts">
import { computed, ref } from 'vue'

import {
    FANTASY_AVATARS,
    getAvatarById,
    getAvatarName,
    isCustomAvatarPath,
} from '../../../../Services/character/NpcAvatarsCatalog'
import { useI18nViewModel, useModalCoordinator } from '../../../../ViewModel'

const props = withDefaults(
    defineProps<{
        modelValue: string
        assetPrefix?: string
        triggerId?: string
        pickerModalId?: string
        title?: string
        selectPortraitTitle?: string
    }>(),
    {
        assetPrefix: 'hero_avatar',
        triggerId: 'hero-avatar-trigger',
        pickerModalId: 'hero-avatar-picker-modal',
        title: undefined,
        selectPortraitTitle: undefined,
    }
)

const emit = defineEmits<{
    'update:modelValue': [value: string]
}>()

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()

const isPickerOpen = ref<boolean>(false)

const currentAvatar = computed(() => getAvatarById(props.modelValue || 'warrior'))
const isCustom = computed<boolean>(() => isCustomAvatarPath(props.modelValue))
const customFileName = computed<string>(() => {
    if (!isCustom.value) return ''
    const parts = props.modelValue.replace(/\\/g, '/').split('/')
    return parts[parts.length - 1] || props.modelValue
})

function openPicker(): void {
    isPickerOpen.value = true
}

function closePicker(): void {
    isPickerOpen.value = false
}

function selectSvgAvatar(id: string): void {
    emit('update:modelValue', id)
    closePicker()
}

async function pickFromAssets(): Promise<void> {
    const result = await modalCoordinator.requestAssetPick({
        prefix: props.assetPrefix,
        title: props.selectPortraitTitle || t('hero.select_portrait'),
        currentRelativePath: isCustom.value ? props.modelValue : undefined,
    })
    if (result?.relativePath) {
        emit('update:modelValue', result.relativePath)
        closePicker()
    }
}
</script>

<template>
    <div class="relative shrink-0">
        <button
            :id="triggerId"
            type="button"
            class="group relative w-16 h-16 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer overflow-hidden transition-all hover:ring-2 hover:ring-blue-500/70 focus:outline-none focus:ring-2 focus:ring-blue-500"
            :class="currentAvatar.isCustom ? 'p-0' : 'p-2'"
            :style="{
                color: currentAvatar.color,
                backgroundColor: currentAvatar.bgColor,
                borderColor: currentAvatar.borderColor,
            }"
            :title="t('hero.character_change')"
            :aria-label="t('hero.character_change')"
            @click="openPicker"
        >
            <span class="w-full h-full flex items-center justify-center" v-html="currentAvatar.svg"></span>
            <span
                class="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-medium text-white gap-0.5"
            >
                <app-icon name="edit" class="w-3.5 h-3.5"></app-icon>
            </span>
            <span
                class="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#141517]/90 border border-[#3f3f46] flex items-center justify-center text-zinc-300 group-hover:text-blue-300"
            >
                <app-icon name="edit" class="w-2.5 h-2.5"></app-icon>
            </span>
        </button>

        <!-- Avatar Selection Dialog -->
        <div
            v-if="isPickerOpen"
            :id="pickerModalId"
            class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            @click.self="closePicker"
        >
            <div
                class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden text-zinc-200 flex flex-col max-h-[85vh]"
            >
                <div
                    class="px-4 py-3 border-b border-[#2e3037] flex items-center justify-between bg-[#212226]"
                >
                    <h4 class="text-xs font-semibold text-zinc-100">
                        {{ title || t('hero.avatar_title') }}
                    </h4>
                    <button
                        id="btn-close-avatar-picker"
                        type="button"
                        class="text-zinc-400 hover:text-white cursor-pointer"
                        @click="closePicker"
                    >
                        <app-icon name="close" class="w-4 h-4"></app-icon>
                    </button>
                </div>

                <div class="p-4 space-y-4 overflow-y-auto text-xs">
                    <!-- SVG Avatars Grid -->
                    <div class="space-y-2">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('hero.avatar_svg_section') }}
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <button
                                v-for="av in FANTASY_AVATARS"
                                :key="av.id"
                                type="button"
                                :data-avatar-id="av.id"
                                class="flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-all cursor-pointer"
                                :class="
                                    !isCustom && modelValue === av.id
                                        ? 'border-blue-500 bg-blue-600/20 ring-1 ring-blue-500/60 text-blue-100'
                                        : 'border-[#2e3037] bg-[#141517] hover:border-zinc-500 text-zinc-300'
                                "
                                @click="selectSvgAvatar(av.id)"
                            >
                                <span
                                    class="w-10 h-10 rounded-lg border p-1.5 flex items-center justify-center"
                                    :style="{
                                        color: av.color,
                                        backgroundColor: av.bgColor,
                                        borderColor: av.borderColor,
                                    }"
                                    v-html="av.svg"
                                ></span>
                                <span class="text-[10px] truncate max-w-full">
                                    {{ getAvatarName(av) }}
                                </span>
                            </button>
                        </div>
                    </div>

                    <!-- Custom Asset Image Section -->
                    <div class="pt-3 border-t border-[#2e3037] space-y-2">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                            {{ t('hero.avatar_asset_section') }}
                        </div>
                        <div
                            v-if="isCustom"
                            class="flex items-center gap-2.5 p-2 rounded-lg bg-[#141517] border border-blue-500/50"
                        >
                            <div
                                class="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-[#3f3f46]"
                                v-html="currentAvatar.svg"
                            ></div>
                            <span class="text-xs text-zinc-200 truncate flex-1">{{
                                customFileName
                            }}</span>
                        </div>
                        <button
                            id="btn-pick-avatar-asset"
                            type="button"
                            class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#141517] hover:bg-[#23252c] border border-[#3f3f46] hover:border-blue-500 text-zinc-100 font-medium cursor-pointer transition-colors"
                            @click="pickFromAssets"
                        >
                            <app-icon name="image" class="w-4 h-4 text-blue-400"></app-icon>
                            <span>{{ t('hero.pick_from_assets') }}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
