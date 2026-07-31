import { describe, expect, test } from "bun:test";
import { layout } from "../src/layout";
import { parse } from "../src/parse";
import type { Grid } from "../src/types";
import { BROWNIE, SAUCE_AND_PASTA } from "./fixtures";

function gridFor(source: string): Grid {
	const result = parse(source);
	if (!result.ok) throw new Error(`fixture failed to parse: ${result.error}`);
	return layout(result.recipe);
}

/**
 * Every row must be exactly `columns` wide once the rowspans reaching into it
 * from earlier rows are counted. A geometry bug that keeps the cell list
 * plausible almost always breaks this.
 */
function assertFullWidth(grid: Grid): void {
	grid.rows.forEach((_, rowIndex) => {
		let width = 0;
		grid.rows.forEach((cells, otherIndex) => {
			if (otherIndex > rowIndex) return;
			for (const cell of cells) {
				if (otherIndex + cell.rowspan > rowIndex) width += cell.colspan;
			}
		});
		expect(`row ${rowIndex} width ${width}`).toBe(
			`row ${rowIndex} width ${grid.columns}`,
		);
	});
}

describe("brownie — the reference table", () => {
	const grid = gridFor(BROWNIE);

	test("is 6 columns wide: one for ingredients, five for operations", () => {
		expect(grid.columns).toBe(6);
	});

	test("puts both preparation steps on full-width rows", () => {
		expect(grid.prep).toEqual([
			{
				kind: "prep",
				text: "Butter and flour an 8x8-in pan",
				colspan: 6,
				rowspan: 1,
			},
			{
				kind: "prep",
				text: "Preheat oven to 350°F (170°C)",
				colspan: 6,
				rowspan: 1,
			},
		]);
	});

	test("has one row per ingredient", () => {
		expect(grid.rows).toHaveLength(9);
	});

	test("opens every operation on the first row, in column order", () => {
		expect(grid.rows[0]).toEqual([
			{
				kind: "ingredient",
				text: "4 oz (115 g) unsalted butter",
				colspan: 1,
				rowspan: 1,
			},
			{ kind: "operation", text: "melt", colspan: 1, rowspan: 1 },
			{ kind: "operation", text: "mix", colspan: 1, rowspan: 4 },
			{ kind: "operation", text: "mix", colspan: 1, rowspan: 5 },
			{ kind: "operation", text: "fold in", colspan: 1, rowspan: 9 },
			{
				kind: "operation",
				text: "bake 350°F (170°C) 30 to 40 min",
				colspan: 1,
				rowspan: 9,
			},
		]);
	});

	test("stretches each ingredient across the empty columns to its left", () => {
		// This is what makes butter, sugar, eggs and flour four different widths.
		expect(grid.rows.map((cells) => cells[0]?.colspan)).toEqual([
			1, 2, 2, 2, 3, 4, 4, 4, 4,
		]);
	});

	test("emits no operation cells after the first row", () => {
		for (const cells of grid.rows.slice(1)) {
			expect(cells).toHaveLength(1);
		}
	});

	test("every row is full width", () => {
		assertFullWidth(grid);
	});
});

describe("sauce and pasta — two branches sharing a column", () => {
	const grid = gridFor(SAUCE_AND_PASTA);

	test("is 4 columns wide", () => {
		expect(grid.columns).toBe(4);
	});

	test("has one row per ingredient and no preparation steps", () => {
		expect(grid.rows).toHaveLength(5);
		expect(grid.prep).toEqual([]);
	});

	test("places reduce and boil in the same column without colliding", () => {
		// reduce spans rows 1-2, boil spans rows 3-4, so column 2 holds both.
		expect(grid.rows[0]).toEqual([
			{
				kind: "ingredient",
				text: "400 g crushed tomatoes",
				colspan: 1,
				rowspan: 1,
			},
			{ kind: "operation", text: "simmer", colspan: 1, rowspan: 2 },
			{ kind: "operation", text: "reduce", colspan: 1, rowspan: 2 },
			{ kind: "operation", text: "toss", colspan: 1, rowspan: 5 },
		]);

		expect(grid.rows[2]).toEqual([
			{ kind: "ingredient", text: "200 g spaghetti", colspan: 2, rowspan: 1 },
			{ kind: "operation", text: "boil", colspan: 1, rowspan: 2 },
		]);
	});

	test("stretches ingredients to their own operation", () => {
		expect(grid.rows.map((cells) => cells[0]?.colspan)).toEqual([
			1, 1, 2, 2, 3,
		]);
	});

	test("every row is full width", () => {
		assertFullWidth(grid);
	});
});

describe("degenerate shapes", () => {
	test("a single operation on a single ingredient is a 2-column table", () => {
		const grid = gridFor("boil\n- water");
		expect(grid.columns).toBe(2);
		expect(grid.rows).toEqual([
			[
				{ kind: "ingredient", text: "water", colspan: 1, rowspan: 1 },
				{ kind: "operation", text: "boil", colspan: 1, rowspan: 1 },
			],
		]);
		assertFullWidth(grid);
	});

	test("a long chain stays full width at every row", () => {
		const chain = ["melt\n- butter"];
		for (let i = 0; i < 8; i++) chain.push(`step ${i}\n- item ${i}`);
		assertFullWidth(gridFor(chain.join("\n\n")));
	});
});
