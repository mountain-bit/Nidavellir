<script setup lang="ts">
import { useI18nViewModel, useModalCoordinator } from '../../../ViewModel'

const { t } = useI18nViewModel()
const modalCoordinator = useModalCoordinator()
</script>

<template>
    <div
        id="modal-help-shortcuts"
        class="fixed inset-0 bg-black/75 backdrop-blur-sm z-[90] flex items-center justify-center p-4 transition-opacity duration-150"
        :class="{ hidden: !modalCoordinator.isHelpShortcutsOpen.value }"
        role="dialog"
        aria-modal="true"
        @click.self="modalCoordinator.closeHelpShortcuts()"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl max-w-xl w-full flex flex-col overflow-hidden"
        >
            <div
                class="px-5 py-4 border-b border-[#2e3037] bg-[#212226] flex items-center justify-between"
            >
                <div class="flex items-center gap-2.5">
                    <div
                        class="w-8 h-8 rounded-lg bg-[#3d4e61]/25 border border-[#4a5e74]/40 flex items-center justify-center shrink-0"
                    >
                        <app-icon name="help" class="w-4 h-4 text-[#9bb7d4]"></app-icon>
                    </div>
                    <div>
                        <h3 class="text-sm font-semibold text-zinc-100">
                            {{ t('help_modal.title') }}
                        </h3>
                        <p class="text-[11px] text-zinc-400">
                            {{ t('help_modal.subtitle') }}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    id="btn-close-help-modal"
                    class="text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                    @click="modalCoordinator.closeHelpShortcuts()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <div class="p-5 overflow-y-auto max-h-[65vh] space-y-4 text-xs">
                <div>
                    <h4
                        class="font-semibold text-[#9bb7d4] uppercase tracking-wider text-[11px] mb-2"
                    >
                        {{ t('help_modal.section_project') }}
                    </h4>
                    <div class="grid grid-cols-2 gap-2 text-zinc-300">
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.save_project') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + S</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.open_project') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + O</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.undo') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + Z</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.redo') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + Y</kbd
                            >
                        </div>
                    </div>
                </div>

                <div>
                    <h4
                        class="font-semibold text-[#8ec8ad] uppercase tracking-wider text-[11px] mb-2"
                    >
                        {{ t('help_modal.section_workspace') }}
                    </h4>
                    <div class="grid grid-cols-2 gap-2 text-zinc-300">
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.view_graph') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + 1</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.view_editor') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + 2</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.left_panel') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + B</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.right_panel') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + Alt + B</kbd
                            >
                        </div>
                    </div>
                </div>

                <div>
                    <h4
                        class="font-semibold text-[#d6a86c] uppercase tracking-wider text-[11px] mb-2"
                    >
                        {{ t('help_modal.section_tools') }}
                    </h4>
                    <div class="grid grid-cols-2 gap-2 text-zinc-300">
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.game_rules') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >F3</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.playtest') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >F5</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.validate_graph') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >F7</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.quick_search') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >Ctrl + P</kbd
                            >
                        </div>
                        <div
                            class="flex items-center justify-between p-2 rounded bg-[#17181b] border border-[#2e3037]"
                        >
                            <span>{{ t('help_modal.help_shortcuts') }}</span>
                            <kbd
                                class="px-1.5 py-0.5 rounded bg-[#222429] border border-[#3d4048] font-mono text-[10px] text-zinc-200"
                                >F1</kbd
                            >
                        </div>
                    </div>
                </div>
            </div>

            <div class="px-5 py-3 border-t border-[#2e3037] bg-[#141517] flex justify-end">
                <button
                    type="button"
                    id="btn-help-ok"
                    class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-[#3d4e61] hover:bg-[#485c72] border border-[#4a5e74] transition-colors cursor-pointer shadow-sm"
                    @click="modalCoordinator.closeHelpShortcuts()"
                >
                    {{ t('help_modal.btn_ok') }}
                </button>
            </div>
        </div>
    </div>
</template>
