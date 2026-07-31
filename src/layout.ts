import type { Cell, Grid, Operation, Recipe, RecipeNode } from "./types";

/** Depth of the deepest operation, measuring the root at 0. */
function deepestOperation(node: RecipeNode, depth: number): number {
	if (node.kind !== "operation") return -1;
	return node.inputs.reduce(
		(deepest, input) => Math.max(deepest, deepestOperation(input, depth + 1)),
		depth,
	);
}

interface Placement {
	op: Operation;
	column: number;
	firstRow: number;
	rowspan: number;
}

/**
 * Turn the recipe tree into table geometry.
 *
 * Column 0 holds ingredients; operations fill columns 1 to D+1, with deeper —
 * therefore earlier — operations further left. Three rules do the work:
 *
 *   - an operation at depth `d` sits at column `D - d + 1`
 *   - it spans as many rows as its subtree has leaves, from its first leaf
 *   - an ingredient stretches across the empty columns to its left, so its
 *     colspan is the column of the operation that consumes it
 *
 * Two operations at the same depth in different branches share a column and
 * never collide, because their subtrees own disjoint rows.
 */
export function layout(recipe: Recipe): Grid {
	const deepest = deepestOperation(recipe.root, 0);
	const columns = deepest + 2;

	const rows: Cell[][] = [];
	const placements: Placement[] = [];

	function visit(node: RecipeNode, depth: number, consumerColumn: number) {
		if (node.kind === "ingredient") {
			rows.push([
				{
					kind: "ingredient",
					text: node.text,
					colspan: consumerColumn,
					rowspan: 1,
				},
			]);
			return 1;
		}

		const column = deepest - depth + 1;
		const firstRow = rows.length;
		let leaves = 0;
		for (const input of node.inputs) {
			leaves += visit(input, depth + 1, column);
		}

		placements.push({ op: node, column, firstRow, rowspan: leaves });
		return leaves;
	}

	visit(recipe.root, 0, columns - 1);

	// An operation is emitted on the row of its first leaf, after that row's
	// ingredient cell, with the leftmost column first.
	for (const placement of placements.sort((a, b) => a.column - b.column)) {
		rows[placement.firstRow]?.push({
			kind: "operation",
			text: placement.op.text,
			colspan: 1,
			rowspan: placement.rowspan,
		});
	}

	const prep: Cell[] = recipe.prep.map((text) => ({
		kind: "prep",
		text,
		colspan: columns,
		rowspan: 1,
	}));

	return { columns, prep, rows };
}
