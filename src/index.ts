import { parser } from "./syntax.grammar";
import { LRLanguage, LanguageSupport } from "@codemirror/language";

export const vlangLanguage = LRLanguage.define({
  name: "vlang",
  parser,
  languageData: { commentTokens: { line: "//", block: { open: "/*", close: "*/" } } },
});

export function vlang() {
  return new LanguageSupport(vlangLanguage);
}
