import { Feature } from '../../Model/Feature'
import type { NPC } from '../../Model/NPC'
import type { NPC_Template } from '../../Model/NPC_Template'
import { Parameter } from '../../Model/Parameter'
import { Skill } from '../../Model/Skill'
import { Stat } from '../../Model/Stat'
import { Tag } from '../../Model/Tag'

function normalizeName(name: string): string {
    return (name || '').trim().toLowerCase()
}

function makeUniqueId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
}

export function mergeTemplateIntoNpc(npc: NPC, template: NPC_Template): void {
    // 1. Stats (preserve statKind, min, max, options, value, description)
    const existingStatNames = new Set(npc.getStats().map(s => normalizeName(s.getName())))
    for (const s of template.getStats()) {
        const key = normalizeName(s.getName())
        if (key && !existingStatNames.has(key)) {
            const copy = Stat.fromJSON(s.toJSON())
            copy.setId(makeUniqueId('st'))
            npc.addStat(copy)
            existingStatNames.add(key)
        }
    }

    // 2. Parameters (preserve mode, value, formula, calculatedValue, min, max, description)
    const existingParamNames = new Set(npc.getParameters().map(p => normalizeName(p.getName())))
    for (const p of template.getParameters()) {
        const key = normalizeName(p.getName())
        if (key && !existingParamNames.has(key)) {
            const copy = Parameter.fromJSON(p.toJSON())
            copy.setId(makeUniqueId('pr'))
            npc.addParameter(copy)
            existingParamNames.add(key)
        }
    }

    // 3. Skills (preserve mode, value, statName, modifier, min, max, description)
    const existingSkillNames = new Set(npc.getSkills().map(sk => normalizeName(sk.getName())))
    for (const sk of template.getSkills()) {
        const key = normalizeName(sk.getName())
        if (key && !existingSkillNames.has(key)) {
            const copy = Skill.fromJSON(sk.toJSON())
            copy.setId(makeUniqueId('sk'))
            npc.addSkill(copy)
            existingSkillNames.add(key)
        }
    }

    // 4. Features (preserve featureKind, value, options, description)
    const existingFeatureNames = new Set(npc.getFeatures().map(f => normalizeName(f.getName())))
    for (const f of template.getFeatures()) {
        const key = normalizeName(f.getName())
        if (key && !existingFeatureNames.has(key)) {
            const copy = Feature.fromJSON(f.toJSON())
            copy.setId(makeUniqueId('ft'))
            npc.addFeature(copy)
            existingFeatureNames.add(key)
        }
    }

    // 5. Tags
    const existingTagNames = new Set(npc.getTags().map(tg => normalizeName(tg.getName())))
    const existingTagIds = new Set(npc.getTags().map(tg => tg.getId()))
    for (const tg of template.getTags()) {
        const key = normalizeName(tg.getName())
        if ((key && existingTagNames.has(key)) || (tg.getId() && existingTagIds.has(tg.getId()))) {
            continue
        }
        npc.addTag(Tag.fromJSON(tg.toJSON()))
        if (key) existingTagNames.add(key)
        if (tg.getId()) existingTagIds.add(tg.getId())
    }

    // 6. Custom Attributes
    const currentAttrs = npc.getCustomAttributes().map(a => ({ name: a.name, value: a.value }))
    const existingAttrNames = new Set(currentAttrs.map(a => normalizeName(a.name)))
    let attrsChanged = false
    for (const attr of template.getCustomAttributes()) {
        const key = normalizeName(attr.name)
        if (key && !existingAttrNames.has(key)) {
            currentAttrs.push({ name: attr.name, value: attr.value })
            existingAttrNames.add(key)
            attrsChanged = true
        }
    }
    if (attrsChanged) {
        npc.setCustomAttributes(currentAttrs)
    }
}
