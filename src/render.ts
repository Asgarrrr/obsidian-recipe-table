import type { Cell, Grid } from "./types";

/** Operations and preparation steps are actions, so they can be ticked off. */
function isTickable(cell: Cell): boolean {
	return cell.kind !== "ingredient";
}

function appendRow(body: HTMLElement, cells: Cell[]): void {
	const row = body.createEl("tr");
	for (const cell of cells) {
		const td = row.createEl("td", {
			text: cell.text,
			cls: `recipe-table__cell recipe-table__cell--${cell.kind}`,
		});
		if (cell.colspan > 1) td.setAttr("colspan", String(cell.colspan));
		if (cell.rowspan > 1) td.setAttr("rowspan", String(cell.rowspan));
		if (isTickable(cell)) td.setAttr("data-tickable", "");
	}
}

export function renderTable(grid: Grid, container: HTMLElement): HTMLElement {
	const wrapper = container.createDiv({ cls: "recipe-table" });
	// The table carries its own class so every rule below can be written with
	// two classes, which is what it takes to outrank the theme's
	// `.markdown-rendered td` defaults for borders and alignment.
	const body = wrapper
		.createEl("table", { cls: "recipe-table__grid" })
		.createEl("tbody");

	for (const cell of grid.prep) appendRow(body, [cell]);
	for (const cells of grid.rows) appendRow(body, cells);

	return wrapper;
}

export function renderError(message: string, container: HTMLElement): void {
	container.createDiv({ cls: "recipe-table-error", text: message });
}
