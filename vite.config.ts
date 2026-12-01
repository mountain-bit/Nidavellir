import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import path from 'path'
import { defineConfig, type Plugin } from 'vite'

const CUSTOM_WEB_COMPONENTS = new Set(['app-icon', 'paragraph-node', 'scene-node'])
const RAW_HTML_PREFIX = '\0raw-html:'

export const moduleRawHtmlPlugin: Plugin = {
    name: 'module-raw-html-plugin',
    enforce: 'pre',
    resolveId(source: string, importer?: string): string | undefined {
        if (importer && source.endsWith('.html') && /[/\\]Modules[/\\]/i.test(importer)) {
            const fullPath = path.resolve(path.dirname(importer), source)
            return `${RAW_HTML_PREFIX}${fullPath}.js`
        }
    },
    load(id: string): string | undefined {
        if (id.startsWith(RAW_HTML_PREFIX)) {
            const realPath = id.slice(RAW_HTML_PREFIX.length, -'.js'.length)
            const raw = fs.readFileSync(realPath, 'utf8')
            return `export default ${JSON.stringify(raw)};`
        }
    },
}

export default defineConfig({
    root: path.resolve(__dirname, 'Renderer'),
    base: './',
    plugins: [
        moduleRawHtmlPlugin,
        vue({
            template: {
                compilerOptions: {
                    isCustomElement: (tag: string): boolean => CUSTOM_WEB_COMPONENTS.has(tag),
                },
            },
        }),
    ],
    build: {
        outDir: path.resolve(__dirname, 'dist/Renderer'),
        emptyOutDir: true,
        sourcemap: true,
        rollupOptions: {
            input: {
                StartWindow: path.resolve(__dirname, 'Renderer/StartWindow.html'),
                MainWindow: path.resolve(__dirname, 'Renderer/MainWindow.html'),
            },
            output: {
                manualChunks: (id: string): string | undefined => {
                    if (id.includes('node_modules/vue') || id.includes('node_modules/@vue')) {
                        return 'vue'
                    }
                    if (id.includes('node_modules/cytoscape')) {
                        return 'cytoscape'
                    }
                    if (
                        id.includes('node_modules/@tiptap') ||
                        id.includes('node_modules/prosemirror')
                    ) {
                        return 'tiptap'
                    }
                    return undefined
                },
            },
        },
    },
})
