// Builds test/corpus/cases.json, the inputs shared by the Ruby oracle and the
// JavaScript tests.
import { writeFileSync } from "node:fs";
import { cssCases } from "./css.mjs";
import { htmlCases } from "./html.mjs";

const cases = { css: cssCases(), html: htmlCases() };
writeFileSync(new URL("./cases.json", import.meta.url), JSON.stringify(cases, null, 1) + "\n");
console.log(`${cases.css.length} CSS and ${cases.html.length} HTML cases.`);
