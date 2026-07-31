/**
 * The two blocks the design spec derives its golden grids from. Kept here so
 * the parser and layout suites assert against the same source text.
 */

/** Cooking for Engineers' brownie: a pure chain, no sections. */
export const BROWNIE = `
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
`.trim();

/** Two components in parallel, merged at the end. Exercises shared columns. */
export const SAUCE_AND_PASTA = `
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
`.trim();
