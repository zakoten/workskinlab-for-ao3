// Reads a checkout of otwcode/otwarchive and regenerates everything the app
// takes from it: src/data/ao3-data.json and the stylesheets in src/vendor-css/.
//
// Usage: node scripts/extract-ao3-data.mjs [path/to/otwarchive]
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(process.argv[2] ?? join(root, "vendor", "otwarchive"));
const read = (path) => readFileSync(join(repo, path), "utf8").replace(/\r\n/g, "\n");
const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();

function must(text, regex, what) {
  const found = text.match(regex);
  if (!found) throw new Error(`Could not find ${what}: otwarchive changed, update this script.`);
  return found[1];
}
const words = (text) => text.trim().split(/\s+/);
const quoted = (text) => [...text.matchAll(/"([^"]*)"/g)].map((m) => m[1]);

const commit = git("rev-parse", "HEAD");
const date = git("log", "-1", "--format=%cs");

const config = YAML.parse(read("config/config.yml"), { merge: true });
const locale = YAML.parse(read("config/locales/models/en.yml"));
const cleaner = read("lib/css_cleaner.rb");
const sanitizer = read("config/initializers/gem-plugin_config/sanitizer_config.rb");
const media = read("lib/otw_sanitize/media_sanitizer.rb");
const embed = read("lib/otw_sanitize/embed_sanitizer.rb");
const userClass = read("lib/otw_sanitize/user_class_sanitizer.rb");
const paragraphs = read("lib/paragraph_maker.rb");
const lock = read("Gemfile.lock");

// ---- HTML sanitizer allowlists ----
const archive = must(sanitizer, /ARCHIVE = freeze_config\(([\s\S]*?)\n {4}\)/, "ARCHIVE config");
const stringLists = (block) =>
  Object.fromEntries([...block.matchAll(/"(\w+)" => %w\[([^\]]*)\]/g)].map((m) => [m[1], words(m[2])]));

const attributesBlock = must(archive, /attributes: \{([\s\S]*?)\n {6}\},/, "attributes");
const protocolsBlock = must(archive, /protocols: \{([\s\S]*?)\n {6}\},/, "protocols");
const protocols = {};
for (const m of protocolsBlock.matchAll(/"(\w+)" => \{ "(\w+)" => \[([^\]]*)\] \}/g)) {
  protocols[m[1]] = { [m[2]]: [...quoted(m[3]), ...(m[3].includes(":relative") ? [":relative"] : [])] };
}
const addAttributes = {};
for (const m of must(archive, /add_attributes: \{([\s\S]*?)\n {6}\},/, "add_attributes").matchAll(
  /"(\w+)" => \{ "(\w+)" => "(\w+)" \}/g,
)) {
  addAttributes[m[1]] = { [m[2]]: m[3] };
}

const html = {
  elements: words(must(archive, /elements: %w\[([^\]]*)\]/, "elements")),
  attributes: { all: words(must(attributesBlock, /all: %w\[([^\]]*)\]/, "attributes all")), ...stringLists(attributesBlock) },
  protocols,
  addAttributes,
  removeContents: words(must(archive, /remove_contents: %w\[([^\]]*)\]/, "remove_contents")),
};

// ---- audio/video ----
const list = (text, name) => words(must(text, new RegExp(`${name} = %[wi]\\[([^\\]]*)\\]`), name));
const mediaProtocols = {};
for (const m of must(media, /protocols: \{([\s\S]*?)\n {6}\}\n {4}\}/, "media protocols").matchAll(
  /"(\w+)" => \{([^}]*)\}/g,
)) {
  mediaProtocols[m[1]] = Object.fromEntries(
    [...m[2].matchAll(/"(\w+)" => %w\[([^\]]*)\]/g)].map((a) => [a[1], words(a[2])]),
  );
}
const mediaAdd = {};
for (const m of must(media, /add_attributes: \{([\s\S]*?)\n {6}\},/, "media add_attributes").matchAll(
  /"(\w+)" => \{([^}]*)\}/g,
)) {
  mediaAdd[m[1]] = Object.fromEntries([...m[2].matchAll(/"(\w+)" => "(\w+)"/g)].map((a) => [a[1], a[2]]));
}
html.media = {
  attributes: {
    audio: list(media, "AUDIO_ATTRIBUTES"),
    video: list(media, "VIDEO_ATTRIBUTES"),
    source: list(media, "SOURCE_ATTRIBUTES"),
    track: list(media, "TRACK_ATTRIBUTES"),
  },
  addAttributes: mediaAdd,
  protocols: mediaProtocols,
  bannedSources: config.BANNED_MULTIMEDIA_SRCS,
};

// ---- embeds ----
const embedBlock = must(embed, /ALLOWLIST_REGEXES = \{([\s\S]*?)\}\.freeze/, "embed allowlist");
html.embeds = {
  sources: [...embedBlock.matchAll(/"?(\w+)"?: %r\{(.*)\},?$/gm)].map((m) => ({ name: m[1], pattern: m[2] })),
  allowsFlashvars: list(embed, "ALLOWS_FLASHVARS"),
  supportsHttps: list(embed, "SUPPORTS_HTTPS"),
};

html.classNamePattern = must(userClass, /str =~ \/(.*)\/\n/, "class name pattern");
html.fields = {
  allowingHtml: config.FIELDS_ALLOWING_HTML,
  allowingMediaEmbeds: config.FIELDS_ALLOWING_MEDIA_EMBEDS,
  allowingCss: config.FIELDS_ALLOWING_CSS,
};

// ---- paragraph maker ----
const wordList = (name) => words(must(paragraphs, new RegExp(`${name} = \\(?%w\\[([^\\]]*)\\]`), name));
const inlineInvalid = wordList("INLINE_INVALID_TAGS");
const blockInvalid = wordList("BLOCK_INVALID_TAGS");
const paragraphMaker = {
  skip: [...wordList("TAG_NAMES_TO_SKIP"), ...inlineInvalid, ...html.removeContents],
  wrap: [...wordList("TAG_NAMES_TO_WRAP"), ...inlineInvalid],
  unwrap: wordList("TAG_NAMES_TO_UNWRAP"),
  stripWhitespace: [...wordList("TAG_NAMES_STRIP_WHITESPACE"), ...blockInvalid, ...html.removeContents],
};

// ---- CSS ----
const css = {
  properties: config.SUPPORTED_CSS_PROPERTIES,
  shorthandProperties: config.SUPPORTED_CSS_SHORTHAND_PROPERTIES,
  keywords: config.SUPPORTED_CSS_KEYWORDS,
  externalUrlExtensions: config.SUPPORTED_EXTERNAL_URLS,
  topLevelDomains: words(must(cleaner, /TOP_LEVEL_DOMAINS = %w\(([^)]*)\)/, "TLD list")),
  urlProperties: words(must(cleaner, /%w\[([^\]]*)\]\.exclude\?\(property\)/, "url() properties")),
};

// Hand-ported logic. If one of these files changes, a test fails until the
// port has been reviewed (see test/ported-sources.test.mjs).
const ported = [
  "lib/css_cleaner.rb",
  "app/models/work_skin.rb",
  "lib/html_cleaner.rb",
  "lib/paragraph_maker.rb",
  "lib/word_counter.rb",
  "config/initializers/gem-plugin_config/sanitizer_config.rb",
  "lib/otw_sanitize/user_class_sanitizer.rb",
  "lib/otw_sanitize/media_sanitizer.rb",
  "lib/otw_sanitize/embed_sanitizer.rb",
];

const data = {
  source: { repository: "https://github.com/otwcode/otwarchive", commit, date },
  gems: Object.fromEntries(
    ["css_parser", "sanitize", "nokogiri", "addressable"].map((gem) => [
      gem,
      must(lock, new RegExp(`^ {4}${gem} \\(([0-9.]+)`, "m"), `${gem} version`),
    ]),
  ),
  appUrl: "https://archiveofourown.org",
  limits: { content: config.CONTENT_MAX, summary: config.SUMMARY_MAX, notes: config.NOTES_MAX, title: config.TITLE_MAX },
  characterCountScripts: config.CHARACTER_COUNT_SCRIPTS,
  messages: Object.fromEntries(
    Object.entries(locale.en.activerecord.errors.models.skin).filter(([, value]) => typeof value === "string"),
  ),
  css,
  html,
  paragraphMaker,
  portedSources: Object.fromEntries(
    ported.map((path) => [path, createHash("sha256").update(read(path)).digest("hex")]),
  ),
};

mkdirSync(join(root, "src", "data"), { recursive: true });
writeFileSync(join(root, "src", "data", "ao3-data.json"), JSON.stringify(data, null, 2) + "\n");

// ---- stylesheets ----
const header = (what) =>
  `/* ${what}\n * From otwcode/otwarchive @ ${commit} (${date}), GPL-2.0-or-later.\n` +
  ` * Generated by scripts/extract-ao3-data.mjs: do not edit by hand.\n` +
  ` * References to AO3's images (logo, textures) are removed on purpose. */\n`;
// The app must not imitate AO3's branding or make external requests, so every
// image reference in the site stylesheets becomes "none".
const withoutImages = (text) => text.replace(/url\(\s*["']?\/images\/[^)]*\)/g, "none");

const siteDir = "public/stylesheets/site/2.0";
const site = readdirSync(join(repo, siteDir))
  // 27+ are aural, print and Internet Explorer sheets.
  .filter((name) => /^(0\d|1\d|2[0-6])-.*\.css$/.test(name))
  .sort()
  .map((name) => {
    const text = withoutImages(read(`${siteDir}/${name}`));
    const query = text.match(/\/\*\s*MEDIA:\s*(.*?)\s*ENDMEDIA\s*\*\//)?.[1];
    return query && query !== "all"
      ? `/* ${name} */\n@media ${query} {\n${text}\n}\n`
      : `/* ${name} */\n${text}\n`;
  });

const cssDir = join(root, "src", "vendor-css");
mkdirSync(cssDir, { recursive: true });
writeFileSync(join(cssDir, "site.css"), header("AO3 default site skin") + site.join("\n"));
writeFileSync(
  join(cssDir, "reversi.css"),
  header("AO3 Reversi site skin") +
    `@media screen {\n${withoutImages(read("public/stylesheets/masters/reversi/reversi_site_screen_.css"))}\n}\n`,
);
writeFileSync(
  join(cssDir, "basic-formatting.css"),
  header("AO3 Basic Formatting work skin") + read("public/stylesheets/work_skins/basic_formatting.css"),
);

console.log(`Extracted rules from otwarchive ${commit.slice(0, 10)} (${date}).`);
console.log(`${css.properties.length} properties, ${css.shorthandProperties.length} shorthand words, ${html.elements.length} HTML elements.`);
