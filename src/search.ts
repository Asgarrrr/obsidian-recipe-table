/**
 * Clicking an ingredient searches the vault for it.
 *
 * This is the counterpart to ticking off an operation, and the two never
 * collide: operations are actions, ingredients are things you might want to
 * look up. It needs no setup — unlike a wikilink, which is only worth anything
 * to someone who already keeps a note per ingredient.
 */
export type SearchHandler = (term: string) => void;

export function enableIngredientSearch(
	root: HTMLElement,
	onSearch: SearchHandler,
): void {
	const cells = root.querySelectorAll<HTMLElement>("[data-search-term]");

	for (const cell of Array.from(cells)) {
		const term = cell.getAttribute("data-search-term") ?? "";
		if (term === "") continue;

		cell.setAttribute("role", "button");
		cell.setAttribute("tabindex", "0");

		const run = (event: Event) => {
			// A wikilink inside the cell should navigate, not search.
			const target = event.target as HTMLElement | null;
			if (target?.closest("a")) return;
			onSearch(term);
		};

		cell.addEventListener("click", run);
		cell.addEventListener("keydown", (event: KeyboardEvent) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			event.preventDefault();
			run(event);
		});
	}
}
