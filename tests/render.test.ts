import { beforeEach, describe, expect, test } from "bun:test";
import { enableCookingMode } from "../src/cooking";
import { layout } from "../src/layout";
import { parse } from "../src/parse";
import { renderError, renderTable } from "../src/render";
import { enableIngredientSearch } from "../src/search";
import { BROWNIE } from "./fixtures";

function renderFixture(source = BROWNIE): HTMLElement {
	const result = parse(source);
	if (!result.ok) throw new Error(`fixture failed to parse: ${result.error}`);
	const container = document.createElement("div");
	return renderTable(layout(result.recipe), container);
}

let table: HTMLElement;
beforeEach(() => {
	table = renderFixture();
});

describe("table structure", () => {
	test("wraps the table so a wide recipe can scroll", () => {
		expect(table.className).toBe("recipe-table");
		expect(table.querySelector("table")?.className).toBe("recipe-table__grid");
	});

	test("puts preparation rows above the ingredient rows", () => {
		const rows = table.querySelectorAll("tr");
		expect(rows).toHaveLength(11);
		expect(rows[0]?.textContent).toBe("Butter and flour an 8x8-in pan");
		expect(rows[1]?.textContent).toBe("Preheat oven to 350°F (170°C)");
		expect(rows[2]?.querySelector("td")?.textContent).toBe(
			"4 oz (115 g) unsalted butter",
		);
	});

	test("classes each cell by kind", () => {
		const kinds = Array.from(table.querySelectorAll("tr"))
			.map((row) => row.querySelector("td")?.className)
			.slice(0, 3);
		expect(kinds).toEqual([
			"recipe-table__cell recipe-table__cell--prep",
			"recipe-table__cell recipe-table__cell--prep",
			"recipe-table__cell recipe-table__cell--ingredient",
		]);
	});
});

describe("span attributes", () => {
	test("writes the geometry the layout computed", () => {
		const firstIngredientRow = table.querySelectorAll("tr")[2];
		const cells = Array.from(firstIngredientRow?.querySelectorAll("td") ?? []);

		expect(
			cells.map((td) => [
				td.textContent,
				td.getAttribute("colspan"),
				td.getAttribute("rowspan"),
			]),
		).toEqual([
			["4 oz (115 g) unsalted butter", null, null],
			["melt", null, null],
			["mix", null, "4"],
			["mix", null, "5"],
			["fold in", null, "9"],
			["bake 350°F (170°C) 30 to 40 min", null, "9"],
		]);
	});

	test("omits a span of 1 rather than writing the default", () => {
		// Sugar spans two columns; butter spans one and carries no attribute.
		const sugarRow = table.querySelectorAll("tr")[3];
		expect(sugarRow?.querySelector("td")?.getAttribute("colspan")).toBe("2");
	});

	test("gives preparation rows the full table width", () => {
		expect(table.querySelector("tr td")?.getAttribute("colspan")).toBe("6");
	});
});

describe("tickability", () => {
	test("marks operations and preparation steps, never ingredients", () => {
		const tickable = Array.from(table.querySelectorAll("[data-tickable]")).map(
			(el) => el.className.split("--")[1],
		);

		expect(new Set(tickable)).toEqual(new Set(["prep", "operation"]));
		expect(tickable).toHaveLength(7); // 2 preparation steps + 5 operations
	});

	test("leaves every ingredient without the marker", () => {
		const ingredients = Array.from(
			table.querySelectorAll(".recipe-table__cell--ingredient"),
		);

		expect(ingredients).toHaveLength(9);
		expect(ingredients.some((cell) => cell.hasAttribute("data-tickable"))).toBe(
			false,
		);
	});
});

describe("cooking mode", () => {
	function firstOperation(): HTMLElement {
		enableCookingMode(table);
		return table.querySelector(".recipe-table__cell--operation") as HTMLElement;
	}

	test("exposes ticked cells as buttons to assistive tech", () => {
		const cell = firstOperation();
		expect(cell.getAttribute("role")).toBe("button");
		expect(cell.getAttribute("tabindex")).toBe("0");
		expect(cell.getAttribute("aria-pressed")).toBe("false");
	});

	test("a click ticks, a second click clears", () => {
		const cell = firstOperation();

		cell.click();
		expect(cell.classList.contains("is-done")).toBe(true);
		expect(cell.getAttribute("aria-pressed")).toBe("true");

		cell.click();
		expect(cell.classList.contains("is-done")).toBe(false);
		expect(cell.getAttribute("aria-pressed")).toBe("false");
	});

	test("Enter and Space tick, other keys do not", () => {
		const cell = firstOperation();

		for (const key of ["Enter", " "]) {
			cell.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
		}
		// Two ticks cancel out.
		expect(cell.classList.contains("is-done")).toBe(false);

		cell.dispatchEvent(
			new KeyboardEvent("keydown", { key: "a", bubbles: true }),
		);
		expect(cell.classList.contains("is-done")).toBe(false);

		cell.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
		);
		expect(cell.classList.contains("is-done")).toBe(true);
	});

	test("Space does not also scroll the note", () => {
		const cell = firstOperation();
		const event = new KeyboardEvent("keydown", {
			key: " ",
			bubbles: true,
			cancelable: true,
		});
		cell.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
	});

	test("ingredients stay inert", () => {
		enableCookingMode(table);
		const ingredient = table.querySelector(
			".recipe-table__cell--ingredient",
		) as HTMLElement;

		ingredient.click();
		expect(ingredient.classList.contains("is-done")).toBe(false);
		expect(ingredient.getAttribute("role")).toBeNull();
	});
});

describe("cell renderer injection", () => {
	function renderWith(renderCell: (text: string, el: HTMLElement) => void) {
		const result = parse(BROWNIE);
		if (!result.ok) throw new Error(result.error);
		const container = document.createElement("div");
		return renderTable(layout(result.recipe), container, renderCell);
	}

	test("receives every cell's text and its element", () => {
		const seen: string[] = [];
		renderWith((text, el) => {
			seen.push(text);
			el.textContent = text;
		});

		// 2 preparation steps + 9 ingredients + 5 operations.
		expect(seen).toHaveLength(16);

		// Emission is row by row, and every operation opens on the first
		// ingredient row, so the whole right-hand side arrives early.
		expect(seen.slice(0, 8)).toEqual([
			"Butter and flour an 8x8-in pan",
			"Preheat oven to 350°F (170°C)",
			"4 oz (115 g) unsalted butter",
			"melt",
			"mix",
			"mix",
			"fold in",
			"bake 350°F (170°C) 30 to 40 min",
		]);
		expect(seen[seen.length - 1]).toBe("1/4 tsp. (1.5 g) table salt");
	});

	test("lets the caller put markup in a cell", () => {
		// Stands in for Obsidian's markdown renderer turning [[x]] into a link.
		const wrapped = renderWith((text, el) => {
			const link = el.ownerDocument.createElement("a");
			link.className = "internal-link";
			link.textContent = text;
			el.appendChild(link);
		});

		const first = wrapped.querySelector(".recipe-table__cell");
		expect(first?.querySelector("a.internal-link")).not.toBeNull();
		expect(first?.textContent).toBe("Butter and flour an 8x8-in pan");
	});
});

describe("ingredient search", () => {
	test("every ingredient carries a searchable term, stripped of quantity", () => {
		const terms = Array.from(table.querySelectorAll("[data-search-term]")).map(
			(el) => el.getAttribute("data-search-term"),
		);

		expect(terms).toEqual([
			"unsalted butter",
			"sugar",
			"vanilla extract",
			"fresh brewed espresso",
			"eggs",
			"all-purpose flour",
			"Hershey's cocoa powder",
			"baking soda",
			"table salt",
		]);
	});

	test("operations and preparation steps are not searchable", () => {
		for (const cell of Array.from(table.querySelectorAll("[data-tickable]"))) {
			expect(cell.hasAttribute("data-search-term")).toBe(false);
		}
	});

	test("clicking an ingredient searches for its term", () => {
		const searched: string[] = [];
		enableIngredientSearch(table, (term) => searched.push(term));

		const cell = table.querySelector("[data-search-term]") as HTMLElement;
		cell.click();

		expect(searched).toEqual(["unsalted butter"]);
	});

	test("Enter searches too, and an unrelated key does not", () => {
		const searched: string[] = [];
		enableIngredientSearch(table, (term) => searched.push(term));
		const cell = table.querySelector("[data-search-term]") as HTMLElement;

		cell.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
		expect(searched).toHaveLength(0);

		cell.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		expect(searched).toEqual(["unsalted butter"]);
	});
});

describe("links inside a tickable cell", () => {
	test("following a link does not tick the step off", () => {
		const result = parse(BROWNIE);
		if (!result.ok) throw new Error(result.error);
		const container = document.createElement("div");
		const wrapped = renderTable(
			layout(result.recipe),
			container,
			(text, el) => {
				const link = el.ownerDocument.createElement("a");
				link.textContent = text;
				el.appendChild(link);
			},
		);
		enableCookingMode(wrapped);

		const cell = wrapped.querySelector(
			".recipe-table__cell--operation",
		) as HTMLElement;
		const link = cell.querySelector("a") as HTMLElement;

		link.click();
		expect(cell.classList.contains("is-done")).toBe(false);

		// Clicking the cell itself still works.
		cell.click();
		expect(cell.classList.contains("is-done")).toBe(true);
	});
});

describe("error rendering", () => {
	test("replaces the table with a readable message", () => {
		const container = document.createElement("div");
		renderError('Section "sauce" is never used.', container);

		const box = container.querySelector(".recipe-table-error");
		expect(box?.textContent).toBe('Section "sauce" is never used.');
		expect(container.querySelector("table")).toBeNull();
	});
});
