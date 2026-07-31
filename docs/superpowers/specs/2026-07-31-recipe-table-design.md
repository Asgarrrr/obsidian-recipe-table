# Recipe Table — design

Status: approved
Date: 2026-07-31

## Problem

Recipes written as prose hide their structure. The
[Cooking for Engineers](https://www.cookingforengineers.com/) table makes that
structure visible: ingredients run down the left, and operations to their right
merge progressively until a single cell holds the finished dish. Reading it
tells you at a glance what combines with what, and in which order.

This plugin renders such a table from a `recipe` code block inside an Obsidian
note.

## Scope

In scope: parsing the block, computing the table geometry, rendering it, and a
click-to-tick cooking mode.

Explicitly out of scope, decided during design:

- **Ingredient scaling.** Would require parsing quantities, units, fractions,
  ranges and dual units out of free text. Rejected as the most failure-prone
  part of the project for the least benefit.
- **Wikilinks inside cells.** Rejected for v1; cells render as plain text.
- **Settings, commands, ribbon icons.** The plugin has no configuration.

## Syntax

A fenced block tagged `recipe`, containing a markdown nested list. Two rules
define the entire format:

- an item **without** children is an **ingredient** — one table row
- an item **with** children is an **operation** — one merged cell

A third case falls out of the first two rather than being added to them: a
top-level item without children has no ingredients to consume, so it is a
**preparation step**, rendered as a full-width row above the table body, in the
order written.

````markdown
```recipe
- Butter and flour an 8x8-in pan
- Preheat oven to 350°F (170°C)
- bake 350°F (170°C) 30 to 40 min
  - fold in
    - mix
      - mix
        - melt
          - 4 oz (115 g) unsalted butter
        - 1 cup (200 g) sugar
        - 1/4 tsp. (2.5 mL) vanilla extract
        - 1 shot (4 Tbs; 60 mL) fresh brewed espresso
      - 2 large (100 g) eggs
    - 1/2 cup (80 g) all-purpose flour
    - 1/3 cup (80 g) Hershey's cocoa powder
    - 1/4 tsp. (1.3 g) baking soda
    - 1/4 tsp. (1.5 g) table salt
```
````

Quantities stay inside the ingredient text. The plugin treats that text as
opaque and never parses it.

Indentation uses whichever unit the first indented line establishes, and every
deeper level must be a multiple of it. Tabs and spaces both work, but a single
block may not mix them.

## Architecture

Six modules, each with one responsibility. The two that carry the real risk —
parsing and geometry — depend on neither Obsidian nor the DOM, which is what
makes them fully unit-testable.

| Module | Responsibility | Depends on |
|---|---|---|
| `src/types.ts` | shared shapes: `RecipeNode`, `Grid`, `GridRow`, `Cell` | nothing |
| `src/parse.ts` | block text → tree, or a `ParseError` | `types` |
| `src/layout.ts` | tree → grid model | `types` |
| `src/render.ts` | grid model → `<table>` element | `types`, Obsidian DOM helpers |
| `src/cooking.ts` | click-to-tick behaviour on a rendered table | nothing (plain DOM) |
| `src/main.ts` | registers the block processor, wires the four together | all |

Data flows one way: `parse → layout → render → cooking`. No module calls back
into an earlier stage.

`parse.ts` returns a result value rather than throwing, so `main.ts` can render
an error notice in place of the table without a try/catch around the pipeline.

## The layout algorithm

This is the only non-obvious logic in the plugin, and the only place a bug
would be hard to see.

Let `D` be the greatest depth of any operation node, measuring the root at
depth 0. Column 0 holds ingredients; operations occupy columns 1 through `D+1`.

**Operation column.** An operation at depth `d` sits at column `D − d + 1`.
Deeper operations, which happen earlier, sit further left. The root, the final
operation, sits rightmost.

**Operation rowspan.** An operation spans as many rows as its subtree has
leaves, starting at the row of its first leaf.

**Ingredient colspan.** An ingredient cell stretches across the empty columns
to its left of its parent operation. Its colspan equals the column index of its
parent operation.

That last rule is what reproduces the reference image: the butter cell stops
short, right before `melt`, while the sugar cell runs further right to `mix`,
and the flour cell further still to `fold in`. Three different widths from one
rule.

Two operations at the same depth in different branches share a column. They
never collide, because their subtrees own disjoint rows.

**Emission.** Walk the leaves depth-first. For each leaf, emit its ingredient
cell, then every ancestor operation for which this leaf is the first, ordered
by increasing column. Leaves that are not the first of any ancestor emit only
their own cell.

**Invariant.** For every row, the colspans emitted on that row plus the
rowspans reaching into it from earlier rows must total exactly `D + 2` columns.
This holds for every well-formed tree and is the cheapest way to catch a
geometry regression, so it is asserted as a property across all layout tests,
not just the golden one.

## Verification

The executable success criterion, written before the implementation: feed the
brownie outline above to `layout()` and assert the exact grid. The values below
were derived by hand from the reference image and are the contract.

Two preparation rows, each colspan 6. Then 6 columns total: one for
ingredients, five for operations, since `D = 4`.

Operation columns and rowspans, all starting at row 1:

| Operation | Depth | Column | Rowspan |
|---|---|---|---|
| `melt` | 4 | 1 | 1 |
| `mix` (inner) | 3 | 2 | 4 |
| `mix` (outer) | 2 | 3 | 5 |
| `fold in` | 1 | 4 | 9 |
| `bake …` | 0 | 5 | 9 |

Ingredient colspans, in row order:

| Row | Ingredient | Parent | Colspan |
|---|---|---|---|
| 1 | unsalted butter | `melt` | 1 |
| 2 | sugar | `mix` (inner) | 2 |
| 3 | vanilla extract | `mix` (inner) | 2 |
| 4 | espresso | `mix` (inner) | 2 |
| 5 | eggs | `mix` (outer) | 3 |
| 6 | all-purpose flour | `fold in` | 4 |
| 7 | cocoa powder | `fold in` | 4 |
| 8 | baking soda | `fold in` | 4 |
| 9 | table salt | `fold in` | 4 |

Rows 2 through 9 emit no operation cells.

If this test passes, the rendered table is correct by construction, because
`render.ts` does nothing but translate the grid into elements.

Beyond the golden test: parser tests for each error case, and the column
invariant asserted on every layout fixture.

## Cooking mode

Clicking an operation cell toggles an `is-done` class that greys it out.
Preparation rows are tickable too, since they are steps you perform. Ingredient
cells are not: they are inputs, not actions.

State lives in a `Map` scoped to the rendered block. It is never written to the
note and never persisted, so it resets on reload. This was chosen deliberately
over `data.json`: persisting it would leave stale keys behind whenever a note
is renamed or deleted, and `data.json` is synced by `obsidian-git`, so every
tick would show up as vault churn.

Cells are given `role="button"` and `tabindex="0"`, and respond to Enter and
Space as well as click.

## Error handling

A malformed block never throws and never breaks the surrounding note. Each case
renders a readable message in place of the table:

| Case | Message |
|---|---|
| empty block | *Empty recipe block.* |
| indentation not a multiple of the established unit | *Inconsistent indentation at line N.* |
| tabs and spaces mixed for indentation | *Mixed tabs and spaces at line N.* |
| a line indented more than one level deeper than its parent | *Unexpected indentation at line N.* |
| more than one top-level item with children | *A recipe block holds one recipe; found N.* |
| only preparation steps, no tree | *Recipe has no ingredients.* |

## Styling

`src/styles.css`, scoped under a `.recipe-table` root class. The reference
image's green rules are expressed through Obsidian theme variables rather than
literal colours, so the table holds up in both light and dark themes:
`--color-green` for borders, `--background-primary` for cells,
`--text-muted` for ticked-off operations.

Operation cells centre their text both ways. Ingredient cells align left. Long
ingredient text wraps rather than widening the column.

## Risks

**Deeply nested recipes produce many columns.** A recipe fifteen operations
deep would render fifteen columns and overflow horizontally. Accepted: the
table wrapper scrolls horizontally, and real recipes rarely exceed six.

**Reading order is inside-out.** The outline puts the final operation first,
which is the reverse of cooking order. This was the accepted trade-off for
having the indentation *be* the tree, with no reference syntax to resolve and
no ambiguity to parse.
