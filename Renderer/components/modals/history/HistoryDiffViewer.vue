<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { formatAssetSize } from '../../../../Services/assets/AssetHelperService'
import {
    computeEntitySemanticDiff,
    type ISemanticPropertyChange,
} from '../../../../Services/git/EntitySemanticDiffService'
import {
    buildContextualDiffHunks,
    computeLineDiff,
    type IDiffHunk,
} from '../../../../Services/git/TextDiffService'
import type {
    GitChangeStatus,
    IGitCommitDetails,
    IGitEntityDiffGroup,
    IGitFileDiffEntry,
} from '../../../../types/ipc'
import type { IconName } from '../../../../Utils/ui/icons'
import { type HistoryDiffViewMode, useI18nViewModel } from '../../../../ViewModel'

const props = defineProps<{
    details: IGitCommitDetails
    viewMode: HistoryDiffViewMode
    isBusy: boolean
}>()

const emit = defineEmits<{
    (e: 'request-restore-entity', group: IGitEntityDiffGroup): void
}>()

const { t } = useI18nViewModel()

const expandedGroups = ref<Set<string>>(new Set())
const expandedRawFiles = ref<Set<string>>(new Set())
const expandedContextKeys = ref<Set<string>>(new Set())

function resetExpandedState(): void {
    const nextGroups = new Set<string>()
    props.details.entityGroups.slice(0, 5).forEach(g => nextGroups.add(g.groupKey))
    expandedGroups.value = nextGroups

    const nextRaw = new Set<string>()
    props.details.rawFiles.slice(0, 5).forEach(f => nextRaw.add(f.filepath))
    expandedRawFiles.value = nextRaw

    expandedContextKeys.value = new Set()
}

watch(
    () => props.details.oid,
    () => {
        resetExpandedState()
    },
    { immediate: true }
)

function toggleGroup(groupKey: string): void {
    const next = new Set(expandedGroups.value)
    if (next.has(groupKey)) {
        next.delete(groupKey)
    } else {
        next.add(groupKey)
    }
    expandedGroups.value = next
}

function toggleRawFile(filepath: string): void {
    const next = new Set(expandedRawFiles.value)
    if (next.has(filepath)) {
        next.delete(filepath)
    } else {
        next.add(filepath)
    }
    expandedRawFiles.value = next
}

function expandContextHunk(key: string): void {
    const next = new Set(expandedContextKeys.value)
    next.add(key)
    expandedContextKeys.value = next
}

function resolveScopeIcon(scope: string): IconName {
    switch (scope) {
        case 'paragraphs':
            return 'paragraph'
        case 'npc':
        case 'hero':
            return 'character'
        case 'templates':
            return 'template'
        case 'classes':
            return 'class'
        case 'items':
            return 'item'
        case 'locations':
            return 'location'
        case 'rules':
            return 'trait'
        case 'assets':
            return 'image'
        case 'project':
            return 'scene'
        default:
            return 'markdown'
    }
}

function resolveScopeLabel(scope: string): string {
    const key = `git_history.scope.${scope}`
    const translated = t(key as never)
    return translated && translated !== key ? translated : scope
}

function resolveStatusLabel(status: GitChangeStatus): string {
    if (status === 'added') return t('git_history.status_added')
    if (status === 'deleted') return t('git_history.status_deleted')
    return t('git_history.status_modified')
}

function resolveStatusBadgeClass(status: GitChangeStatus): string {
    if (status === 'added') {
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
    }
    if (status === 'deleted') {
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30'
    }
    return 'bg-blue-500/15 text-blue-300 border-blue-500/30'
}

function canRestoreGroup(group: IGitEntityDiffGroup): boolean {
    if (group.restorePaths.length === 0) return false
    if (!props.details.isWorkingTree && group.status === 'deleted' && !props.details.parentOid) {
        return false
    }
    return true
}

function resolveEntityRestoreLabel(group: IGitEntityDiffGroup): string {
    if (props.details.isWorkingTree) {
        return t('git_history.discard_entity_changes_btn')
    }
    if (group.status === 'deleted') {
        return t('git_history.recover_deleted_entity_btn')
    }
    return t('git_history.restore_entity_btn')
}

const semanticChangesByGroup = computed<Map<string, ISemanticPropertyChange[]>>(() => {
    const map = new Map<string, ISemanticPropertyChange[]>()
    for (const group of props.details.entityGroups) {
        const jsonFile = group.files.find(
            f => f.fileKind === 'element_json' || f.fileKind === 'project_json'
        )
        map.set(
            group.groupKey,
            jsonFile ? computeEntitySemanticDiff(jsonFile.oldText, jsonFile.newText, group.scope) : []
        )
    }
    return map
})

const hunksByFilepath = computed<Map<string, IDiffHunk[]>>(() => {
    const map = new Map<string, IDiffHunk[]>()
    const seen = new Set<string>()
    const allFiles: IGitFileDiffEntry[] = [
        ...props.details.rawFiles,
        ...props.details.entityGroups.flatMap(g => g.files),
    ]
    for (const file of allFiles) {
        if (file.isBinary || seen.has(file.filepath)) continue
        seen.add(file.filepath)
        const lines = computeLineDiff(file.oldText, file.newText, true)
        map.set(file.filepath, buildContextualDiffHunks(lines, 3))
    }
    return map
})

function getSemanticChangesForGroup(group: IGitEntityDiffGroup): ISemanticPropertyChange[] {
    return semanticChangesByGroup.value.get(group.groupKey) || []
}

function getMarkdownFilesForGroup(group: IGitEntityDiffGroup): IGitFileDiffEntry[] {
    return group.files.filter(f => f.fileKind === 'markdown')
}

function getImageFilesForGroup(group: IGitEntityDiffGroup): IGitFileDiffEntry[] {
    return group.files.filter(
        f => f.isBinary || f.oldImageDataUrl !== null || f.newImageDataUrl !== null
    )
}

function getFileHunks(file: IGitFileDiffEntry): IDiffHunk[] {
    return hunksByFilepath.value.get(file.filepath) || []
}

function resolvePropLabel(change: ISemanticPropertyChange): string {
    const translated = t(change.labelKey as never)
    return translated && translated !== change.labelKey ? translated : change.fallbackLabel
}
</script>

<template>
    <div class="space-y-3">
        <!-- AUTHOR VIEW (Entity-grouped semantic + narrative diffs) -->
        <template v-if="viewMode === 'author'">
            <div
                v-if="details.entityGroups.length === 0"
                id="history-diff-empty"
                class="p-8 text-center text-xs text-zinc-500 border border-dashed border-[#2e3037] rounded-lg"
            >
                {{ t('git_history.no_changes_in_entry') }}
            </div>

            <div
                v-for="group in details.entityGroups"
                :key="group.groupKey"
                :data-entity-group="group.groupKey"
                class="rounded-lg border border-[#2e3037] bg-[#141517] overflow-hidden"
            >
                <!-- Entity Group Header -->
                <div
                    class="px-3.5 py-2.5 bg-[#191a1e] flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-[#1f2026] transition-colors"
                    @click="toggleGroup(group.groupKey)"
                >
                    <div class="flex items-center gap-2 min-w-0">
                        <app-icon
                            :name="
                                expandedGroups.has(group.groupKey)
                                    ? 'chevron-down'
                                    : 'chevron-right'
                            "
                            class="w-3.5 h-3.5 text-zinc-400 shrink-0"
                        ></app-icon>
                        <app-icon
                            :name="resolveScopeIcon(group.scope)"
                            class="w-4 h-4 text-blue-400 shrink-0"
                        ></app-icon>
                        <span class="text-[11px] text-zinc-400 shrink-0"
                            >{{ resolveScopeLabel(group.scope) }}:</span
                        >
                        <span class="text-xs font-semibold text-zinc-100 truncate">{{
                            group.displayName
                        }}</span>
                        <span
                            class="px-1.5 py-0.5 rounded text-[10px] font-medium border shrink-0"
                            :class="resolveStatusBadgeClass(group.status)"
                        >
                            {{ resolveStatusLabel(group.status) }}
                        </span>
                    </div>

                    <button
                        v-if="canRestoreGroup(group)"
                        type="button"
                        :data-restore-entity="group.groupKey"
                        :disabled="isBusy"
                        class="px-2.5 py-1 rounded bg-[#25272e] hover:bg-blue-600/80 border border-[#3a3d47] hover:border-blue-500 text-[11px] text-zinc-200 hover:text-white font-medium transition-colors cursor-pointer disabled:opacity-50 shrink-0 flex items-center gap-1"
                        @click.stop="emit('request-restore-entity', group)"
                    >
                        <app-icon name="rotate-ccw" class="w-3 h-3"></app-icon>
                        <span>{{ resolveEntityRestoreLabel(group) }}</span>
                    </button>
                </div>

                <!-- Entity Group Body -->
                <div
                    v-if="expandedGroups.has(group.groupKey)"
                    class="p-3.5 border-t border-[#2e3037] space-y-3 text-xs"
                >
                    <!-- 1. Semantic Property Changes -->
                    <div v-if="getSemanticChangesForGroup(group).length > 0" class="space-y-1.5">
                        <div
                            v-for="prop in getSemanticChangesForGroup(group)"
                            :key="prop.id"
                            class="flex flex-wrap items-baseline gap-1.5 px-2.5 py-1.5 rounded bg-[#18191d] border border-[#272930] text-[11px]"
                        >
                            <span class="font-medium text-zinc-300"
                                >{{ resolvePropLabel(prop) }}:</span
                            >
                            <template v-if="prop.kind === 'added'">
                                <span
                                    class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono"
                                    >+ {{ prop.newValue }}</span
                                >
                            </template>
                            <template v-else-if="prop.kind === 'removed'">
                                <span
                                    class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 line-through font-mono"
                                    >{{ prop.oldValue }}</span
                                >
                            </template>
                            <template v-else>
                                <span
                                    class="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 line-through font-mono"
                                    >{{ prop.oldValue }}</span
                                >
                                <span class="text-zinc-500">→</span>
                                <span
                                    class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono"
                                    >{{ prop.newValue }}</span
                                >
                            </template>
                        </div>
                    </div>

                    <!-- 2. Narrative Markdown Diff -->
                    <div
                        v-for="mdFile in getMarkdownFilesForGroup(group)"
                        :key="mdFile.filepath"
                        class="space-y-1"
                    >
                        <div
                            class="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5"
                        >
                            <app-icon name="markdown" class="w-3.5 h-3.5 text-zinc-500"></app-icon>
                            <span>{{ t('git_history.narrative_content_label') }}</span>
                        </div>
                        <div
                            class="rounded border border-[#2a2c33] bg-[#101114] font-mono text-[11px] overflow-x-auto"
                        >
                            <template
                                v-for="(hunk, hIdx) in getFileHunks(mdFile)"
                                :key="`${mdFile.filepath}-h-${hIdx}`"
                            >
                                <button
                                    v-if="
                                        hunk.isCollapsedContext &&
                                        !expandedContextKeys.has(`${mdFile.filepath}-h-${hIdx}`)
                                    "
                                    type="button"
                                    class="w-full py-1 px-3 text-center text-[10px] text-zinc-500 hover:text-zinc-300 bg-[#16181d] border-y border-[#23252c] cursor-pointer"
                                    @click="expandContextHunk(`${mdFile.filepath}-h-${hIdx}`)"
                                >
                                    {{
                                        t('git_history.hidden_unchanged_lines', {
                                            count: hunk.hiddenLineCount,
                                        })
                                    }}
                                </button>
                                <template v-else>
                                    <div
                                        v-for="(line, lIdx) in hunk.lines"
                                        :key="`${mdFile.filepath}-h-${hIdx}-l-${lIdx}`"
                                        class="px-3 py-0.5 whitespace-pre-wrap break-words flex gap-2"
                                        :class="
                                            line.type === 'add'
                                                ? 'bg-emerald-500/10 text-emerald-200'
                                                : line.type === 'remove'
                                                  ? 'bg-rose-500/10 text-rose-200'
                                                  : 'text-zinc-400'
                                        "
                                    >
                                        <span class="w-4 shrink-0 select-none text-zinc-500">{{
                                            line.type === 'add'
                                                ? '+'
                                                : line.type === 'remove'
                                                  ? '-'
                                                  : ' '
                                        }}</span>
                                        <span
                                            v-if="line.tokens && line.tokens.length > 0"
                                            class="flex-1"
                                        >
                                            <span
                                                v-for="(tok, tIdx) in line.tokens"
                                                :key="tIdx"
                                                :class="
                                                    tok.type === 'add'
                                                        ? 'bg-emerald-500/30 text-emerald-100 rounded-xs px-0.5'
                                                        : tok.type === 'remove'
                                                          ? 'bg-rose-500/30 text-rose-100 line-through rounded-xs px-0.5'
                                                          : ''
                                                "
                                                >{{ tok.text }}</span
                                            >
                                        </span>
                                        <span v-else class="flex-1">{{ line.text || ' ' }}</span>
                                    </div>
                                </template>
                            </template>
                        </div>
                    </div>

                    <!-- 3. Before / After Image Asset Preview -->
                    <div
                        v-for="imgFile in getImageFilesForGroup(group)"
                        :key="imgFile.filepath"
                        class="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    >
                        <div
                            v-if="imgFile.oldImageDataUrl || imgFile.oldSize > 0"
                            class="p-2.5 rounded border border-[#2a2c33] bg-[#101114] space-y-1.5"
                        >
                            <div
                                class="flex items-center justify-between text-[10px] text-zinc-400"
                            >
                                <span>{{ t('git_history.image_before') }}</span>
                                <span>{{ formatAssetSize(imgFile.oldSize) }}</span>
                            </div>
                            <div
                                v-if="imgFile.oldImageDataUrl"
                                class="aspect-video bg-[#0b0c0e] rounded flex items-center justify-center overflow-hidden"
                            >
                                <img
                                    :src="imgFile.oldImageDataUrl"
                                    :alt="imgFile.filepath"
                                    class="max-w-full max-h-40 object-contain"
                                />
                            </div>
                        </div>
                        <div
                            v-if="imgFile.newImageDataUrl || imgFile.newSize > 0"
                            class="p-2.5 rounded border border-[#2a2c33] bg-[#101114] space-y-1.5"
                        >
                            <div
                                class="flex items-center justify-between text-[10px] text-zinc-400"
                            >
                                <span>{{ t('git_history.image_after') }}</span>
                                <span>{{ formatAssetSize(imgFile.newSize) }}</span>
                            </div>
                            <div
                                v-if="imgFile.newImageDataUrl"
                                class="aspect-video bg-[#0b0c0e] rounded flex items-center justify-center overflow-hidden"
                            >
                                <img
                                    :src="imgFile.newImageDataUrl"
                                    :alt="imgFile.filepath"
                                    class="max-w-full max-h-40 object-contain"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </template>

        <!-- RAW TECHNICAL FILE DIFF VIEW -->
        <template v-else>
            <div
                v-if="details.rawFiles.length === 0"
                class="p-8 text-center text-xs text-zinc-500 border border-dashed border-[#2e3037] rounded-lg"
            >
                {{ t('git_history.no_changes_in_entry') }}
            </div>

            <div
                v-for="file in details.rawFiles"
                :key="file.filepath"
                class="rounded-lg border border-[#2e3037] bg-[#141517] overflow-hidden"
            >
                <div
                    class="px-3 py-2 bg-[#191a1e] flex items-center justify-between gap-2 cursor-pointer hover:bg-[#1f2026]"
                    @click="toggleRawFile(file.filepath)"
                >
                    <div class="flex items-center gap-2 min-w-0">
                        <app-icon
                            :name="
                                expandedRawFiles.has(file.filepath)
                                    ? 'chevron-down'
                                    : 'chevron-right'
                            "
                            class="w-3.5 h-3.5 text-zinc-400 shrink-0"
                        ></app-icon>
                        <span class="font-mono text-[11px] text-zinc-200 truncate">{{
                            file.filepath
                        }}</span>
                    </div>
                    <span
                        class="px-1.5 py-0.5 rounded text-[10px] font-medium border shrink-0"
                        :class="resolveStatusBadgeClass(file.status)"
                    >
                        {{ resolveStatusLabel(file.status) }}
                    </span>
                </div>

                <div
                    v-if="expandedRawFiles.has(file.filepath)"
                    class="border-t border-[#2e3037] bg-[#101114] font-mono text-[11px] overflow-x-auto"
                >
                    <div v-if="file.isBinary" class="p-3 text-zinc-400 text-xs font-sans">
                        {{ formatAssetSize(file.oldSize) }} → {{ formatAssetSize(file.newSize) }}
                    </div>
                    <template v-else>
                        <template
                            v-for="(hunk, hIdx) in getFileHunks(file)"
                            :key="`raw-${file.filepath}-${hIdx}`"
                        >
                            <button
                                v-if="
                                    hunk.isCollapsedContext &&
                                    !expandedContextKeys.has(`raw-${file.filepath}-${hIdx}`)
                                "
                                type="button"
                                class="w-full py-1 px-3 text-center text-[10px] text-zinc-500 hover:text-zinc-300 bg-[#16181d] border-y border-[#23252c] cursor-pointer"
                                @click="expandContextHunk(`raw-${file.filepath}-${hIdx}`)"
                            >
                                {{
                                    t('git_history.hidden_unchanged_lines', {
                                        count: hunk.hiddenLineCount,
                                    })
                                }}
                            </button>
                            <template v-else>
                                <div
                                    v-for="(line, lIdx) in hunk.lines"
                                    :key="`raw-${file.filepath}-${hIdx}-${lIdx}`"
                                    class="px-2 py-0.5 whitespace-pre flex gap-2"
                                    :class="
                                        line.type === 'add'
                                            ? 'bg-emerald-500/10 text-emerald-200'
                                            : line.type === 'remove'
                                              ? 'bg-rose-500/10 text-rose-200'
                                              : 'text-zinc-400'
                                    "
                                >
                                    <span
                                        class="w-8 text-right text-zinc-600 select-none shrink-0"
                                        >{{ line.oldLineNumber ?? '' }}</span
                                    >
                                    <span
                                        class="w-8 text-right text-zinc-600 select-none shrink-0"
                                        >{{ line.newLineNumber ?? '' }}</span
                                    >
                                    <span class="w-3 select-none text-zinc-500 shrink-0">{{
                                        line.type === 'add'
                                            ? '+'
                                            : line.type === 'remove'
                                              ? '-'
                                              : ' '
                                    }}</span>
                                    <span>{{ line.text }}</span>
                                </div>
                            </template>
                        </template>
                    </template>
                </div>
            </div>
        </template>
    </div>
</template>
