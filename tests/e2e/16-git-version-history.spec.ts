import { ElectronApplication, expect, test } from '@playwright/test'
import fs from 'fs'
import path from 'path'

import {
    attachTestScreenshot,
    closeTestApp,
    createTempProjectDir,
    launchTestApp,
    removeTempDir,
} from './helpers/electronApp'
import { DrawerPage, HistoryModalPage, MainWindowPage, StartWindowPage } from './page-objects'

test.describe('E2E: Repozytorium Git projektu i Panel Historii w Ustawieniach', () => {
    let app: ElectronApplication
    let startPage: StartWindowPage
    let tempDir: string

    test.beforeEach(async () => {
        tempDir = createTempProjectDir('nidavellir-git-e2e-')
        const instance = await launchTestApp()
        app = instance.app
        startPage = new StartWindowPage(instance.firstWindow, instance.app)
    })

    test.afterEach(async () => {
        await closeTestApp(app)
        removeTempDir(tempDir)
    })

    test('inicjalizuje .git przy tworzeniu projektu, tworzy punkty kontrolne, pokazuje diff i przywraca starszą wersję', async () => {
        const projectName = 'Kroniki Gita E2E'
        const mainWindowPromise = app.waitForEvent('window')
        await startPage.createNewProject(projectName, tempDir)

        const rawWindow = await mainWindowPromise
        const mainPage = new MainWindowPage(rawWindow)
        const drawerPage = new DrawerPage(rawWindow)
        const historyPage = new HistoryModalPage(rawWindow)

        await mainPage.waitForReady(projectName)

        // 1. Weryfikacja plików repozytorium na dysku (.git, .gitignore, .gitattributes)
        expect(fs.existsSync(path.join(tempDir, '.git', 'HEAD'))).toBe(true)
        expect(fs.existsSync(path.join(tempDir, '.gitignore'))).toBe(true)
        expect(fs.existsSync(path.join(tempDir, '.gitattributes'))).toBe(true)

        // 2. Otwarcie Ustawień -> zmiana trybu na 'every_save' -> otwarcie Panelu Historii
        await historyPage.setCommitMode('every_save')
        await expect(historyPage.settingsGitSummary()).toBeVisible()
        await attachTestScreenshot(rawWindow, '16-ustawienia-sekcja-git')

        // 3. Dodanie pierwszej sceny i zapis projektu
        await drawerPage.createScene('Akt I - Karczma')
        await mainPage.saveProject()

        // 4. Utworzenie nazwanego Punktu Kontrolnego w Panelu Historii
        await historyPage.openHistoryFromSettings()
        await historyPage.createCheckpoint('Stabilna wersja Aktu I')
        await expect(historyPage.detailPane()).toContainText('Stabilna wersja Aktu I')
        await attachTestScreenshot(rawWindow, '16-panel-historii-punkt-kontrolny')
        await historyPage.close()

        // 5. Wprowadzenie kolejnych zmian (dodanie drugiej sceny + tagu) i zapis
        await drawerPage.createScene('Akt II - Zepsuty Rozdział')
        await drawerPage.createTag('Do Usunięcia')
        await mainPage.saveProject()

        await expect(drawerPage.scenesListContainer()).toContainText('Akt II - Zepsuty Rozdział')

        // 6. Podgląd różnic w Panelu Historii (Widok autorski oraz Surowy diff plików)
        await historyPage.openHistoryFromSettings()
        await expect(historyPage.detailPane()).toContainText('Akt II - Zepsuty Rozdział')

        await historyPage.viewRawBtn().click()
        await expect(historyPage.detailPane()).toContainText('project.json')
        await historyPage.viewAuthorBtn().click()

        // 7. Przywrócenie całego projektu do punktu kontrolnego „Stabilna wersja Aktu I”
        await historyPage.selectCommitByText('Stabilna wersja Aktu I')
        await historyPage.restoreSelectedProjectVersion()

        // Po przywróceniu na osi czasu pojawia się nowy commit [Przywrócenie]
        await expect(
            historyPage.commitItems().filter({ hasText: 'Przywrócenie' }).first()
        ).toBeVisible()
        await attachTestScreenshot(rawWindow, '16-panel-historii-po-przywroceniu')
        await historyPage.close()

        // 8. Weryfikacja hot-reloadu w UI: Akt II zniknął, Akt I pozostał
        await drawerPage.ensureTabActive(drawerPage.scenesTabBtn())
        await expect(drawerPage.scenesListContainer()).toContainText('Akt I - Karczma')
        await expect(drawerPage.scenesListContainer()).not.toContainText(
            'Akt II - Zepsuty Rozdział'
        )
    })

    test('filtruje historię oraz ignoruje śmieci tymczasowe (*.tmp, *.zip) w folderze projektu', async () => {
        const projectName = 'Czyste Repo E2E'
        const mainWindowPromise = app.waitForEvent('window')
        await startPage.createNewProject(projectName, tempDir)

        const rawWindow = await mainWindowPromise
        const mainPage = new MainWindowPage(rawWindow)
        const historyPage = new HistoryModalPage(rawWindow)

        await mainPage.waitForReady(projectName)

        // Podrzucenie plików tymczasowych i eksportu ZIP do folderu projektu
        fs.writeFileSync(path.join(tempDir, 'project.json.99999.tmp'), 'temporary junk', 'utf-8')
        fs.writeFileSync(path.join(tempDir, 'eksport_gry.zip'), 'PK...', 'utf-8')

        await historyPage.openHistoryFromSettings()

        // Pliki *.tmp i *.zip nie mogą powodować niezapisanych zmian w WORKING_TREE
        await expect(historyPage.workingTreeItem()).toBeHidden()

        // Utworzenie punktu kontrolnego i filtrowanie po punktach kontrolnych
        await historyPage.createCheckpoint('Kamień milowy alfa')
        await historyPage.filterBtn('checkpoint').click()
        await expect(historyPage.commitItems()).toHaveCount(1)
        await expect(historyPage.commitItems().first()).toContainText('Kamień milowy alfa')

        // Wyszukiwanie po nazwie
        await historyPage.filterBtn('all').click()
        await historyPage.searchInput().fill('Kamień milowy')
        await expect(historyPage.commitItems()).toHaveCount(1)

        await historyPage.close()
    })
})
