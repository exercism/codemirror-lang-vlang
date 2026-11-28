import { parser } from "./syntax.grammar";
import {
  LRLanguage,
  LanguageSupport,
  delimitedIndent,
  foldInside,
  foldNodeProp,
  indentNodeProp,
  TreeIndentContext,
} from "@codemirror/language";
import { styleTags, tags as t } from "@lezer/highlight";
import {
  keywordCompletionSource,
  localCompletionSource,
  memberCompletionSource,
  snippets,
} from "./complete";

// `pub mut:` and the other field sections line up with `struct`, as vfmt
// writes them.
function structBodyIndent(context: TreeIndentContext) {
  const after = context.textAfter;
  if (/^\s*\}/.test(after) || /^\s*(pub\s+mut|pub|mut|__global)\s*:/.test(after)) return context.baseIndent;
  return context.baseIndent + context.unit;
}

export const vlangLanguage = LRLanguage.define({
  name: "vlang",
  parser: parser.configure({
    props: [
      indentNodeProp.add({
        "Block MatchBody EnumBody StructInitBody MapLiteral": delimitedIndent({ closing: "}", align: false }),
        "StructBody InterfaceBody": structBodyIndent,
        "ArrayLiteral TypeArgs": delimitedIndent({ closing: "]", align: false }),
        "Arguments Parameters ConstDecl GlobalDecl": delimitedIndent({ closing: ")", align: false }),
        BlockComment: () => null,
        String: () => null,
      }),
      foldNodeProp.add({
        "Block MatchBody StructBody EnumBody InterfaceBody StructInitBody": foldInside,
        "ArrayLiteral MapLiteral Arguments": foldInside,
        BlockComment(tree) {
          return { from: tree.from + 2, to: tree.to - 2 };
        },
      }),
      styleTags({
        "fn struct union enum interface type const __global": t.definitionKeyword,
        "module import": t.moduleKeyword,
        "pub mut shared static implements": t.modifier,
        "if else for match return break continue goto defer go spawn or assert unsafe lock rlock":
          t.controlKeyword,
        '"$if" "$else" "$for"': t.controlKeyword,
        "in is as NotIn NotIs": t.operatorKeyword,
        "map chan thread": t.keyword,
        Number: t.number,
        "String RawString": t.string,
        Rune: t.character,
        Escape: t.escape,
        Interpolation: t.special(t.brace),
        ShortInterpolation: t.special(t.variableName),
        FormatSpec: t.special(t.string),
        Boolean: t.bool,
        "None Nil": t.null,
        LineComment: t.lineComment,
        BlockComment: t.blockComment,
        "Attribute Directive AttributeName": t.meta,
        VariableName: t.variableName,
        "CallExpr/VariableName": t.function(t.variableName),
        DefName: t.definition(t.variableName),
        "FunctionDecl/DefName": t.function(t.definition(t.variableName)),
        "ConstSpec/DefName": t.definition(t.constant(t.variableName)),
        "EnumMember/DefName": t.definition(t.propertyName),
        MethodName: t.function(t.definition(t.propertyName)),
        OperatorName: t.function(t.definition(t.operator)),
        TypeDefName: t.definition(t.typeName),
        TypeName: t.typeName,
        PrimitiveType: t.standard(t.typeName),
        ModuleName: t.namespace,
        FieldName: t.propertyName,
        "FieldDecl/FieldName": t.definition(t.propertyName),
        "CallExpr/SelectorExpr/FieldName": t.function(t.propertyName),
        EnumValue: t.constant(t.propertyName),
        AtName: t.special(t.variableName),
        ComptimeName: t.macroName,
        LabelName: t.labelName,
        ArithOp: t.arithmeticOperator,
        LogicOp: t.logicOperator,
        BitOp: t.bitwiseOperator,
        CompareOp: t.compareOperator,
        RefOp: t.derefOperator,
        "AssignOp IncDecOp": t.updateOperator,
        '"=" ":="': t.definitionOperator,
        '"<-"': t.operator,
        '".." "..."': t.punctuation,
        '"?" "!"': t.operator,
        '"." ","': t.separator,
        '"(" ")"': t.paren,
        '"[" "]" "#[" "@["': t.squareBracket,
        '"{" "}"': t.brace,
      }),
    ],
  }),
  languageData: {
    closeBrackets: { brackets: ["(", "[", "{", "'", '"', "`"] },
    commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
    indentOnInput: /^\s*(\}|\]|\)|else\b|(pub\s+mut|pub|mut)\s*:)$/,
  },
});

export function vlang() {
  return new LanguageSupport(vlangLanguage, [
    vlangLanguage.data.of({ autocomplete: keywordCompletionSource }),
    vlangLanguage.data.of({ autocomplete: localCompletionSource }),
    vlangLanguage.data.of({ autocomplete: memberCompletionSource }),
  ]);
}

export { keywordCompletionSource, localCompletionSource, memberCompletionSource, snippets };
