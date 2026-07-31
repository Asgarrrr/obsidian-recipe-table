import {
	type Editor,
	type MarkdownPostProcessorContext,
	MarkdownRenderChild,
	MarkdownRenderer,
	Notice,
	Plugin,
} from "obsidian";
import { enableCookingMode } from "./cooking";
import { layout } from "./layout";
import { parse } from "./parse";
import { type CellRenderer, renderError, renderTable } from "./render";
import { scaffoldRecipeBlock } from "./scaffold";
import { enableIngredientSearch } from "./search";

const RECIPE_BLOCK_LANGUAGE = "recipe";

/**
 * Obsidian renders markdown as a block, wrapping a one-line cell in a `<p>`
 * that would add paragraph spacing inside the table. Lift its children out.
 */
function unwrapParagraph(cell: HTMLElement): void {
	const only = cell.childNodes.length === 1 ? cell.firstElementChild : null;
	if (only?.tagName !== "P") return;
	only.replaceWith(...Array.from(only.childNodes));
}

export default class RecipeTablePlugin extends Plugin {
	async onload() {
		this.registerMarkdownCodeBlockProcessor(
			RECIPE_BLOCK_LANGUAGE,
			(source, el, ctx) => {
				const result = parse(source);
				if (!result.ok) {
					renderError(result.error, el);
					return;
				}

				const table = renderTable(
					layout(result.recipe),
					el,
					this.markdownCell(el, ctx),
				);
				enableCookingMode(table);
				enableIngredientSearch(table, (term) => this.searchVault(term));
			},
		);

		this.addCommand({
			id: "scaffold-recipe-block",
			name: "Scaffold a recipe block from the selection",
			editorCallback: (editor: Editor) => {
				const selection = editor.getSelection();
				if (selection.trim() === "") {
					new Notice("Select a recipe to convert first.");
					return;
				}
				editor.replaceSelection(scaffoldRecipeBlock(selection));
			},
		});
	}

	/**
	 * Open the vault search on an ingredient.
	 *
	 * `openGlobalSearch` is not part of the published API, so it is reached
	 * defensively: a user can disable the core Search plugin, and a future
	 * Obsidian could move this. The term is quoted to search as a phrase; the
	 * query lands in the search box editable, which is the point — the term is
	 * a guess at where the quantity ends, and loosening it is one keystroke.
	 */
	private searchVault(term: string): void {
		const search = (
			this.app as unknown as {
				internalPlugins?: {
					getPluginById(id: string): {
						instance?: { openGlobalSearch?: (query: string) => void };
					} | null;
				};
			}
		).internalPlugins?.getPluginById("global-search");

		const instance = search?.instance;
		if (typeof instance?.openGlobalSearch !== "function") {
			new Notice("Enable the Search core plugin to look up ingredients.");
			return;
		}

		instance.openGlobalSearch(`"${term}"`);
	}

	/**
	 * Renders cell text through Obsidian, so `[[Mascarpone]]` becomes a real
	 * link with a hover preview and resolves relative to the host note.
	 */
	private markdownCell(
		el: HTMLElement,
		ctx: MarkdownPostProcessorContext,
	): CellRenderer {
		const child = new MarkdownRenderChild(el);
		ctx.addChild(child);

		return (text, target) => {
			void MarkdownRenderer.render(
				this.app,
				text,
				target,
				ctx.sourcePath,
				child,
			).then(() => unwrapParagraph(target));
		};
	}
}
