import path from 'path'
import { describe, expect, it } from 'vitest'

import viteConfig, { moduleRawHtmlPlugin } from '../../vite.config'

describe('vite.config.ts (Unified Renderer Bundler)', () => {
    it('konfiguruje wielostronicowe budowanie dla StartWindow i MainWindow w katalogu Renderer/', () => {
        const resolved = typeof viteConfig === 'function' ? undefined : viteConfig
        expect(resolved).toBeDefined()
        expect(resolved?.base).toBe('./')
        expect(resolved?.root).toBe(path.resolve(__dirname, '../../Renderer'))
        expect(resolved?.build?.outDir).toBe(path.resolve(__dirname, '../../dist/Renderer'))

        const inputs = resolved?.build?.rollupOptions?.input as Record<string, string>
        expect(inputs.StartWindow).toContain(path.join('Renderer', 'StartWindow.html'))
        expect(inputs.MainWindow).toContain(path.join('Renderer', 'MainWindow.html'))
    })

    it('moduleRawHtmlPlugin przechwytuje wyłącznie szablony Web Components z katalogu Modules/', () => {
        const resolveFn = moduleRawHtmlPlugin.resolveId as (
            source: string,
            importer?: string
        ) => string | undefined

        const graphNodeId = resolveFn(
            './ParagraphNode.html',
            '/app/Modules/Graph/nodes/ParagraphNodeTemplate.ts'
        )
        expect(graphNodeId).toBeDefined()
        expect(graphNodeId?.endsWith('.js')).toBe(true)

        const entryHtmlId = resolveFn('./MainWindow.html', '/app/Renderer/entries/mainWindow.ts')
        expect(entryHtmlId).toBeUndefined()
    })
})
