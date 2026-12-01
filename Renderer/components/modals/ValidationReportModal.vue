<script setup lang="ts">
import { computed } from 'vue'

import {
    useI18nViewModel,
    useProjectViewModel,
    useValidationModalViewModel,
} from '../../../ViewModel'

const { t } = useI18nViewModel()
const validationVm = useValidationModalViewModel()
const projectVm = useProjectViewModel()

const issues = computed(() => validationVm.report.value?.issues || [])

function resolveParagraphTitle(id: string): string {
    const found = projectVm.paragraphs.value.find(p => p.getId() === id)
    return found ? found.getTitle() || id : id
}
</script>

<template>
    <div
        id="modal-validation-report"
        class="fixed inset-0 bg-black/75 backdrop-blur-sm z-[90] flex items-center justify-center p-4 transition-opacity duration-150"
        :class="{ hidden: !validationVm.isOpen.value }"
        role="dialog"
        aria-modal="true"
        @click.self="validationVm.close()"
    >
        <div
            class="bg-[#1b1c20] border border-[#2e3037] rounded-xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden"
        >
            <div
                class="px-5 py-4 border-b border-[#2e3037] bg-[#212226] flex items-center justify-between"
            >
                <div class="flex items-center gap-2.5">
                    <div
                        class="w-8 h-8 rounded-lg bg-[#3d4e61]/25 border border-[#4a5e74]/40 flex items-center justify-center shrink-0"
                    >
                        <app-icon name="check" class="w-4 h-4 text-[#9bb7d4]"></app-icon>
                    </div>
                    <div>
                        <h3 class="text-sm font-semibold text-zinc-100">{{ t('validation_modal.title') }}</h3>
                        <p class="text-[11px] text-zinc-400" id="validation-report-subtitle">
                            {{ t('validation_modal.subtitle') }}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    id="btn-close-validation-modal"
                    class="text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                    :title="t('buttons.close')"
                    @click="validationVm.close()"
                >
                    <app-icon name="close" class="w-4 h-4"></app-icon>
                </button>
            </div>

            <div
                id="validation-issues-container"
                class="p-5 overflow-y-auto space-y-2.5 flex-1 text-xs"
            >
                <div
                    v-if="validationVm.report.value && validationVm.report.value.issuesCount === 0"
                    class="flex flex-col items-center justify-center p-8 text-center gap-3"
                >
                    <div
                        class="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400"
                    >
                        <app-icon name="check" class="w-6 h-6"></app-icon>
                    </div>
                    <h4 class="font-bold text-base text-zinc-100">{{ t('validation_modal.all_ok_title') }}</h4>
                    <p class="text-xs text-zinc-400 max-w-sm">
                        {{ t('validation_modal.all_ok_desc') }}
                    </p>
                </div>

                <div
                    v-for="(issue, idx) in issues"
                    :key="`${issue.code}-${idx}`"
                    class="p-3 rounded-lg border space-y-1.5"
                    :class="
                        issue.type === 'error'
                            ? 'border-rose-500/40 bg-rose-950/20'
                            : issue.type === 'info'
                              ? 'border-sky-500/40 bg-sky-950/20'
                              : 'border-amber-500/40 bg-amber-950/20'
                    "
                >
                    <div class="flex items-start justify-between gap-2">
                        <div class="flex items-start gap-2 min-w-0">
                            <app-icon
                                :name="issue.type === 'info' ? 'info' : 'alert-triangle'"
                                class="w-4 h-4 shrink-0 mt-0.5"
                                :class="
                                    issue.type === 'error'
                                        ? 'text-rose-400'
                                        : issue.type === 'info'
                                          ? 'text-sky-400'
                                          : 'text-amber-400'
                                "
                            ></app-icon>
                            <div class="space-y-0.5 min-w-0">
                                <div class="font-semibold text-zinc-100">{{ issue.title }}</div>
                                <div class="text-zinc-400 leading-relaxed">{{ issue.description }}</div>
                            </div>
                        </div>
                        <button
                            v-if="issue.paragraphId"
                            type="button"
                            class="btn-goto-paragraph shrink-0 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium border border-zinc-700 cursor-pointer"
                            @click="validationVm.goToParagraph(issue.paragraphId)"
                        >
                            {{ t('validation_modal.btn_show') }}
                        </button>
                    </div>

                    <div
                        v-if="issue.cycleIds && issue.cycleIds.length > 0"
                        class="flex items-center flex-wrap gap-1 mt-1.5 pt-1.5 border-t border-zinc-800/80"
                    >
                        <span class="text-[10px] text-zinc-500 mr-1 font-medium"
                            >{{ t('validation_modal.cycle_path_label') }}</span
                        >
                        <template v-for="(cId, cIdx) in issue.cycleIds" :key="`${cId}-${cIdx}`">
                            <button
                                type="button"
                                class="btn-goto-paragraph text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-mono transition-colors border border-zinc-700 cursor-pointer"
                                :title="t('validation_modal.goto_title', { name: resolveParagraphTitle(cId) })"
                                @click="validationVm.goToParagraph(cId)"
                            >
                                {{ resolveParagraphTitle(cId) }}
                            </button>
                            <span v-if="cIdx < issue.cycleIds.length - 1" class="text-zinc-600"
                                >→</span
                            >
                        </template>
                    </div>
                </div>
            </div>

            <div
                class="px-5 py-3 border-t border-[#2e3037] bg-[#141517] flex items-center justify-between"
            >
                <span id="validation-summary-text" class="text-xs text-zinc-400">{{
                    validationVm.summaryText.value
                }}</span>
                <button
                    type="button"
                    id="btn-validation-ok"
                    class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-[#3d4e61] hover:bg-[#485c72] border border-[#4a5e74] transition-colors cursor-pointer shadow-sm"
                    @click="validationVm.close()"
                >
                    {{ t('buttons.close') }}
                </button>
            </div>
        </div>
    </div>
</template>
