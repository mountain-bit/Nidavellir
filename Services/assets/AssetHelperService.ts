export function detectMimeAndQuality(fileName: string): { mime: string; quality: number } {
    const lower = (fileName || '').toLowerCase()
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
        return { mime: 'image/jpeg', quality: 0.92 }
    }
    if (lower.endsWith('.webp')) {
        return { mime: 'image/webp', quality: 0.92 }
    }
    return { mime: 'image/png', quality: 1 }
}

export function formatAssetSize(bytes?: number): string {
    if (!bytes || bytes <= 0) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
