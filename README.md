# Recipe Table

An Obsidian plugin that renders a recipe outline as a nested table, in the
[Cooking for Engineers](https://www.cookingforengineers.com/) style: ingredients
down the left, operations merging left to right until the finished dish.

## Syntax

Write a `recipe` code block, top to bottom, in cooking order. No indentation,
no nesting. Three rules:

- a line starting with `-` is an **ingredient**, and becomes a row
- a line starting with `>` is a **preparation step**, rendered as a full-width
  row at the top
- any other line is an **operation**. It consumes the result of the operation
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

Quantities live in the ingredient text. The plugin never parses them.

### Branches

Most recipes are a single chain, and need nothing more than the above. When two
components run in parallel, a `## name` line opens a **section**. Chaining stays
inside a section, and an operation consumes sections by name.

````markdown
```recipe
## sauce
simmer
- 400 g crushed tomatoes
- 2 cloves garlic

## pasta
boil
- 200 g spaghetti

## assembly
toss (sauce, pasta)
- 30 g grated parmesan
```
````

## Cooking mode

Click any operation cell to grey it out and track where you are during cooking.
The state is held in memory for the lifetime of the rendered block: it is never
written to your notes and never persisted, so it resets when you reload.

## Development

```bash
bun install
bun run dev        # build, watch, hot reload
bun test           # unit tests
bun run type-check
bun run lint
```

The plugin lives directly inside the vault at
`.obsidian/plugins/recipe-table/`, so no symlink step is needed.

## Project structure

```
src/
  parse.ts     # block text -> tree, or a parse error
  layout.ts    # tree -> grid model (rows, colspan, rowspan)
  render.ts    # grid model -> <table>
  cooking.ts   # click-to-tick behaviour
  types.ts     # shared shapes
  main.ts      # registers the block processor
  styles.css   # plugin styles (copied to root on build)
```

`parse.ts` and `layout.ts` depend on neither Obsidian nor the DOM, which is what
makes the table geometry fully unit-testable.

## Resources

- [Markdown post processing](https://docs.obsidian.md/Plugins/Editor/Markdown+post+processing)
- [Obsidian Plugin API](https://github.com/obsidianmd/obsidian-api)
