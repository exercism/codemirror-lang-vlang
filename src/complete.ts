import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  snippetCompletion,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { Text } from "@codemirror/state";
import { IterMode, NodeWeakMap, SyntaxNode } from "@lezer/common";
import { builtinFunctions, builtinTypes, keywords } from "./builtins";
import { moduleMembers } from "./vlib-members";
import { completeWords } from "./complete-words";
import { onlyAtCursor } from "./typed-word";

export const snippets: readonly Completion[] = [
  snippetCompletion("fn ${name}(${params}) ${type} {\n\t${}\n}", {
    label: "fn",
    detail: "function",
    type: "keyword",
  }),
  snippetCompletion("fn (${receiver} ${Type}) ${name}(${params}) ${type} {\n\t${}\n}", {
    label: "fn",
    detail: "method",
    type: "keyword",
  }),
  snippetCompletion("pub fn ${name}(${params}) ${type} {\n\t${}\n}", {
    label: "pub fn",
    detail: "public function",
    type: "keyword",
  }),
  snippetCompletion("struct ${Name} {\n\t${field} ${type}\n}", {
    label: "struct",
    detail: "definition",
    type: "keyword",
  }),
  snippetCompletion("struct ${Name} {\nmut:\n\t${field} ${type}\n}", {
    label: "struct",
    detail: "with mutable fields",
    type: "keyword",
  }),
  snippetCompletion("enum ${Name} {\n\t${value}\n}", {
    label: "enum",
    detail: "definition",
    type: "keyword",
  }),
  snippetCompletion("interface ${Name} {\n\t${method}() ${type}\n}", {
    label: "interface",
    detail: "definition",
    type: "keyword",
  }),
  snippetCompletion("type ${Name} = ${First} | ${Second}", {
    label: "type",
    detail: "sum type",
    type: "keyword",
  }),
  snippetCompletion("const ${name} = ${value}", {
    label: "const",
    detail: "declaration",
    type: "keyword",
  }),
  snippetCompletion("if ${} {\n\t${}\n}", {
    label: "if",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("if ${} {\n\t${}\n} else {\n\t${}\n}", {
    label: "if",
    detail: "/ else block",
    type: "keyword",
  }),
  snippetCompletion("for ${item} in ${items} {\n\t${}\n}", {
    label: "for",
    detail: "in loop",
    type: "keyword",
  }),
  snippetCompletion("for ${i}, ${item} in ${items} {\n\t${}\n}", {
    label: "for",
    detail: "index and value loop",
    type: "keyword",
  }),
  snippetCompletion("for ${i} in 0 .. ${n} {\n\t${}\n}", {
    label: "for",
    detail: "range loop",
    type: "keyword",
  }),
  snippetCompletion("for ${i} := 0; ${i} < ${n}; ${i}++ {\n\t${}\n}", {
    label: "for",
    detail: "counter loop",
    type: "keyword",
  }),
  snippetCompletion("match ${value} {\n\t${pattern} { ${} }\n\telse { ${} }\n}", {
    label: "match",
    detail: "expression",
    type: "keyword",
  }),
  snippetCompletion("or { ${} }", {
    label: "or",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("import ${module}", {
    label: "import",
    detail: "declaration",
    type: "keyword",
  }),
  snippetCompletion("module ${main}", {
    label: "module",
    detail: "declaration",
    type: "keyword",
  }),
  snippetCompletion("$if ${windows} {\n\t${}\n}", {
    label: "$if",
    detail: "compile-time condition",
    type: "keyword",
  }),
];

// Completion stays quiet inside these nodes. The cursor is on a name being
// declared, inside text, or after a `.`, where the member source takes over.
const dontComplete = new Set([
  "String",
  "RawString",
  "Rune",
  "LineComment",
  "BlockComment",
  "Directive",
  "DefName",
  "TypeDefName",
  "FieldName",
  "MethodName",
  "LabelName",
  "AttributeName",
  "Attribute",
  "EnumValue",
  "FormatSpec",
]);

// An interpolation such as `${x}` is code again, even though it sits inside a
// string.
function inCode(context: CompletionContext) {
  for (let node: SyntaxNode | null = syntaxTree(context.state).resolveInner(context.pos, -1); node; node = node.parent) {
    if (node.name == "Interpolation") return true;
    if (dontComplete.has(node.name)) return false;
  }
  return true;
}

function guarded(source: CompletionSource): CompletionSource {
  return (context) => (inCode(context) ? source(context) : null);
}

const fixedOptions: Completion[] = [
  ...snippets,
  ...keywords.map((label) => ({ label, type: "keyword" })),
  ...builtinFunctions.map((label) => ({ label, type: "function" })),
  ...builtinTypes.map((label) => ({ label, type: "type" })),
  ...Object.keys(moduleMembers).map((label) => ({ label, type: "namespace" })),
  { label: "it", type: "variable", detail: "the current element in filter, map, any and all" },
];

export const keywordCompletionSource: CompletionSource = guarded(completeWords(fixedOptions));

// These nodes open a new scope. A name declared inside one is offered only
// while the cursor is inside it.
const scopeNodes = new Set([
  "SourceFile",
  "Block",
  "FunctionDecl",
  "FunctionLiteral",
  "ShortLambda",
  "ForStatement",
  "ComptimeFor",
  "IfExpr",
]);

type Define = (node: SyntaxNode, type: string) => void;

// Each gatherer looks at one declaration and reports the names it declares.
// The names are direct children, or children of the listed wrapper nodes.
function namesIn(type: string, wrappers: string[] = [], names = ["DefName"]) {
  return (node: SyntaxNode, define: Define) => {
    const visit = (parent: SyntaxNode) => {
      for (let child = parent.firstChild; child; child = child.nextSibling) {
        if (names.includes(child.name)) define(child, type);
        else if (wrappers.includes(child.name)) visit(child);
      }
    };
    visit(node);
    return true;
  };
}

const gatherers: { [name: string]: (node: SyntaxNode, define: Define) => boolean } = {
  FunctionDecl: namesIn("function"),
  VarDecl: namesIn("variable"),
  IfGuard: namesIn("variable"),
  ConstDecl: namesIn("constant", ["ConstSpec"]),
  GlobalDecl: namesIn("variable", ["GlobalSpec"]),
  Parameter: namesIn("variable"),
  Receiver: namesIn("variable"),
  ForInClause: namesIn("variable"),
  StructDecl: namesIn("class", [], ["TypeDefName"]),
  InterfaceDecl: namesIn("interface", [], ["TypeDefName"]),
  EnumDecl: namesIn("enum", [], ["TypeDefName"]),
  TypeDecl: namesIn("type", [], ["TypeDefName"]),
  TypeParams: namesIn("type", [], ["TypeDefName"]),
  ImportDecl: (node, define) => {
    const alias = node.getChild("DefName");
    const last = node.getChild("ImportPath")?.lastChild;
    if (alias) define(alias, "namespace");
    else if (last && last.name == "ModuleName") define(last, "namespace");
    const symbols = node.getChild("ImportSymbols");
    if (symbols) {
      for (let child = symbols.firstChild; child; child = child.nextSibling) {
        if (child.name == "DefName") define(child, "function");
        if (child.name == "TypeDefName") define(child, "type");
      }
    }
    return true;
  },
};

const cache = new NodeWeakMap<readonly Completion[]>();

// Collects the names declared directly in a scope. It doesn't look inside
// nested scopes, and takes only the name of a nested function.
function scopeNames(doc: Text, scope: SyntaxNode): readonly Completion[] {
  const cached = cache.get(scope);
  if (cached) return cached;
  const options: Completion[] = [];
  const define: Define = (node, type) => {
    const label = doc.sliceString(node.from, node.to);
    if (label && label != "_") options.push({ label, type });
  };
  // A short lambda's parameters and a `$for` variable are direct children.
  if (scope.name == "ShortLambda" || scope.name == "ComptimeFor") namesIn("variable")(scope, define);
  let top = true;
  scope.cursor(IterMode.IncludeAnonymous).iterate((cursor) => {
    if (top) {
      top = false;
      return;
    }
    const gather = gatherers[cursor.name];
    if (gather) {
      gather(cursor.node, define);
      return false;
    }
    if (scopeNodes.has(cursor.name)) return false;
  });
  cache.set(scope, options);
  return options;
}

const identifierPattern = /^\w*$/;

// Offers the names declared in the file that are in scope at the cursor.
export const localCompletionSource: CompletionSource = (context) => {
  if (!inCode(context)) return null;
  const word = context.matchBefore(/\w+$/);
  if (!word && !context.explicit) return null;
  const from = word ? word.from : context.pos;
  const before = context.state.sliceDoc(Math.max(0, from - 1), from);
  if (before == "." || before == "$" || before == "@") return null;
  let options: Completion[] = [];
  for (let node: SyntaxNode | null = syntaxTree(context.state).resolveInner(context.pos, -1); node; node = node.parent) {
    if (scopeNodes.has(node.name)) options = options.concat(scopeNames(context.state.doc, node));
  }
  const seen = new Set<string>();
  options = options.filter((o) => !onlyAtCursor(context, o.label) && !seen.has(o.label) && seen.add(o.label));
  return { options, from, validFor: identifierPattern };
};

// Finds `module.` or `module.name` before the cursor, and the module it
// names. An import alias (`import strings as s`) counts as the module.
function aliases(context: CompletionContext) {
  const found: { [name: string]: string } = {};
  const tree = syntaxTree(context.state);
  for (let node = tree.topNode.firstChild; node; node = node.nextSibling) {
    if (node.name != "ImportDecl") continue;
    const path = node.getChild("ImportPath");
    const alias = node.getChild("DefName");
    if (!path || !alias) continue;
    found[context.state.sliceDoc(alias.from, alias.to)] = context.state.sliceDoc(path.from, path.to);
  }
  return found;
}

// Offers a module's functions and constants after `arrays.`, `strings.`,
// `math.` or `os.`, and an enum's values and a type's static methods after
// the type's name.
export const memberCompletionSource: CompletionSource = (context): CompletionResult | null => {
  const match = context.matchBefore(/[\w@]+\.\w*$/);
  if (!match) return null;
  const tree = syntaxTree(context.state);
  for (let node: SyntaxNode | null = tree.resolveInner(context.pos, -1); node; node = node.parent) {
    if (node.name == "Interpolation") break;
    if (["String", "RawString", "Rune", "LineComment", "BlockComment", "ImportDecl"].includes(node.name)) return null;
  }
  const dot = match.text.indexOf(".");
  const owner = match.text.slice(0, dot);
  const from = match.from + dot + 1;
  const module = aliases(context)[owner] ?? owner;
  const members = moduleMembers[module];
  if (members) {
    return {
      from,
      options: members,
      validFor: /^\w*$/,
    };
  }
  if (/^[A-Z]/.test(owner)) {
    const found = typeMembers(context.state.doc, tree.topNode, owner);
    const options = found.filter((o) => !onlyAtCursor(context, o.label));
    if (options.length) return { from, options, validFor: /^\w*$/ };
  }
  return null;
};

function typeMembers(doc: Text, top: SyntaxNode, typeName: string): Completion[] {
  const options: Completion[] = [];
  const text = (node: SyntaxNode) => doc.sliceString(node.from, node.to);
  for (let node = top.firstChild; node; node = node.nextSibling) {
    if (node.name == "EnumDecl" && text(node.getChild("TypeDefName") ?? node) == typeName) {
      const body = node.getChild("EnumBody");
      for (const member of body ? body.getChildren("EnumMember") : []) {
        const name = member.getChild("DefName");
        if (name) options.push({ label: text(name), type: "enum" });
      }
    }
    if (node.name == "FunctionDecl") {
      const owner = node.getChild("TypeName");
      const method = node.getChild("MethodName");
      if (owner && method && text(owner) == typeName) options.push({ label: text(method), type: "function" });
    }
  }
  return options;
}
