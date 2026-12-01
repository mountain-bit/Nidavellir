import {
    Choice,
    DEFAULT_SCENE_COLOR,
    Description,
    Item,
    Paragraph,
    PlayerCharacter,
    Project,
    Scene,
    TextCondition,
} from '../../Model'
import type { MainWindowViewModel } from '../../ViewModel/MainWindowViewModel'

export const mockFiles: Readonly<Record<string, string>> = Object.freeze({
    'Wprowadzenie.md': '# Wprowadzenie\n\nWitaj w edytorze gry paragrafowej...',
    'Zasady.md': '# Zasady Gry\n\nTwój bohater posiada cechy oraz ekwipunek...',
})

export interface IMockProjectBundle {
    project: Project
    files: Record<string, string>
}

export function createMockProject(vm: MainWindowViewModel): IMockProjectBundle {
    const factory = vm.factory

    const projectTags = [
        factory.createTag('Ważne', '#ef4444'),
        factory.createTag('Walka', '#dc2626'),
        factory.createTag('Magia', '#8b5cf6'),
    ]

    const projectCharacters = [
        factory.createCharacter('Strażnik miejski'),
        factory.createCharacter('Kupiec Jan'),
    ]

    const projectTemplates = [
        factory.createTemplate('Archetyp Strażnika'),
        factory.createTemplate('Bandyta leśny (szablon)'),
    ]

    const projectLocations = [
        factory.createLocation('Karczma Pod Różą'),
        factory.createLocation('Mroczny Las'),
    ]

    const projectStats = [factory.createStat('Siła'), factory.createStat('Zręczność')]
    const projectSkills = [
        factory.createSkill('Walka wręcz', 'Skill', 'direct', '+3'),
        factory.createSkill('Skradanie', 'Skill', 'stat_mod', '', 'Zręczność', '+2'),
    ]
    const projectParameters = [
        factory.createParameter('Punkty Życia (HP)', 'Param', 'direct', 100),
        factory.createParameter('Mana', 'Param', 'formula', '', 'Inteligencja * 2', 20),
    ]
    const projectFeatures = [factory.createFeature('Noktowizja', 'Pozwala widzieć w ciemnościach')]

    const projectItems = [
        new Item(
            'item_sword',
            'Miecz żelazny',
            new Description(
                'Ostrze wykute w krasnoludzkiej kuźni, niezastąpione w boju.',
                'Solidny miecz żelazny.'
            )
        ),
        new Item(
            'item_potion',
            'Mikstura leczenia',
            new Description(
                'Czerwony eliksir przywracający siły witalne rannemu wędrowcowi.',
                'Leczniczy wywar ziołowy.'
            )
        ),
    ]

    const p1 = new Paragraph(
        'p1',
        'Prolog: Przebudzenie',
        new Description(
            'Budzisz się w starej karczmie. Za oknem szaleje burza.',
            'Przebudzenie w gospodzie podczas nocnej nawałnicy.'
        ),
        [
            new Choice(
                'c1',
                'Idź do lasu',
                'p1',
                'p2',
                new TextCondition('cond1', 'Pochodnia', 'Wymagana zapalona pochodnia')
            ),
            new Choice('c2', 'Zbadaj komnatę', 'p1', 'p3'),
        ],
        false,
        undefined,
        [projectTags[0]]
    )

    const p2 = new Paragraph(
        'p2',
        'Mroczny trakt leśny',
        new Description(
            'Ścieżka prowadzi przez gęsty las pełen niebezpieczeństw.',
            'Wkroczenie na niebezpieczny trakt w leśnych ostępach.'
        ),
        [],
        false,
        undefined,
        [projectTags[1]]
    )

    const p3 = new Paragraph(
        'p3',
        'Komnata runiczna',
        new Description(
            'Blask runów oświetla starożytne zwoje i artefakty.',
            'Odnalezienie sekretnej komnaty z mistycznymi runami.'
        ),
        [],
        false,
        undefined,
        [projectTags[2]]
    )

    const startNode = new Paragraph(
        'start',
        'START',
        new Description(
            'Rozpoczynasz swoją przygodę. Przed tobą wrota przeznaczenia.',
            'Węzeł startowy opowieści.'
        ),
        [new Choice('c_start', 'Rozpocznij przygodę', 'start', 'p1')],
        false,
        undefined,
        []
    )
    startNode.setIsStart(true)
    startNode.setPosition({ x: 40, y: 180 })
    p1.setPosition({ x: 180, y: 180 })
    p2.setPosition({ x: 480, y: 90 })
    p3.setPosition({ x: 480, y: 290 })

    const projectParagraphs = [startNode, p1, p2, p3]

    const projectScenes = [
        new Scene(
            's1',
            'Wstęp do przygody',
            new Description(),
            [p1],
            [projectCharacters[0]],
            null,
            [],
            '',
            { x: 50, y: 70 },
            260,
            220,
            DEFAULT_SCENE_COLOR || '#3b82f6'
        ),
        new Scene(
            's2',
            'Eksploracja lasu',
            new Description(),
            [p2, p3],
            [projectCharacters[1]],
            null,
            [],
            '',
            { x: 350, y: 20 },
            260,
            360,
            '#10b981'
        ),
    ]

    const hero = PlayerCharacter.fromJSON({
        id: 'hero_player',
        name: 'Geralt z Rivii',
        avatar: 'wizard',
        characterClass: 'Wędrowiec / Tropiciel',
        description: {
            summary: 'Doświadczony wędrowiec przemierzający nieznane krainy.',
            text: '# Kronika Bohatera\n\nWędrowiec przemierzający niebezpieczne szlaki w poszukiwaniu wiedzy i przygód.',
        },
        customAttributes: [
            { id: 'attr_origin', name: 'Pochodzenie', value: 'Północne Królestwa' },
            { id: 'attr_destiny', name: 'Status', value: 'Wolny strzelec' },
        ],
    })
    hero.addTag(projectTags[0])
    hero.addStat(projectStats[0])
    hero.addStat(projectStats[1])
    hero.addParameter(projectParameters[0])
    hero.addParameter(projectParameters[1])
    hero.addSkill(projectSkills[0])
    hero.addSkill(projectSkills[1])

    const project = new Project(
        'mock_project',
        'Moja Gra',
        'Autor',
        '1.0.0',
        new Description(),
        projectScenes,
        projectLocations,
        projectCharacters,
        projectItems,
        [],
        hero,
        projectStats,
        projectSkills,
        projectFeatures,
        projectParameters,
        projectTemplates,
        projectParagraphs
    )
    project.setTagList(projectTags)

    return {
        project,
        files: { ...mockFiles },
    }
}
