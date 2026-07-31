import type { Ingredient, Operation, ParseResult, RecipeNode } from "./types";

type LineKind = "prep" | "section" | "ingredient" | "operation";

interface SourceLine {
	/** 1-based line number in the block, for error messages. */
	n: number;
	kind: LineKind;
	/** The line with its marker stripped. */
	text: string;
}

interface Step {
	n: number;
	op: Operation;
	/** Section names this step consumes instead of chaining. */
	refs: string[];
}

interface Section {
	name: string | null;
	n: number;
	steps: Step[];
}

class ParseFailure extends Error {}

function fail(message: string): never {
	throw new ParseFailure(message);
}

function classify(rawLine: string, n: number): SourceLine | null {
	const line = rawLine.trim();
	if (line === "") return null;

	if (line.startsWith("##")) {
		return { n, kind: "section", text: line.slice(2).trim() };
	}
	if (line.startsWith(">")) {
		const text = line.slice(1).trim();
		return text === "" ? null : { n, kind: "prep", text };
	}
	const ingredient = line.match(/^-\s*(.*)$/);
	if (ingredient) {
		const text = (ingredient[1] ?? "").trim();
		return text === "" ? null : { n, kind: "ingredient", text };
	}
	return { n, kind: "operation", text: line };
}

/**
 * Split a trailing `(a, b)` group off an operation.
 *
 * Recipes are full of parenthesised units — `bake 350°F (170°C) 30 to 40 min`,
 * `rest (30 min)` — so a trailing group only counts as an input list when at
 * least one name inside is a declared section. A group where none match is
 * ordinary text; a group where some match is a typo worth reporting, which is
 * why the unmatched names are returned rather than silently ignored.
 */
function splitInputs(
	text: string,
	sectionNames: ReadonlySet<string>,
): { text: string; refs: string[] } {
	const match = text.match(/^(.*?)\s*\(([^()]*)\)$/);
	if (!match) return { text, refs: [] };

	const head = (match[1] ?? "").trim();
	const names = (match[2] ?? "").split(",").map((name) => name.trim());
	if (head === "" || !names.some((name) => sectionNames.has(name))) {
		return { text, refs: [] };
	}
	return { text: head, refs: names };
}

function collectSectionNames(lines: SourceLine[]): Set<string> {
	const names = new Set<string>();
	for (const line of lines) {
		if (line.kind !== "section") continue;
		if (line.text === "") fail(`Unnamed section at line ${line.n}.`);
		if (names.has(line.text)) {
			fail(`Duplicate section "${line.text}" at line ${line.n}.`);
		}
		names.add(line.text);
	}
	return names;
}

function buildSections(
	lines: SourceLine[],
	sectionNames: ReadonlySet<string>,
): { sections: Section[]; prep: string[] } {
	const sections: Section[] = [];
	const prep: string[] = [];
	const hasSections = sectionNames.size > 0;

	for (const line of lines) {
		if (line.kind === "prep") {
			prep.push(line.text);
			continue;
		}

		if (line.kind === "section") {
			sections.push({ name: line.text, n: line.n, steps: [] });
			continue;
		}

		if (sections.length === 0) {
			if (hasSections) {
				fail(
					`${line.kind === "operation" ? "Operation" : "Ingredient"} at line ${line.n} is outside any section.`,
				);
			}
			sections.push({ name: null, n: line.n, steps: [] });
		}

		// `sections` is non-empty by construction above.
		const section = sections[sections.length - 1] as Section;

		if (line.kind === "operation") {
			const { text, refs } = splitInputs(line.text, sectionNames);
			section.steps.push({
				n: line.n,
				op: { kind: "operation", text, inputs: [] },
				refs,
			});
			continue;
		}

		const last = section.steps[section.steps.length - 1];
		if (!last) {
			fail(`Ingredient at line ${line.n} has no operation above it.`);
		}
		const ingredient: Ingredient = { kind: "ingredient", text: line.text };
		last.op.inputs.push(ingredient);
	}

	return { sections, prep };
}

/**
 * Wire each step to what it consumes.
 *
 * A step always inherits the previous step's result, and references add to that
 * rather than replace it. Pouring a separately made coffee into a glass that
 * already holds ice and milk is one step consuming two things, and an earlier
 * design where a reference cancelled the chain silently dropped the ice.
 *
 * Order is running mixture, then references, then the ingredients written under
 * the step, which is the order those things reach the pan.
 */
function wire(sections: Section[], sectionNames: ReadonlySet<string>): void {
	const resultOf = new Map<string, { section: Section; op: Operation }>();
	const consumed = new Map<Operation, number>();

	for (const section of sections) {
		const last = section.steps[section.steps.length - 1];
		if (!last) {
			fail(`Section "${section.name}" at line ${section.n} has no steps.`);
		}

		section.steps.forEach((step, stepIndex) => {
			const upstream: Operation[] = [];

			if (stepIndex > 0) {
				const previous = section.steps[stepIndex - 1] as Step;
				consumed.set(previous.op, (consumed.get(previous.op) ?? 0) + 1);
				upstream.push(previous.op);
			}

			for (const name of step.refs) {
				if (!sectionNames.has(name)) {
					fail(`Unknown section "${name}" at line ${step.n}.`);
				}
				const target = resultOf.get(name);
				if (!target) {
					// Declared later, or in this very section: either way it does not
					// exist yet at this point in the recipe.
					if (name === section.name) {
						fail(`Section "${name}" refers to itself at line ${step.n}.`);
					}
					fail(
						`Section "${name}" is used before it is made, at line ${step.n}.`,
					);
				}
				if (target.section === section) {
					fail(`Section "${name}" refers to itself at line ${step.n}.`);
				}
				consumed.set(target.op, (consumed.get(target.op) ?? 0) + 1);
				if ((consumed.get(target.op) ?? 0) > 1) {
					fail(`Section "${name}" is used twice.`);
				}
				upstream.push(target.op);
			}

			step.op.inputs = [...upstream, ...step.op.inputs];

			if (step.op.inputs.length === 0) {
				fail(
					`Step "${step.op.text}" at line ${step.n} has nothing to work on.`,
				);
			}
		});

		if (section.name !== null) {
			resultOf.set(section.name, { section, op: last.op });
		}
	}

	// Chaining consumes every step but the last of each section, so the only
	// result that can go unused is a whole section nobody referenced.
	const root = (sections[sections.length - 1] as Section).steps.slice(-1)[0]
		?.op;
	for (const section of sections) {
		const result = section.steps[section.steps.length - 1] as Step;
		if (result.op === root) continue;
		if ((consumed.get(result.op) ?? 0) > 0) continue;
		fail(`Section "${section.name}" is never used.`);
	}
}

export function parse(source: string): ParseResult {
	try {
		const lines = source
			.split("\n")
			.map((line, index) => classify(line, index + 1))
			.filter((line): line is SourceLine => line !== null);

		if (lines.length === 0) return { ok: false, error: "Empty recipe block." };

		const sectionNames = collectSectionNames(lines);
		const { sections, prep } = buildSections(lines, sectionNames);

		const hasSteps = sections.some((section) => section.steps.length > 0);
		if (!hasSteps) return { ok: false, error: "Recipe has no steps." };

		wire(sections, sectionNames);

		const lastSection = sections[sections.length - 1] as Section;
		const root = (lastSection.steps[lastSection.steps.length - 1] as Step).op;
		return { ok: true, recipe: { prep, root } };
	} catch (error) {
		if (error instanceof ParseFailure) {
			return { ok: false, error: error.message };
		}
		throw error;
	}
}

/** Exported for the layout suite, which walks trees the parser produced. */
export function leaves(node: RecipeNode): Ingredient[] {
	return node.kind === "ingredient" ? [node] : node.inputs.flatMap(leaves);
}
