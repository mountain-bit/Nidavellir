import { ElectronApplication, expect, test } from '@playwright/test'

import {
    attachTestScreenshot,
    closeTestApp,
    createTempProjectDir,
    launchTestApp,
    removeTempDir,
} from './helpers/electronApp'
import { MainWindowPage, StartWindowPage } from './page-objects'

test.describe('E2E: Graf fabuły i narzędzia obszaru roboczego (Cytoscape, Zoom, QuickSearch)', () => {
    let app: ElectronApplication
    let startPage: StartWindowPage
    let tempDir: string

    test.beforeEach(async () => {
        tempDir = createTempProjectDir('nidavellir-workspace-')
        const instance = await launchTestApp()
        app = instance.app
        startPage = new StartWindowPage(instance.firstWindow, instance.app)
    })

    test.afterEach(async () => {
        await closeTestApp(app)
        removeTempDir(tempDir)
    })

    test('weryfikuje kontrolki grafu Cytoscape oraz globalną wyszukiwarkę', async () => {
        const projectName = 'Labirynt Cieni'

        const mainWindowPromise = app.waitForEvent('window')
        await startPage.createNewProject(projectName, tempDir)

        const rawWindow = await mainWindowPromise
        const mainPage = new MainWindowPage(rawWindow)

        await mainPage.waitForReady(projectName)

        // 1. Sprawdzenie obecności płótna grafu fabuły
        await expect(mainPage.storyGraphCanvas()).toBeVisible()

        // 2. Kontrolki powiększenia (Zoom)
        // Początkowa skala jest dopasowana do kontenera grafu
        await expect(mainPage.zoomLevelBadge()).toHaveText(/\d+%/)
        const initialZoom = await mainPage.zoomLevelBadge().innerText()

        // Przybliżenie
        await mainPage.zoomInBtn().click()
        await expect(mainPage.zoomLevelBadge()).not.toHaveText(initialZoom)

        // Reset skali widoku (ustawia dokładnie 100%)
        await mainPage.zoomResetBtn().click()
        await expect(mainPage.zoomLevelBadge()).toHaveText('100%')

        // 3. Szybkie szukanie (QuickSearch)
        await mainPage.openQuickSearch()
        await mainPage.quickSearchInput().fill('Start')
        await expect(mainPage.quickSearchResults()).toBeVisible()
        await attachTestScreenshot(rawWindow, '06-graf-fabuly-quicksearch')

        // Zamknięcie wyszukiwarki klawiszem Escape
        await mainPage.closeQuickSearch()
    })
})
