import type { Cell, Grid } from "./types";

/**
 * Built with plain DOM calls rather than Obsidian's `createEl` helpers, and
 * against `ownerDocument` rather than the global `document`, so the renderer
 * works in a popout window and can be tested without loading Obsidian.
 */

/** Operations and preparation steps are actions, so they can be ticked off. */
function isTickable(cell: Cell): boolean {
	return cell.kind !== "ingredient";
}

function appendRow(body: HTMLElement, cells: Cell[]): void {
	const doc = body.ownerDocument;
	const row = doc.createElement("tr");

	for (const cell of cells) {
		const td = doc.createElement("td");
		td.className = `recipe-table__cell recipe-table__cell--${cell.kind}`;
		td.textContent = cell.text;

		// A span of 1 is the default, so writing it out would only add noise.
		if (cell.colspan > 1) td.setAttribute("colspan", String(cell.colspan));
		if (cell.rowspan > 1) td.setAttribute("rowspan", String(cell.rowspan));
		if (isTickable(cell)) td.setAttribute("data-tickable", "");

		row.appendChild(td);
	}

	body.appendChild(row);
}

export function renderTable(grid: Grid, container: HTMLElement): HTMLElement {
	const doc = container.ownerDocument;

	const wrapper = doc.createElement("div");
	wrapper.className = "recipe-table";

	const table = doc.createElement("table");
	// The table carries its own class so cell rules can reach the specificity
	// needed to outrank the theme's `.markdown-preview-view td` defaults.
	table.className = "recipe-table__grid";

	const body = doc.createElement("tbody");
	table.appendChild(body);
	wrapper.appendChild(table);
	container.appendChild(wrapper);

	for (const cell of grid.prep) appendRow(body, [cell]);
	for (const cells of grid.rows) appendRow(body, cells);

	return wrapper;
}

export function renderError(message: string, container: HTMLElement): void {
	const box = container.ownerDocument.createElement("div");
	box.className = "recipe-table-error";
	box.textContent = message;
	container.appendChild(box);
}
