# V language support for CodeMirror

![NPM Version](https://img.shields.io/npm/v/@exercism/codemirror-lang-vlang)

This package gives CodeMirror 6 a Lezer grammar for [V](https://vlang.io), with highlighting, indentation, folding and autocomplete.
Exercism's in-browser editor uses it for the V track.

⚠️ To ensure that the package can be integrated on the Exercism website, don't change the packages' versions:

```json
"@codemirror/language": "^6.10.1",
"@lezer/highlight": "^1.2.0",
"@lezer/lr": "^1.4.0"
```

## Install

- NPM: `npm install @exercism/codemirror-lang-vlang`
- Yarn: `yarn add @exercism/codemirror-lang-vlang`
- Bun: `bun add @exercism/codemirror-lang-vlang`

## Usage

```js
import { EditorView, basicSetup } from "codemirror";
import { vlang } from "@exercism/codemirror-lang-vlang";

new EditorView({
  doc: "fn main() {\n\tprintln('hello')\n}\n",
  extensions: [basicSetup, vlang()],
  parent: document.body,
});
```

`vlang()` returns the language with its three completion sources:

- Keywords, built-in functions and types, and snippets for common constructs (functions, methods, structs, enums, `if`, `for`, `match` and `or` blocks).
- Functions, constants and types after `arrays.`, `strings.`, `math.` and `os.`, including through an import alias such as `import strings as s`. After the name of an enum or type declared in the file, this source offers the enum's values and the type's static methods.
- Names declared in the file: functions, types, constants, imports, parameters, local variables, loop variables, `if` guards and lambda parameters. Each name is offered inside its scope.

Completion stays quiet inside strings and comments, and works again inside `${...}` interpolations.

## How the grammar works

V ends a statement at the end of a line. The external tokenizer in `src/tokens.ts` inserts a statement separator at a line end when the last token can end a statement, as `@lezer/go` does for Go. It leaves the statement open when the next line starts with `.name` (a method chain), `|`, `&&`, `||` or, after a `}`, `else`.

V needs struct, enum and interface names to start with a capital letter, and other names to start with a small one.
The grammar uses this to tell a struct literal such as `Point{x: 1}` from a block such as `if x {`.

## Prerequisites

- [Bun](https://bun.sh/)

## Resources

- [CodeMirror](https://codemirror.net/docs/)
- [Lezer](https://lezer.codemirror.net/docs/guide/)
  - [Writing a Grammar](https://lezer.codemirror.net/docs/guide/#writing-a-grammar)
  - [Examples](https://lezer.codemirror.net/examples/)
  - [Existing grammar files](https://github.com/search?q=org%3Alezer-parser+path%3A%2F.grammar%24%2F&type=code)

## Structure

The repo's source files are written in [TypeScript](https://www.typescriptlang.org/).

The repo is structured as follows:

```text
.
├── src
│   ├── index.ts (the language, with highlighting, indentation and folding)
│   ├── complete.ts (the completion sources and snippets)
│   ├── builtins.ts (keywords and built-ins for completion)
│   ├── vlib-members.ts (module members for completion, generated from vlib)
│   ├── tokens.ts (the external tokenizers)
│   ├── syntax.grammar (the Lezer grammar)
│   └── syntax.grammar.d.ts (the grammar typings)
├── test
│   ├── cases (grammar test cases)
│   ├── grammar.test.ts (runs the grammar test cases)
│   ├── editor.test.ts (highlighting, indentation and folding tests)
│   └── completion.test.ts (completion tests)
├── scripts
│   └── vlib-members.ts (generates src/vlib-members.ts)
├── index.html (dev server file)
├── rollup.config.js (bundling config)
├── tsconfig.json (typescript config)
└── vite.config.js (vite dev server config)
```

## Setup

Run `bun install` to install all dependencies.

## Developing

To help with development, run `bun run dev`.
This starts a [Vite](https://vite.dev/) dev server (usually at http://localhost:5173/) that renders the `index.html` file.
The `#editor` element gets populated with some sample V code, highlighted by the grammar in `src/syntax.grammar`.
Any changes to the grammar will auto-refresh the dev server's rendered contents.

## Building

Run `bun run prepare` to build the package into `dist`.
`bun install` also runs this script.

## Testing

Run `bun run test`. It builds the package and then runs the tests, because the tests use the built parser.
The `test/cases` directory holds the grammar test cases.

## Updating the module members

`scripts/vlib-members.ts` reads the `pub fn`, `pub const`, `pub struct`, `pub enum`, `pub interface` and `pub type` declarations of `arrays`, `strings`, `math` and `os` in V's source, and writes `src/vlib-members.ts`.
To pick up a newer V, clone V and run the script on the clone:

```shell
git clone --depth 1 https://github.com/vlang/v /tmp/v
bun scripts/vlib-members.ts /tmp/v
```

## Publishing

To publish a new version, set `version` in `package.json` and commit it.
Then push a git tag named `v` followed by that version, such as `v1.0.1` for version 1.0.1.
The publish workflow builds and tests the package, then publishes it to npm.
