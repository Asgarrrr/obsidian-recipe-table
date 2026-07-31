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

A fenced block tagged `recipe`, read top to bottom in cooking order. There is
no indentation and no nesting.

The format is built on an observation about real recipes: the operation tree is
almost always a **caterpillar**. Each step consumes the result of the step
before it, plus a few new ingredients. The brownie above is exactly that shape.
Chaining is therefore the default, and costs no syntax at all.

Three rules cover it:

- a line starting with `-` is an **ingredient**, and becomes a table row
- a line starting with `>` is a **preparation step**, rendered as a full-width
  row above the table body, in the order written
- any other non-empty line is an **operation**. It consumes the result of the
  preceding operation, if there is one, plus every ingredient listed beneath it

````markdown
```recipe
> Butter and flour an 8x8-in pan
> Preheat oven to 350°F (170°C)

melt
- 4 oz (115 g) unsalted butter

mix
- 1 cup (200 g) sugar
- 1/4 tsp. (2.5 mL) vanilla extract
- 1 shot (4 Tbs; 60 mL) fresh brewed espresso

mix
- 2 large (100 g) eggs

fold in
- 1/2 cup (80 g) all-purpose flour
- 1/3 cup (80 g) Hershey's cocoa powder
- 1/4 tsp. (1.3 g) baking soda
- 1/4 tsp. (1.5 g) table salt

bake 350°F (170°C) 30 to 40 min
```
````

Blank lines are separators for the reader only; the parser ignores them. An
operation with no ingredients beneath it, like `bake` above, simply consumes
the previous result.

### Branches

Recipes that are not a caterpillar — a sauce and a pasta carried in parallel —
need to say so. This is the only place the format spends extra syntax, and only
the recipes that need it pay.

A `## name` line opens a **section**. Chaining happens strictly within a
section and never crosses a section boundary. A section's result is the result
of its last operation, and carries the section's name. An operation consumes
sections by listing them in parentheses.

````markdown
```recipe
## sauce
simmer
- 400 g crushed tomatoes
- 2 cloves garlic

reduce

## pasta
boil
- 200 g spaghetti
- salted water

## assembly
toss (sauce, pasta)
- 30 g grated parmesan
```
````

Naming attaches to the section, not to the operation, which keeps the two
concerns apart: a section says *what component this is*, chaining says *what
follows what*. Naming a step mid-chain therefore never disturbs the chain.

A block with no `##` line is one implicit section, which is why the brownie
needs no section syntax at all.

Each section except the last must be consumed exactly once. A section consumed
twice would mean the same pot of sauce ends up in two dishes, and a section
consumed by nobody is an ingredient you forgot to use — both are mistakes worth
reporting rather than rendering.

Quantities stay inside the ingredient text. The plugin treats that text as
opaque and never parses it.

### Why not a nested outline

An outline whose indentation *is* the tree needs only one rule instead of
three, and handles arbitrarily shaped trees uniformly. It was the first design,
and it was rejected on two grounds.

Transcription order is the decisive one. Sources are written in cooking order,
so an outline forces you to read the whole recipe, build the tree mentally, and
write it out backwards, every time. The chained format is transcribed linearly
as you read.

Editing is the second. Inserting a forgotten early step into an outline means
re-indenting the subtree below it. Here it means inserting two lines.

Both formats produce the identical tree, so this decision is confined to
`parse.ts`.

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

`parse.ts` owns the whole cooking-order-to-tree translation: it resolves
chaining, section names and references, and hands `layout.ts` a plain tree with
no trace of the surface syntax. The **root** of that tree is the last operation
of the last section, which is the one dish nobody consumes. Everything
downstream of `parse.ts` is therefore unaffected by the input format, which is
what made switching from a nested outline to cooking order cheap.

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
brownie block above through `parse()` and `layout()` and assert the exact grid.
The values below were derived by hand from the reference image and are the
contract.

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

### Second golden test: branching

The caterpillar case never exercises two operations sharing a column, so the
sauce-and-pasta block above is the second fixture. Its grid was likewise
derived by hand. Root is `toss`, so `D = 2` and the table is 4 columns wide.

| Operation | Depth | Column | Rowspan | First row |
|---|---|---|---|---|
| `simmer` | 2 | 1 | 2 | 1 |
| `reduce` | 1 | 2 | 2 | 1 |
| `boil` | 1 | 2 | 2 | 3 |
| `toss` | 0 | 3 | 5 | 1 |

| Row | Ingredient | Parent | Colspan |
|---|---|---|---|
| 1 | crushed tomatoes | `simmer` | 1 |
| 2 | garlic | `simmer` | 1 |
| 3 | spaghetti | `boil` | 2 |
| 4 | salted water | `boil` | 2 |
| 5 | grated parmesan | `toss` | 3 |

`reduce` and `boil` both sit in column 2 and do not collide, because their
subtrees own disjoint rows: `reduce` spans rows 1 to 2, `boil` spans rows 3 to
4. That is the property this fixture exists to pin down, and the caterpillar
fixture cannot reach it.

Beyond the two golden tests: parser tests for each error case, and the column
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
| an ingredient before any operation | *Ingredient at line N has no operation above it.* |
| an operation references an unknown section | *Unknown section "x" at line N.* |
| a section is consumed more than once | *Section "x" is used twice.* |
| a section other than the last is never consumed | *Section "x" is never used.* |
| a section references itself, directly or via a cycle | *Circular reference to section "x".* |
| two sections declared with the same name | *Duplicate section "x" at line N.* |
| only preparation steps, no operation | *Recipe has no steps.* |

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

**Two mechanisms instead of one.** Implicit chaining covers the common case and
sections cover branching, where a nested outline would have needed a single
uniform rule. Accepted: the second mechanism is inert until a recipe actually
branches, and the first is what gets used every day.
