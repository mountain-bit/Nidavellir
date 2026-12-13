<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import { MarkdownEditor } from '../../../Modules/Editor'
import type { IActiveFormatting, IEntityMentionItem } from '../../../Modules/Editor/types'
import { normalizeRelativeFilePath } from '../../../Utils/fs/pathSanitizer'
import { toast } from '../../../Utils/ui/toast'
import {
    markProjectDirty,
    useGraphBridgeViewModel,
    useI18nViewModel,
    useProjectViewModel,
    useWorkspaceViewModel,
} from '../../../ViewModel'
import type { IHistoryItem, IIdentifiableEntity } from '../../../ViewModel/mainWindow/types'
import {
    type IEntityLinkChoiceOption,
    useEditorModalsState,
} from '../../composables/useEditorModalsState'

const { t } = useI18nViewModel()
const projectVm = useProjectViewModel()
const workspaceVm = useWorkspaceViewModel()
const graphBridge = useGraphBridgeViewModel()
const editorModals = useEditorModalsState()

const editorMountRef = ref<HTMLElement | null>(null)
const editorInstance = shallowRef<MarkdownEditor | null>(null)
const activeStates = ref<IActiveFormatting>({})
const currentMarkdown = ref<string>('')

const isMarkdownMode = computed<boolean>(() => workspaceVm.mainViewMode.value === 'markdown')
const activeFile = computed<string | null>(() => workspaceVm.coreVm.files.activeFileRef.value)
const openFiles = computed<string[]>(() => workspaceVm.coreVm.files.openFilesRef.value)

const wordCount = computed<number>(() => {
    const trimmed = currentMarkdown.value.trim()
    return trimmed ? trimmed.split(/\s+/).length : 0
})
const charCount = computed<number>(() => currentMarkdown.value.length)

const activeParagraph = computed(() => {
    const file = activeFile.value
    if (!file) return null
    const normalizedActive = (normalizeRelativeFilePath(file) || file).toLowerCase()
    return (
        projectVm.paragraphs.value.find(p => {
            const fp = p.getContent?.()?.getFilePath?.() || ''
            if (!fp) return false
            const normalizedFp = (normalizeRelativeFilePath(fp) || fp).toLowerCase()
            return (
                normalizedFp === normalizedActive ||
                normalizedFp.endsWith(`/${normalizedActive}`) ||
                normalizedActive.endsWith(`/${normalizedFp}`)
            )
        }) ?? null
    )
})

function formatDiceBranchConditionLabel(branch: {
    mode?: string
    min: number
    max: number
    operator?: string
    threshold?: number
    compareToStat?: string
    description?: string
}): string {
    const cond =
        branch.mode === 'comparison'
            ? `Wynik ${branch.operator || '>='} ${branch.compareToStat || String(branch.threshold ?? branch.min)}`
            : `Wynik ${branch.min}–${branch.max}`
    return branch.description ? `${cond} (${branch.description})` : cond
}

const activeParagraphChoices = computed<IEntityLinkChoiceOption[]>(() => {
    const paragraph = activeParagraph.value
    if (!paragraph) return []
    const resolveTargetTitle = (targetId: string): string | undefined => {
        if (!targetId) return undefined
        const targetP = projectVm.paragraphs.value.find(p => p.getId() === targetId)
        return targetP ? targetP.getTitle() || targetP.getId() : targetId
    }

    const result: IEntityLinkChoiceOption[] = []
    for (const ch of paragraph.getChoices()) {
        const choiceId = ch.getId()
        const diceCheck = ch.getDiceCheck?.()
        const branches = diceCheck?.branches || []
        const branchTargetIds = new Set<string>()

        if (branches.length > 0) {
            const baseChoiceName = ch.getName() || ch.getTitle() || choiceId
            branches.forEach((branch, idx) => {
                if (!branch.targetParagraphId) return
                branchTargetIds.add(branch.targetParagraphId)
                const branchKey = branch.id || String(idx)
                const branchCond = formatDiceBranchConditionLabel(branch)
                result.push({
                    id: `${choiceId}:${branchKey}`,
                    name: `${baseChoiceName} — ${branchCond}`,
                    targetTitle: resolveTargetTitle(branch.targetParagraphId),
                })
            })
        }

        const directTargetId = ch.getToParagraphId()
        if (branches.length === 0 || (directTargetId && !branchTargetIds.has(directTargetId))) {
            const targetTitle = resolveTargetTitle(directTargetId)
            const choiceName = ch.getName() || ch.getTitle() || targetTitle || choiceId
            result.push({
                id: choiceId,
                name: choiceName,
                targetTitle,
            })
        }
    }

    return result
})

function getProjectMentionEntities(): IEntityMentionItem[] {
    const out: IEntityMentionItem[] = []
    activeParagraphChoices.value.forEach(ch =>
        out.push({
            id: ch.id,
            name: ch.name,
            type: 'choice',
            description: ch.targetTitle,
        })
    )
    projectVm.characters.value.forEach(c =>
        out.push({ id: c.getId(), name: c.getName(), type: 'character' })
    )
    projectVm.locations.value.forEach(l =>
        out.push({ id: l.getId(), name: l.getName(), type: 'location' })
    )
    projectVm.items.value.forEach(i =>
        out.push({ id: i.getId(), name: i.getName(), type: 'item' })
    )
    projectVm.tags.value.forEach(tg =>
        out.push({ id: tg.getId(), name: tg.getName(), type: 'tag' })
    )
    return out
}

function getFileLabel(fileName: string): string {
    return workspaceVm.coreVm.files.getFileDisplayName(fileName) || fileName
}

function selectTab(fileName: string): void {
    workspaceVm.coreVm.files.setActiveFile(fileName)
}

function closeTab(fileName: string): void {
    workspaceVm.coreVm.files.closeFile(fileName)
}

const activeFileCachedContent = computed<string>(() => {
    const file = activeFile.value
    return file ? (workspaceVm.getFileContent(file) ?? '') : ''
})

function syncEditorContentFromActiveFile(): void {
    const content = activeFileCachedContent.value
    currentMarkdown.value = content
    if (editorInstance.value) {
        editorInstance.value.setMarkdown(content)
    }
}

watch(activeFile, () => {
    syncEditorContentFromActiveFile()
})

watch(activeFileCachedContent, newContent => {
    if (newContent === currentMarkdown.value) return
    currentMarkdown.value = newContent
    if (editorInstance.value) {
        editorInstance.value.setMarkdown(newContent)
    }
})

function openMentionInInspector(mention: IEntityMentionItem): void {
    const targetId = (mention.id || '').trim()
    const targetName = (mention.name || mention.label || '').trim().toLowerCase()
    const rawType = String(mention.type || '').toLowerCase()

    const findMatch = <T extends { getId: () => string; getName?: () => string; getTitle?: () => string }>(
        list: T[]
    ): T | undefined => {
        if (targetId) {
            const byId = list.find(e => e.getId() === targetId)
            if (byId) return byId
        }
        if (targetName) {
            return list.find(e => {
                const name = (e.getName?.() ?? e.getTitle?.() ?? '').trim().toLowerCase()
                return name === targetName
            })
        }
        return undefined
    }

    let resolvedEntity: IIdentifiableEntity | undefined
    let resolvedParent: IIdentifiableEntity | undefined
    let inspectorType: IHistoryItem['type'] | null = null

    if (rawType === 'choice') {
        const baseChoiceId = targetId.includes(':') ? targetId.slice(0, targetId.indexOf(':')) : targetId
        const searchParagraphs = activeParagraph.value
            ? [
                  activeParagraph.value,
                  ...projectVm.paragraphs.value.filter(p => p !== activeParagraph.value),
              ]
            : projectVm.paragraphs.value
        for (const p of searchParagraphs) {
            const matchedChoice =
                p.getChoices().find(c => c.getId() === baseChoiceId) || findMatch(p.getChoices())
            if (matchedChoice) {
                resolvedEntity = matchedChoice as unknown as IIdentifiableEntity
                resolvedParent = p as unknown as IIdentifiableEntity
                inspectorType = 'choice'
                break
            }
        }
    } else if (rawType === 'location') {
        resolvedEntity = findMatch(projectVm.locations.value) as IIdentifiableEntity | undefined
        inspectorType = 'location'
    } else if (rawType === 'character' || rawType === 'npc') {
        const npc = findMatch(projectVm.characters.value)
        if (npc) {
            resolvedEntity = npc as IIdentifiableEntity
            inspectorType = 'character'
        } else {
            const tpl = findMatch(projectVm.templates.value)
            if (tpl) {
                resolvedEntity = tpl as IIdentifiableEntity
                inspectorType = 'template'
            } else {
                const hero = findMatch(projectVm.playerCharacters.value)
                if (hero) {
                    resolvedEntity = hero as IIdentifiableEntity
                    inspectorType = 'hero'
                }
            }
        }
    } else if (rawType === 'item') {
        resolvedEntity = findMatch(projectVm.items.value) as IIdentifiableEntity | undefined
        inspectorType = 'item'
    } else if (rawType === 'tag') {
        resolvedEntity = findMatch(projectVm.tags.value) as IIdentifiableEntity | undefined
        inspectorType = 'tag'
    } else if (
        rawType === 'trait' ||
        rawType === 'stat' ||
        rawType === 'skill' ||
        rawType === 'parameter' ||
        rawType === 'feature'
    ) {
        const stat = findMatch(projectVm.stats.value)
        if (stat) {
            resolvedEntity = stat as IIdentifiableEntity
            inspectorType = 'stat'
        } else {
            const skill = findMatch(projectVm.skills.value)
            if (skill) {
                resolvedEntity = skill as IIdentifiableEntity
                inspectorType = 'skill'
            } else {
                const param = findMatch(projectVm.parameters.value)
                if (param) {
                    resolvedEntity = param as IIdentifiableEntity
                    inspectorType = 'parameter'
                } else {
                    const feat = findMatch(projectVm.features.value)
                    if (feat) {
                        resolvedEntity = feat as IIdentifiableEntity
                        inspectorType = 'feature'
                    }
                }
            }
        }
    } else if (rawType === 'paragraph') {
        resolvedEntity = findMatch(projectVm.paragraphs.value) as IIdentifiableEntity | undefined
        inspectorType = 'paragraph'
    } else if (rawType === 'scene') {
        resolvedEntity = findMatch(projectVm.scenes.value) as IIdentifiableEntity | undefined
        inspectorType = 'scene'
    }

    if (resolvedEntity && inspectorType) {
        workspaceVm.coreVm.layout.setRightSidebarCollapsed(false)
        workspaceVm.coreVm.selection.selectElement(resolvedEntity, inspectorType, resolvedParent)
    }
}

onMounted(() => {
    if (!editorMountRef.value) return
    const instance = new MarkdownEditor({
        element: editorMountRef.value,
        initialContent: activeFile.value ? (workspaceVm.getFileContent(activeFile.value) ?? '') : '',
        getProjectEntities: getProjectMentionEntities,
        onEntityDoubleClick: mention => {
            openMentionInInspector(mention)
        },
        onUpdate: markdown => {
            currentMarkdown.value = markdown
            if (activeFile.value) {
                workspaceVm.setFileContent(activeFile.value, markdown)
                markProjectDirty(projectVm)
            }
        },
        onSelectionUpdate: states => {
            activeStates.value = states
        },
    })
    editorInstance.value = instance
    currentMarkdown.value = activeFile.value
        ? (workspaceVm.getFileContent(activeFile.value) ?? '')
        : ''
})

onBeforeUnmount(() => {
    editorInstance.value?.destroy()
    editorInstance.value = null
})

function toggleCmd(fn: () => void): void {
    fn()
}

function openEntityLink(initialCategory: 'all' | 'choice' = 'all'): void {
    const selectedText = editorInstance.value?.getSelectedText().trim() || ''
    editorModals.openEntityLinkModal(
        payload => {
            const item: IEntityMentionItem = {
                id: payload.id,
                name: payload.name,
                type: payload.type,
            }
            if (selectedText) {
                editorInstance.value?.linkSelectionToEntity(item, payload.label)
            } else {
                editorInstance.value?.insertEntity(item, payload.label)
            }
        },
        {
            initialCategory,
            initialLabel: selectedText,
            choices: activeParagraphChoices.value,
        }
    )
}

function openChoiceLink(): void {
    openEntityLink('choice')
}

function openEmbedModal(): void {
    editorModals.openDescriptionEmbedModal(payload => {
        editorInstance.value?.insertDescriptionEmbed?.({
            id: payload.id,
            type: payload.type,
            variant: payload.variant === 'full' ? 'text' : 'summary',
            name: payload.name,
        })
    })
}

function openFontBrowser(): void {
    editorModals.openFontBrowserModal()
}

function switchToGraph(): void {
    workspaceVm.setMainViewMode('graph')
    graphBridge.renderGraph(true)
}

function copyMarkdownToClipboard(): void {
    navigator.clipboard?.writeText(currentMarkdown.value).then(() => {
        toast.success(t('asset_manager.copied_markdown_toast') || 'Skopiowano do schowka')
    })
}
</script>

<template>
    <section
        id="markdown-container"
        class="flex-1 flex flex-col min-h-0"
        :class="{ hidden: !isMarkdownMode }"
        aria-label="Edytor pliku"
    >
        <!-- Open Files Tabs Bar -->
        <div
            class="flex items-center justify-between bg-[#1f1f22] border-b border-[#2d2d32] h-8 px-1 shrink-0"
        >
            <div
                id="editor-tabs"
                class="flex items-center gap-1 overflow-x-auto flex-1 custom-scrollbar"
                role="tablist"
                aria-label="Otwarte pliki"
            >
                <div
                    v-for="fileName in openFiles"
                    :key="fileName"
                    role="tab"
                    :aria-selected="fileName === activeFile"
                    class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs cursor-pointer shrink-0 border transition-colors"
                    :class="
                        fileName === activeFile
                            ? 'bg-[#2a2b32] text-white border-[#3f3f46]'
                            : 'text-zinc-400 border-transparent hover:bg-[#252529] hover:text-zinc-200'
                    "
                    @click="selectTab(fileName)"
                >
                    <span class="truncate max-w-[160px]">{{ getFileLabel(fileName) }}</span>
                    <button
                        type="button"
                        class="text-zinc-500 hover:text-red-400 cursor-pointer"
                        @click.stop="closeTab(fileName)"
                    >
                        &times;
                    </button>
                </div>
            </div>
            <div class="px-3 text-[11px] text-[#71717a]">UTF-8 · Markdown</div>
        </div>

        <!-- Subheader -->
        <div
            class="flex items-center justify-between border-b border-[#27272a] px-4 py-1.5 text-xs text-[#a1a1aa] bg-[#1a1a1d] shrink-0"
        >
            <div class="flex items-center gap-2">
                <span id="active-file-label" class="font-medium text-zinc-200">
                    {{ activeFile ? getFileLabel(activeFile) : t('editor.no_open_file') || 'Brak otwartego pliku' }}
                </span>
            </div>
            <div class="flex items-center gap-3">
                <span id="editor-stats" class="text-[11px] text-zinc-500">
                    {{ wordCount }} słów · {{ charCount }} znaków
                </span>
            </div>
        </div>

        <!-- Toolbar -->
        <div
            v-show="Boolean(activeFile)"
            id="editor-toolbar"
            class="flex items-center justify-between flex-wrap gap-1 px-3 py-1.5 bg-[#1f1f22] border-b border-[#27272a] text-xs text-zinc-300 shrink-0"
        >
            <div class="flex items-center gap-1 flex-wrap">
                <button
                    id="btn-editor-bold"
                    type="button"
                    class="px-2 py-1 rounded hover:bg-[#2d2d32] font-bold cursor-pointer"
                    :class="{ 'bg-blue-600/30 text-blue-300': activeStates.bold }"
                    @click="toggleCmd(() => editorInstance?.toggleBold())"
                >
                    B
                </button>
                <button
                    id="btn-editor-italic"
                    type="button"
                    class="px-2 py-1 rounded hover:bg-[#2d2d32] italic cursor-pointer"
                    :class="{ 'bg-blue-600/30 text-blue-300': activeStates.italic }"
                    @click="toggleCmd(() => editorInstance?.toggleItalic())"
                >
                    I
                </button>
                <button
                    id="btn-editor-strike"
                    type="button"
                    class="px-2 py-1 rounded hover:bg-[#2d2d32] line-through cursor-pointer"
                    :class="{ 'bg-blue-600/30 text-blue-300': activeStates.strike }"
                    @click="toggleCmd(() => editorInstance?.toggleStrike())"
                >
                    S
                </button>
                <button
                    id="btn-editor-h2"
                    type="button"
                    class="px-2 py-1 rounded hover:bg-[#2d2d32] cursor-pointer"
                    :class="{ 'bg-blue-600/30 text-blue-300': activeStates.h2 }"
                    @click="toggleCmd(() => editorInstance?.toggleHeading(2))"
                >
                    H2
                </button>
                <button
                    id="btn-editor-bullet"
                    type="button"
                    class="px-2 py-1 rounded hover:bg-[#2d2d32] cursor-pointer"
                    :class="{ 'bg-blue-600/30 text-blue-300': activeStates.bulletList }"
                    @click="toggleCmd(() => editorInstance?.toggleBulletList())"
                >
                    • Lista
                </button>
                <button
                    id="btn-editor-quote"
                    type="button"
                    class="px-2 py-1 rounded hover:bg-[#2d2d32] cursor-pointer"
                    :class="{ 'bg-blue-600/30 text-blue-300': activeStates.blockquote }"
                    @click="toggleCmd(() => editorInstance?.toggleBlockquote())"
                >
                    Cytat
                </button>
                <span class="mx-1 h-4 w-px bg-[#333338]"></span>
                <button
                    id="btn-editor-entity-link"
                    type="button"
                    class="px-2 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                    @click="openEntityLink('all')"
                >
                    @ Encja
                </button>
                <button
                    v-if="activeParagraphChoices.length > 0"
                    id="btn-editor-choice-link"
                    type="button"
                    class="px-2 py-1 rounded bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border border-orange-500/30 text-xs cursor-pointer"
                    title="Oznacz zaznaczony tekst jako przeskok (podczas eksportu doda numer paragrafu i pominie domyślny wpis)"
                    @click="openChoiceLink"
                >
                    ↳ Przeskok
                </button>
                <button
                    id="btn-editor-embed-desc"
                    type="button"
                    class="px-2 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                    @click="openEmbedModal"
                >
                    Wstaw opis
                </button>
                <button
                    id="btn-editor-fonts"
                    type="button"
                    class="px-2 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                    @click="openFontBrowser"
                >
                    Czcionki
                </button>
            </div>
            <button
                type="button"
                class="px-2 py-1 rounded bg-[#2a2b32] hover:bg-[#34353e] text-xs cursor-pointer"
                @click="copyMarkdownToClipboard"
            >
                Kopiuj MD
            </button>
        </div>

        <!-- Rich Editor Mount Container -->
        <div
            v-show="Boolean(activeFile)"
            id="rich-editor-mount"
            ref="editorMountRef"
            class="flex-1 min-h-0 overflow-y-auto bg-[#18181b] custom-scrollbar focus:outline-none p-4"
        ></div>

        <!-- Empty State -->
        <div
            v-show="!activeFile"
            id="editor-empty-state"
            class="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#18181b]"
        >
            <div class="max-w-sm flex flex-col items-center">
                <div
                    class="w-14 h-14 rounded-2xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center mb-4 text-zinc-400 shadow-inner"
                >
                    <app-icon name="markdown" class="w-7 h-7 text-blue-400"></app-icon>
                </div>
                <h3 class="text-sm font-semibold text-zinc-200 mb-1.5">
                    {{ t('editor.empty_state_title') || 'Brak otwartego pliku' }}
                </h3>
                <p class="text-xs text-zinc-400 leading-relaxed mb-4">
                    {{
                        t('editor.empty_state_hint') ||
                        'Wybierz akapit lub opis z drzewa projektu po lewej stronie, aby otworzyć plik i rozpocząć edycję tekstu.'
                    }}
                </p>
                <button
                    id="btn-empty-state-open-graph"
                    type="button"
                    class="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 hover:text-white border border-zinc-700/80 flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
                    @click="switchToGraph"
                >
                    <app-icon name="graph" class="w-3.5 h-3.5 text-blue-400"></app-icon>
                    <span>{{
                        t('editor.empty_state_switch_graph') || 'Przejdź do grafu historii'
                    }}</span>
                </button>
            </div>
        </div>
    </section>
</template>
