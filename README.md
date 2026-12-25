# tree-sitter-proverif

[![CI](https://github.com/grammar-grove/tree-sitter-proverif/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-proverif/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for ProVerif, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Derived from [maribu/tree-sitter-proverif](https://codeberg.org/maribu/tree-sitter-proverif), with a fresh history:
neither upstream's commits nor its tests are carried over, because its test corpus holds text from ProVerif's
GPL-licensed examples. The tests here are our own; do not copy ProVerif's examples or manual listings into them.
The [polyrepo](https://github.com/grammar-grove/polyrepo) records the upstream commit the grammar comes from.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## Scope

The typed pi calculus front end of ProVerif (`.pv` and `.pvl`), including the CryptoVerif declarations ProVerif
accepts and ignores. ProVerif reads `(*x` as the start of a comment, so a wildcard after a parenthesis is written
`( *x)`; the grammar does the same.

## Known limitations

- `.m4.pv` templates need the `m4` preprocessor: the macros can expand to any fragment of the language.
- The untyped `.pi` and Horn clause `.horn` front ends are different languages and are not parsed.
- CryptoVerif implementation annotations inside processes (`Name[...]{ ... }`) and on declarations are not parsed.
  They only matter to CryptoVerif's code generator.

## License

[MIT](LICENSE). The upstream grammar is published under 0BSD.
