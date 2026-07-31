/**
 * Turn a pasted prose recipe into a draft `recipe` block.
 *
 * This deliberately does not try to work out which step consumes which
 * ingredient. That question needs the reader's judgement — a line like "pour in
 * 3-4 oz of your milk" carries a quantity yet is a step, so any heuristic
 * confident enough to build the tree is confident enough to build it wrong, and
 * silently. What the scaffold removes is the retyping: fences, markers,
 * numbering and section headings.
 */

/** Section headings that carry no recipe content. */
const HEADINGS =
	/^(recipe|ingredients?|instructions?|method|directions|steps?|preparation|ingr[ée]dients?|pr[ée]paration|[ée]tapes?|recette)\s*:?\s*$/i;

const BULLET = /^([-*+•])\s*(.*)$/;
const NUMBERED = /^\d+[.)]\s*(.*)$/;

interface Line {
	indent: number;
	marker: string | null;
	numbered: boolean;
	text: string;
}

function read(rawLine: string): Line | null {
	const indent = rawLine.length - rawLine.trimStart().length;
	const trimmed = rawLine.trim();
	if (trimmed === "" || HEADINGS.test(trimmed)) return null;

	const numbered = trimmed.match(NUMBERED);
	if (numbered) {
		return { indent, marker: null, numbered: true, text: numbered[1] ?? "" };
	}

	const bullet = trimmed.match(BULLET);
	if (bullet) {
		return {
			indent,
			marker: bullet[1] ?? null,
			numbered: false,
			text: bullet[2] ?? "",
		};
	}

	return { indent, marker: null, numbered: false, text: trimmed };
}

/**
 * Decide which lines are ingredients.
 *
 * Numbered lines are steps: an ordered list in a recipe is always the method.
 * Beyond that the signal is contrast — when a selection mixes two bullet
 * markers, or indents some bullets under others, the inner one holds the
 * ingredients. With a single flat marker there is nothing to contrast, so
 * bullets are ingredients and bare lines are steps.
 */
function ingredientTest(lines: Line[]): (line: Line) => boolean {
	const markers = [...new Set(lines.map((l) => l.marker).filter(Boolean))];
	const bulletIndents = [
		...new Set(lines.filter((l) => l.marker).map((l) => l.indent)),
	];

	if (markers.length > 1) {
		const outer = markers[0];
		return (line) => line.marker !== null && line.marker !== outer;
	}

	if (bulletIndents.length > 1) {
		const outermost = Math.min(...bulletIndents);
		return (line) => line.marker !== null && line.indent > outermost;
	}

	return (line) => line.marker !== null;
}

export function scaffoldRecipeBlock(selection: string): string {
	const lines = selection
		.split("\n")
		.map(read)
		.filter((line): line is Line => line !== null && line.text !== "");

	const isIngredient = ingredientTest(lines);

	const out = lines.map((line) =>
		isIngredient(line)
			? `- ${line.text}`
			: // "Prepare your coffee:" introduces what follows; as a step it reads
				// better without the colon.
				line.text.replace(/\s*:$/, ""),
	);

	return ["```recipe", ...out, "```"].join("\n");
}
