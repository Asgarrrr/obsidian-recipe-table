import { describe, expect, test } from "bun:test";
import { scaffoldRecipeBlock } from "../src/scaffold";

/** The block body, without the fences, for readable assertions. */
function body(selection: string): string[] {
	return scaffoldRecipeBlock(selection).split("\n").slice(1, -1);
}

describe("fencing", () => {
	test("wraps the result in a recipe block", () => {
		const out = scaffoldRecipeBlock("- salt");
		expect(out.startsWith("```recipe\n")).toBe(true);
		expect(out.endsWith("\n```")).toBe(true);
	});

	test("an empty selection produces an empty block", () => {
		expect(scaffoldRecipeBlock("   \n\n")).toBe("```recipe\n```");
	});
});

describe("two bullet markers", () => {
	// The shape people actually paste: steps at one level, their ingredients
	// under them with a different marker.
	const source = `Recipe:
-prepare your coffee:
* lungo (large espresso, needs to be hot)
* piece of butter (roughly a tsp)
* 0.5 oz/ 15ml maple syrup
* pinch of salt
* froth till butter dissolved
- add ice to serving glass
- pour in 3-4 oz/ 90-120 ml of your milk of choice
- pour your espresso mixture on top
- optionally sprinkle a little more salt`;

	test("treats the first marker as steps and the other as ingredients", () => {
		expect(body(source)).toEqual([
			"prepare your coffee",
			"- lungo (large espresso, needs to be hot)",
			"- piece of butter (roughly a tsp)",
			"- 0.5 oz/ 15ml maple syrup",
			"- pinch of salt",
			"- froth till butter dissolved",
			"add ice to serving glass",
			"pour in 3-4 oz/ 90-120 ml of your milk of choice",
			"pour your espresso mixture on top",
			"optionally sprinkle a little more salt",
		]);
	});

	test("drops a bare heading line", () => {
		expect(body(source)).not.toContain("Recipe:");
	});

	test("strips a trailing colon from a step", () => {
		expect(body(source)[0]).toBe("prepare your coffee");
	});
});

describe("ingredients list plus numbered steps", () => {
	const source = `Ingredients
- 250 g mascarpone
- 3 eggs
- 3 tbsp sugar

Instructions
1. Beat the yolks with the sugar.
2. Fold in the mascarpone.
3. Chill for 12 hours.`;

	test("numbered lines are steps even when bullets came first", () => {
		expect(body(source)).toEqual([
			"- 250 g mascarpone",
			"- 3 eggs",
			"- 3 tbsp sugar",
			"Beat the yolks with the sugar.",
			"Fold in the mascarpone.",
			"Chill for 12 hours.",
		]);
	});
});

describe("a single marker", () => {
	test("bullets are ingredients and bare lines are steps", () => {
		const source = `melt
- 115 g butter
mix
- 200 g sugar`;
		expect(body(source)).toEqual([
			"melt",
			"- 115 g butter",
			"mix",
			"- 200 g sugar",
		]);
	});

	test("an all-bullet selection stays ingredients", () => {
		// Nothing in the text says which line is a step, so the scaffold does
		// not invent one; the cook adds it.
		expect(body("- salt\n- pepper")).toEqual(["- salt", "- pepper"]);
	});
});

describe("indentation", () => {
	test("an indented line is an ingredient of the line above", () => {
		const source = `Simmer the sauce
  - 400 g tomatoes
  - 2 cloves garlic
Boil the pasta
  - 200 g spaghetti`;
		expect(body(source)).toEqual([
			"Simmer the sauce",
			"- 400 g tomatoes",
			"- 2 cloves garlic",
			"Boil the pasta",
			"- 200 g spaghetti",
		]);
	});
});

describe("headings", () => {
	test("drops the usual section headings in English and French", () => {
		const source = `Ingrédients :
- 250 g de mascarpone
Préparation
1. Fouetter.`;
		expect(body(source)).toEqual(["- 250 g de mascarpone", "Fouetter."]);
	});
});
