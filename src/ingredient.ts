/**
 * Work out what to search for when someone clicks an ingredient.
 *
 * This is deliberately approximate. Getting it slightly wrong costs a broader
 * search, which the user then edits — unlike the table geometry, where a wrong
 * guess would be silently wrong. The query is pre-filled, not executed blind.
 */

/** Units common enough to sit between a number and the ingredient itself. */
const UNIT =
	"g|kg|mg|ml|cl|dl|l|oz|lb|tsp|tbsp|tsps|tbsps|cup|cups|tasse|tasses|pinc[ée]e|pinch|shot|gousse|gousses|branche|branches|tranche|tranches|feuille|feuilles|sachet|sachets|bo[îi]te|bo[îi]tes|brin|brins|large|gros|grosse|petit|petite";

/** French spoon measures, which arrive as several tokens. */
const SPOON =
	"c\\.?\\s*[àa]\\s*(?:soupe|caf[ée])|cuill[èe]re?s?\\s*[àa]\\s*(?:soupe|caf[ée])";

/**
 * A leading amount: digits, decimals, fractions or ranges, optionally followed
 * by a unit, optionally followed by the linking word before the ingredient.
 */
const QUANTITY = new RegExp(
	`^\\s*[\\d\\u00BC-\\u00BE\\u2150-\\u215E]+(?:[.,/-]\\s*[\\d\\u00BC-\\u00BE\\u2150-\\u215E]+)*\\s*` +
		// The word boundary matters: without it the `l` of litre matches inside
		// "large" and leaves "arge eggs" behind.
		`(?:(?:${SPOON})|(?:${UNIT})\\b\\.?)?\\s*` +
		`(?:de\\s+|d'|des\\s+|du\\s+|of\\s+)?`,
	"i",
);

export function searchTermFor(text: string): string {
	const withoutLinks = text.replace(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, "$1");
	// Parenthesised asides are conversions or notes, never the ingredient.
	const withoutAsides = withoutLinks.replace(/\([^)]*\)/g, " ");

	const stripped = withoutAsides
		.replace(QUANTITY, "")
		.replace(/\s+/g, " ")
		.trim();

	if (stripped !== "") return stripped;
	return withoutLinks.replace(/\s+/g, " ").trim();
}
