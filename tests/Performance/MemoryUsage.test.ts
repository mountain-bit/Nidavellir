/* eslint-disable no-console */
import fs from 'fs'
import { createRequire } from 'module'
import os from 'os'
import path from 'path'
import v8 from 'v8'
import { describe, expect, it } from 'vitest'
import vm from 'vm'

import { Choice } from '../../Model/Choice'
import { Description } from '../../Model/Description'
import { Item } from '../../Model/Item'
import { Location } from '../../Model/Location'
import { NPC } from '../../Model/NPC'
import { Paragraph } from '../../Model/Paragraph'
import { Project } from '../../Model/Project'
import { Scene } from '../../Model/Scene'
import { Stat } from '../../Model/Stat'
import { Tag } from '../../Model/Tag'
import { EntityLinkUpdateService } from '../../Services/markdown/EntityLinkUpdateService'
import { searchProjectObjects } from '../../Services/search/QuickSearchService'
import type { EntitiesData, ProjectData } from '../../types/ipc'

const require = createRequire(import.meta.url)
const ProjectService = require('../../main/services/ProjectService.js') as {
    createProject: (details: {
        id: string
        name: string
        author: string
        projectPath: string
    }) => Promise<{ success: boolean; path?: string; error?: string }>
    saveFullProject: (
        projectPath: string,
        payload: unknown
    ) => Promise<{ success: boolean; path?: string; error?: string }>
    openProject: (targetPath: string) => Promise<{
        success: boolean
        path?: string
        project?: ProjectData
        entities?: EntitiesData
        error?: string
    }>
}

interface IMemorySnapshot {
    heapUsedMb: number
    heapTotalMb: number
    rssMb: number
    externalMb: number
    arrayBuffersMb: number
}

interface ISyntheticProjectBundle {
    project: Project
    files: Record<string, string>
    totalEntitiesCount: number
    totalFilesCount: number
    rawFilesBytes: number
}

const BYTES_PER_MB = 1024 * 1024

let cachedGc: (() => void) | null = null
let gcInitialized = false

/**
 * Resolves a GC trigger if available (either via --expose-gc or Node's v8 flags).
 */
function forceGarbageCollection(): boolean {
    if (!gcInitialized) {
        gcInitialized = true
        if (typeof globalThis.gc === 'function') {
            cachedGc = globalThis.gc
        } else {
            try {
                v8.setFlagsFromString('--expose_gc')
                const fn = vm.runInNewContext('gc')
                if (typeof fn === 'function') {
                    cachedGc = fn as () => void
                }
            } catch {
                cachedGc = null
            }
        }
    }

    if (cachedGc) {
        cachedGc()
        cachedGc()
        return true
    }
    return false
}

function takeMemorySnapshot(runGc = true): IMemorySnapshot {
    if (runGc) {
        forceGarbageCollection()
    }
    const mem = process.memoryUsage()
    return {
        heapUsedMb: mem.heapUsed / BYTES_PER_MB,
        heapTotalMb: mem.heapTotal / BYTES_PER_MB,
        rssMb: mem.rss / BYTES_PER_MB,
        externalMb: mem.external / BYTES_PER_MB,
        arrayBuffersMb: mem.arrayBuffers / BYTES_PER_MB,
    }
}

function formatMb(value: number): string {
    return `${value.toFixed(2)} MB`
}

function formatSignedMb(value: number): string {
    const sign = value >= 0 ? '+' : ''
    return `${sign}${value.toFixed(2)} MB`
}

function getDirectoryStats(dirPath: string): { fileCount: number; totalBytes: number } {
    let fileCount = 0
    let totalBytes = 0

    const stack = [dirPath]
    while (stack.length > 0) {
        const current = stack.pop()
        if (!current) continue
        const entries = fs.readdirSync(current, { withFileTypes: true })
        for (const entry of entries) {
            const fullPath = path.join(current, entry.name)
            if (entry.isDirectory()) {
                stack.push(fullPath)
            } else if (entry.isFile()) {
                fileCount++
                totalBytes += fs.statSync(fullPath).size
            }
        }
    }

    return { fileCount, totalBytes }
}

/**
 * Generates a realistic synthetic project matching StressLargeProject.test.ts scales,
 * together with a workspace files dictionary (Markdown files for paragraphs & entities).
 */
function createSyntheticProjectBundle(
    paragraphCount: number,
    includeFiles = true
): ISyntheticProjectBundle {
    const project = new Project('mem_proj', 'Wielka Kampania Fantasy', 'Autor Testowy', '1.0.0')
    const files: Record<string, string> = {}
    let rawFilesBytes = 0

    // 1. Entities: 20 Tags, 50 Locations, 100 NPCs, 100 Items (same scale as StressLargeProject)
    const tags: Tag[] = []
    for (let i = 1; i <= 20; i++) {
        const tag = new Tag(`tag_${i}`, `Kategoria ${i}`, '#3b82f6')
        tags.push(tag)
        project.addTag(tag)
    }

    const locations: Location[] = []
    for (let i = 1; i <= 50; i++) {
        const locDesc = `Opis lokacji ${i} z prastarymi ruinami, kamiennymi filarami i ukrytym przejściem prowadzącym w głąb podziemi.`
        locations.push(new Location(`loc_${i}`, `Lokacja ${i}`, new Description(locDesc)))
        if (includeFiles) {
            const relPath = `./Locations/loc_${i}/opis.md`
            files[relPath] = `# Lokacja ${i}\n\n${locDesc}\n`
            rawFilesBytes += Buffer.byteLength(files[relPath], 'utf8')
        }
    }
    project.setLocations(locations)

    const npcs: NPC[] = []
    for (let i = 1; i <= 100; i++) {
        const npcDesc = `Opis postaci niezależnej numer ${i}. Doświadczony wędrowiec znający tajemnice okolicznych krain.`
        const npc = new NPC(`npc_${i}`, `Postać ${i}`, new Description(npcDesc))
        npc.addStat(new Stat(`stat_hp_${i}`, 'Siła', new Description(), 10 + (i % 10)))
        npcs.push(npc)
        if (includeFiles) {
            const relPath = `./NPC/npc_${i}/opis.md`
            files[relPath] = `# Postać ${i}\n\n${npcDesc}\n`
            rawFilesBytes += Buffer.byteLength(files[relPath], 'utf8')
        }
    }
    project.setCharacters(npcs)

    const items: Item[] = []
    for (let i = 1; i <= 100; i++) {
        const itemDesc = `Przedmiot ekwipunku numer ${i}. Wykuty z hartowanej stali i ozdobiony runami ochronnymi.`
        items.push(
            new Item(`item_${i}`, `Przedmiot ${i}`, new Description(itemDesc), [], [], {
                slotSize: 1,
                weight: 1 + (i % 5),
                category: i % 2 === 0 ? 'weapon' : 'misc',
            })
        )
        if (includeFiles) {
            const relPath = `./Items/item_${i}/opis.md`
            files[relPath] = `# Przedmiot ${i}\n\n${itemDesc}\n`
            rawFilesBytes += Buffer.byteLength(files[relPath], 'utf8')
        }
    }
    project.setItems(items)

    // 2. Paragraphs & Choices
    const paragraphs: Paragraph[] = []
    for (let i = 1; i <= paragraphCount; i++) {
        const isStart = i === 1
        const isEnd = i === paragraphCount
        const pId = isStart ? 'start' : `p_${i}`

        const choices: Choice[] = []
        if (!isEnd) {
            const targetA = i + 1 === paragraphCount ? `p_${paragraphCount}` : `p_${i + 1}`
            choices.push(new Choice(`ch_${i}_a`, `Idź do paragrafu ${i + 1}`, pId, targetA))

            if (i + 2 <= paragraphCount) {
                const targetB = i + 2 === paragraphCount ? `p_${paragraphCount}` : `p_${i + 2}`
                choices.push(new Choice(`ch_${i}_b`, `Ścieżka alternatywna ${i + 2}`, pId, targetB))
            }
        }

        const descText = `Paragraf ${i}. Wkraczasz do komnaty, w której przebywa [Postać 1](entity://character/npc_1). Rozglądasz się uważnie po [Lokacja 1](entity://location/loc_1) i dostrzegasz [Przedmiot 1](entity://item/item_1).`
        const p = new Paragraph(
            pId,
            `Paragraf ${i}`,
            new Description(descText),
            choices,
            false,
            undefined,
            [tags[i % tags.length]],
            [npcs[i % npcs.length]],
            [locations[i % locations.length]]
        )

        if (isStart) p.setIsStart(true)
        if (isEnd) p.setIsEnd(true)

        paragraphs.push(p)

        if (includeFiles) {
            const relPath = `./Paragraphs/${pId}/opis.md`
            const mdFileContent = `# Paragraf ${i}\n\n${descText}\n\nNotatka robocza dla sceny i obiektów w komnacie numer ${i}.\n`
            files[relPath] = mdFileContent
            rawFilesBytes += Buffer.byteLength(mdFileContent, 'utf8')
        }
    }
    project.setParagraphs(paragraphs)

    // 3. Scenes (proportional to paragraphCount, matching StressLargeProject)
    const sceneCount = Math.min(100, Math.max(1, Math.floor(paragraphCount / 20)))
    const paragraphsPerScene = Math.max(1, Math.floor(paragraphCount / sceneCount))
    const scenes: Scene[] = []
    for (let s = 1; s <= sceneCount; s++) {
        const startIdx = (s - 1) * paragraphsPerScene
        const sceneParagraphs = paragraphs.slice(startIdx, startIdx + paragraphsPerScene)
        const scene = new Scene(
            `scene_${s}`,
            `Akt ${s}: Rozdział`,
            undefined,
            sceneParagraphs,
            [npcs[s % npcs.length]],
            locations[s % locations.length],
            [tags[s % tags.length]],
            sceneParagraphs[0]?.getId() || '',
            { x: (s % 5) * 450, y: Math.floor(s / 5) * 350 },
            400,
            300
        )
        scenes.push(scene)
    }
    project.setScenes(scenes)

    const totalEntitiesCount =
        paragraphs.length +
        npcs.length +
        items.length +
        locations.length +
        scenes.length +
        tags.length

    return {
        project,
        files,
        totalEntitiesCount,
        totalFilesCount: Object.keys(files).length,
        rawFilesBytes,
    }
}

describe('Testy Zużycia Pamięci (Memory Usage & Footprint)', () => {
    describe('Skala standardowa: 1 000 paragrafów, obiekty i pliki', () => {
        it('Benchmark RAM: Model projektu (1000 paragrafów, 100 NPC, 100 przedmiotów, 50 lokacji, 50 scen) + 1250 plików', () => {
            const before = takeMemorySnapshot(true)

            const bundle = createSyntheticProjectBundle(1000, true)

            const after = takeMemorySnapshot(true)
            const heapDeltaMb = after.heapUsedMb - before.heapUsedMb
            const rssDeltaMb = after.rssMb - before.rssMb
            const rawFilesMb = bundle.rawFilesBytes / BYTES_PER_MB
            const kbPerParagraph =
                heapDeltaMb > 0 ? (heapDeltaMb * 1024) / bundle.project.getParagraphs().length : 0

            console.log(
                `[MEMORY 1k] Model (${bundle.totalEntitiesCount} obiektów) + ${bundle.totalFilesCount} plików (${formatMb(rawFilesMb)} tekstu): ` +
                    `heap ${formatSignedMb(heapDeltaMb)} (aktualnie ${formatMb(after.heapUsedMb)}, ~${kbPerParagraph.toFixed(2)} KB/paragraf), ` +
                    `RSS ${formatSignedMb(rssDeltaMb)} (${formatMb(after.rssMb)})`
            )

            // Keep references alive until after measurement
            expect(bundle.project.getParagraphs()).toHaveLength(1000)
            expect(bundle.project.getCharacters()).toHaveLength(100)
            expect(bundle.project.getItems()).toHaveLength(100)
            expect(bundle.project.getLocations()).toHaveLength(50)
            expect(bundle.project.getScenes()).toHaveLength(50)
            expect(bundle.totalFilesCount).toBe(1250)
            expect(heapDeltaMb).toBeLessThan(150)
        })

        it('Benchmark RAM: Serializacja (toSavePayload + JSON) i deserializacja (Project.fromJSON) dla 1000 paragrafów i 1250 plików', () => {
            const bundle = createSyntheticProjectBundle(1000, true)
            const baseline = takeMemorySnapshot(true)

            let payload: ReturnType<Project['toSavePayload']> | null = bundle.project.toSavePayload(
                bundle.files
            )
            const afterPayload = takeMemorySnapshot(false)

            let serializedJson: string | null = JSON.stringify(payload)
            const jsonSizeMb = Buffer.byteLength(serializedJson, 'utf8') / BYTES_PER_MB
            const afterJson = takeMemorySnapshot(false)

            const restored = Project.fromJSON(
                (payload.project || {}) as unknown as ProjectData,
                {
                    ...payload.entities,
                    Paragraphs: payload.paragraphs,
                } as EntitiesData
            )
            const afterRestore = takeMemorySnapshot(false)

            // Release intermediate serialization buffers to measure retained model footprint
            payload = null
            serializedJson = null
            const afterGc = takeMemorySnapshot(true)

            const peakHeapDeltaMb =
                Math.max(afterPayload.heapUsedMb, afterJson.heapUsedMb, afterRestore.heapUsedMb) -
                baseline.heapUsedMb
            const retainedHeapDeltaMb = afterGc.heapUsedMb - baseline.heapUsedMb

            console.log(
                `[MEMORY 1k] Serializacja + fromJSON (JSON: ${formatMb(jsonSizeMb)}): ` +
                    `peak heap ${formatSignedMb(peakHeapDeltaMb)}, po zwolnieniu buforów/GC ${formatSignedMb(retainedHeapDeltaMb)}, ` +
                    `RSS ${formatMb(afterGc.rssMb)}`
            )

            expect(jsonSizeMb).toBeGreaterThan(0)
            expect(restored.getParagraphs()).toHaveLength(1000)
            expect(restored.getCharacters()).toHaveLength(100)
            expect(restored.getItems()).toHaveLength(100)
            expect(restored.getScenes()).toHaveLength(50)
            expect(peakHeapDeltaMb).toBeLessThan(200)
        })

        it('Benchmark RAM: Zapis i odczyt projektu na dysku (saveFullProject + openProject) dla 1000 paragrafów i 250 obiektów', async () => {
            const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sgp-mem-1k-'))
            try {
                const createRes = await ProjectService.createProject({
                    id: 'mem_disk_1k',
                    name: 'Memory Disk Benchmark 1k',
                    author: 'Benchmark',
                    projectPath: tempDir,
                })
                expect(createRes.success).toBe(true)

                const bundle = createSyntheticProjectBundle(1000, true)
                const payload = bundle.project.toSavePayload(bundle.files)

                const beforeSave = takeMemorySnapshot(true)
                const t0 = performance.now()
                const saveRes = await ProjectService.saveFullProject(tempDir, payload)
                const saveMs = performance.now() - t0
                const afterSave = takeMemorySnapshot(false)

                expect(saveRes.success).toBe(true)

                const diskStats = getDirectoryStats(tempDir)
                const diskMb = diskStats.totalBytes / BYTES_PER_MB

                const beforeOpen = takeMemorySnapshot(true)
                const t1 = performance.now()
                const openRes = await ProjectService.openProject(tempDir)
                const openMs = performance.now() - t1
                const afterOpen = takeMemorySnapshot(false)

                expect(openRes.success).toBe(true)
                expect(openRes.project).toBeDefined()

                const restored = Project.fromJSON(
                    openRes.project as ProjectData,
                    openRes.entities || {}
                )
                const afterHydrate = takeMemorySnapshot(true)

                const saveHeapDeltaMb = afterSave.heapUsedMb - beforeSave.heapUsedMb
                const openHeapDeltaMb = afterOpen.heapUsedMb - beforeOpen.heapUsedMb
                const hydrateHeapDeltaMb = afterHydrate.heapUsedMb - beforeOpen.heapUsedMb

                console.log(
                    `[MEMORY 1k DISK] Zapisano ${diskStats.fileCount} plików (${formatMb(diskMb)} na dysku): ` +
                        `saveFullProject ${saveMs.toFixed(0)} ms (heap ${formatSignedMb(saveHeapDeltaMb)}), ` +
                        `openProject ${openMs.toFixed(0)} ms (heap ${formatSignedMb(openHeapDeltaMb)}), ` +
                        `po Project.fromJSON ${formatSignedMb(hydrateHeapDeltaMb)}, RSS ${formatMb(afterHydrate.rssMb)}`
                )

                expect(restored.getParagraphs()).toHaveLength(1000)
                expect(restored.getCharacters()).toHaveLength(100)
                expect(restored.getItems()).toHaveLength(100)
                expect(restored.getLocations()).toHaveLength(50)
                expect(diskStats.fileCount).toBeGreaterThanOrEqual(2500)
                expect(hydrateHeapDeltaMb).toBeLessThan(200)
            } finally {
                if (fs.existsSync(tempDir)) {
                    fs.rmSync(tempDir, { recursive: true, force: true })
                }
            }
        }, 60000)

        it('Benchmark RAM: Masowa aktualizacja linków w 300 paragrafach i 300 plikach Markdown', () => {
            const paragraphs: Paragraph[] = []
            const files: Record<string, string> = {}

            for (let i = 1; i <= 300; i++) {
                const md = `# Spotkanie ${i}\nWkraczasz do mrocznej krypty. [Arcymag Gorath](entity://character/npc_gorath) wznosi swój kostur.\n[Opis: Arcymag Gorath](embed://character/npc_gorath/summary)`
                paragraphs.push(new Paragraph(`p_${i}`, `Paragraf ${i}`, new Description(md)))
                files[`./Paragraphs/p_${i}/opis.md`] = md
            }

            const projectScope = {
                paragraphs,
                characters: [new NPC('npc_gorath', 'Arcymag Gorath')],
                files,
            }

            const renameEvent = {
                id: 'npc_gorath',
                oldName: 'Arcymag Gorath',
                newName: 'Gorath Nieśmiertelny',
                type: 'character',
            }

            const before = takeMemorySnapshot(true)
            const result = EntityLinkUpdateService.updateEntityReferences(renameEvent, projectScope)
            const peak = takeMemorySnapshot(false)
            const afterGc = takeMemorySnapshot(true)

            const peakDeltaMb = peak.heapUsedMb - before.heapUsedMb
            const retainedDeltaMb = afterGc.heapUsedMb - before.heapUsedMb

            console.log(
                `[MEMORY 300] Masowa aktualizacja linków (300 paragrafów + 300 plików): ` +
                    `peak heap ${formatSignedMb(peakDeltaMb)}, po GC ${formatSignedMb(retainedDeltaMb)}, ` +
                    `zaktualizowano: ${result.updatedMarkdownCount} MD / ${result.updatedFilesCount} plików`
            )

            expect(result.updatedMarkdownCount).toBe(600) // 300 paragrafów + 300 plików Markdown
            expect(result.updatedFilesCount).toBe(300)
            expect(peakDeltaMb).toBeLessThan(100)
        })

        it('Benchmark RAM: Wykrywanie wycieków pamięci (5 cykli ładowania i zwalniania projektu 1000 paragrafów + 1250 plików)', () => {
            const runCycle = (): number => {
                const bundle = createSyntheticProjectBundle(1000, true)
                const payload = bundle.project.toSavePayload(bundle.files)
                const restored = Project.fromJSON(
                    (payload.project || {}) as unknown as ProjectData,
                    {
                        ...payload.entities,
                        Paragraphs: payload.paragraphs,
                    } as EntitiesData
                )
                return restored.getParagraphs().length
            }

            // Warm-up cycle to stabilize V8 caches and JIT
            expect(runCycle()).toBe(1000)

            const baseline = takeMemorySnapshot(true)
            const cycleHeaps: number[] = []

            for (let cycle = 1; cycle <= 5; cycle++) {
                expect(runCycle()).toBe(1000)
                const afterCycle = takeMemorySnapshot(true)
                cycleHeaps.push(afterCycle.heapUsedMb)
            }

            const finalSnapshot = takeMemorySnapshot(true)
            const leakGrowthMb = finalSnapshot.heapUsedMb - baseline.heapUsedMb

            console.log(
                `[MEMORY LEAK CHECK 1k] Bazowy heap: ${formatMb(baseline.heapUsedMb)}, ` +
                    `po 5 cyklach: ${formatMb(finalSnapshot.heapUsedMb)} (${formatSignedMb(leakGrowthMb)}), ` +
                    `przebieg po GC: [${cycleHeaps.map(v => v.toFixed(1)).join(' -> ')}] MB`
            )

            expect(leakGrowthMb).toBeLessThan(40)
        })
    })

    describe('Ekstremalna Skala: 10 000 Paragrafów (Mega-Project Scale)', () => {
        it('Benchmark RAM: Model mega-projektu (10 000 paragrafów, 10 270 obiektów) + 10 250 plików Markdown', () => {
            const beforeModel = takeMemorySnapshot(true)
            const modelOnly = createSyntheticProjectBundle(10000, false)
            const afterModel = takeMemorySnapshot(true)

            const modelHeapDeltaMb = afterModel.heapUsedMb - beforeModel.heapUsedMb
            const kbPerParagraphModel = modelHeapDeltaMb > 0 ? (modelHeapDeltaMb * 1024) / 10000 : 0

            const beforeWithFiles = takeMemorySnapshot(true)
            const fullBundle = createSyntheticProjectBundle(10000, true)
            const afterWithFiles = takeMemorySnapshot(true)

            const fullHeapDeltaMb = afterWithFiles.heapUsedMb - beforeWithFiles.heapUsedMb
            const rawFilesMb = fullBundle.rawFilesBytes / BYTES_PER_MB

            console.log(
                `[MEMORY 10k] Sam model (${modelOnly.totalEntitiesCount} obiektów): ` +
                    `heap ${formatSignedMb(modelHeapDeltaMb)} (~${kbPerParagraphModel.toFixed(2)} KB/paragraf)`
            )
            console.log(
                `[MEMORY 10k] Model + ${fullBundle.totalFilesCount} plików Markdown (${formatMb(rawFilesMb)} tekstu): ` +
                    `heap ${formatSignedMb(fullHeapDeltaMb)} (aktualnie ${formatMb(afterWithFiles.heapUsedMb)}), ` +
                    `RSS ${formatMb(afterWithFiles.rssMb)}`
            )

            // Keep both bundles alive until after measurement
            expect(modelOnly.project.getParagraphs()).toHaveLength(10000)
            expect(fullBundle.project.getParagraphs()).toHaveLength(10000)
            expect(fullBundle.project.getScenes()).toHaveLength(100)
            expect(fullBundle.totalFilesCount).toBe(10250)
            expect(modelHeapDeltaMb).toBeLessThan(350)
            expect(fullHeapDeltaMb).toBeLessThan(450)
        })

        it('Benchmark RAM: Szczytowe zużycie pamięci przy serializacji (toSavePayload + JSON) i deserializacji (Project.fromJSON) dla 10 000 paragrafów i 10 250 plików', () => {
            const bundle = createSyntheticProjectBundle(10000, true)
            const baseline = takeMemorySnapshot(true)

            let payload: ReturnType<Project['toSavePayload']> | null = bundle.project.toSavePayload(
                bundle.files
            )
            const afterPayload = takeMemorySnapshot(false)

            let serializedJson: string | null = JSON.stringify(payload)
            const jsonSizeMb = Buffer.byteLength(serializedJson, 'utf8') / BYTES_PER_MB
            const afterJson = takeMemorySnapshot(false)

            const restored = Project.fromJSON(
                (payload.project || {}) as unknown as ProjectData,
                {
                    ...payload.entities,
                    Paragraphs: payload.paragraphs,
                } as EntitiesData
            )
            const afterRestore = takeMemorySnapshot(false)

            // Release intermediate serialization buffers to measure retained model footprint
            payload = null
            serializedJson = null
            const afterGc = takeMemorySnapshot(true)

            const peakHeapDeltaMb =
                Math.max(afterPayload.heapUsedMb, afterJson.heapUsedMb, afterRestore.heapUsedMb) -
                baseline.heapUsedMb
            const retainedHeapDeltaMb = afterGc.heapUsedMb - baseline.heapUsedMb

            console.log(
                `[MEMORY 10k] Serializacja + fromJSON (JSON: ${formatMb(jsonSizeMb)}): ` +
                    `peak heap ${formatSignedMb(peakHeapDeltaMb)}, po zwolnieniu buforów/GC ${formatSignedMb(retainedHeapDeltaMb)}, ` +
                    `RSS ${formatMb(afterGc.rssMb)}`
            )

            expect(jsonSizeMb).toBeGreaterThan(0)
            expect(restored.getParagraphs()).toHaveLength(10000)
            expect(restored.getScenes()).toHaveLength(100)
            expect(restored.getParagraphs()[0].getIsStart()).toBe(true)
            expect(restored.getParagraphs()[9999].getIsEnd()).toBe(true)
            expect(peakHeapDeltaMb).toBeLessThan(700)
        })

        it('Benchmark RAM: Masowa aktualizacja linków w 10 000 paragrafach i 10 000 plikach Markdown', () => {
            const paragraphs: Paragraph[] = []
            const files: Record<string, string> = {}

            for (let i = 1; i <= 10000; i++) {
                const md = `# Spotkanie ${i}\nWkraczasz do sali numer ${i}. [Arcymag Gorath](entity://character/npc_gorath) rzuca zaklęcie.\n[Opis: Arcymag Gorath](embed://character/npc_gorath/summary)`
                paragraphs.push(new Paragraph(`p_${i}`, `Paragraf ${i}`, new Description(md)))
                files[`./Paragraphs/p_${i}/opis.md`] = md
            }

            const projectScope = {
                paragraphs,
                characters: [new NPC('npc_gorath', 'Arcymag Gorath')],
                files,
            }

            const renameEvent = {
                id: 'npc_gorath',
                oldName: 'Arcymag Gorath',
                newName: 'Gorath Nieśmiertelny',
                type: 'character',
            }

            const before = takeMemorySnapshot(true)
            const result = EntityLinkUpdateService.updateEntityReferences(renameEvent, projectScope)
            const peak = takeMemorySnapshot(false)
            const afterGc = takeMemorySnapshot(true)

            const peakDeltaMb = peak.heapUsedMb - before.heapUsedMb
            const retainedDeltaMb = afterGc.heapUsedMb - before.heapUsedMb

            console.log(
                `[MEMORY 10k] Masowa aktualizacja linków (10 000 paragrafów + 10 000 plików): ` +
                    `peak heap ${formatSignedMb(peakDeltaMb)}, po GC ${formatSignedMb(retainedDeltaMb)}, ` +
                    `RSS ${formatMb(afterGc.rssMb)}`
            )

            expect(result.updatedMarkdownCount).toBe(20000) // 10 000 paragrafów + 10 000 plików Markdown
            expect(result.updatedFilesCount).toBe(10000)
            expect(paragraphs[9999].getContent().getSummary()).toContain(
                '[Gorath Nieśmiertelny](entity://character/npc_gorath)'
            )
            expect(files['./Paragraphs/p_10000/opis.md']).toContain(
                '[Gorath Nieśmiertelny](entity://character/npc_gorath)'
            )
            expect(peakDeltaMb).toBeLessThan(350)
        })

        it('Benchmark RAM: Narzut pamięciowy szybkiego wyszukiwania (QuickSearch) w mega-projekcie (10 270 obiektów)', () => {
            const bundle = createSyntheticProjectBundle(10000, false)

            const mockContext = {
                projectParagraphs: bundle.project.getParagraphs(),
                projectScenes: bundle.project.getScenes(),
                projectCharacters: bundle.project.getCharacters(),
                projectLocations: bundle.project.getLocations(),
                projectItems: bundle.project.getItems(),
                projectTags: bundle.project.getAllTags(),
                openTabs: [],
            }

            const queries = [
                'Paragraf 9999',
                'Postać 50',
                'Przedmiot 75',
                'Lokacja 10',
                'Akt 90',
                'nieistniejące',
            ]

            const before = takeMemorySnapshot(true)
            let peakHeapMb = before.heapUsedMb
            let totalMatches = 0

            for (const q of queries) {
                const results = searchProjectObjects(mockContext, q)
                totalMatches += results.length
                const current = takeMemorySnapshot(false)
                if (current.heapUsedMb > peakHeapMb) {
                    peakHeapMb = current.heapUsedMb
                }
            }

            const afterGc = takeMemorySnapshot(true)
            const peakDeltaMb = peakHeapMb - before.heapUsedMb
            const retainedDeltaMb = afterGc.heapUsedMb - before.heapUsedMb

            console.log(
                `[MEMORY 10k] QuickSearch (6 zapytań w ${bundle.totalEntitiesCount} obiektach): ` +
                    `peak heap ${formatSignedMb(peakDeltaMb)}, po GC ${formatSignedMb(retainedDeltaMb)}, ` +
                    `RSS ${formatMb(afterGc.rssMb)}`
            )

            expect(totalMatches).toBeGreaterThan(0)
            expect(peakDeltaMb).toBeLessThan(200)
            expect(retainedDeltaMb).toBeLessThan(50)
        })
    })
})
