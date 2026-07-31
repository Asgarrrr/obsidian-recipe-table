import { searchTermFor } from "./ingredient";
import type { Cell, Grid } from "./types";

/**
 * Built with plain DOM calls rather than Obsidian's `createEl` helpers, and
 * against `ownerDocument` rather than the global `document`, so the renderer
 * works in a popout window and can be tested without loading Obsidian.
 */

/**
 * How a cell's text is put on the page. The default writes plain text; the
 * plugin injects one backed by Obsidian's markdown renderer, which is what
 * turns `[[Mascarpone]]` into a working link with a hover preview. Keeping it
 * a parameter is what allows this module to stay free of Obsidian imports.
 */
export type CellRenderer = (text: string, target: HTMLElement) => void;

const renderPlainText: CellRenderer = (text, target) => {
	target.textContent = text;
};

/** Operations and preparation steps are actions, so they can be ticked off. */
function isTickable(cell: Cell): boolean {
	return cell.kind !== "ingredient";
}

function appendRow(
	body: HTMLElement,
	cells: Cell[],
	renderCell: CellRenderer,
): void {
	const doc = body.ownerDocument;
	const row = doc.createElement("tr");

	for (const cell of cells) {
		const td = doc.createElement("td");
		td.className = `recipe-table__cell recipe-table__cell--${cell.kind}`;
		renderCell(cell.text, td);

		// A span of 1 is the default, so writing it out would only add noise.
		if (cell.colspan > 1) td.setAttribute("colspan", String(cell.colspan));
		if (cell.rowspan > 1) td.setAttribute("rowspan", String(cell.rowspan));

		if (isTickable(cell)) {
			td.setAttribute("data-tickable", "");
		} else {
			const term = searchTermFor(cell.text);
			if (term !== "") {
				td.setAttribute("data-search-term", term);
				td.setAttribute("title", `Search the vault for “${term}”`);
			}
		}

		row.appendChild(td);
	}

	body.appendChild(row);
}

export function renderTable(
	grid: Grid,
	container: HTMLElement,
	renderCell: CellRenderer = renderPlainText,
): HTMLElement {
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

	for (const cell of grid.prep) appendRow(body, [cell], renderCell);
	for (const cells of grid.rows) appendRow(body, cells, renderCell);

	return wrapper;
}

export function renderError(message: string, container: HTMLElement): void {
	const box = container.ownerDocument.createElement("div");
	box.className = "recipe-table-error";
	box.textContent = message;
	container.appendChild(box);
}
