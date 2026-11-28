// The grammar tests check the tree. These check what the tree is for: that the
// highlighter tags the right nodes, that new lines are indented inside the
// block they are in, and that blocks fold.

import { expect, test } from "bun:test";
import { highlightTree, tagHighlighter, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, foldable, getIndentation, indentUnit } from "@codemirror/language";
import { vlang, vlangLanguage } from "../dist/index.js";

const probe = tagHighlighter([
  { tag: t.definitionKeyword, class: "definition" },
  { tag: t.moduleKeyword, class: "module" },
  { tag: t.controlKeyword, class: "control" },
  { tag: t.operatorKeyword, class: "operatorKeyword" },
  { tag: t.modifier, class: "modifier" },
  { tag: t.number, class: "number" },
  { tag: t.string, class: "string" },
  { tag: t.special(t.brace), class: "interpolation" },
  { tag: t.character, class: "char" },
  { tag: t.lineComment, class: "comment" },
  { tag: t.namespace, class: "namespace" },
  { tag: t.function(t.definition(t.variableName)), class: "defFunction" },
  { tag: t.function(t.definition(t.propertyName)), class: "defMethod" },
  { tag: t.definition(t.variableName), class: "defVariable" },
  { tag: t.function(t.variableName), class: "call" },
  { tag: t.function(t.propertyName), class: "methodCall" },
  { tag: t.variableName, class: "variable" },
  { tag: t.definition(t.typeName), class: "defType" },
  { tag: t.standard(t.typeName), class: "builtinType" },
  { tag: t.typeName, class: "type" },
  { tag: t.definition(t.propertyName), class: "defField" },
  { tag: t.propertyName, class: "property" },
  { tag: t.meta, class: "meta" },
  { tag: t.arithmeticOperator, class: "arith" },
  { tag: t.compareOperator, class: "compare" },
  { tag: t.bool, class: "bool" },
]);

function classes(code: string) {
  const tree = vlangLanguage.parser.parse(code);
  const found: { [text: string]: string } = {};
  highlightTree(tree, probe, (from, to, cls) => {
    // The first time a piece of text appears is the one each test checks.
    const text = code.slice(from, to);
    if (!(text in found)) found[text] = cls;
  });
  return found;
}

function stateFor(doc: string) {
  const created = EditorState.create({ doc, extensions: [vlang(), indentUnit.of("    ")] });
  ensureSyntaxTree(created, doc.length, 5000);
  return created.update({}).state;
}

test("keywords, literals and comments are highlighted", () => {
  const found = classes(
    "module main\n\n// note\npub fn f(x int) string {\n\tif x in [1] && true {\n\t\treturn 'a${x}'\n\t}\n\treturn `b`.str() + '42'\n}\nconst n = 42",
  );
  expect(found["// note"]).toBe("comment");
  expect(found["module"]).toBe("module");
  expect(found["pub"]).toBe("modifier");
  expect(found["fn"]).toBe("definition");
  expect(found["if"]).toBe("control");
  expect(found["in"]).toBe("operatorKeyword");
  expect(found["return"]).toBe("control");
  expect(found["true"]).toBe("bool");
  expect(found["'a"]).toBe("string");
  expect(found["${"]).toBe("interpolation");
  expect(found["`b`"]).toBe("char");
  expect(found["42"]).toBe("number");
});

test("definitions, calls, types and fields are highlighted", () => {
  const found = classes(
    "import math\n\n@[heap]\nstruct Point {\n\tx int\n}\n\nfn (p Vec) norm() f64 {\n\tlimit := math.sqrt(f64(p.y))\n\treturn helper(limit) * 2.0\n}",
  );
  expect(found["math"]).toBe("namespace");
  expect(found["heap"]).toBe("meta");
  expect(found["Vec"]).toBe("type");
  expect(found["y"]).toBe("property");
  expect(found["int"]).toBe("builtinType");
  expect(found["norm"]).toBe("defMethod");
  expect(found["limit"]).toBe("defVariable");
  expect(found["p"]).toBe("defVariable");
  expect(found["sqrt"]).toBe("methodCall");
  expect(found["helper"]).toBe("call");
  expect(found["*"]).toBe("arith");
});

test("declared names are highlighted as definitions", () => {
  const found = classes("struct Point {\n\tx int\n}\n\nfn area(r f64) f64 {\n\tresult := r * r\n\treturn result\n}");
  expect(found["Point"]).toBe("defType");
  expect(found["x"]).toBe("defField");
  expect(found["area"]).toBe("defFunction");
  expect(found["r"]).toBe("defVariable");
  expect(found["result"]).toBe("defVariable");
});

test("a new line inside a block is indented", () => {
  const indentAt = (doc: string) => getIndentation(stateFor(doc), doc.length);
  expect(indentAt("fn main() {\n")).toBe(4);
  expect(indentAt("fn main() {\n    if x {\n")).toBe(8);
  expect(indentAt("fn main() {\n    x := match y {\n")).toBe(8);
  expect(indentAt("struct Point {\n")).toBe(4);
  expect(indentAt("fn main() {\n    xs := [\n")).toBe(8);
  expect(indentAt("fn main() {\n    x := 1\n")).toBe(4);
});

test("closing brackets and field sections line up with their opening line", () => {
  const indentBefore = (doc: string, text: string) => getIndentation(stateFor(doc), doc.lastIndexOf(text));
  expect(indentBefore("fn main() {\n    if x {\n        y()\n        }", "}")).toBe(4);
  expect(indentBefore("struct Point {\n    x int\n    mut:\n    y int\n}", "mut:")).toBe(0);
  expect(indentBefore("struct Point {\n    x int\n    pub mut:\n    y int\n}", "pub mut:")).toBe(0);
});

test("blocks, structs and literals fold", () => {
  const doc = "struct Point {\n\tx int\n}\n\nfn main() {\n\tp := Point{\n\t\tx: 1\n\t}\n\tmatch p.x {\n\t\t1 { println(1) }\n\t\telse {}\n\t}\n}\n";
  const state = stateFor(doc);
  const foldAt = (line: number) => {
    const l = state.doc.line(line);
    return foldable(state, l.from, l.to);
  };
  expect(foldAt(1)).not.toBeNull();
  expect(foldAt(5)).not.toBeNull();
  expect(foldAt(6)).not.toBeNull();
  expect(foldAt(9)).not.toBeNull();
});
