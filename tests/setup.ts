import { GlobalRegistrator } from "@happy-dom/global-registrator";

// `render.ts` and `cooking.ts` are plain DOM modules with no Obsidian imports,
// so a DOM is all they need to run under `bun test`.
GlobalRegistrator.register();
