import { syntaxTree } from "@codemirror/language";
import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  snippetCompletion,
} from "@codemirror/autocomplete";
import { EditorState, Text } from "@codemirror/state";
import { NodeWeakMap, SyntaxNode, Tree } from "@lezer/common";
import { stdlib } from "./stdlib";
import { onlyAtCursor } from "./typed-word";

/// Snippets for common Elixir constructs.
export const snippets: readonly Completion[] = [
  snippetCompletion("defmodule ${Name} do\n\t${}\nend", {
    label: "defmodule",
    detail: "module",
    type: "keyword",
  }),
  snippetCompletion("def ${name}(${args}) do\n\t${}\nend", {
    label: "def",
    detail: "function",
    type: "keyword",
  }),
  snippetCompletion("def ${name}(${args}), do: ${}", {
    label: "def",
    detail: "one-line function",
    type: "keyword",
  }),
  snippetCompletion("defp ${name}(${args}) do\n\t${}\nend", {
    label: "defp",
    detail: "private function",
    type: "keyword",
  }),
  snippetCompletion("defstruct [${fields}]", {
    label: "defstruct",
    detail: "struct",
    type: "keyword",
  }),
  snippetCompletion("if ${condition} do\n\t${}\nend", {
    label: "if",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("if ${condition} do\n\t${}\nelse\n\t${}\nend", {
    label: "if",
    detail: "/ else block",
    type: "keyword",
  }),
  snippetCompletion("unless ${condition} do\n\t${}\nend", {
    label: "unless",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("case ${value} do\n\t${pattern} -> ${}\nend", {
    label: "case",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("cond do\n\t${condition} -> ${}\n\ttrue -> ${}\nend", {
    label: "cond",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("with ${pattern} <- ${value} do\n\t${}\nend", {
    label: "with",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("for ${item} <- ${enumerable} do\n\t${}\nend", {
    label: "for",
    detail: "comprehension",
    type: "keyword",
  }),
  snippetCompletion("fn ${args} -> ${} end", {
    label: "fn",
    detail: "anonymous function",
    type: "keyword",
  }),
  snippetCompletion("receive do\n\t${pattern} -> ${}\nend", {
    label: "receive",
    detail: "block",
    type: "keyword",
  }),
  snippetCompletion("try do\n\t${}\nrescue\n\t${error} -> ${}\nend", {
    label: "try",
    detail: "/ rescue block",
    type: "keyword",
  }),
];

const keywordNames = [
  // Reserved words
  "true false nil when and or not in fn do end catch rescue after else",
  // Definitions
  "def defp defmacro defmacrop defguard defguardp defdelegate defmodule",
  "defstruct defprotocol defimpl defexception defoverridable",
  // Other constructs
  "case cond if unless for with try receive raise reraise throw",
  "import alias require use quote unquote unquote_splicing super",
  "__MODULE__ __DIR__ __ENV__ __CALLER__ __STACKTRACE__",
]
  .join(" ")
  .split(" ");

const keywords: Completion[] = keywordNames.map((label) => ({
  label,
  type: "keyword",
}));

function arities(module: string, name: string, list: number[]) {
  return list.map((a) => `${module}.${name}/${a}`).join(", ");
}

// Kernel is imported into every module, so its functions are offered
// without a prefix.
const kernelFunctions: Completion[] = stdlib.Kernel.filter(
  ([name]) => !keywordNames.includes(name),
).map(([label, list]) => ({
  label,
  type: "function",
  detail: arities("Kernel", label, list).replace(/Kernel\./g, ""),
}));

const moduleNames: Completion[] = Object.keys(stdlib).map((label) => ({
  label,
  type: "namespace",
}));

const moduleFunctions: Record<string, Completion[]> = {};
for (const module of Object.keys(stdlib)) {
  moduleFunctions[module] = stdlib[module].map(([label, list]) => ({
    label,
    type: "function",
    detail: list.map((a) => `/${a}`).join(" "),
  }));
}

// Attributes with a built-in meaning, offered after "@".
const builtinAttributes: Completion[] = [
  "moduledoc doc typedoc spec type typep opaque callback macrocallback",
  "impl behaviour derive enforce_keys compile deprecated dialyzer since",
]
  .join(" ")
  .split(" ")
  .map((label) => ({ label, type: "keyword" }));

const identifierBefore = /[A-Za-z_][\w]*[?!]?$/;
const validFor = /^[\w]*[?!]?$/;

// Inside these nodes there is nothing to complete, unless the cursor is
// in an interpolation.
const textNodes = new Set([
  "String",
  "Charlist",
  "Sigil",
  "StringSigil",
  "Comment",
  "QuotedAtom",
  "QuotedKeyword",
  "Atom",
  "Keyword",
  "Char",
  "Integer",
  "Float",
]);

function inText(state: EditorState, pos: number) {
  for (
    let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, -1);
    node;
    node = node.parent
  ) {
    if (node.name == "Interpolation") return false;
    if (textNodes.has(node.name)) return true;
  }
  return false;
}

interface Word {
  from: number;
  text: string;
  // The character right before the word, such as "." or "@".
  before: string;
}

function wordAt(context: CompletionContext): Word {
  const match = context.matchBefore(identifierBefore);
  const from = match ? match.from : context.pos;
  return {
    from,
    text: match ? match.text : "",
    before: context.state.sliceDoc(from - 1, from),
  };
}

// The module before "Module.", for example "String" or "Foo.Bar".
function moduleBeforeDot(state: EditorState, dotPos: number) {
  const line = state.doc.lineAt(dotPos);
  const text = line.text.slice(0, dotPos - line.from);
  const match = /(?:^|[^\w.])([A-Z][\w]*(?:\.[A-Z][\w]*)*)$/.exec(text);
  return match ? match[1] : null;
}

/// Completes keywords, Kernel functions, snippets, standard library
/// modules, functions after a standard library module name (such as
/// `Enum.`) and built-in module attributes.
export const elixirCompletionSource: CompletionSource = (context) => {
  const word = wordAt(context);
  if (inText(context.state, context.pos)) return null;

  if (word.before == ".") {
    const module = moduleBeforeDot(context.state, word.from - 1);
    const options = module && moduleFunctions[module];
    if (!options || /^[A-Z]/.test(word.text)) return null;
    return { from: word.from, options, validFor };
  }

  if (word.before == "@") {
    return { from: word.from, options: builtinAttributes, validFor };
  }

  if (word.before == ":") return null;
  if (!word.text && !context.explicit) return null;

  if (/^[A-Z]/.test(word.text)) {
    return { from: word.from, options: moduleNames, validFor };
  }

  return {
    from: word.from,
    options: [...snippets, ...keywords, ...kernelFunctions],
    validFor,
  };
};

// Names declared in the file.

interface Declaration {
  label: string;
  type: string;
  from: number;
  attribute?: boolean;
}

const definitionCalls = new Set([
  "def",
  "defp",
  "defmacro",
  "defmacrop",
  "defguard",
  "defguardp",
  "defdelegate",
]);
const publicDefinitionCalls = new Set([
  "def",
  "defmacro",
  "defguard",
  "defdelegate",
]);
const moduleCalls = new Set(["defmodule", "defprotocol"]);
const bindingCalls = new Set(["for", "with"]);

function isScope(node: SyntaxNode) {
  switch (node.name) {
    case "Source":
    case "DoBlock":
    case "AnonymousFunction":
    case "StabClause":
    case "FunctionDefinitionCall":
      return true;
    case "KernelCall":
      return bindingCalls.has(callName(node));
    default:
      return false;
  }
}

// The document being read. Each completion source sets it before it
// walks the tree, so the helpers below can read node text.
let currentDoc: Text = Text.empty;
function text(node: SyntaxNode) {
  return currentDoc.sliceString(node.from, node.to);
}

function callName(node: SyntaxNode) {
  const id = node.getChild("Identifier");
  return id ? text(id) : "";
}

function operator(node: SyntaxNode) {
  const op = node.getChild("Operator");
  return op ? text(op) : "";
}

// The `name(args)` part of `def name(args) when guard`, or `name` alone.
function definitionHead(node: SyntaxNode) {
  let head = node.getChild("Arguments")?.firstChild ?? null;
  if (head?.name == "WhenOperator") head = head.firstChild;
  return head;
}

function definitionName(node: SyntaxNode) {
  const head = definitionHead(node);
  if (head?.name == "Identifier") return head;
  if (head?.name == "Call") {
    const id = head.firstChild;
    if (id?.name == "Identifier") return id;
  }
  return null;
}

// Adds every variable bound by a pattern, such as `{a, [b | c]}` or
// `%{key: value} = map`.
function bindPattern(node: SyntaxNode | null, out: Declaration[]) {
  if (!node) return;
  switch (node.name) {
    case "Identifier":
      out.push({ label: text(node), type: "variable", from: node.from });
      return;
    case "Arguments":
    case "Tuple":
    case "List":
    case "Bitstring":
    case "Map":
    case "MapContent":
    case "Struct":
    case "Keywords":
    case "Block":
      for (let c = node.firstChild; c; c = c.nextSibling) bindPattern(c, out);
      return;
    case "Pair":
      bindPattern(node.lastChild, out);
      return;
    case "WhenOperator":
      bindPattern(node.firstChild, out);
      return;
    case "BinaryOperator": {
      const op = operator(node);
      if (op == "::" || op == "\\\\") {
        bindPattern(node.firstChild, out);
      } else {
        bindPattern(node.firstChild, out);
        bindPattern(node.lastChild, out);
      }
      return;
    }
  }
}

function aliasNames(node: SyntaxNode, out: Declaration[]) {
  const args = node.getChild("Arguments");
  const target = args?.firstChild;
  if (!args || !target) return;
  const as = args.getChild("Keywords")?.getChildren("Pair");
  const asPair = as?.find((p) => text(p.firstChild!).startsWith("as:"));
  if (asPair?.lastChild?.name == "Alias") {
    out.push({ label: text(asPair.lastChild), type: "namespace", from: node.from });
  } else if (target.name == "Alias") {
    const name = text(target).split(".").pop()!;
    out.push({ label: name, type: "namespace", from: node.from });
  } else if (target.name == "Dot") {
    // alias Foo.{Bar, Baz}
    const names = target.getChild("Right")?.getChild("Tuple")?.getChildren("Alias") ?? [];
    for (const a of names) {
      out.push({ label: text(a).split(".").pop()!, type: "namespace", from: node.from });
    }
  }
}

// Adds what a node inside a scope declares. Returns false when the walk
// shouldn't go into the node's children.
function gather(node: SyntaxNode, out: Declaration[]): boolean {
  switch (node.name) {
    case "FunctionDefinitionCall": {
      const name = definitionName(node);
      if (name) out.push({ label: text(name), type: "function", from: name.from });
      return false;
    }
    case "KernelCall": {
      const name = callName(node);
      if (moduleCalls.has(name)) {
        const alias = node.getChild("Arguments")?.getChild("Alias");
        if (alias) out.push({ label: text(alias), type: "namespace", from: node.from });
        return false;
      }
      if (name == "alias") {
        aliasNames(node, out);
        return false;
      }
      return !bindingCalls.has(name);
    }
    case "AtOperator": {
      const call = node.getChild("Call");
      const id = call?.getChild("Identifier");
      if (id) out.push({ label: text(id), type: "constant", from: id.from, attribute: true });
      return false;
    }
    case "BinaryOperator":
      if (operator(node) == "=") bindPattern(node.firstChild, out);
      return true;
    case "StabClause":
    case "DoBlock":
    case "AnonymousFunction":
    case "DocAtOperator":
    case "Comment":
    case "String":
    case "Charlist":
    case "Sigil":
    case "StringSigil":
      return false;
  }
  return true;
}

// Adds what a scope node declares for its own children, such as the
// parameters of a function or the patterns of a `case` clause.
function gatherOwn(node: SyntaxNode, out: Declaration[]) {
  switch (node.name) {
    case "FunctionDefinitionCall": {
      const head = definitionHead(node);
      if (head?.name == "Call") bindPattern(head.getChild("Arguments"), out);
      break;
    }
    case "StabClause": {
      let args = node.firstChild;
      if (args?.name == "WhenOperator") args = args.firstChild;
      if (args?.name == "Arguments") bindPattern(args, out);
      break;
    }
    case "KernelCall": {
      const args = node.getChild("Arguments");
      for (let c = args?.firstChild; c; c = c.nextSibling) {
        if (c.name == "BinaryOperator" && operator(c) == "<-") bindPattern(c.firstChild, out);
      }
      break;
    }
  }
}

const cache = new NodeWeakMap<Declaration[]>();

function getScope(doc: Text, scope: SyntaxNode): Declaration[] {
  const cached = cache.get(scope);
  if (cached) return cached;
  currentDoc = doc;
  const out: Declaration[] = [];
  gatherOwn(scope, out);
  const walk = (node: SyntaxNode) => {
    for (let c = node.firstChild; c; c = c.nextSibling) {
      if (gather(c, out)) walk(c);
    }
  };
  walk(scope);
  cache.set(scope, out);
  return out;
}

function scopesAt(tree: Tree, pos: number) {
  const scopes: SyntaxNode[] = [];
  for (let node: SyntaxNode | null = tree.resolveInner(pos, -1); node; node = node.parent) {
    if (isScope(node)) scopes.push(node);
  }
  return scopes;
}

/// Completes names declared in the file: functions, parameters,
/// variables, modules, aliases and module attributes. It offers a
/// variable only after the place it is bound, and a name only where it
/// is in scope. After `Module.` it offers the public functions of a
/// module defined in the file.
export const localCompletionSource: CompletionSource = (context) => {
  const { state } = context;
  const word = wordAt(context);
  if (inText(state, context.pos)) return null;
  const tree = syntaxTree(state);

  if (word.before == ".") {
    const module = moduleBeforeDot(state, word.from - 1);
    if (!module || /^[A-Z]/.test(word.text)) return null;
    const options = moduleFunctionsInFile(state, tree, module);
    return options.length ? { from: word.from, options, validFor } : null;
  }

  if (word.before == ":") return null;
  if (!word.text && !context.explicit && word.before != "@") return null;
  const attribute = word.before == "@";
  const upper = /^[A-Z]/.test(word.text);

  currentDoc = state.doc;
  const seen = new Set<string>();
  const options: Completion[] = [];
  for (const node of scopesAt(tree, context.pos)) {
    for (const d of getScope(state.doc, node)) {
      if (!!d.attribute != attribute) continue;
      if (d.from == word.from) continue;
      if (d.type == "variable" && d.from > word.from) continue;
      if (upper != (d.type == "namespace")) continue;
      if (seen.has(d.label) || onlyAtCursor(context, d.label)) continue;
      seen.add(d.label);
      options.push({ label: d.label, type: d.type });
    }
  }
  return { from: word.from, options, validFor };
};

function moduleFunctionsInFile(state: EditorState, tree: Tree, module: string) {
  currentDoc = state.doc;
  const options: Completion[] = [];
  const seen = new Set<string>();
  const visit = (node: SyntaxNode, prefix: string) => {
    for (let c = node.firstChild; c; c = c.nextSibling) {
      if (c.name == "KernelCall" && moduleCalls.has(callName(c))) {
        const alias = c.getChild("Arguments")?.getChild("Alias");
        const body = c.getChild("DoBlock");
        if (!alias || !body) continue;
        const name = prefix + text(alias);
        if (name == module || name.endsWith("." + module)) {
          for (let f = body.firstChild; f; f = f.nextSibling) {
            if (f.name != "FunctionDefinitionCall") continue;
            if (!publicDefinitionCalls.has(callName(f))) continue;
            const id = definitionName(f);
            if (id && !seen.has(text(id))) {
              seen.add(text(id));
              options.push({ label: text(id), type: "function" });
            }
          }
        }
        visit(body, name + ".");
      }
    }
  };
  visit(tree.topNode, "");
  return options;
}
