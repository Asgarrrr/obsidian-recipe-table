# Recipe Table

Obsidian plugin that renders a `recipe` code block as a nested Cooking for
Engineers table. Lives inside the vault at `.obsidian/plugins/recipe-table/`
as its own git repo, gitignored by the vault.

## Commands

- build: `bun run build` (dev + hot reload: `bun run dev`)
- test: `bun test` — single file: `bun test tests/layout.test.ts`
- lint/typecheck: `bun run lint` / `bun run type-check`
- reload in the running app: `obsidian plugin:reload id=recipe-table`

## Architecture map

| Path | Purpose |
|---|---|
| `src/types.ts` | `RecipeNode`, `Recipe`, `Cell`, `Grid`, `ParseResult` |
| `src/parse.ts` | block text → tree, or an error string |
| `src/layout.ts` | tree → grid geometry (colspan, rowspan) |
| `src/render.ts` | grid → `<table>`, plus the error box |
| `src/cooking.ts` | click-to-tick on operation and prep cells |
| `src/main.ts` | registers the `recipe` block processor |
| `src/styles.css` | copied to the repo root on build |

Data flow: `main.ts` receives the block source, then
`parse → layout → render → cooking`. Nothing calls back into an earlier stage.

`parse.ts` and `layout.ts` import neither Obsidian nor the DOM, which is what
makes the table geometry unit-testable. Keep it that way.

## Don't recreate — it already exists

| Need | Use | Where |
|---|---|---|
| Walk a tree's leaves in row order | `leaves()` | `src/parse.ts` |
| The brownie and branch fixtures | `BROWNIE`, `SAUCE_AND_PASTA` | `tests/fixtures.ts` |
| Assert a grid is geometrically sound | `assertFullWidth()` | `tests/layout.test.ts` |
| Report a parse problem | `fail()` inside `parse.ts` | `src/parse.ts` |
| Render a user-facing error | `renderError()` | `src/render.ts` |

Before creating any file, helper, or type: Grep for it, then check this table.
When you build something reusable, add it to this table in the same change.

## Conventions

- `parse.ts` never throws across its boundary. It fails internally via
  `fail()` and `parse()` converts that into `{ ok: false, error }`.
- **CSS specificity is load-bearing.** Obsidian and themes style reading-view
  cells up to `(0,2,1)` via `.markdown-preview-view td:first-child`. Cell rules
  must go through `.recipe-table__grid td.recipe-table__cell` at `(0,3,1)` or
  they silently lose. When a style does not apply, read the computed value and
  enumerate matching rules — do not guess at the cascade.
- The table takes the theme's own colours. A coloured grid was tried and
  rejected: it reads as decoration rather than structure.
- Tests live in `tests/`, named after the module they cover.

## Verification

Done means: `bun test` green, `bun run type-check` clean, `bun run lint` clean,
and the change confirmed in the running app via `obsidian plugin:reload` plus
`obsidian dev:screenshot`.

The two golden grids in `tests/layout.test.ts` were derived by hand from the
Cooking for Engineers reference image. They are the contract — if a change
makes them fail, the change is wrong until proven otherwise.

## Design

`docs/superpowers/specs/2026-07-31-recipe-table-design.md` records the syntax,
the tree-to-grid algorithm, and why the nested-outline syntax was rejected.
