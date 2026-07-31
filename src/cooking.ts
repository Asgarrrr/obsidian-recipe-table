/**
 * Click an operation to grey it out while you cook.
 *
 * The tick lives on the element itself rather than in a side table: the state
 * is meant to last exactly as long as the rendered block, and Obsidian discards
 * both together when the note re-renders.
 */
function toggle(cell: HTMLElement): void {
	const done = cell.classList.toggle("is-done");
	cell.setAttribute("aria-pressed", String(done));
}

export function enableCookingMode(root: HTMLElement): void {
	const cells = root.querySelectorAll<HTMLElement>("[data-tickable]");

	for (const cell of Array.from(cells)) {
		cell.setAttribute("role", "button");
		cell.setAttribute("tabindex", "0");
		cell.setAttribute("aria-pressed", "false");

		cell.addEventListener("click", (event: MouseEvent) => {
			// An operation may contain a wikilink. Following it should navigate,
			// not tick the step off on the way out.
			const target = event.target as HTMLElement | null;
			if (target?.closest("a")) return;
			toggle(cell);
		});
		cell.addEventListener("keydown", (event: KeyboardEvent) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			// Space would otherwise scroll the note out from under the cook.
			event.preventDefault();
			toggle(cell);
		});
	}
}
