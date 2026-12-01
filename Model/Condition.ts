import { type ConditionSummaryLabels, DEFAULT_CONDITION_SUMMARY_LABELS } from './constants'
import type {
    IConditionJSON,
    IItemConditionJSON,
    IStatConditionJSON,
    ITagConditionJSON,
    ITextConditionJSON,
    RawJsonRecord,
} from './types/serialization'

export type ConditionType =
    'text' | 'item' | 'stat' | 'skill' | 'parameter' | 'variable' | 'tag' | 'custom'

export type TextConditionKind = 'text' | 'variable' | 'custom'
export type StatConditionKind = 'stat' | 'skill' | 'parameter'

export abstract class Condition {
    protected id: string = ''
    protected name: string = ''
    protected type: ConditionType = 'custom'

    constructor(id: string = '', name: string = '', type: ConditionType = 'custom') {
        this.id = id
        this.name = name
        this.type = type
    }

    public getId(): string {
        return this.id
    }

    public setId(id: string): void {
        this.id = id
    }

    public hasId(): boolean {
        return this.id !== ''
    }

    public getName(): string {
        return this.name
    }

    public setName(name: string): void {
        this.name = name
    }

    public getType(): ConditionType {
        return this.type
    }

    /** @deprecated Prefer constructing the appropriate Condition subclass directly. */
    public setType(type: ConditionType): void {
        this.type = type
    }

    public abstract getSummary(labels?: ConditionSummaryLabels): string

    public abstract toJSON(): IConditionJSON

    public static fromJSON(json: IConditionJSON | RawJsonRecord | null | undefined): Condition {
        if (!json) {
            return new TextCondition('', '', '')
        }
        const raw = json as RawJsonRecord
        const type =
            typeof raw.type === 'string'
                ? raw.type
                : typeof raw.text === 'string'
                  ? 'text'
                  : 'custom'
        if (type === 'item') {
            return ItemCondition.fromJSON(raw)
        }
        if (type === 'stat' || type === 'skill' || type === 'parameter') {
            return StatCondition.fromJSON(raw)
        }
        if (type === 'tag') {
            return TagCondition.fromJSON(raw)
        }
        return TextCondition.fromJSON(raw)
    }
}

export class TextCondition extends Condition {
    private text: string = ''

    constructor(
        id: string = '',
        name: string = '',
        text: string = '',
        conditionType: TextConditionKind = 'text'
    ) {
        super(id, name, conditionType)
        this.text = text
    }

    public getText(): string {
        return this.text
    }

    public setText(text: string): void {
        this.text = text
    }

    public override getSummary(_labels?: ConditionSummaryLabels): string {
        return this.text || this.name || ''
    }

    public override toJSON(): ITextConditionJSON {
        const condType: TextConditionKind =
            this.type === 'custom' || this.type === 'variable' ? this.type : 'text'
        return {
            id: this.id,
            name: this.name,
            type: condType,
            text: this.text,
        }
    }

    public static override fromJSON(
        json: ITextConditionJSON | RawJsonRecord | null | undefined
    ): TextCondition {
        if (!json) return new TextCondition('', '', '')
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name = typeof raw.name === 'string' ? raw.name : ''
        const text =
            typeof raw.text === 'string' ? raw.text : typeof raw.name === 'string' ? raw.name : ''
        const rawType = typeof raw.type === 'string' ? raw.type : 'text'
        const condType: TextConditionKind =
            rawType === 'custom' || rawType === 'variable' ? rawType : 'text'
        return new TextCondition(id, name, text, condType)
    }
}

export class ItemCondition extends Condition {
    private itemName: string = ''
    private quantity: number = 1

    constructor(id: string = '', name: string = '', itemName: string = '', quantity: number = 1) {
        super(id, name, 'item')
        this.itemName = itemName
        this.quantity = typeof quantity === 'number' && quantity > 0 ? quantity : 1
    }

    public getItemName(): string {
        return this.itemName
    }

    public setItemName(itemName: string): void {
        this.itemName = itemName
    }

    public getQuantity(): number {
        return this.quantity
    }

    public setQuantity(quantity: number): void {
        this.quantity = typeof quantity === 'number' && quantity > 0 ? quantity : 1
    }

    public override getSummary(labels?: ConditionSummaryLabels): string {
        const resolved = { ...DEFAULT_CONDITION_SUMMARY_LABELS, ...labels }
        const itemStr = this.itemName || this.name || resolved.itemFallback
        return this.quantity > 1
            ? `${resolved.hasItemPrefix}: ${itemStr} (x${this.quantity})`
            : `${resolved.hasItemPrefix}: ${itemStr}`
    }

    public override toJSON(): IItemConditionJSON {
        return {
            id: this.id,
            name: this.name,
            type: 'item',
            itemName: this.itemName,
            quantity: this.quantity,
        }
    }

    public static override fromJSON(
        json: IItemConditionJSON | RawJsonRecord | null | undefined
    ): ItemCondition {
        if (!json) return new ItemCondition('', '', '', 1)
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name = typeof raw.name === 'string' ? raw.name : ''
        const itemName =
            typeof raw.itemName === 'string'
                ? raw.itemName
                : typeof raw.item === 'string'
                  ? raw.item
                  : name
        const quantity = typeof raw.quantity === 'number' ? raw.quantity : 1
        return new ItemCondition(id, name, itemName, quantity)
    }
}

export type StatComparisonOperator = '>=' | '<=' | '==' | '>' | '<' | '!='

export class StatCondition extends Condition {
    private statName: string = ''
    private operator: StatComparisonOperator = '>='
    private value: number | string = 0
    private pendingStringValue: string | null = null

    constructor(
        id: string = '',
        name: string = '',
        statName: string = '',
        operator: StatComparisonOperator = '>=',
        value: number | string = 0,
        conditionType: StatConditionKind = 'stat'
    ) {
        super(id, name, conditionType)
        this.statName = statName
        this.operator = operator
        this.setValue(value)
    }

    public getStatName(): string {
        return this.statName
    }

    public setStatName(statName: string): void {
        this.statName = statName
    }

    public getOperator(): StatComparisonOperator {
        return this.operator
    }

    public setOperator(operator: StatComparisonOperator): void {
        this.operator = operator
        if (operator === '==' || operator === '!=') {
            if (this.pendingStringValue !== null) {
                this.value = this.pendingStringValue
                this.pendingStringValue = null
            }
        } else if (typeof this.value === 'string') {
            this.value = 0
        }
    }

    public getValue(): number | string {
        return this.value
    }

    public setValue(value: number | string): void {
        if (typeof value === 'number' && !Number.isNaN(value)) {
            this.value = value
            this.pendingStringValue = null
            return
        }
        if (typeof value === 'string') {
            const trimmed = value.trim()
            if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
                this.value = Number(trimmed)
                this.pendingStringValue = null
                return
            }
            if (this.operator === '==' || this.operator === '!=') {
                this.value = trimmed
                this.pendingStringValue = null
                return
            }
            this.pendingStringValue = trimmed || null
            this.value = 0
            return
        }
        this.pendingStringValue = null
        this.value = 0
    }

    public setComparison(operator: StatComparisonOperator, value: number | string): void {
        this.operator = operator
        this.pendingStringValue = null
        this.setValue(value)
    }

    public override getSummary(labels?: ConditionSummaryLabels): string {
        const resolved = { ...DEFAULT_CONDITION_SUMMARY_LABELS, ...labels }
        const nameStr = this.statName || this.name || resolved.statFallback
        return `${nameStr} ${this.operator} ${this.value}`
    }

    public override toJSON(): IStatConditionJSON {
        const condType: StatConditionKind =
            this.type === 'skill' || this.type === 'parameter' ? this.type : 'stat'
        return {
            id: this.id,
            name: this.name,
            type: condType,
            statName: this.statName,
            operator: this.operator,
            value: this.value,
        }
    }

    public static override fromJSON(
        json: IStatConditionJSON | RawJsonRecord | null | undefined
    ): StatCondition {
        if (!json) return new StatCondition('', '', '', '>=', 0)
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name = typeof raw.name === 'string' ? raw.name : ''
        const rawType = typeof raw.type === 'string' ? raw.type : 'stat'
        const condType: StatConditionKind =
            rawType === 'skill' || rawType === 'parameter' ? rawType : 'stat'
        const statName =
            typeof raw.statName === 'string'
                ? raw.statName
                : typeof raw.stat === 'string'
                  ? raw.stat
                  : name
        const operator =
            typeof raw.operator === 'string' &&
            ['>=', '<=', '==', '>', '<', '!='].includes(raw.operator)
                ? (raw.operator as StatComparisonOperator)
                : '>='
        const rawVal =
            typeof raw.value === 'number' || typeof raw.value === 'string' ? raw.value : 0
        return new StatCondition(id, name, statName, operator, rawVal, condType)
    }
}

export class TagCondition extends Condition {
    private tagName: string = ''
    private negated: boolean = false

    constructor(
        id: string = '',
        name: string = '',
        tagName: string = '',
        negated: boolean = false
    ) {
        super(id, name, 'tag')
        this.tagName = tagName
        this.negated = Boolean(negated)
    }

    public getTagName(): string {
        return this.tagName
    }

    public setTagName(tagName: string): void {
        this.tagName = tagName
    }

    public isNegated(): boolean {
        return this.negated
    }

    public getNegated(): boolean {
        return this.negated
    }

    public setNegated(negated: boolean): void {
        this.negated = Boolean(negated)
    }

    public override getSummary(labels?: ConditionSummaryLabels): string {
        const resolved = { ...DEFAULT_CONDITION_SUMMARY_LABELS, ...labels }
        const tagStr = this.tagName ? `#${this.tagName}` : this.name || resolved.tagFallback
        return this.negated
            ? `${resolved.missingTagPrefix}: ${tagStr}`
            : `${resolved.hasTagPrefix}: ${tagStr}`
    }

    public override toJSON(): ITagConditionJSON {
        return {
            id: this.id,
            name: this.name,
            type: 'tag',
            tagName: this.tagName,
            negated: this.negated,
        }
    }

    public static override fromJSON(
        json: ITagConditionJSON | RawJsonRecord | null | undefined
    ): TagCondition {
        if (!json) return new TagCondition('', '', '', false)
        const raw = json as RawJsonRecord
        const id = typeof raw.id === 'string' ? raw.id : ''
        const name = typeof raw.name === 'string' ? raw.name : ''
        const tagName =
            typeof raw.tagName === 'string'
                ? raw.tagName
                : typeof raw.tag === 'string'
                  ? raw.tag
                  : typeof raw.name === 'string'
                    ? raw.name
                    : ''
        const negated = Boolean(raw.negated ?? raw.not ?? raw.isNegated ?? false)
        return new TagCondition(id, name, tagName, negated)
    }
}
