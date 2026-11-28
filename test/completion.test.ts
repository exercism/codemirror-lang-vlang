// These tests put the cursor at the `‸` in each snippet of code and ask every
// completion source the language provides what it would offer there.

import { expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { vlang } from "../dist/index.js";

async function labelsAt(code: string, explicit = false) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  // A new state parses for a short time and then stops, which on a busy machine
  // leaves the tree unfinished. This finishes the parse, and the empty
  // transaction hands the finished tree to the state.
  const created = EditorState.create({ doc, extensions: [vlang()] });
  ensureSyntaxTree(created, doc.length, 5000);
  const state = created.update({}).state;
  const context = new CompletionContext(state, pos, explicit);
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos);
  const labels: string[] = [];
  for (const source of sources) {
    const result = (await source(context)) as CompletionResult | null;
    if (result) for (const option of result.options) labels.push(option.label);
  }
  return labels;
}

async function offers(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).toContain(name);
}

async function withholds(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).not.toContain(name);
}

test("keywords and snippets are offered", async () => {
  await offers("f‸", "fn");
  await offers("fn main() {\n\tma‸\n}", "match");
  await offers("fn main() {\n\tfo‸\n}", "for");
  await offers("st‸", "struct");
  await offers("fn main() {\n\tx := f() o‸\n}", "or");
  await offers("pu‸", "pub fn");
});

test("built-in functions and types are offered", async () => {
  await offers("fn main() {\n\tprintl‸\n}", "println");
  await offers("fn main() {\n\tx := er‸\n}", "error");
  await offers("fn f(x st‸) {}", "string");
  await offers("fn f(x i6‸) {}", "i64");
});

test("module members are offered after the module name", async () => {
  await offers("fn main() {\n\tx := arrays.‸\n}", "sum", "max", "reduce");
  await offers("fn main() {\n\tx := strings.‸\n}", "new_builder", "repeat");
  await offers("fn main() {\n\tx := math.sq‸\n}", "sqrt", "sqrti");
  await offers("fn main() {\n\tx := math.‸\n}", "pi", "abs");
  await offers("fn main() {\n\tx := os.‸\n}", "read_file", "args", "File", "Signal");
  await offers("fn main() {\n\tx := strings.‸\n}", "Builder");
  await withholds("fn main() {\n\tx := math.‸\n}", "println", "fn", "read_file");
});

test("an import alias offers its module's members", async () => {
  await offers("import strings as s\n\nfn main() {\n\tx := s.‸\n}", "new_builder");
});

test("an enum's values and a type's static methods are offered after its name", async () => {
  const code = "enum Color {\n\tred\n\tgreen\n}\n\nfn Color.parse(s string) Color {\n\treturn .red\n}\n\nfn main() {\n\tc := Color.‸\n}";
  await offers(code, "red", "green", "parse");
});

test("declared functions, types, constants and imports are offered", async () => {
  const code =
    "import math { sqrt }\n\nconst limit = 10\n\nstruct Point {\n\tx int\n}\n\nfn helper() int {\n\treturn 1\n}\n\nfn main() {\n\tx := ‸\n}";
  const labels = await labelsAt(code, true);
  for (const name of ["sqrt", "limit", "Point", "helper", "math"]) expect(labels).toContain(name);
});

test("parameters and receivers are offered inside their own function only", async () => {
  await offers("fn area(width int, height int) int {\n\treturn wid‸\n}", "width", "height");
  await offers("fn (p Point) norm() int {\n\treturn p‸\n}", "p");
  await withholds("fn area(width int) int {\n\treturn width\n}\n\nfn other() int {\n\treturn wid‸\n}", "width");
});

test("local variables are offered in their block only", async () => {
  await offers("fn main() {\n\tcount := 1\n\tmut total := 0\n\tco‸\n}", "count", "total");
  await withholds("fn main() {\n\tif true {\n\t\tinner := 1\n\t}\n\tinn‸\n}", "inner");
  await offers("fn main() {\n\tif true {\n\t\tinner := 1\n\t\tinn‸\n\t}\n}", "inner");
});

test("loop variables, if guards and lambda parameters are offered inside only", async () => {
  await offers("fn main() {\n\tfor i, item in items {\n\t\tit‸\n\t}\n}", "item", "i");
  await withholds("fn main() {\n\tfor item in items {\n\t}\n\tit‸\n}", "item");
  expect(await labelsAt("fn main() {\n\tfor i := 0; i < 3; i++ {\n\t\t‸\n\t}\n}", true)).toContain("i");
  await offers("fn main() {\n\tif value := m['k'] {\n\t\tva‸\n\t}\n}", "value");
  await offers("fn main() {\n\tys := xs.map(|elem| ele‸)\n}", "elem");
  await withholds("fn main() {\n\tys := xs.map(|elem| elem)\n\tele‸\n}", "elem");
  await offers("fn main() {\n\tf := fn (arg int) int {\n\t\treturn ar‸\n\t}\n}", "arg");
});

test("nothing is offered inside strings and comments, but interpolations complete", async () => {
  await withholds("fn main() {\n\tlimit := 1\n\ts := 'li‸'\n}", "limit", "fn");
  await withholds("fn main() {\n\tlimit := 1\n\t// li‸\n}", "limit", "fn");
  await withholds("fn main() {\n\ts := 'math.‸'\n}", "sqrt");
  await offers("fn main() {\n\tlimit := 1\n\ts := '${li‸}'\n}", "limit");
});

test("nothing is offered for a name being declared", async () => {
  await withholds("fn main() {\n\tlimit := 1\n}\n\nfn li‸", "limit");
  await withholds("struct Point {\n\tx int\n}\n\nfn main() {\n\tp := Point{}\n\tp.‸\n}", "Point", "fn");
});
