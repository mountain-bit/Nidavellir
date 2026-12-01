import { BaseCharacter, type IBaseCharacterProps, type ICustomAttribute } from './BaseCharacter'
import { Description } from './Description'
import { Feature } from './Feature'
import { Parameter } from './Parameter'
import { Skill } from './Skill'
import { Stat } from './Stat'
import { Tag } from './Tag'
import type { INpcTemplateJSON, RawJsonRecord } from './types/serialization'

export type INpcTemplateProps = IBaseCharacterProps

// eslint-disable-next-line @typescript-eslint/naming-convention
export class NPC_Template extends BaseCharacter {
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

    public static create(props: INpcTemplateProps = {}): NPC_Template {
        return new NPC_Template(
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

    public static fromJSON(
        json: INpcTemplateJSON | RawJsonRecord | object | null | undefined
    ): NPC_Template {
        const parsed = BaseCharacter.parseBaseFields(json)
        return new NPC_Template(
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

    public toJSON(): INpcTemplateJSON {
        return this.serializeBaseFields()
    }
}

export { NPC_Template as NpcTemplate }
