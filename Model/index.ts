export { BaseCharacter, type IBaseCharacterProps, type ICustomAttribute } from './BaseCharacter'
export { CharacterClass } from './CharacterClass'
export {
    Choice,
    type ChoiceDiceCheck,
    type ChoiceModifier,
    type DiceBranch,
    type IChoiceDiceCheck,
    type IChoiceModifier,
    type IChoiceProps,
    type IDiceBranch,
} from './Choice'
export { Combat, type CombatOpponent, type CombatOutcome } from './Combat'
export {
    Condition,
    type ConditionType,
    ItemCondition,
    type StatComparisonOperator,
    StatCondition,
    type StatConditionKind,
    TagCondition,
    TextCondition,
    type TextConditionKind,
} from './Condition'
export {
    type ConditionSummaryLabels,
    DEFAULT_CONDITION_SUMMARY_LABELS,
    DEFAULT_GRAPH_NODE_HEIGHT,
    DEFAULT_GRAPH_NODE_WIDTH,
    DEFAULT_INVENTORY_ID,
    DEFAULT_INVENTORY_NAME,
    DEFAULT_SCENE_COLOR,
    DEFAULT_TAG_COLOR,
    ENTITY_CATEGORIES,
} from './constants'
export { Description } from './Description'
export { Feature } from './Feature'
export { Inventory } from './Inventory'
export {
    DEFAULT_ITEM_INVENTORY_CONFIG,
    type IItemInventoryConfig,
    type IItemModifier,
    Item,
    type ItemInventoryConfig,
    type ItemModifier,
} from './Item'
export { Location } from './Location'
export { type INpcProps, NPC } from './NPC'
export { type INpcTemplateProps, NPC_Template, NpcTemplate } from './NPC_Template'
export {
    type IParagraphItemAction,
    type IParagraphProps,
    Paragraph,
    type ParagraphItemAction,
} from './Paragraph'
export { Parameter } from './Parameter'
export { type IPlayerCharacterProps, PlayerCharacter } from './PlayerCharacter'
export { type IProjectProps, Project } from './Project'
export { type ISceneProps, Scene } from './Scene'
export { Skill } from './Skill'
export { Stat } from './Stat'
export { Tag } from './Tag'
export type { ICustomTextStyle, IFontDefinition } from './types/editorMetadata'
export type * from './types/serialization'
export {
    type IRuleValidationResult,
    type RuleValidationErrorCode,
    validateListRuleValue,
    validateNumericRuleValue,
} from './types/validation'
