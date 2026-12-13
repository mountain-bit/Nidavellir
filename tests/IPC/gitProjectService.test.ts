import fs from 'fs'
import { createRequire } from 'module'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const ProjectService = require('../../main/services/ProjectService.js')
const GitProjectService = require('../../main/services/GitProjectService.js')

describe('GitProjectService & ProjectService Git Integration', () => {
    let tempDir: string

    beforeEach(() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sgp-git-test-'))
    })

    afterEach(async () => {
        await GitProjectService.waitForIdle(tempDir)
        await GitProjectService.updateSettings({
            projectPath: null,
            settings: { enabled: true, commitMode: 'smart', trackAssets: true },
        })
        try {
            if (fs.existsSync(tempDir)) {
                fs.rmSync(tempDir, { recursive: true, force: true })
            }
        } catch {
            // ignore cleanup errors
        }
    })

    it('inicjalizuje repozytorium .git, .gitignore i .gitattributes oraz tworzy commit startowy przy createProject', async () => {
        const res = await ProjectService.createProject({
            id: 'git_adventure',
            name: 'Cienie Nidavelliru',
            author: 'Kamil',
            projectPath: tempDir,
        })
        expect(res.success).toBe(true)
        expect(fs.existsSync(path.join(tempDir, '.git', 'HEAD'))).toBe(true)
        expect(fs.existsSync(path.join(tempDir, '.gitignore'))).toBe(true)
        expect(fs.existsSync(path.join(tempDir, '.gitattributes'))).toBe(true)

        const gitignore = fs.readFileSync(path.join(tempDir, '.gitignore'), 'utf8')
        expect(gitignore).toContain('*.tmp')
        expect(gitignore).toContain('*.zip')

        const history = await GitProjectService.getHistory({ projectPath: tempDir })
        expect(history.success).toBe(true)
        expect(history.commits).toHaveLength(1)
        expect(history.commits[0].tag).toBe('Start')
        expect(history.commits[0].subject).toContain('Cienie Nidavelliru')
        expect(history.commits[0].authorName).toBe('Kamil')
    })

    it('automatycznie zakłada repozytorium dla starszego projektu bez .git podczas openProject', async () => {
        // Przygotowanie projektu bez .git
        fs.writeFileSync(
            path.join(tempDir, 'project.json'),
            JSON.stringify({
                id: 'legacy_proj',
                name: 'Stara Księga',
                author: 'Autor',
                descriptionPaths: [],
                dataPaths: [],
            }),
            'utf8'
        )
        expect(fs.existsSync(path.join(tempDir, '.git'))).toBe(false)

        const openRes = await ProjectService.openProject(tempDir)
        expect(openRes.success).toBe(true)
        expect(fs.existsSync(path.join(tempDir, '.git', 'HEAD'))).toBe(true)

        const history = await GitProjectService.getHistory({ projectPath: tempDir })
        expect(history.total).toBe(1)
        expect(history.commits[0].tag).toBe('Start')
        expect(history.commits[0].subject).toContain('Stara Księga')
    })

    it('nie tworzy pustych commitów ani nie zaśmieca repozytorium plikami *.tmp i *.zip', async () => {
        await ProjectService.createProject({
            id: 'clean_repo',
            name: 'Czyste Repo',
            author: 'Autor',
            projectPath: tempDir,
        })

        // Podrzucenie śmieci tymczasowych i archiwum ZIP do katalogu projektu
        fs.writeFileSync(path.join(tempDir, 'project.json.12345.abc.tmp'), 'temp', 'utf8')
        fs.writeFileSync(path.join(tempDir, 'backup_export.zip'), 'PK...', 'utf8')
        fs.writeFileSync(path.join(tempDir, 'debug.log'), 'log...', 'utf8')

        // Próba zapisu commita bez żadnych realnych zmian w plikach projektu
        const commitRes = await GitProjectService.recordProjectCommit(tempDir, {
            trigger: 'manual_save',
        })
        expect(commitRes.success).toBe(true)
        expect(commitRes.skipped).toBe(true)

        const statusRes = await GitProjectService.getStatus(tempDir)
        expect(statusRes.status.totalCommits).toBe(1)
        expect(statusRes.status.uncommittedCount).toBe(0)
    })

    it('usuwa z dysku osierocone foldery skasowanych encji, grupuje szybkie zapisy i chroni punkty kontrolne', async () => {
        await ProjectService.createProject({
            id: 'coalesce_test',
            name: 'Kronika',
            author: 'Kamil',
            projectPath: tempDir,
        })

        // Pierwszy zapis: 2 paragrafy
        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'coalesce_test', name: 'Kronika', author: 'Kamil' },
            paragraphs: [
                {
                    id: 'p_inn',
                    title: 'Karczma pod Gryfem',
                    position: { x: 100, y: 200 },
                    description: 'Pierwsza wersja opisu karczmy.',
                },
                {
                    id: 'p_alley',
                    title: 'Ciemny Zaułek',
                    position: { x: 300, y: 200 },
                    description: 'Zaułek za karczmą.',
                },
            ],
        })

        expect(fs.existsSync(path.join(tempDir, 'Paragraphs', 'p_alley'))).toBe(true)

        let history = await GitProjectService.getHistory({ projectPath: tempDir })
        expect(history.total).toBe(2) // [Start] + [Zapis]

        // Szybki kolejny Ctrl+S w tym samym zakresie (usunięcie p_alley i edycja p_inn) -> powinien połączyć (amend) w trybie 'smart'
        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'coalesce_test', name: 'Kronika', author: 'Kamil' },
            paragraphs: [
                {
                    id: 'p_inn',
                    title: 'Karczma pod Gryfem',
                    position: { x: 100, y: 200 },
                    description: 'Druga, rozszerzona wersja opisu karczmy.',
                },
            ],
        })

        // Osierocony folder usuniętego paragrafu p_alley musi zniknąć z dysku!
        expect(fs.existsSync(path.join(tempDir, 'Paragraphs', 'p_alley'))).toBe(false)

        history = await GitProjectService.getHistory({ projectPath: tempDir })
        expect(history.total).toBe(2) // Koalescencja zadziałała — brak spamu commitami!
        expect(history.commits[0].subject).toContain('Karczma pod Gryfem')

        // Utworzenie chronionego Punktu Kontrolnego
        const cpRes = await GitProjectService.createCheckpoint({
            projectPath: tempDir,
            title: 'Koniec Prologu',
        })
        expect(cpRes.success).toBe(true)

        // Kolejny zapis NIE MOŻE nadpisać chronionego Punktu Kontrolnego
        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'coalesce_test', name: 'Kronika', author: 'Kamil' },
            paragraphs: [
                {
                    id: 'p_inn',
                    title: 'Karczma pod Gryfem',
                    position: { x: 100, y: 200 },
                    description: 'Trzecia wersja po punkcie kontrolnym.',
                },
            ],
        })

        history = await GitProjectService.getHistory({ projectPath: tempDir })
        expect(history.total).toBe(4)
        expect(history.commits[1].isCheckpoint).toBe(true)
        expect(history.commits[1].cleanTitle).toBe('Koniec Prologu')

        // Optymalizacja luźnych obiektów po amend nie narusza integralności repozytorium
        const pruneRes = await GitProjectService.pruneRepository({
            projectPath: tempDir,
            minAgeMs: 0,
        })
        expect(pruneRes.success).toBe(true)
        expect(pruneRes.removedObjects).toBeGreaterThanOrEqual(1)

        const detailsAfterPrune = await GitProjectService.getCommitDetails({
            projectPath: tempDir,
            oid: history.commits[0].oid,
        })
        expect(detailsAfterPrune.success).toBe(true)
        expect(detailsAfterPrune.details.entityGroups.length).toBeGreaterThan(0)
    })

    it('wykrywa zmiany wyłącznie układu grafu ([Układ grafu]) i obsługuje tryb every_save', async () => {
        await ProjectService.createProject({
            id: 'layout_test',
            name: 'Mapa',
            author: 'Autor',
            projectPath: tempDir,
        })
        await GitProjectService.updateSettings({
            projectPath: tempDir,
            settings: { commitMode: 'every_save' },
        })

        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'layout_test', name: 'Mapa' },
            paragraphs: [
                {
                    id: 'p_1',
                    title: 'Wieża',
                    position: { x: 10, y: 20 },
                    description: 'Stały tekst wieży.',
                },
            ],
        })

        // Wyłącznie zmiana współrzędnych X/Y węzła na grafie
        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'layout_test', name: 'Mapa' },
            paragraphs: [
                {
                    id: 'p_1',
                    title: 'Wieża',
                    position: { x: 250, y: 410 },
                    description: 'Stały tekst wieży.',
                },
            ],
        })

        const history = await GitProjectService.getHistory({ projectPath: tempDir })
        expect(history.total).toBe(3)
        expect(history.commits[0].tag).toBe('Układ grafu')
    })

    it('bezpiecznie przywraca cały projekt oraz pojedynczy usunięty element wraz z aktualizacją meta.json i kopią [Bezpieczeństwo]', async () => {
        await ProjectService.createProject({
            id: 'restore_test',
            name: 'Powrót Króla',
            author: 'Autor',
            projectPath: tempDir,
        })
        await GitProjectService.updateSettings({
            projectPath: tempDir,
            settings: { commitMode: 'every_save' },
        })

        // Commit V1: dwa paragrafy + NPC Barnaba
        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'restore_test', name: 'Powrót Króla' },
            paragraphs: [
                { id: 'p_1', title: 'Brama Miasta', description: 'Wielka dębowa brama.' },
                { id: 'p_2', title: 'Rynek', description: 'Tłoczny plac targowy.' },
            ],
            entities: {
                NPC: [{ id: 'npc_barnaba', name: 'Karczmarz Barnaba', description: 'Dobry druh.' }],
            },
        })

        const histAfterV1 = await GitProjectService.getHistory({ projectPath: tempDir })
        const commitV1Oid = histAfterV1.commits[0].oid

        // Commit V2: omyłkowo usunięto NPC Barnaba i zmieniono p_1, a w p_2 dopisano nowy rozdział
        await ProjectService.saveFullProject(tempDir, {
            project: { id: 'restore_test', name: 'Powrót Króla' },
            paragraphs: [
                { id: 'p_1', title: 'Brama Miasta', description: 'Zepsuty tekst bramy.' },
                {
                    id: 'p_2',
                    title: 'Rynek',
                    description: 'Nowy cenny rozdział na rynku, którego nie chcemy stracić!',
                },
            ],
            entities: {
                NPC: [],
            },
        })

        expect(fs.existsSync(path.join(tempDir, 'NPC', 'npc_barnaba'))).toBe(false)

        // 1) Selektywne odzyskanie TYLKO usuniętego NPC Barnaba z commitV1Oid
        const selectiveRes = await GitProjectService.restoreEntity({
            projectPath: tempDir,
            sourceOid: commitV1Oid,
            paths: ['NPC/npc_barnaba/element.json'],
            entityName: 'Karczmarz Barnaba',
        })
        expect(selectiveRes.success).toBe(true)

        const reopenedSelective = await ProjectService.openProject(tempDir)
        expect(reopenedSelective.entities.NPC).toHaveLength(1)
        expect(reopenedSelective.entities.NPC[0].name).toBe('Karczmarz Barnaba')
        // Nowy tekst p_2 pozostał nienaruszony!
        const p2MdKey = Object.keys(reopenedSelective.files).find(k => k.includes('p_2'))!
        expect(reopenedSelective.files[p2MdKey]).toContain('Nowy cenny rozdział na rynku')

        // 2) Wprowadzamy niezacommitowaną zmianę na dysku i robimy pełne przywrócenie projektu do V1
        fs.writeFileSync(
            path.join(tempDir, 'NotatkiRobocze.md'),
            'Niezapisany szkic autora przed cofnięciem',
            'utf8'
        )

        const fullRestoreRes = await GitProjectService.restoreCommit({
            projectPath: tempDir,
            oid: commitV1Oid,
        })
        expect(fullRestoreRes.success).toBe(true)
        expect(fullRestoreRes.safetyCommitOid).toBeTruthy()
        expect(fullRestoreRes.restoreCommitOid).toBeTruthy()

        // Szkic został zabezpieczony w commicie [Bezpieczeństwo], a dysk wrócił dokładnie do V1
        expect(fs.existsSync(path.join(tempDir, 'NotatkiRobocze.md'))).toBe(false)
        const reopenedV1 = await ProjectService.openProject(tempDir)
        const p1MdKey = Object.keys(reopenedV1.files).find(k => k.includes('p_1'))!
        expect(reopenedV1.files[p1MdKey]).toBe('Wielka dębowa brama.')

        // Commit bezpieczeństwa nadal jest na osi czasu i można z niego podejrzeć szkic!
        const finalHist = await GitProjectService.getHistory({
            projectPath: tempDir,
            filter: 'restore',
        })
        expect(finalHist.commits.some((c: { trigger: string }) => c.trigger === 'safety')).toBe(
            true
        )
        expect(finalHist.commits.some((c: { trigger: string }) => c.trigger === 'restore')).toBe(
            true
        )
    })
})
