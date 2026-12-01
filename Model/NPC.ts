import { BaseCharacter, type IBaseCharacterProps, type ICustomAttribute } from './BaseCharacter'
import { Description } from './Description'
import { Feature } from './Feature'
import { Parameter } from './Parameter'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { INpcJSON, RawJsonRecord } from './types/serialization'

export type INpcProps = IBaseCharacterProps

export class NPC extends BaseCharacter {
    constructor(
        id: string = '',
        name: string = '',
        description: Description = new Description(),
        stats: Stat[] = [],
        skills: Skill[] = [],
        features: Feature[] = [],
        tags: Tag[] = [],
        avatar: string = 'warrior',
        parameters: Parameter[] = [],
        customAttributes: ICustomAttribute[] = []
    ) {
        super(
            id,
            name,
            description,
            stats,
            skills,
            features,
            tags,
            avatar,
            parameters,
            customAttributes
        )
    }

    public static create(props: INpcProps = {}): NPC {
        return new NPC(
            props.id ?? '',
            props.name ?? '',
            props.description ?? new Description(),
            props.stats ?? [],
            props.skills ?? [],
            props.features ?? [],
            props.tags ?? [],
            props.avatar ?? 'warrior',
            props.parameters ?? [],
            props.customAttributes ?? []
        )
    }

    public static fromJSON(json: INpcJSON | RawJsonRecord | object | null | undefined): NPC {
        const parsed = BaseCharacter.parseBaseFields(json)
        return new NPC(
            parsed.id,
            parsed.name,
            parsed.description,
            parsed.stats,
            parsed.skills,
            parsed.features,
            parsed.tags,
            parsed.avatar,
            parsed.parameters,
            parsed.customAttributes
        )
    }

    public toJSON(): INpcJSON {
        return this.serializeBaseFields()
    }
}
