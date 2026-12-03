/**
 * Shared asset constants for the main process (CommonJS).
 *
 * NOTE: Renderer-side TypeScript mirror lives in `Utils/assets/assetUtils.ts`.
 * Both are kept in sync by `tests/Utils/assetConstantsSync.test.ts`.
 */

/** Project-relative root assets directory. */
const ASSETS_ROOT_DIR = 'Assets'

/** Project-relative directory (POSIX separators) where imported images are stored. */
const ASSETS_IMAGES_DIR = 'Assets/Images'

/** Custom protocol scheme used to serve project assets to the renderer. */
const ASSET_PROTOCOL_SCHEME = 'asset'

/** The only accepted host for the asset protocol (`asset://project/...`). */
const ASSET_PROTOCOL_HOST = 'project'

/** Full URL prefix for project assets. */
const ASSET_URL_PREFIX = `${ASSET_PROTOCOL_SCHEME}://${ASSET_PROTOCOL_HOST}/`

/** Allowed image extensions (lowercase, without dot). */
const IMAGE_EXTENSIONS = Object.freeze(['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'])

/** Maximum accepted image size (20 MB). */
const MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024

/**
 * Normalizes a file extension by stripping a leading dot and lowercasing.
 *
 * @param {string} ext
 * @returns {string}
 */
function normalizeExtension(ext) {
    if (!ext || typeof ext !== 'string') return ''
    return ext.replace(/^\./, '').toLowerCase()
}

/**
 * Builds a project-relative asset path for an image file name.
 *
 * @param {string} fileName
 * @returns {string}
 */
function buildRelativeImagePath(fileName) {
    return `${ASSETS_IMAGES_DIR}/${fileName}`
}

/**
 * Builds an `asset://project/...` URL from a project-relative path.
 *
 * @param {string} relativePath
 * @param {string|number} [version]
 * @returns {string}
 */
function buildAssetUrl(relativePath, version) {
    const base = `${ASSET_URL_PREFIX}${relativePath}`
    if (version !== undefined && version !== null && version !== '') {
        const separator = base.includes('?') ? '&' : '?'
        return `${base}${separator}v=${encodeURIComponent(String(version))}`
    }
    return base
}

/**
 * Returns true when the extension (with or without leading dot) is an allowed image type.
 *
 * @param {string} ext
 * @returns {boolean}
 */
function isAllowedImageExtension(ext) {
    const clean = normalizeExtension(ext)
    return Boolean(clean && IMAGE_EXTENSIONS.includes(clean))
}

/**
 * Determines the category of an asset ('image' or 'unknown') from its file name or extension.
 *
 * @param {string} fileNameOrExt
 * @returns {'image' | 'unknown'}
 */
function getAssetCategory(fileNameOrExt) {
    if (!fileNameOrExt || typeof fileNameOrExt !== 'string') return 'unknown'
    const clean = fileNameOrExt.split('?')[0].split('#')[0]
    const extMatch = clean.includes('.') ? clean.split('.').pop() : clean
    const ext = normalizeExtension(extMatch || '')
    if (IMAGE_EXTENSIONS.includes(ext)) return 'image'
    return 'unknown'
}

module.exports = {
    ASSETS_ROOT_DIR,
    ASSETS_IMAGES_DIR,
    ASSET_PROTOCOL_SCHEME,
    ASSET_PROTOCOL_HOST,
    ASSET_URL_PREFIX,
    IMAGE_EXTENSIONS,
    MAX_IMAGE_SIZE_BYTES,
    buildRelativeImagePath,
    buildAssetUrl,
    isAllowedImageExtension,
    getAssetCategory,
}
