// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import { buildCssFilter, clampCropRect, DEFAULT_ADJUSTMENTS } from '../../Modules/ImageEditor'
import { detectMimeAndQuality, formatAssetSize } from '../../Services'

describe('AssetHelperService & ImageProcessor', () => {
    it('formats byte sizes cleanly', () => {
        expect(formatAssetSize(0)).toBe('0 B')
        expect(formatAssetSize(512)).toBe('512 B')
        expect(formatAssetSize(2048)).toBe('2.0 KB')
        expect(formatAssetSize(1024 * 1024 * 2)).toBe('2.00 MB')
    })

    it('detects mime type and quality from filename', () => {
        expect(detectMimeAndQuality('hero.jpg')).toEqual({ mime: 'image/jpeg', quality: 0.92 })
        expect(detectMimeAndQuality('scene.webp')).toEqual({ mime: 'image/webp', quality: 0.92 })
        expect(detectMimeAndQuality('icon.png')).toEqual({ mime: 'image/png', quality: 1 })
    })

    it('clamps crop rect and builds CSS filter string via Modules/ImageEditor', () => {
        expect(clampCropRect({ x: -10, y: 20, width: 500, height: 100 }, 200, 150)).toEqual({
            x: 0,
            y: 20,
            width: 200,
            height: 100,
        })
        expect(buildCssFilter({ ...DEFAULT_ADJUSTMENTS, brightness: 120 })).toContain(
            'brightness(120%)'
        )
    })
})
