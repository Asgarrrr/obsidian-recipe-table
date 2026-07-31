import { describe, expect, test } from "bun:test";
import { parse } from "../src/parse";
import type { Operation, RecipeNode } from "../src/types";
import { BROWNIE, MAPLE_COFFEE, SAUCE_AND_PASTA } from "./fixtures";

function ok(source: string) {
	const result = parse(source);
	if (!result.ok) throw new Error(`expected a parse, got: ${result.error}`);
	return result.recipe;
}

function err(source: string): string {
	const result = parse(source);
	if (result.ok) throw new Error("expected a parse error, got a recipe");
	return result.error;
}

function isOperation(node: RecipeNode): node is Operation {
	return node.kind === "operation";
}

/** Text of every leaf, depth-first — the order rows appear in the table. */
function leafTexts(node: RecipeNode): string[] {
	if (node.kind === "ingredient") return [node.text];
	return node.inputs.flatMap(leafTexts);
}

describe("chaining", () => {
	test("the last operation becomes the root", () => {
		expect(ok(BROWNIE).root.text).toBe("bake 350°F (170°C) 30 to 40 min");
	});

	test("each operation consumes the previous result first", () => {
		const root = ok(BROWNIE).root;

		const foldIn = root.inputs[0];
		expect(foldIn).toBeDefined();
		expect(isOperation(foldIn as RecipeNode)).toBe(true);
		expect((foldIn as Operation).text).toBe("fold in");

		// The chained result leads, so butter precedes the dry ingredients.
		expect((foldIn as Operation).inputs[0]).toMatchObject({
			kind: "operation",
			text: "mix",
		});
	});

	test("leaves come out in the reference table's row order", () => {
		expect(leafTexts(ok(BROWNIE).root)).toEqual([
			"4 oz (115 g) unsalted butter",
			"1 cup (200 g) sugar",
			"1/4 tsp. (2.5 mL) vanilla extract",
			"1 shot (4 Tbs; 60 mL) fresh brewed espresso",
			"2 large (100 g) eggs",
			"1/2 cup (80 g) all-purpose flour",
			"1/3 cup (80 g) Hershey's cocoa powder",
			"1/4 tsp. (1.3 g) baking soda",
			"1/4 tsp. (1.5 g) table salt",
		]);
	});

	test("an operation with no ingredients still consumes the chain", () => {
		const root = ok("boil\n- water\n\nrest").root;
		expect(root.text).toBe("rest");
		expect(leafTexts(root)).toEqual(["water"]);
	});

	test("blank lines do not break a chain", () => {
		const packed = ok("melt\n- butter\nmix\n- sugar");
		const spaced = ok("melt\n- butter\n\n\nmix\n- sugar");
		expect(leafTexts(packed.root)).toEqual(leafTexts(spaced.root));
	});
});

describe("preparation steps", () => {
	test("are collected in source order and kept out of the tree", () => {
		const recipe = ok(BROWNIE);
		expect(recipe.prep).toEqual([
			"Butter and flour an 8x8-in pan",
			"Preheat oven to 350°F (170°C)",
		]);
		expect(leafTexts(recipe.root)).not.toContain(
			"Butter and flour an 8x8-in pan",
		);
	});

	test("may appear anywhere in the block", () => {
		expect(ok("melt\n- butter\n\n> Preheat oven").prep).toEqual([
			"Preheat oven",
		]);
	});
});

describe("parenthesised text", () => {
	// The reference recipe ends on `bake 350°F (170°C) 30 to 40 min`, so a
	// trailing group only counts as an input list when a name inside resolves.
	test("a unit in parentheses is not read as an input list", () => {
		const root = ok(BROWNIE).root;
		expect(root.text).toBe("bake 350°F (170°C) 30 to 40 min");
		expect(root.inputs).toHaveLength(1);
	});

	test("parentheses at the very end are still literal when not sections", () => {
		const root = ok("melt\n- butter\n\nrest (30 min)").root;
		expect(root.text).toBe("rest (30 min)");
	});

	test("a trailing group of section names is an input list", () => {
		const root = ok(SAUCE_AND_PASTA).root;
		expect(root.text).toBe("toss");
		expect(root.inputs.filter(isOperation).map((o) => o.text)).toEqual([
			"reduce",
			"boil",
		]);
	});
});

describe("sections", () => {
	test("resolve to the last operation of the named section", () => {
		expect(leafTexts(ok(SAUCE_AND_PASTA).root)).toEqual([
			"400 g crushed tomatoes",
			"2 cloves garlic",
			"200 g spaghetti",
			"salted water",
			"30 g grated parmesan",
		]);
	});

	test("chaining does not cross a section boundary", () => {
		// `boil` opens the pasta section, so it must not consume the sauce.
		const root = ok(SAUCE_AND_PASTA).root;
		const boil = root.inputs.filter(isOperation).find((o) => o.text === "boil");
		expect(boil?.inputs.every((i) => i.kind === "ingredient")).toBe(true);
	});

	test("a reference adds to the running chain instead of replacing it", () => {
		// `pour on top (coffee)` sits mid-chain: dropping the ice and milk it
		// already had would silently lose two ingredients from the table.
		const root = ok(MAPLE_COFFEE).root;
		const pour = root.inputs
			.filter(isOperation)
			.find((o) => o.text === "pour on top");

		expect(pour?.inputs.filter(isOperation).map((o) => o.text)).toEqual([
			"combine",
			"froth till butter dissolved",
		]);
	});

	test("keeps every ingredient of a chain that takes a reference", () => {
		expect(leafTexts(ok(MAPLE_COFFEE).root)).toEqual([
			"ice",
			"3-4 oz (90-120 ml) milk of choice",
			"1 lungo, hot",
			"1 tsp butter",
			"0.5 oz (15 ml) maple syrup",
			"pinch of salt",
			"pinch of salt",
		]);
	});
});

describe("errors", () => {
	test("empty block", () => {
		expect(err("   \n\n  ")).toMatch(/empty/i);
	});

	test("ingredient before any operation", () => {
		expect(err("- butter\n\nmelt")).toMatch(/no operation above it/i);
	});

	test("only preparation steps", () => {
		expect(err("> Preheat oven")).toMatch(/no steps/i);
	});

	test("operation with nothing to work on", () => {
		expect(
			err("## a\nwarm\n\n## b\nmix\n- milk\n\n## c\ncombine (a, b)"),
		).toMatch(/nothing to work on/i);
	});

	// A group where no name is a section stays literal text, so a typo is only
	// detectable when at least one sibling name does resolve.
	test("unknown section alongside a real one", () => {
		const source =
			"## a\nboil\n- water\n\n## b\nmix\n- salt\n\n## c\ntoss (a, nope)";
		expect(err(source)).toMatch(/unknown section "nope"/i);
	});

	test("a group with no section names stays literal", () => {
		const root = ok("## a\nboil\n- water\n\n## b\nrest (30 min) (a)").root;
		expect(root.text).toBe("rest (30 min)");
	});

	test("duplicate section name", () => {
		expect(err("## a\nboil\n- water\n\n## a\nmix\n- salt")).toMatch(
			/duplicate section "a"/i,
		);
	});

	test("section used twice", () => {
		const source =
			"## a\nboil\n- water\n\n## b\nmix\n- salt\n\n## c\ncombine (a, a)";
		expect(err(source)).toMatch(/used twice/i);
	});

	test("section never used", () => {
		const source = "## a\nboil\n- water\n\n## b\nmix\n- salt\n\n## c\nrest (b)";
		expect(err(source)).toMatch(/section "a" is never used/i);
	});

	test("section used before it is made", () => {
		const source = "## a\ntoss (b)\n- salt\n\n## b\nboil\n- water";
		expect(err(source)).toMatch(/before it is (made|defined)/i);
	});

	test("operation outside any section", () => {
		expect(err("melt\n- butter\n\n## a\nboil\n- water")).toMatch(
			/outside any section/i,
		);
	});

	test("unnamed section", () => {
		expect(err("##\nboil\n- water")).toMatch(/unnamed section at line 1/i);
	});

	test("section with no steps", () => {
		expect(err("## a\n\n## b\nboil\n- water")).toMatch(
			/section "a" at line 1 has no steps/i,
		);
	});

	test("section referring to itself", () => {
		expect(err("## a\nboil\n- water\n\n## b\nmix (b)\n- salt")).toMatch(
			/section "b" refers to itself/i,
		);
	});
});
