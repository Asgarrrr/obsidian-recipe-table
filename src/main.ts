import { Plugin } from "obsidian";
import { enableCookingMode } from "./cooking";
import { layout } from "./layout";
import { parse } from "./parse";
import { renderError, renderTable } from "./render";

const RECIPE_BLOCK_LANGUAGE = "recipe";

export default class RecipeTablePlugin extends Plugin {
	async onload() {
		this.registerMarkdownCodeBlockProcessor(
			RECIPE_BLOCK_LANGUAGE,
			(source, el) => {
				const result = parse(source);
				if (!result.ok) {
					renderError(result.error, el);
					return;
				}
				enableCookingMode(renderTable(layout(result.recipe), el));
			},
		);
	}
}
