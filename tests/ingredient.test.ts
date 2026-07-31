import { describe, expect, test } from "bun:test";
import { searchTermFor } from "../src/ingredient";

describe("stripping the quantity", () => {
	test.each([
		["400 g de bœuf haché", "bœuf haché"],
		["1 oignon émincé", "oignon émincé"],
		["250 g de plaques de lasagne", "plaques de lasagne"],
		["15 cl de vin rouge", "vin rouge"],
		["60 cl de lait", "lait"],
		["2 c. à soupe d'huile d'olive", "huile d'olive"],
		["1 c. à café de beurre", "beurre"],
		["3 c. à soupe de sucre semoule", "sucre semoule"],
		["1 pincée de noix de muscade", "noix de muscade"],
		["30 biscuits à la cuillère", "biscuits à la cuillère"],
		["1/2 cup (80 g) all-purpose flour", "all-purpose flour"],
		["4 oz (115 g) unsalted butter", "unsalted butter"],
		["1/4 tsp. (2.5 mL) vanilla extract", "vanilla extract"],
		["3-4 oz (90-120 ml) milk of choice", "milk of choice"],
		["0.5 oz (15 ml) maple syrup", "maple syrup"],
		["2 large (100 g) eggs", "eggs"],
	])("%s → %s", (input, expected) => {
		expect(searchTermFor(input)).toBe(expected);
	});
});

describe("nothing to strip", () => {
	test("a bare ingredient is returned as written", () => {
		expect(searchTermFor("ice")).toBe("ice");
		expect(searchTermFor("sel, poivre, laurier")).toBe("sel, poivre, laurier");
	});

	test("a wikilink keeps only its target", () => {
		expect(searchTermFor("80 g de [[Parmesan]] râpé")).toBe("Parmesan râpé");
	});
});

describe("degenerate input", () => {
	test("falls back to the original when stripping empties the text", () => {
		// Nothing but a quantity: better to search that than an empty query.
		expect(searchTermFor("400 g")).toBe("400 g");
		expect(searchTermFor("   ")).toBe("");
	});
});
