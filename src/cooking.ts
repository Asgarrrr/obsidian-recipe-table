/**
 * Click an operation to grey it out while you cook.
 *
 * The tick lives on the element itself rather than in a side table: the state
 * is meant to last exactly as long as the rendered block, and Obsidian
 * discards both together when the note re-renders.
 */
function toggle(cell: HTMLElement): void {
	const done = cell.classList.toggle("is-done");
	cell.setAttr("aria-pressed", String(done));
}

export function enableCookingMode(root: HTMLElement): void {
	const cells = root.querySelectorAll<HTMLElement>("[data-tickable]");

	for (const cell of Array.from(cells)) {
		cell.setAttr("role", "button");
		cell.setAttr("tabindex", "0");
		cell.setAttr("aria-pressed", "false");

		cell.addEventListener("click", () => toggle(cell));
		cell.addEventListener("keydown", (event: KeyboardEvent) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			event.preventDefault();
			toggle(cell);
		});
	}
}
