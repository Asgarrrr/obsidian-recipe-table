# Recipe Table

An Obsidian plugin that renders a recipe as a nested table, in the style
[Cooking for Engineers](https://www.cookingforengineers.com/) uses: ingredients
down the left, operations merging left to right until the finished dish.

![A brownie recipe rendered as a nested table](docs/screenshots/brownie.png)

A recipe written as prose hides its shape. The same recipe as a table shows at a
glance what combines with what, and in which order — which things wait, and
which happen together.

## Writing a recipe

Write a `recipe` code block, top to bottom, in the order you actually cook. No
indentation, no nesting. Three rules:

- a line starting with `-` is an **ingredient**, and becomes a row
- a line starting with `>` is a **preparation step**, rendered full width on top
- any other line is an **operation**: it takes the result of the operation
  before it, plus the ingredients listed beneath it

````markdown
```recipe
> Butter and flour an 8x8-in pan
> Preheat oven to 350°F (170°C)

melt
- 4 oz (115 g) unsalted butter

mix
- 1 cup (200 g) sugar
- 1/4 tsp. (2.5 mL) vanilla extract
- 1 shot (60 mL) fresh brewed espresso

mix
- 2 large (100 g) eggs

fold in
- 1/2 cup (80 g) all-purpose flour
- 1/3 cup (80 g) cocoa powder
- 1/4 tsp. (1.3 g) baking soda
- 1/4 tsp. (1.5 g) table salt

bake 350°F (170°C) 30 to 40 min
```
````

Quantities stay in the ingredient text. The plugin never parses them, so write
them however you like — fractions, ranges, two unit systems at once.

Blank lines are for you, not the parser. An operation with no ingredients under
it, like `bake` above, simply carries the previous result forward.

## Recipes with more than one component

Most recipes are a single chain. When two components run in parallel, a
`## name` line opens a **section**. Chaining stays inside a section, and an
operation pulls in other sections by name.

A reference **adds to** the chain rather than replacing it. Below, `pour on top`
consumes both the glass it already filled with ice and milk, and the coffee
frothed separately:

````markdown
```recipe
## coffee
froth till butter dissolved
- 1 lungo, hot
- 1 tsp butter
- 0.5 oz (15 ml) maple syrup
- pinch of salt

## assembly
combine
- ice
- 3-4 oz (90-120 ml) milk of choice

pour on top (coffee)

sprinkle
- pinch of salt
```
````

![A coffee recipe with two branches merging](docs/screenshots/coffee.png)

Each section other than the last must be used exactly once. A section nobody
uses is an ingredient you forgot, and the plugin says so instead of quietly
dropping it.

## Cooking mode

Click any operation or preparation step to grey it out and keep your place while
you cook. Cells are reachable by keyboard and respond to Enter and Space.

The state lives only as long as the rendered table. It is never written to your
notes and never persisted, so it resets when the note re-renders and leaves no
trace in your vault or your git history.

## When a block is wrong

A malformed block never breaks the note. It renders a message in place of the
table, naming the line:

```
Ingredient at line 4 has no operation above it.
Section "sauce" is never used.
Unknown section "psata" at line 12.
```

Note that a trailing group in parentheses is only read as a list of sections
when at least one name inside is one. `rest (30 min)` and
`bake 350°F (170°C) 30 to 40 min` stay literal text.

## Install

Not yet in the community plugin list. To install manually, download `main.js`,
`manifest.json` and `styles.css` from a
[release](https://github.com/Asgarrrr/obsidian-recipe-table/releases) into
`<vault>/.obsidian/plugins/recipe-table/`, then enable the plugin in
**Settings → Community plugins**.

## Development

```bash
bun install
bun run dev        # build, watch, hot reload
bun test
bun run type-check
bun run lint
```

`parse` and `layout` import neither Obsidian nor the DOM, which is what makes
the table geometry unit-testable; the golden grids in `tests/layout.test.ts`
were derived by hand from the original Cooking for Engineers table.

`docs/design/recipe-table.md` explains the tree-to-grid algorithm and why the
syntax reads in cooking order rather than as a nested outline.

## Licence

0BSD. See [LICENSE](LICENSE).
