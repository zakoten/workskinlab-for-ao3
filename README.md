# Workskin Lab

Test an AO3 work skin before you save it.

**[Open Workskin Lab](https://workskinlab-for-ao3.pages.dev)**

**Unofficial community tool. Not affiliated with, or endorsed by, the Archive of
Our Own or the Organization for Transformative Works.**

![Workskin Lab: a text-message work skin in the editor, with the verdict and the preview of the work page](docs/screenshot.png)

General CSS playgrounds accept anything. AO3 rejects a whole work skin for a
single line it does not like, and quietly changes other things. Workskin Lab
applies AO3's own rules, so you find out first.

The page is laid out like AO3's own skin form, using AO3's open source
stylesheets, so it feels familiar. It has no AO3 logo or site header.

## What it does

- Checks your CSS with the rules AO3 uses on save, with the same error messages,
  the line they come from and a suggested fix.
- Shows what your HTML becomes after AO3's cleaner, field by field.
- Previews the work page with AO3's stylesheets, at desktop, tablet, phone or any
  width, with "Hide Creator's Style" and the Reversi site skin.
- Explains the limits in a built-in guide.

Everything runs in your browser. There is no server, no tracking and no
analytics, and your text never leaves your device. Images and embeds in your work
are fetched from their own sites only if you tick "Load remote files". Your draft
is kept in the browser; use Export to keep a copy. See
[Privacy and terms](https://workskinlab-for-ao3.pages.dev/privacy).

## Using it

1. Paste your skin in the **CSS** tab and your chapter in the **Chapter text** tab.
2. Fix what the verdict lists. One error is enough for AO3 to refuse the skin.
3. Check the preview at phone width.
4. On AO3: Skins → My Work Skins → Create Work Skin, paste the CSS, then select
   the skin in your work's "Associations".

## How the rules stay in sync

The rules, limits, messages and stylesheets are extracted from the public source
of AO3, [otwarchive](https://github.com/otwcode/otwarchive), by
`scripts/extract-ao3-data.mjs`. The code that applies them is a JavaScript port
of the Ruby original. The commit in use is recorded in
[`src/data/ao3-data.json`](src/data/ao3-data.json) and shown in the page footer.

The live site may be newer than the public code or configured differently.

## Running it locally

Needs Node 24 or later.

```
npm install
npm run dev
```

`npm run build` writes the static site to `dist/`.

## Tests

```
npm test
```

- The port is compared with the output of the real Ruby code on thousands of
  inputs. Without Ruby, the comparison uses the saved results in
  `test/snapshots/`.
- GitHub Actions runs the real Ruby code again on every push, for both CSS and
  HTML.
- Other tests cover the cases from otwarchive's own HTML specs, every rule stated
  in the guide, and speed on values that would freeze a naive validator.

To run the Ruby side yourself, with Ruby 3.4 and a checkout of otwarchive:

```
cd test/ruby-oracle
bundle install
bundle exec ruby oracle.rb path/to/otwarchive
```

Without a Ruby installation, the CSS half also runs under ruby.wasm:

```
npm run oracle -- path/to/otwarchive path/to/css_parser/lib
```

## Updating to a newer otwarchive commit

1. Check out the new commit of otwarchive.
2. `npm run extract -- path/to/otwarchive`
3. Update the gem versions in `test/ruby-oracle/Gemfile` if they changed.
4. `npm test`. If `ported-sources` fails, a hand-ported Ruby file changed: read
   the difference, update `src/lib/`, then copy the new hashes into
   `test/ported-sources.json`.
5. Run the Ruby oracle, or push and let GitHub Actions do it.

## Limits of this tool

Where it can behave differently from AO3:

- A very complex CSS value can pass here and still be rejected by AO3, which
  allows one second to check each value. This tool does not apply that limit.
- The preview shows the work only, without AO3's header, comments or buttons.
  Fonts depend on your device.
- Embedded players appear but do not play, because the preview runs no scripts.

Found another one? Please open a "Validator mismatch with AO3" issue with your
CSS and AO3's exact message.

## License and credits

Free software under the [GNU GPL](LICENSE), version 2 or (at your option) any
later version.

The validator, the HTML cleaner, the allowed lists, the error messages, the
Basic Formatting skin, the site stylesheets and the work page structure are
derived from [otwarchive](https://github.com/otwcode/otwarchive), copyright the
Organization for Transformative Works and contributors, licensed under GPL-2.0.
The exact commit is
[212662125a](https://github.com/otwcode/otwarchive/commit/212662125ae5d7e67b2c3e32f8c592848b54c740).

CSS parsing follows [css_parser](https://github.com/premailer/css_parser) and
HTML cleaning follows [Sanitize](https://github.com/rgrove/sanitize), both MIT
licensed. The editor is [CodeMirror](https://codemirror.net/) and the HTML parser
is [parse5](https://github.com/inikulin/parse5). The licence texts of all bundled
code are published with the site as `THIRD-PARTY-NOTICES.txt`, generated by
`scripts/third-party-notices.mjs`.
