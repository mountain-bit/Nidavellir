import type { IChoiceDiceCheck, IChoiceModifier } from '../Choice'
import type { StatComparisonOperator, StatConditionKind, TextConditionKind } from '../Condition'
import type { IDescriptionJSON } from '../Description'
import type { FeatureKind } from '../Feature'
import type { IItemInventoryConfig, IItemModifier } from '../Item'
import type { IParagraphItemAction } from '../Paragraph'
import type { ParameterMode } from '../Parameter'
import type { SkillMode } from '../Skill'
import type { StatKind } from '../Stat'
import type { ICustomTextStyle, IFontDefinition } from './editorMetadata'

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

export type IRuleJSON = IStatJSON | ISkillJSON | IParameterJSON | IFeatureJSON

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
    opponents?: INpcJSON[]
    combatOpponents: Array<{
        id: string
        npcId: string
        name: string
        avatar: string
        overriddenStats: Record<string, string | number>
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

export type ITextConditionJSON = {
    id: string
    name: string
    type: TextConditionKind
    text: string
}

export type IItemConditionJSON = {
    id: string
    name: string
    type: 'item'
    itemName: string
    quantity: number
}

export type IStatConditionJSON = {
    id: string
    name: string
    type: StatConditionKind
    statName: string
    operator: StatComparisonOperator
    value: number | string
}

export type ITagConditionJSON = {
    id: string
    name: string
    type: 'tag'
    tagName: string
    negated: boolean
}

export type IConditionJSON =
    ITextConditionJSON | IItemConditionJSON | IStatConditionJSON | ITagConditionJSON

export type IChoiceJSON = {
    id: string
    name: string
    fromParagraphId: string
    toParagraphId: string
    condition: IConditionJSON | null
    description: IDescriptionJSON | null
    costs: IChoiceModifier[]
    rewards: IChoiceModifier[]
    diceCheck: IChoiceDiceCheck | null
    isCombatOutcome: boolean
}

export type IParagraphJSON = {
    id: string
    title: string
    content: IDescriptionJSON | null
    choices: IChoiceJSON[]
    hasCombat: boolean
    combat: ICombatJSON | null
    tags: ITagJSON[]
    characters: INpcJSON[]
    locations: ILocationJSON[]
    location?: ILocationJSON | null
    itemActions: IParagraphItemAction[]
    items?: IParagraphItemAction[]
    number: number
    randomizedNumber: number
    isNumberLocked: boolean
    position: { x: number; y: number } | null
    isStart: boolean
    isEnd: boolean
}

export type ISceneManifestJSON = {
    id: string
    name: string
    description: IDescriptionJSON | null
    paragraphIds: string[]
    characterIds: string[]
    locationIds: string[]
    characters: INpcJSON[]
    locations: ILocationJSON[]
    tags: ITagJSON[]
    initialParagraphId: string
    position: { x: number; y: number } | null
    width: number
    height: number
    color: string
    isMovementLocked: boolean
}

export type ISceneJSON = {
    id: string
    name: string
    description: IDescriptionJSON | null
    paragraphs: IParagraphJSON[]
    paragraphIds?: string[]
    characters: INpcJSON[]
    locations: ILocationJSON[]
    location?: ILocationJSON | null
    tags: ITagJSON[]
    initialParagraphId: string
    position: { x: number; y: number } | null
    width: number
    height: number
    color: string
    isMovementLocked: boolean
}

export interface IProjectEditorMetadataJSON {
    customStyles?: ICustomTextStyle[] | unknown[]
    customFonts?: Array<string | IFontDefinition> | unknown[]
}

export interface IProjectManifestJSON {
    id: string
    name?: string
    author?: string
    version?: string
    description?: IDescriptionJSON
    tags?: ITagJSON[]
    descriptionPaths?: string[]
    dataPaths?: string[]
    editor?: IProjectEditorMetadataJSON
    customStyles?: ICustomTextStyle[] | unknown[]
    customFonts?: Array<string | IFontDefinition> | unknown[]
    graph?: {
        scenes?: Array<ISceneManifestJSON | ISceneJSON | RawJsonRecord>
    }
}

export interface IProjectEntitiesJSON {
    Locations?: RawJsonRecord[]
    NPC?: RawJsonRecord[]
    Items?: RawJsonRecord[]
    Paragraphs?: RawJsonRecord[]
    Templates?: RawJsonRecord[]
    CharacterClasses?: RawJsonRecord[]
    Rules?: RawJsonRecord[]
    PlayerCharacter?: RawJsonRecord[]
    [folder: string]: RawJsonRecord[] | undefined
}

export interface IProjectSaveGitOptions {
    isAutoSave?: boolean
    trigger?: 'manual_save' | 'auto_save' | 'session_close' | 'checkpoint'
    skipCommit?: boolean
    customTitle?: string
    customDescription?: string
}

export interface IProjectSavePayloadJSON {
    project?: Record<string, unknown>
    paragraphs?: IParagraphJSON[] | unknown[]
    scenes?: Array<ISceneManifestJSON | ISceneJSON> | unknown[]
    entities?: Record<string, unknown[]>
    files?: Record<string, string>
    graph?: Record<string, unknown>
    gitOptions?: IProjectSaveGitOptions
}
