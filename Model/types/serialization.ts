import type { IDescriptionJSON } from '../Description'
import type { FeatureKind } from '../Feature'
import type { IItemInventoryConfig, IItemModifier } from '../Item'
import type { ParameterMode } from '../Parameter'
import type { SkillMode } from '../Skill'
import type { StatKind } from '../Stat'

export type RawJsonRecord = Record<string, unknown>

export type ITagJSON = {
    id: string
    name: string
    color: string
}

export type ILocationJSON = {
    id: string
    name: string
    description: IDescriptionJSON
    tags: ITagJSON[]
}

export type IFeatureJSON = {
    id: string
    name: string
    description: IDescriptionJSON
    featureKind?: FeatureKind
    kind?: FeatureKind
    value: string
    options: string[]
    type?: 'feature'
}

export type IStatJSON = {
    id: string
    name: string
    description: IDescriptionJSON
    value: number | string
    type?: 'stat'
    statKind?: StatKind
    kind?: StatKind
    min: number | null
    max: number | null
    options: string[]
}

export type ISkillJSON = {
    id: string
    name: string
    description: IDescriptionJSON
    mode: SkillMode
    value: number | string
    statName: string
    modifier: number | string
    min: number | null
    max: number | null
    type?: 'skill'
}

export type IParameterJSON = {
    id: string
    name: string
    description: IDescriptionJSON
    mode: ParameterMode
    value: number | string
    formula: string
    calculatedValue: number | null
    min: number | null
    max: number | null
    type?: 'parameter'
}

export type IItemModifierJSON = {
    id?: string
    targetType?: IItemModifier['targetType']
    type?: IItemModifier['targetType']
    targetName?: string
    name?: string
    stat?: string
    value?: number | string
    operator?: IItemModifier['operator']
    description?: string
    desc?: string
}

export type IItemJSON = {
    id: string
    name: string
    description: IDescriptionJSON | null
    tags: ITagJSON[]
    modifiers: IItemModifier[]
    inventoryConfig: IItemInventoryConfig
    category?: string
    slotSize?: number
    weight?: number
    isConsumable?: boolean
    inStartingInventory?: boolean
    targetInventoryId?: string
}

export type IInventoryJSON = {
    id: string
    name: string
    capacity: number
    items: IItemJSON[]
}

export type ICustomAttributeJSON = {
    name: string
    value: string
    key?: string
}

export type INpcJSON = {
    id: string
    name: string
    avatar: string
    description: IDescriptionJSON
    stats: IStatJSON[]
    skills: ISkillJSON[]
    parameters: IParameterJSON[]
    features: IFeatureJSON[]
    tags: ITagJSON[]
    customAttributes: Array<{ name: string; value: string }>
}

export type INpcTemplateJSON = INpcJSON

export type ICharacterClassJSON = {
    id: string
    name: string
    level: number
    description: IDescriptionJSON
    stats: IStatJSON[]
    skills: ISkillJSON[]
    features: IFeatureJSON[]
}

export type IPlayerCharacterJSON = INpcJSON & {
    items: IItemJSON[]
    inventories: IInventoryJSON[]
    characterClass: ICharacterClassJSON | null
}

export type ICombatOpponentJSON = {
    id?: string
    npcId?: string
    name?: string
    avatar?: string
    overriddenStats?: Record<string, unknown>
}

export type ICombatOutcomeJSON = {
    id?: string
    name?: string
    targetParagraphId?: string
    description?: string
}

export type ICombatJSON = {
    id: string
    name: string
    victoryDescription: IDescriptionJSON
    defeatDescription: IDescriptionJSON
    drawDescription: IDescriptionJSON
    opponents: INpcJSON[]
    combatOpponents: Array<{
        id: string
        npcId: string
        name: string
        avatar: string
        overriddenStats: Record<string, unknown>
    }>
    outcomes: Array<{
        id: string
        name: string
        targetParagraphId: string
        description?: string
    }>
    visibleStatIds: string[]
}

export type IParagraphItemActionJSON = {
    id?: string
    itemId?: string
    itemName?: string
    name?: string
    action?: string
    quantity?: number
    targetInventoryId?: string
    description?: string
}
