/** A raw ingredient. Always a leaf, always exactly one table row. */
export interface Ingredient {
	kind: "ingredient";
	text: string;
}

/**
 * A step that consumes earlier results and/or ingredients. `inputs` is ordered,
 * and that order decides row order in the table: a chained previous result
 * comes before the ingredients written under the step.
 */
export interface Operation {
	kind: "operation";
	text: string;
	inputs: RecipeNode[];
}

export type RecipeNode = Ingredient | Operation;

export interface Recipe {
	/** Full-width steps rendered above the table body, in source order. */
	prep: string[];
	/** The final operation: the one dish nobody consumes. */
	root: Operation;
}

export type CellKind = "prep" | "ingredient" | "operation";

export interface Cell {
	kind: CellKind;
	text: string;
	colspan: number;
	rowspan: number;
}

export interface Grid {
	/** Total table width: one ingredient column plus one per operation depth. */
	columns: number;
	prep: Cell[];
	/** One entry per ingredient. Operation cells ride along on their first row. */
	rows: Cell[][];
}

export type ParseResult =
	| { ok: true; recipe: Recipe }
	| { ok: false; error: string };
