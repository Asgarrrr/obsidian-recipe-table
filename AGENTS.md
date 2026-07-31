# Recipe Table — working notes

Obsidian plugin that renders a `recipe` code block as a nested Cooking for
Engineers table.

## Commands

- build: `bun run build` — dev with hot reload: `bun run dev`
- test: `bun test` — one file: `bun test tests/layout.test.ts`
- typecheck / lint: `bun run type-check` / `bun run lint`
- reload in a running Obsidian: `obsidian plugin:reload id=recipe-table`

## Architecture map

| Path | Responsibility | Depends on |
|---|---|---|
| `src/types.ts` | `RecipeNode`, `Recipe`, `Cell`, `Grid`, `ParseResult` | nothing |
| `src/parse.ts` | block text → tree, or an error string | `types` |
| `src/layout.ts` | tree → grid geometry (colspan, rowspan) | `types` |
| `src/render.ts` | grid → `<table>`, and the error box | `types`, DOM |
| `src/cooking.ts` | click-to-tick on operations and prep rows | DOM |
| `src/scaffold.ts` | pasted prose → a draft `recipe` block | nothing |
| `src/ingredient.ts` | ingredient text → a vault search term | nothing |
| `src/search.ts` | click an ingredient to look it up | DOM |
| `src/main.ts` | block processor, command, markdown cell renderer | all |
| `src/styles.css` | copied to the repo root on build | — |

Data flow is one way: `parse → layout → render → cooking`. Nothing calls back
into an earlier stage.

**`main.ts` is the only module that imports Obsidian.** `parse`, `layout` and
`scaffold` touch neither Obsidian nor the DOM; `render` and `cooking` use plain
DOM against `ownerDocument`. That is what makes all five unit-testable. Keep it
that way.

`renderTable` takes an optional `CellRenderer`. It defaults to plain text, and
`main.ts` injects one backed by `MarkdownRenderer` so `[[Mascarpone]]` becomes a
real link with a hover preview. That parameter is the seam that keeps Obsidian
out of `render.ts` — do not replace it with a direct import.

## Don't recreate — it already exists

| Need | Use | Where |
|---|---|---|
| Walk a tree's leaves in row order | `leaves()` | `src/parse.ts` |
| Report a parse problem | `fail()` | `src/parse.ts` |
| Render a user-facing error | `renderError()` | `src/render.ts` |
| Put markup in a cell | the `CellRenderer` parameter | `src/render.ts` |
| Turn pasted prose into a block | `scaffoldRecipeBlock()` | `src/scaffold.ts` |
| Strip a quantity off an ingredient | `searchTermFor()` | `src/ingredient.ts` |
| Recipe fixtures | `BROWNIE`, `SAUCE_AND_PASTA`, `MAPLE_COFFEE` | `tests/fixtures.ts` |
| Assert a grid is geometrically sound | `assertFullWidth()` | `tests/layout.test.ts` |
| A DOM under `bun test` | already registered | `tests/setup.ts` |

Before creating any file, helper, or type: grep for it, then check this table.
When you build something reusable, add it here in the same change.

## Conventions

- `parse.ts` never throws across its boundary. It fails internally through
  `fail()`, and `parse()` turns that into `{ ok: false, error }`.
- **CSS specificity is load-bearing.** Obsidian and themes style reading-view
  cells up to `(0,2,1)` via `.markdown-preview-view td:first-child`. Cell rules
  must go through `.recipe-table__grid td.recipe-table__cell` at `(0,3,1)` or
  they lose silently. When a style does not apply, read the computed value and
  enumerate the matching rules — do not reason about the cascade from memory.
- The table takes the theme's own colours. A green grid matching the original
  Cooking for Engineers artwork was tried and rejected: in a vault where every
  other table is neutral it reads as decoration rather than structure.
- `scaffold.ts` never guesses which step consumes which ingredient. Any
  heuristic confident enough to build the tree gets it wrong silently — "pour in
  3-4 oz of your milk" carries a quantity and is still a step. It converts the
  typing, not the thinking.
- `ingredient.ts` **is** allowed to guess, and that is not a contradiction: a
  wrong search term costs a broader search the user then edits, while a wrong
  tree would be silently wrong. Guess where a mistake is visible and cheap.
- `openGlobalSearch` is not in the published API. It is reached through a narrow
  local type and a runtime check, with a Notice when the core Search plugin is
  off. Do not widen that cast into a shared helper.
- Tests live in `tests/`, named after the module they cover.

## Driving Obsidian from the CLI

`obsidian eval` drifts into a detached renderer context after `setViewState` or
an Electron `setSize` call: queries then return elements with zero height while
the screenshot shows a laid-out table. `obsidian restart` clears it. If measured
geometry and the screenshot disagree, restart before trusting either.

## Verification

Done means `bun test`, `bun run type-check` and `bun run lint` all clean, plus
the change confirmed in a running Obsidian through `obsidian plugin:reload` and
`obsidian dev:screenshot`.

The golden grids in `tests/layout.test.ts` were derived by hand from the
Cooking for Engineers reference table. They are the contract: if a change breaks
them, the change is wrong until proven otherwise.

## Design

`docs/design/recipe-table.md` records the syntax, the tree-to-grid algorithm,
and why the nested-outline syntax was rejected in favour of cooking order.
