// The `‸` in each snippet of code marks the cursor.

import { expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { vlang } from "../dist/index.js";

// Whether any option's label holds `word` as a whole word.
async function offers(language: Extension, code: string, word: string) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  const created = EditorState.create({ doc, extensions: [language] });
  // A busy machine can stop the first parse early, so finish it.
  ensureSyntaxTree(created, doc.length, 5000);
  const state = created.update({}).state;
  for (const source of state.languageDataAt<CompletionSource>("autocomplete", pos)) {
    const result = (await source(new CompletionContext(state, pos, false))) as CompletionResult | null;
    if (result && result.options.some((option) => option.label.split(/\s+/).includes(word))) return true;
  }
  return false;
}

test("a word being typed is not offered as a name it declares", async () => {
  expect(await offers(vlang(), "module main\n\nimport tot‸\n\nfn add() {}", "tot")).toBe(false);
});

test("a word being typed in unclosed code is not offered as a name it declares", async () => {
  expect(await offers(vlang(), "module main\n\nimport tot‸", "tot")).toBe(false);
});

test("a name declared elsewhere in the file is offered", async () => {
  expect(await offers(vlang(), "fn total() int {\n\treturn 1\n}\n\nfn add() {\n\ttota‸\n}", "total")).toBe(true);
  expect(await offers(vlang(), "fn total() int {\n\treturn 1\n}\n\nfn add() {\n\ttotal‸\n}", "total")).toBe(true);
});
