# Podsystem Edytora Tekstu i Rozszerzenia TipTap (`Modules/Editor/`)

Moduł `Modules/Editor/` odpowiada za edytor WYSIWYG Markdown oparty na silniku **TipTap 3 / ProseMirror** (`core/MarkdownEditor.ts`), autorskie rozszerzenia węzłów i znaczników (`extensions/`), synchronizację wzmianek encji z modelem projektu (`services/EntitySyncService.ts`), walidację własnych stylów tekstu (`styles/`) oraz obsługę katalogu czcionek (`fonts/`). W warstwie widoku edytor jest montowany jako `shallowRef<MarkdownEditor>` w komponencie `Renderer/components/canvas/MarkdownEditorWorkspace.vue`.

---

## 1. Zestawienie rozszerzeń TipTap (`Modules/Editor/extensions/`)

| Plik | Typ TipTap | Składnia w Markdown | Rola |
| :--- | :--- | :--- | :--- |
| `CombatBlock.ts` | `Node` (block, atom) | `### Starcie: ...` + tabela + `#### Wyniki` (w sekcji `<!-- COMBAT_START -->`) | Wizualna, nieedytowalna bezpośrednio karta starcia z tabelą przeciwników i wynikami walki. |
| `CustomImage.ts` | `Node` (block) | `![alt](<src> "title")` | Ilustracje projektu (`asset://project/Assets/Images/...`) z obsługą spacji w ścieżkach i leniwym ładowaniem. |
| `CustomStyleMark.ts` | `Mark` (inline) | `<span data-custom-style="id">...</span>` | Niestandardowe style tekstu użytkownika (kolor, tło, czcionka, obramowanie) z walidacją identyfikatora. |
| `CustomUnderline.ts` | `Mark` (inline) | `<u>tekst</u>` | Podkreślenie tekstu kompatybilne z Markdown (`<u>`, `<ins>`, CSS `text-decoration`). |
| `DescriptionEmbed.ts` | `Node` (inline, atom) | `[Opis: Nazwa](embed://type/id/variant)` | Dynamiczna transkluzja opisu innej encji (`text` — pełny opis lub `summary` — streszczenie). |
| `DialogBlock.ts` | `Node` (block) | `<p class="gamebook-dialog">— ...</p>` | Kwestie dialogowe ze stylizacją bloku i automatyczną pauzą dialogową (`— `). |
| `EntityMention.ts` | `Mark` (inline) | `[Etykieta](entity://type/id)` | Klikalne wzmianki (`@`) i linki do encji projektu (w tym liniowe przeskoki `entity://choice/...`) z obsługą odmiany fleksyjnej etykiety. |

---

## 2. Szczegóły implementacyjne rozszerzeń

### 2.1. `CombatBlock.ts`
- Renderuje w edytorze atomową kartę starcia zsynchronizowaną z modelem `Combat` za pośrednictwem `Services/combat/CombatSyncService.ts` i `CombatMarkdownService.ts`.
- Wykorzystuje strukturalne parsowanie bloków Markdown bez sztywnych słowników językowych, wektorową ikonę SVG oraz tłumaczenia `i18n`.

### 2.2. `CustomImage.ts`
- Odpowiada za wstawianie i wyświetlanie zasobów graficznych projektu serwowanych przez protokół `asset://`.
- Obsługuje ścieżki zawierające spacje (`<Assets/Images/...>`), zapobiega powielaniu kontenera `gamebook-image-container` przy wklejaniu oraz ustawia `loading="lazy"`.

### 2.3. `CustomStyleMark.ts` oraz `styles/` (`CustomStylesService.ts`, `styleSanitizer.ts`)
- Pozwala nakładać na zaznaczony tekst zdefiniowane w projekcie style (`ICustomTextStyle`), przechowywane w `project.json` (`editor.customStyles`).
- Każdy identyfikator stylu jest weryfikowany funkcją `isSafeStyleId()`, a wartości kolorów, nazw i rodzin czcionek są oczyszczane w `styleSanitizer.ts` przed wstrzyknięciem arkusza klas `.gamebook-custom-style-{id}` (ochrona przed CSS injection oraz XSS).

### 2.4. `CustomUnderline.ts`
- Zastępuje domyślne podkreślenie ze `StarterKit`, zapewniając dwukierunkową serializację znaczników `<u>` w `tiptap-markdown`, parsowanie `<ins>` i `text-decoration: underline` oraz wypychanie spacji brzegowych poza znacznik (`expelEnclosingWhitespace`).

### 2.5. `DescriptionEmbed.ts`
- Wstawia atomowy znacznik transkluzji opisu przedmiotu, postaci lub lokacji w wariancie pełnym (`text`) lub skróconym (`summary`), rozwijany w edytorze, symulatorze Playtest oraz kompilatorze eksportu przez `Services/markdown/DescriptionTransclusionService.ts`.
- Uniwersalnie wyodrębnia nazwę encji po dwukropku (`extractEntityName`), obsługuje zlokalizowany prefiks (`Opis:` / `Description:`) oraz zabezpiecza nawiasy kwadratowe w etykietach Markdown.

### 2.6. `DialogBlock.ts`
- Formatuje akapit jako wypowiedź dialogową i automatycznie utrzymuje wiodącą pauzę dialogową `— ` (normalizując warianty `—`, `–`, `―`, `-`).

### 2.7. `EntityMention.ts` oraz `services/EntitySyncService.ts`
- Zaimplementowany jako znacznik `Mark` (`inclusive: false`, `excludes: 'mention link'`), dzięki czemu autor może swobodnie odmieniać widoczną etykietę w tekście przy zachowaniu kanonicznego URI `entity://type/id`.
- Obsługiwane typy odniesień: `location`, `character`, `item`, `trait`, `tag`, `paragraph`, `scene` oraz `choice` (liniowe przeskoki `↳ Przeskok` powiązane z wyborami aktywnego paragrafu lub rozgałęzieniami testu kości `choiceId:branchId`).
- Dwukrotne kliknięcie wzmianki w `MarkdownEditorWorkspace.vue` otwiera powiązaną encję bezpośrednio w prawym panelu inspektora, natomiast `EntitySyncService.ts` skanuje dokument pod kątem wzmianek `[...](entity://...)`, synchronizując powiązane postacie, lokacje i tagi.

---

## 3. Interfejs podpowiedzi i typografia (`ui/` oraz `fonts/`)

- **`ui/MentionSuggestionRenderer.ts`**: Zarządza cyklem życia popupu autouzupełniania wywoływanego znakiem `@` — koryguje pozycję względem krawędzi okna, obsługuje nawigację klawiaturą (`ArrowUp` / `ArrowDown` z zawijaniem, `Enter` / `Tab`, `Escape`), neutralizuje HTML przez `escapeHtml()` i prezentuje ikony SVG oraz odznaki typów encji.
- **`fonts/` (`CustomFontsService.ts`, `fontCatalog.ts`, `fontStacks.ts`)**: Udostępnia kuratorowany katalog czcionek Google Fonts oraz katalog offline z regułami pokrycia znaków językowych (`pl`, `en`, `de`), dynamiczne wstrzykiwanie arkuszy `<link>` oraz bezpieczne stosy zastępcze CSS (`serif`, `sans`, `mono`, `cursive`, `fantasy`).
