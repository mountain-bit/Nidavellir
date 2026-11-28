import { type Ref, ref, type ShallowRef, shallowRef, triggerRef } from 'vue'

import type { Feature } from '../../Model/Feature'
import type { IItemInventoryConfig, IItemModifier } from '../../Model/Item'
import type { Location } from '../../Model/Location'
import type { NPC } from '../../Model/NPC'
import type { IParagraphItemAction, Paragraph } from '../../Model/Paragraph'
import type { Parameter } from '../../Model/Parameter'
import type { Skill } from '../../Model/Skill'
import type { Stat } from '../../Model/Stat'
import type { Tag } from '../../Model/Tag'
import { ParagraphNumberingService } from '../../Services/graph/ParagraphNumberingService'
import { EntityLinkUpdateService } from '../../Services/markdown/EntityLinkUpdateService'
import { t } from '../../Utils/i18n/translate'
import type { IHistoryItem, IIdentifiableEntity } from './types'

export interface ISelectionHistoryManagerOptions {
    onEntityNameChanged?: (oldName: string, newName: string, id: string) => void
    onElementSelected?: () => void
    getVmReference?: () => object
}

export class SelectionHistoryManager {
    public readonly selectedItemRef: ShallowRef<IHistoryItem | null> =
        shallowRef<IHistoryItem | null>(null)
    public readonly historyRef: Ref<IHistoryItem[]> = ref<IHistoryItem[]>([])

    private onEntityNameChanged?: (oldName: string, newName: string, id: string) => void
    private onElementSelected?: () => void
    private getVmReference?: () => object

    constructor(options: ISelectionHistoryManagerOptions = {}) {
        this.onEntityNameChanged = options.onEntityNameChanged
        this.onElementSelected = options.onElementSelected
        this.getVmReference = options.getVmReference
    }

    public getSelectedItem(): IHistoryItem | null {
        return this.selectedItemRef.value
    }

    public getHistory(): IHistoryItem[] {
        return [...this.historyRef.value]
    }

    public selectElement(
        entity: IIdentifiableEntity,
        type: IHistoryItem['type'],
        parent?: unknown
    ): IHistoryItem {
        const id = entity.getId ? entity.getId() : `id_${Date.now()}`
        const name = entity.getName ? entity.getName() : entity.getTitle ? entity.getTitle() : id

        const item: IHistoryItem = {
            id,
            name,
            type,
            entity,
            parent,
        }

        this.selectedItemRef.value = item
        this.onElementSelected?.()

        const nextHistory = this.historyRef.value.filter(h => h.id !== id || h.type !== type)
        nextHistory.unshift(item)

        if (nextHistory.length > 30) {
            nextHistory.pop()
        }
        this.historyRef.value = nextHistory

        return item
    }

    public selectHistoryItem(id: string): IHistoryItem | null {
        const found = this.historyRef.value.find(h => h.id === id)
        if (found) {
            this.selectedItemRef.value = found
            this.onElementSelected?.()
            return found
        }
        return null
    }

    public closeHistoryItem(id: string): void {
        const index = this.historyRef.value.findIndex(h => h.id === id)
        if (index >= 0) {
            const nextHistory = [...this.historyRef.value]
            nextHistory.splice(index, 1)
            this.historyRef.value = nextHistory
            if (this.selectedItemRef.value?.id === id) {
                this.selectedItemRef.value = nextHistory.length > 0 ? nextHistory[0] : null
            }
        }
    }

    public closeAllHistory(): void {
        this.historyRef.value = []
        this.selectedItemRef.value = null
    }

    public clearSelection(): void {
        this.closeAllHistory()
    }

    // --- VALIDATION & PROPERTY UPDATES ---

    public validateName(
        newName: string,
        item: IHistoryItem,
        allEntities?: IIdentifiableEntity[]
    ): { valid: boolean; message?: string } {
        const trimmed = newName.trim()
        if (!trimmed) {
            return { valid: false, message: 'Name cannot be empty.' }
        }

        if (allEntities && allEntities.length > 0) {
            const hasCollision = allEntities.some(
                e =>
                    e &&
                    (e.getId ? e.getId() : '') !== item.id &&
                    (e.getName ? e.getName() : e.getTitle ? e.getTitle() : '').toLowerCase() ===
                        trimmed.toLowerCase()
            )
            if (hasCollision) {
                return {
                    valid: false,
                    message: `An item named "${trimmed}" already exists in this scope.`,
                }
            }
        }

        return { valid: true }
    }

    public updateName(
        newName: string,
        allEntities?: IIdentifiableEntity[],
        projectScope?: unknown
    ): boolean {
        const currentSelected = this.selectedItemRef.value
        if (!currentSelected?.entity) return false
        const validation = this.validateName(newName, currentSelected, allEntities)
        if (!validation.valid) return false

        const oldName =
            currentSelected.name ||
            (currentSelected.entity.getName
                ? currentSelected.entity.getName()
                : currentSelected.entity.getTitle
                  ? currentSelected.entity.getTitle()
                  : '')

        const trimmed = newName.trim()
        if (currentSelected.entity.setName) {
            currentSelected.entity.setName(trimmed)
        } else if (currentSelected.entity.setTitle) {
            currentSelected.entity.setTitle(trimmed)
        }

        const id =
            currentSelected.id ||
            (currentSelected.entity.getId ? currentSelected.entity.getId() : '')
        const type = currentSelected.type

        currentSelected.name = trimmed
        triggerRef(this.selectedItemRef)
        const hist = this.historyRef.value.find(h => h.id === currentSelected.id)
        if (hist) {
            hist.name = trimmed
            this.historyRef.value = [...this.historyRef.value]
        }

        if (oldName && oldName !== trimmed) {
            this.onEntityNameChanged?.(oldName, trimmed, id)
            const fallbackScope = this.getVmReference ? this.getVmReference() : undefined
            EntityLinkUpdateService.updateEntityReferences(
                {
                    id,
                    oldName,
                    newName: trimmed,
                    type,
                },
                projectScope || allEntities || fallbackScope
            )
        }

        return true
    }

    public updateSummary(summary: string): void {
        if (!this.selectedItemRef.value?.entity) return
        const entity = this.selectedItemRef.value.entity
        const desc =
            typeof entity.getContent === 'function'
                ? entity.getContent()
                : typeof entity.getDescription === 'function'
                  ? entity.getDescription()
                  : null
        if (desc) {
            if (typeof desc.setSummary === 'function') desc.setSummary(summary)
            if (typeof desc.setText === 'function') desc.setText(summary)
        }
    }

    public toggleNumberLock(locked: boolean, paragraphs?: Paragraph[]): void {
        if (
            this.selectedItemRef.value?.type === 'paragraph' &&
            this.selectedItemRef.value.entity &&
            this.selectedItemRef.value.entity.setIsNumberLocked
        ) {
            this.selectedItemRef.value.entity.setIsNumberLocked(locked)
            if (paragraphs && paragraphs.length > 0) {
                this.ensureParagraphNumbers(paragraphs)
            }
        }
    }

    public updateCustomNumber(numberVal: number, paragraphs?: Paragraph[]): void {
        if (
            this.selectedItemRef.value?.type === 'paragraph' &&
            this.selectedItemRef.value.entity &&
            this.selectedItemRef.value.entity.setNumber
        ) {
            this.selectedItemRef.value.entity.setNumber(numberVal)
            const isLocked =
                typeof this.selectedItemRef.value.entity.getIsNumberLocked === 'function' &&
                this.selectedItemRef.value.entity.getIsNumberLocked()
            if (isLocked && paragraphs && paragraphs.length > 0) {
                this.ensureParagraphNumbers(paragraphs)
            }
        }
    }

    public validateParagraphNumber(
        numVal: number,
        paragraphId: string,
        allParagraphs?: Paragraph[]
    ): { valid: boolean; message?: string } {
        if (!numVal || numVal <= 0 || isNaN(numVal)) {
            return { valid: true }
        }

        if (allParagraphs && allParagraphs.length > 0) {
            const hasCollision = allParagraphs.some(
                p => p && p.getId() !== paragraphId && p.getNumber() === numVal
            )
            if (hasCollision) {
                return {
                    valid: false,
                    message: t('details.number_taken'),
                }
            }
        }

        return { valid: true }
    }

    public ensureParagraphNumbers(paragraphs?: Paragraph[]): void {
        const list = paragraphs || []
        ParagraphNumberingService.ensureUniqueNumbers(list)
    }

    public reshuffleParagraphNumbers(paragraphs?: Paragraph[]): void {
        const list = paragraphs || []
        ParagraphNumberingService.reshuffleAllNumbers(list)
    }

    public rerollParagraphNumber(paragraph: Paragraph, paragraphs?: Paragraph[]): number {
        const list = paragraphs || []
        return ParagraphNumberingService.rerollSingleParagraph(paragraph, list)
    }

    public getParagraphDisplayNumber(paragraph: Paragraph | null | undefined): number {
        return ParagraphNumberingService.getDisplayNumber(paragraph)
    }

    public updateColor(color: string): boolean {
        if (!this.selectedItemRef.value?.entity) return false
        const entity = this.selectedItemRef.value.entity
        if (typeof entity.setColor === 'function') {
            entity.setColor(color)
            return true
        }
        return false
    }

    public validateColor(color: string): { valid: boolean; message?: string } {
        const trimmed = (color || '').trim()
        const hex = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
        if (/^#[0-9A-Fa-f]{6}$/.test(hex) || /^#[0-9A-Fa-f]{3}$/.test(hex)) {
            return { valid: true }
        }
        return { valid: false, message: 'Invalid HEX color' }
    }

    public addTagToSelected(tag: Tag): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addTag) {
            this.selectedItemRef.value.entity.addTag(tag)
        }
    }

    public removeTagFromSelected(tagIdOrName: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.removeTag) {
            this.selectedItemRef.value.entity.removeTag(tagIdOrName)
        }
    }

    public addStatToSelected(stat: Stat): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addStat) {
            this.selectedItemRef.value.entity.addStat(stat)
        }
    }

    public removeStatFromSelected(statId: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.removeStat) {
            this.selectedItemRef.value.entity.removeStat(statId)
        }
    }

    public addSkillToSelected(skill: Skill): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addSkill) {
            this.selectedItemRef.value.entity.addSkill(skill)
        }
    }

    public removeSkillFromSelected(skillId: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.removeSkill) {
            this.selectedItemRef.value.entity.removeSkill(skillId)
        }
    }

    public addParameterToSelected(parameter: Parameter): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addParameter) {
            this.selectedItemRef.value.entity.addParameter(parameter)
        }
    }

    public removeParameterFromSelected(parameterId: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.removeParameter) {
            this.selectedItemRef.value.entity.removeParameter(parameterId)
        }
    }

    public addFeatureToSelected(feature: Feature): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addFeature) {
            this.selectedItemRef.value.entity.addFeature(feature)
        }
    }

    public removeFeatureFromSelected(featureId: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.removeFeature) {
            this.selectedItemRef.value.entity.removeFeature(featureId)
        }
    }

    public addCharacterToSelected(character: NPC): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addCharacter) {
            this.selectedItemRef.value.entity.addCharacter(character)
        }
    }

    public removeCharacterFromSelected(characterId: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.removeCharacter) {
            this.selectedItemRef.value.entity.removeCharacter(characterId)
        }
    }

    public addLocationToSelected(location: Location): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.addLocation) {
            this.selectedItemRef.value.entity.addLocation(location)
        } else if (this.selectedItemRef.value.entity.setLocation) {
            this.selectedItemRef.value.entity.setLocation(location)
        }
    }

    public removeLocationFromSelected(locationIdOrName?: string): void {
        if (!this.selectedItemRef.value?.entity) return
        if (locationIdOrName && this.selectedItemRef.value.entity.removeLocation) {
            this.selectedItemRef.value.entity.removeLocation(locationIdOrName)
        } else if (this.selectedItemRef.value.entity.setLocation) {
            this.selectedItemRef.value.entity.setLocation(null)
        }
    }

    public setLocationToSelected(location: Location | null): void {
        if (!this.selectedItemRef.value?.entity) return
        if (this.selectedItemRef.value.entity.setLocation) {
            this.selectedItemRef.value.entity.setLocation(location)
        }
    }

    public addTagToSelectedItem(tag: Tag): void {
        this.addTagToSelected(tag)
    }

    public removeTagFromSelectedItem(tagIdOrName: string): void {
        this.removeTagFromSelected(tagIdOrName)
    }

    public addModifierToSelectedItem(modifier: IItemModifier): void {
        if (!this.selectedItemRef.value?.entity) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (this.selectedItemRef.value.entity as any).addModifier === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(this.selectedItemRef.value.entity as any).addModifier(modifier)
        }
    }

    public removeModifierFromSelectedItem(id: string): void {
        if (!this.selectedItemRef.value?.entity) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (this.selectedItemRef.value.entity as any).removeModifier === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(this.selectedItemRef.value.entity as any).removeModifier(id)
        }
    }

    public updateSelectedItemInventoryConfig(config: Partial<IItemInventoryConfig>): void {
        if (!this.selectedItemRef.value?.entity) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (this.selectedItemRef.value.entity as any).setInventoryConfig === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(this.selectedItemRef.value.entity as any).setInventoryConfig(config)
        }
    }

    public addItemActionToSelectedParagraph(action: IParagraphItemAction): void {
        if (!this.selectedItemRef.value?.entity) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (this.selectedItemRef.value.entity as any).addItemAction === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(this.selectedItemRef.value.entity as any).addItemAction(action)
        }
    }

    public removeItemActionFromSelectedParagraph(idOrItemId: string): void {
        if (!this.selectedItemRef.value?.entity) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (this.selectedItemRef.value.entity as any).removeItemAction === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(this.selectedItemRef.value.entity as any).removeItemAction(idOrItemId)
        }
    }
}
