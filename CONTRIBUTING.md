# Contributing

Thank you for helping. Mismatches between this tool and AO3 matter most: please
report them with the "Validator mismatch with AO3" issue template.

## Ground rules

- The rules come from [otwarchive](https://github.com/otwcode/otwarchive), not
  from memory or from what seems sensible. If AO3 does something odd, this tool
  does the same odd thing and explains it.
- Everything the user sees is in English.
- The app stays static: no server, no tracking, no requests to other sites.
- Do not imitate AO3's header, logo or branding.

## Working on it

```
npm install
npm run dev
npm test
```

- `src/lib/` is the port of AO3's behaviour. A change there needs a case in
  `test/corpus/` so the Ruby code and the JavaScript are compared on it. Run
  `node test/corpus/build.mjs` after editing the corpus.
- `src/app/` is the interface.
- `src/data/` and `src/vendor-css/` are generated. Do not edit them by hand.

Every rule stated in the guide, and every fix the tool suggests, needs a check
in `test/guide.test.mjs`.

Keep commits small, with a message that says what changed and why.
