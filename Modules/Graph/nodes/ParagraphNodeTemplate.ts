/**
 * ParagraphNodeTemplate.ts
 *
 * Provides the extracted DOM template and element references for the <paragraph-node> Web Component.
 */

import { Paragraph } from '../../../Model/Paragraph'
import { Tag } from '../../../Model/Tag'
import { t } from '../../../Utils/i18n/translate'
import { getIconSvg } from '../../../Utils/ui/icons'
import paragraphNodeHtml from './ParagraphNode.html'

export interface IParagraphNodeElements {
    header: HTMLElement
    title: HTMLElement
    socketBtn: HTMLButtonElement
    body: HTMLElement
    tagsContainer: HTMLElement
    separator: HTMLElement
    summaryContainer: HTMLElement
    addContainer: HTMLElement
    addBtn: HTMLButtonElement
    addForm: HTMLElement
    addInput: HTMLInputElement
    addSubmitBtn: HTMLButtonElement
}

export function escapeHtml(str: unknown): string {
    if (!str) return ''
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;')
}

let cachedTemplate: HTMLTemplateElement | null = null

export function getParagraphNodeTemplate(): HTMLTemplateElement | null {
    if (!cachedTemplate && typeof document !== 'undefined') {
        cachedTemplate = document.createElement('template')
        cachedTemplate.innerHTML = paragraphNodeHtml.trim()
    }
    return cachedTemplate
}

/**
 * Clones the template content into the given container element
 * and returns references to all key interactive elements.
 */
export function instantiateParagraphNodeTemplate(container: HTMLElement): IParagraphNodeElements {
    const template = getParagraphNodeTemplate()
    if (template && template.content) {
        container.appendChild(template.content.cloneNode(true))
    } else {
        container.innerHTML = paragraphNodeHtml.trim()
    }

    const header = container.querySelector('.paragraph-node-header') as HTMLElement
    const title = container.querySelector('.paragraph-node-title') as HTMLElement
    const socketBtn = container.querySelector('.paragraph-node-socket') as HTMLButtonElement
    const body = container.querySelector('.paragraph-node-body') as HTMLElement
    const tagsContainer = container.querySelector('.paragraph-node-tags') as HTMLElement
    const separator = container.querySelector('.paragraph-node-separator') as HTMLElement
    const summaryContainer = container.querySelector('.paragraph-node-summary') as HTMLElement
    const addContainer = container.querySelector('.paragraph-node-add-container') as HTMLElement
    const addBtn = container.querySelector('.paragraph-node-add-btn') as HTMLButtonElement
    const addForm = container.querySelector('.paragraph-node-add-form') as HTMLElement
    const addInput = container.querySelector('.paragraph-node-add-input') as HTMLInputElement
    const addSubmitBtn = container.querySelector('.paragraph-node-add-submit') as HTMLButtonElement

    return {
        header,
        title,
        socketBtn,
        body,
        tagsContainer,
        separator,
        summaryContainer,
        addContainer,
        addBtn,
        addForm,
        addInput,
        addSubmitBtn,
    }
}

export function createLocationPill(name: string, title?: string): HTMLSpanElement {
    const pill = document.createElement('span')
    pill.className = 'node-location-pill'
    if (title) pill.title = title
    pill.textContent = name
    return pill
}

export function createCharacterPill(name: string, title?: string): HTMLSpanElement {
    const pill = document.createElement('span')
    pill.className = 'node-character-pill'
    if (title) pill.title = title
    pill.textContent = name
    return pill
}

export function createCombatPill(
    opponentsCount: number = 0,
    customLabel?: string,
    customTitle?: string
): HTMLSpanElement {
    const pill = document.createElement('span')
    pill.className = 'node-combat-pill'
    pill.title = customTitle || t('graph.node.combat_title') || 'Combat encounter'
    if (customLabel) {
        pill.textContent = customLabel
    } else if (opponentsCount > 0) {
        pill.textContent =
            t('graph.node.combat_with_count', { count: opponentsCount }) ||
            `Combat (${opponentsCount})`
    } else {
        pill.textContent = t('graph.node.combat') || 'Combat'
    }
    return pill
}

export function createTagPill(name: string, color: string): HTMLSpanElement {
    const pill = document.createElement('span')
    pill.className = 'node-tag-pill'
    pill.style.setProperty('--tag-color', color)
    pill.textContent = name
    return pill
}

export function createNoTagsPlaceholder(text: string): HTMLSpanElement {
    const span = document.createElement('span')
    span.className = 'paragraph-node-no-tags'
    span.textContent = text
    return span
}

export function createNoSummaryPlaceholder(text: string): HTMLSpanElement {
    const span = document.createElement('span')
    span.className = 'paragraph-node-no-summary'
    span.textContent = text
    return span
}

export function extractDroppedEntity(
    dt: DataTransfer
): { entityType: string; entityId: string } | null {
    let entityType = dt.getData('application/x-entity-type')
    let entityId = dt.getData('application/x-entity-id')

    if (!entityType) {
        if (dt.getData('application/x-tag-id')) {
            entityType = 'tag'
            entityId = dt.getData('application/x-tag-id')
        } else if (dt.getData('application/x-character-id')) {
            entityType = 'character'
            entityId = dt.getData('application/x-character-id')
        } else if (dt.getData('application/x-location-id')) {
            entityType = 'location'
            entityId = dt.getData('application/x-location-id')
        }
    }

    return entityType && entityId ? { entityType, entityId } : null
}

export function renderStartNodeDom(
    host: HTMLElement,
    elements: IParagraphNodeElements,
    startColor: string
): void {
    host.classList.add('is-start-node')
    host.classList.remove('is-expanded')
    host.style.setProperty('--node-theme-color', startColor)
    host.style.setProperty('--node-header-text-color', '#ffffff')

    elements.title.innerHTML = `${getIconSvg('play', 'w-3.5 h-3.5 inline-block shrink-0')}<span>START</span>`
    elements.title.title = `START - ${t('graph.start_node_entry_point') || 'Punkt startowy opowieści'}`
    elements.socketBtn.title =
        t('graph.start_node_socket_title') ||
        'Gniazdo początkowe (przeciągnij do pierwszego paragrafu)'
    elements.socketBtn.setAttribute('aria-label', 'START socket')

    elements.tagsContainer.replaceChildren()
    elements.tagsContainer.classList.add('hidden')
    elements.separator.classList.add('hidden')
    elements.summaryContainer.replaceChildren()
    elements.summaryContainer.classList.add('hidden')

    let instructionEl = elements.body.querySelector('.start-node-instruction') as HTMLElement | null
    if (!instructionEl) {
        instructionEl = document.createElement('div')
        instructionEl.className = 'start-node-instruction'
        elements.body.appendChild(instructionEl)
    }
    instructionEl.innerHTML = `
        <div class="start-node-badge">
            <span>${t('graph.start_node_entry_point') || 'Punkt startowy'}</span>
        </div>
    `

    elements.addBtn.title = t('graph.node.add_btn_title')
    elements.addBtn.setAttribute('aria-label', t('graph.node.add_btn_aria_label'))
    elements.addInput.placeholder = t('graph.node.add_input_placeholder')
    elements.addSubmitBtn.title = t('graph.node.add_submit_title')
}

export function populateParagraphBadges(tagsContainer: HTMLElement, p: Paragraph): void {
    const tags: Tag[] = p.getTags ? p.getTags() : []
    const characters = p.getCharacters ? p.getCharacters() : []
    const singleLocation = p.getLocation ? p.getLocation() : null
    const locations = p.getLocations ? p.getLocations() : singleLocation ? [singleLocation] : []

    tagsContainer.replaceChildren()
    const badgesFragment = document.createDocumentFragment()

    const hasCombat = Boolean(p.getHasCombat && p.getHasCombat())
    if (hasCombat) {
        const combat = p.getCombat ? p.getCombat() : null
        const oppCount =
            combat && combat.getCombatOpponents ? combat.getCombatOpponents().length : 0
        badgesFragment.appendChild(createCombatPill(oppCount))
    }

    if (locations && locations.length > 0) {
        locations.forEach(loc => {
            const locName = loc.getName ? loc.getName() : 'Location'
            badgesFragment.appendChild(
                createLocationPill(locName, `${t('location.list')}: ${locName}`)
            )
        })
    }

    if (characters && characters.length > 0) {
        characters.forEach(c => {
            const charName = c.getName ? c.getName() : 'Character'
            badgesFragment.appendChild(
                createCharacterPill(charName, `${t('character.npc')}: ${charName}`)
            )
        })
    }

    if (tags.length > 0) {
        const defaultTagName = t('graph.node.default_tag')
        tags.forEach(tObj => {
            const name = tObj.getName ? tObj.getName() : defaultTagName
            const color = tObj.getColor ? tObj.getColor() : '#3b82f6'
            badgesFragment.appendChild(createTagPill(name, color))
        })
    }

    if (badgesFragment.childNodes.length > 0) {
        tagsContainer.appendChild(badgesFragment)
    } else {
        tagsContainer.appendChild(createNoTagsPlaceholder(t('graph.node.no_tags')))
    }
}
