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
import { DrawerPage, HeroModalPage, MainWindowPage, StartWindowPage } from './page-objects'

test.describe('E2E: Zarządzanie światem RPG (Szuflada, Tagi, Karta Bohatera)', () => {
    let app: ElectronApplication
    let startPage: StartWindowPage
    let tempDir: string

    test.beforeEach(async () => {
        tempDir = createTempProjectDir('nidavellir-rpg-')
        const instance = await launchTestApp()
        app = instance.app
        startPage = new StartWindowPage(instance.firstWindow, instance.app)
    })

    test.afterEach(async () => {
        await closeTestApp(app)
        removeTempDir(tempDir)
    })

    test('dodaje tag fabularny oraz tworzy kartę głównego bohatera i zapisuje je w projekcie', async () => {
        const projectName = 'Kroniki Miradoru'
        const tagName = 'Klatwa Zamku'
        const heroName = 'Alrik z Miradoru'

        const mainWindowPromise = app.waitForEvent('window')
        await startPage.createNewProject(projectName, tempDir)

        const rawWindow = await mainWindowPromise
        const mainPage = new MainWindowPage(rawWindow)
        const drawerPage = new DrawerPage(rawWindow)
        const heroModalPage = new HeroModalPage(rawWindow)

        await mainPage.waitForReady(projectName)

        // 1. Dodanie tagu fabularnego w szufladzie
        await drawerPage.createTag(tagName)

        // 2. Otwarcie kreatora Bohatera i zapisanie karty postaci
        await drawerPage.openHeroModal()
        await attachTestScreenshot(rawWindow, '04-kreator-bohatera')
        await heroModalPage.configureAndSaveHero(heroName)

        // Sprawdzamy podgląd karty bohatera w szufladzie
        await expect(drawerPage.heroCardPreview()).toContainText(heroName)
        await attachTestScreenshot(rawWindow, '05-karta-bohatera-szuflada')

        // 3. Zapisanie projektu i asercja danych na fizycznym dysku
        await mainPage.saveProject()

        const projectJsonPath = path.join(tempDir, 'project.json')
        expect(fs.existsSync(projectJsonPath)).toBe(true)

        const raw = fs.readFileSync(projectJsonPath, 'utf-8')
        const data = JSON.parse(raw)
        expect(data.name).toBe(projectName)

        // Weryfikacja persystencji katalogu bohatera gracza na dysku
        const playerCharacterDir = path.join(tempDir, 'PlayerCharacter')
        expect(fs.existsSync(playerCharacterDir)).toBe(true)
    })
})
