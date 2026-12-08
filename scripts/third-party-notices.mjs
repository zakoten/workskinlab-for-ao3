// Writes public/THIRD-PARTY-NOTICES.txt: the licence texts that must travel with
// the built site. Run by "npm run build" and "npm run dev".
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8").replaceAll("\r\n", "\n").trim();

const section = (title, body) => `${"=".repeat(72)}\n${title}\n${"=".repeat(72)}\n\n${body}\n`;

function licenceOf(dir) {
  const name = readdirSync(new URL(dir, root)).find((file) => /^(licen[cs]e|copying)/i.test(file));
  if (!name) throw new Error(`No licence file in ${dir}`);
  return read(`${dir}/${name}`);
}

const lock = JSON.parse(read("package-lock.json"));
const bundled = Object.entries(lock.packages)
  .filter(([path, info]) => path && !info.dev && existsSync(new URL(path, root)))
  .map(([path, info]) => section(`${path.split("node_modules/").pop()} ${info.version} (${info.license})`, licenceOf(path)));

const ported = ["css_parser", "sanitize"].map((name) =>
  section(`${name} (MIT), followed by the JavaScript port in src/lib/`, read(`licenses/${name}.txt`)));

const text = [
  `Workskin Lab is free software under the GNU General Public License, version 2
or (at your option) any later version. Its rules, messages and stylesheets are
derived from otwarchive (https://github.com/otwcode/otwarchive), copyright the
Organization for Transformative Works and contributors, GPL-2.0.

The licences of the other code it includes follow, then the GPL.
`,
  ...bundled,
  ...ported,
  section("GNU General Public License, version 2", read("LICENSE")),
].join("\n");

mkdirSync(new URL("public/", root), { recursive: true });
writeFileSync(new URL("public/THIRD-PARTY-NOTICES.txt", root), text);
console.log(`Third-party notices: ${bundled.length} packages, ${ported.length} ported libraries.`);
