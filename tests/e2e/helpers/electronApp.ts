import { _electron as electron, ElectronApplication, Page } from '@playwright/test'
import fs from 'fs'
import os from 'os'
import path from 'path'

export interface ITestAppInstance {
    app: ElectronApplication
    firstWindow: Page
    userDataDir: string
}

const appUserDataMap = new WeakMap<ElectronApplication, string>()

/**
 * Uruchamia aplikację Electron w środowisku testowym Playwright
 * z izolowanym katalogiem userData i deterministyczną lokalizacją (pl).
 */
export async function launchTestApp(): Promise<ITestAppInstance> {
    const mainPath = path.resolve(__dirname, '../../../main.js')
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nidavelir-userdata-'))
    fs.writeFileSync(
        path.join(userDataDir, 'settings.json'),
        JSON.stringify({ locale: 'pl' }, null, 2),
        'utf-8'
    )

    const cleanEnv: { [key: string]: string } = {}
    for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
            cleanEnv[key] = value
        }
    }
    cleanEnv.NODE_ENV = 'test'

    const app = await electron.launch({
        args: [
            mainPath,
            `--user-data-dir=${userDataDir}`,
            '--no-sandbox',
            '--disable-gpu',
            '--window-size=1600,1000',
        ],
        env: cleanEnv,
    })

    appUserDataMap.set(app, userDataDir)

    const firstWindow = await app.firstWindow()
    await firstWindow.waitForLoadState('domcontentloaded')

    return { app, firstWindow, userDataDir }
}

/**
 * Tworzy bezpieczny katalog tymczasowy na potrzeby testów projektu.
 */
export function createTempProjectDir(prefix = 'nidavelir-e2e-'): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

/**
 * Usuwa katalog tymczasowy po teście.
 */
export function removeTempDir(dirPath: string): void {
    try {
        if (dirPath && fs.existsSync(dirPath)) {
            fs.rmSync(dirPath, { recursive: true, force: true })
        }
    } catch {
        // Ignorujemy błędy usuwania plików tymczasowych
    }
}

/**
 * Bezpiecznie zamyka aplikację testową Electrona, zapobiegając blokadom na zdarzeniach okna.
 */
export async function closeTestApp(app?: ElectronApplication): Promise<void> {
    if (!app) return
    const userDataDir = appUserDataMap.get(app)
    try {
        await app
            .evaluate(({ BrowserWindow, app: electronApp }) => {
                BrowserWindow.getAllWindows().forEach(win => {
                    ;(win as any).forceClose = true
                    try {
                        win.destroy()
                    } catch {
                        // Ignorujemy błędy zniszczenia okna
                    }
                })
                electronApp.quit()
            })
            .catch(() => {})
        await app.close().catch(() => {})
    } catch {
        // Ignorujemy błędy zamykania
    } finally {
        if (userDataDir) {
            removeTempDir(userDataDir)
            appUserDataMap.delete(app)
        }
    }
}

/**
 * Mockuje handler 'choose-folder' w procesie głównym Electrona (ipcMain).
 */
export async function mockChooseFolderInMain(
    app: ElectronApplication,
    targetFolder: string
): Promise<void> {
    await app.evaluate(({ ipcMain }, folder) => {
        ipcMain.removeHandler('choose-folder')
        ipcMain.handle('choose-folder', async () => ({
            canceled: false,
            path: folder,
        }))
    }, targetFolder)
}
