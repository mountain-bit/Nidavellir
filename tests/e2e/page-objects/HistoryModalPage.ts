import { expect, Locator, Page } from '@playwright/test'

export class HistoryModalPage {
    readonly page: Page

    constructor(page: Page) {
        this.page = page
    }

    // Settings Panel (Left Drawer)
    readonly settingsTabBtn = (): Locator => this.page.locator('button[data-left-tab="settings"]')
    readonly settingsContent = (): Locator => this.page.locator('#left-content-settings')
    readonly settingsGitSection = (): Locator => this.page.locator('#settings-git-section')
    readonly settingsGitSummary = (): Locator => this.page.locator('#settings-git-status-summary')
    readonly openHistoryBtn = (): Locator => this.page.locator('#btn-settings-open-history')
    readonly gitEnabledCheckbox = (): Locator => this.page.locator('#settings-git-enabled')
    readonly gitCommitModeSelect = (): Locator => this.page.locator('#settings-git-commit-mode')
    readonly gitTrackAssetsCheckbox = (): Locator => this.page.locator('#settings-git-track-assets')

    // Project History Modal
    readonly modal = (): Locator => this.page.locator('#project-history-modal')
    readonly closeBtn = (): Locator => this.page.locator('#btn-close-project-history-modal')
    readonly repoSizeBadge = (): Locator => this.page.locator('#history-repo-size-badge')
    readonly pruneBtn = (): Locator => this.page.locator('#btn-history-prune')
    readonly checkpointInput = (): Locator => this.page.locator('#history-checkpoint-input')
    readonly createCheckpointBtn = (): Locator =>
        this.page.locator('#btn-history-create-checkpoint')
    readonly searchInput = (): Locator => this.page.locator('#history-search-input')
    readonly filterBtn = (filterId: string): Locator =>
        this.page.locator(`button[data-history-filter="${filterId}"]`)

    // Timeline & Details
    readonly timelineList = (): Locator => this.page.locator('#history-timeline-list')
    readonly commitItems = (): Locator =>
        this.page.locator('#history-timeline-list [data-commit-oid]')
    readonly workingTreeItem = (): Locator => this.page.locator('#history-working-tree-item')
    readonly detailPane = (): Locator => this.page.locator('#history-detail-pane')
    readonly viewAuthorBtn = (): Locator => this.page.locator('#btn-history-view-author')
    readonly viewRawBtn = (): Locator => this.page.locator('#btn-history-view-raw')
    readonly restoreProjectBtn = (): Locator => this.page.locator('#btn-history-restore-project')
    readonly restoreConfirmBox = (): Locator => this.page.locator('#history-restore-confirm-box')
    readonly confirmRestoreBtn = (): Locator => this.page.locator('#btn-history-confirm-restore')
    readonly cancelRestoreBtn = (): Locator => this.page.locator('#btn-history-cancel-restore')

    async openSettingsTab(): Promise<void> {
        const isActive = await this.settingsTabBtn().evaluate(el => el.classList.contains('active'))
        if (!isActive) {
            await this.settingsTabBtn().click({ force: true })
        }
        await expect(this.settingsContent()).toBeVisible()
        await expect(this.settingsGitSection()).toBeVisible()
    }

    async setCommitMode(mode: 'smart' | 'every_save' | 'checkpoints_and_autosave'): Promise<void> {
        await this.openSettingsTab()
        await this.gitCommitModeSelect().selectOption(mode)
        await expect(this.gitCommitModeSelect()).toHaveValue(mode)
    }

    async openHistoryFromSettings(): Promise<void> {
        await this.openSettingsTab()
        await this.openHistoryBtn().click()
        await expect(this.modal()).toBeVisible()
    }

    async createCheckpoint(title: string): Promise<void> {
        await this.checkpointInput().fill(title)
        await this.createCheckpointBtn().click()
        await expect(this.commitItems().filter({ hasText: title }).first()).toBeVisible()
    }

    async selectCommitByText(text: string): Promise<void> {
        const item = this.commitItems().filter({ hasText: text }).first()
        await expect(item).toBeVisible()
        await item.click()
    }

    async restoreSelectedProjectVersion(): Promise<void> {
        await expect(this.restoreProjectBtn()).toBeVisible()
        await this.restoreProjectBtn().click()
        await expect(this.restoreConfirmBox()).toBeVisible()
        await this.confirmRestoreBtn().click()
        await expect(this.restoreConfirmBox()).toBeHidden()
    }

    async close(): Promise<void> {
        await this.closeBtn().click()
        await expect(this.modal()).toBeHidden()
    }
}
