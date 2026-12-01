<script setup lang="ts">
import { useI18nViewModel, useModalCoordinator } from '../../../ViewModel'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
</script>

<template>
    <!-- Unsaved Changes Confirmation Dialog -->
    <div
        id="unsaved-changes-modal"
        class="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4 transition-opacity duration-150"
        :class="{ hidden: !modalCoordinator.isUnsavedChangesOpen.value }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col scale-100 transition-transform"
        >
            <!-- Header -->
            <div class="px-5 py-4 border-b border-[#2e3037] flex items-center gap-3 bg-[#212226]">
                <div
                    class="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0"
                >
                    <app-icon name="alert-triangle" class="w-5 h-5 text-amber-400"></app-icon>
                </div>
                <div class="flex-1 min-w-0">
                    <h3 id="unsaved-changes-title" class="text-sm font-semibold text-zinc-100">
                        {{
                            modalCoordinator.unsavedChangesOptions.value?.title ||
                            t('unsaved_changes.title')
                        }}
                    </h3>
                    <p id="unsaved-changes-subtitle" class="text-[11px] text-zinc-400 mt-0.5">
                        {{
                            modalCoordinator.unsavedChangesOptions.value?.subtitle ||
                            t('unsaved_changes.subtitle')
                        }}
                    </p>
                </div>
                <button
                    id="btn-unsaved-close"
                    type="button"
                    class="text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                    :title="t('buttons.close')"
                    @click="modalCoordinator.resolveUnsavedConfirmation('cancel')"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <!-- Body -->
            <div class="p-5 text-xs text-zinc-300 leading-relaxed bg-[#16171a]">
                <p id="unsaved-changes-message" class="text-zinc-300">
                    {{
                        modalCoordinator.unsavedChangesOptions.value?.message ||
                        t('unsaved_changes.default_message')
                    }}
                </p>
            </div>

            <!-- Footer with 3 buttons: Cancel, Don't save, Save -->
            <div
                class="px-5 py-3.5 bg-[#141517] border-t border-[#2e3037] flex items-center justify-between gap-2"
            >
                <button
                    id="btn-unsaved-cancel"
                    type="button"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-[#222429] hover:bg-[#2c2e35] transition-all cursor-pointer border border-[#2e3037]"
                    @click="modalCoordinator.resolveUnsavedConfirmation('cancel')"
                >
                    {{
                        modalCoordinator.unsavedChangesOptions.value?.cancelLabel ||
                        t('unsaved_changes.btn_cancel')
                    }}
                </button>
                <div class="flex items-center gap-2">
                    <button
                        id="btn-unsaved-dont-save"
                        type="button"
                        class="px-3.5 py-1.5 rounded-lg text-xs font-medium text-red-300 hover:text-white bg-red-950/40 hover:bg-red-800/80 border border-red-800/50 hover:border-red-700 transition-all cursor-pointer shadow-sm"
                        @click="modalCoordinator.resolveUnsavedConfirmation('dont_save')"
                    >
                        {{
                            modalCoordinator.unsavedChangesOptions.value?.dontSaveLabel ||
                            t('unsaved_changes.btn_dont_save')
                        }}
                    </button>
                    <button
                        id="btn-unsaved-save"
                        type="button"
                        class="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#3d4e61] hover:bg-[#485c72] border border-[#4a5e74] transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                        @click="modalCoordinator.resolveUnsavedConfirmation('save')"
                    >
                        {{
                            modalCoordinator.unsavedChangesOptions.value?.saveLabel ||
                            t('unsaved_changes.btn_save')
                        }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
