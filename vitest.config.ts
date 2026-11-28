import vue from '@vitejs/plugin-vue'
import path from 'path'
import { defineConfig } from 'vitest/config'

const CUSTOM_WEB_COMPONENTS = new Set(['app-icon', 'paragraph-node', 'scene-node'])

const rawHtmlPlugin = {
    name: 'raw-html-plugin',
    transform(code: string, id: string): { code: string; map: null } | undefined {
        if (id.endsWith('.html')) {
            return {
                code: `export default ${JSON.stringify(code)};`,
                map: null,
            }
        }
    },
}

export default defineConfig({
    plugins: [
        vue({
            template: {
                compilerOptions: {
                    isCustomElement: (tag: string): boolean => CUSTOM_WEB_COMPONENTS.has(tag),
                },
            },
        }),
        rawHtmlPlugin,
    ],
    resolve: {
        alias: {
            electron: path.resolve(__dirname, '__mocks__/electron.js'),
        },
    },
    test: {
        globals: true,
        environment: 'node',
        include: ['tests/**/*.{test,spec}.ts'],
        exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'lcov', 'html'],
            include: [
                'Model/**/*.ts',
                'ViewModel/**/*.ts',
                'Renderer/**/*.ts',
                'Services/**/*.ts',
                'Utils/**/*.ts',
                'Modules/**/*.ts',
            ],
            exclude: [
                'node_modules/',
                'dist/',
                '**/index.ts',
                'Model/TextCondition.ts',
                '**/types.ts',
            ],
        },
    },
})
