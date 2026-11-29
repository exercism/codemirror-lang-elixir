import ist from "ist";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import {
  CompletionContext,
  CompletionResult,
  CompletionSource,
} from "@codemirror/autocomplete";
import {
  elixir,
  elixirCompletionSource,
  localCompletionSource,
} from "../dist/index.js";

// Runs a completion source at the "^" in the code, and returns the labels
// of the options it offers, or null.
function complete(source: CompletionSource, code: string, explicit = false) {
  const pos = code.indexOf("^");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  const state = parsed(EditorState.create({ doc, extensions: [elixir()] }));
  const result = source(
    new CompletionContext(state, pos, explicit),
  ) as CompletionResult | null;
  return result ? result.options.map((o) => o.label) : null;
}

// A new state only holds as much of the tree as the parser finished in its
// time budget, and on a busy machine that can stop part way through the
// document. Finishing the parse and then updating the state stores the whole
// tree, so the completion sources see the same tree every time.
function parsed(state: EditorState) {
  ensureSyntaxTree(state, state.doc.length, 1e9);
  return state.update({}).state;
}

const locals = (code: string, explicit = false) =>
  complete(localCompletionSource, code, explicit);
const fixed = (code: string, explicit = false) =>
  complete(elixirCompletionSource, code, explicit);

const has = (list: string[] | null, ...names: string[]) =>
  names.every((n) => list?.includes(n));
const lacks = (list: string[] | null, ...names: string[]) =>
  !names.some((n) => list?.includes(n));

describe("local completion", () => {
  const module = `
defmodule Shop.Basket do
  @tax_rate 20

  def total(items, %{discount: discount} = opts) when is_list(items) do
    subtotal = Enum.sum(items)
    {net, _rest} = split(subtotal)
    ^
  end

  defp split(x), do: {x, 0}
end
`;

  it("offers functions defined anywhere in the module", () => {
    ist(has(locals(module.replace("^", "s^")), "split", "total"));
  });

  it("offers parameters and names bound in the head", () => {
    ist(has(locals(module.replace("^", "i^")), "items", "discount", "opts"));
  });

  it("offers variables bound earlier in the body", () => {
    ist(has(locals(module.replace("^", "n^")), "subtotal", "net"));
  });

  it("leaves out underscored names", () => {
    ist(lacks(locals(module.replace("^", "r^")), "_rest", "rest"));
  });

  it("leaves out variables bound after the cursor", () => {
    const code = `
def run(a) do
  b^
  later = a
end
`;
    const list = locals(code);
    ist(has(list, "a"));
    ist(lacks(list, "later"));
  });

  it("keeps parameters inside their own function", () => {
    const code = `
defmodule M do
  def one(alpha), do: alpha
  def two(beta) do
    a^
  end
end
`;
    const list = locals(code);
    ist(has(list, "beta", "one", "two"));
    ist(lacks(list, "alpha"));
  });

  it("offers names bound by fn and case clauses inside them", () => {
    const code = `
def run(list) do
  Enum.map(list, fn {key, value} -> k^ end)
  case list do
    [head | tail] -> head
  end
end
`;
    const list = locals(code);
    ist(has(list, "key", "value", "list"));
    ist(lacks(list, "head", "tail"));
  });

  it("offers names bound in a case clause inside the clause", () => {
    const code = `
case list do
  [head | tail] when head > 0 -> h^
end
`;
    ist(has(locals(code), "head", "tail"));
  });

  it("offers generator variables of for and with", () => {
    const code = `
for x <- xs, y <- ys, do: x^
with {:ok, value} <- fetch() do
  v^
end
`;
    ist(has(locals(code.replace("v^", "v")), "x", "y"));
    ist(has(locals(code.replace("x^", "x")), "value"));
  });

  it("offers modules and aliases for capitalised words", () => {
    const code = `
defmodule Shop.Basket do
  alias Shop.Item
  alias Shop.{Price, Tax}
  alias Shop.Discount, as: Promo
  def run, do: I^
end
`;
    const list = locals(code);
    ist(has(list, "Shop.Basket", "Item", "Price", "Tax", "Promo"));
    ist(lacks(list, "run"));
  });

  it("offers module attributes after @", () => {
    ist(has(locals(module.replace("^", "@t^")), "tax_rate"));
    ist(lacks(locals(module.replace("^", "t^")), "tax_rate"));
  });

  it("offers the public functions of a module in the file after its name", () => {
    const code = `
defmodule Shop do
  def total(x), do: x
  defp secret(x), do: x
end
Shop.^
`;
    const list = locals(code);
    ist(has(list, "total"));
    ist(lacks(list, "secret"));
  });

  it("offers nothing in strings and comments", () => {
    ist(locals(`def a(x), do: "x^"`), null);
    ist(locals(`def a(x), do: 1 # x^`), null);
    ist(locals(`def a(x), do: :x^`), null);
  });

  it("offers names inside string interpolation", () => {
    ist(has(locals(`def a(name), do: "Hi #{n^}"`), "name"));
  });

  it("offers nothing without a word unless asked", () => {
    ist(locals(`def a(x) do\n  ^\nend`), null);
    ist(has(locals(`def a(x) do\n  ^\nend`, true), "x", "a"));
  });
});

describe("fixed completion", () => {
  it("offers keywords, snippets and Kernel functions", () => {
    const list = fixed("de^");
    ist(has(list, "def", "defp", "defmodule", "case", "is_integer", "length"));
  });

  it("offers standard library modules for capitalised words", () => {
    const list = fixed("En^");
    ist(has(list, "Enum", "String", "Map"));
    ist(lacks(list, "def"));
  });

  it("offers a standard library module's functions after a dot", () => {
    ist(has(fixed("Enum.^"), "map", "reduce", "all?"));
    ist(has(fixed("x |> String.up^"), "upcase", "split"));
  });

  it("leaves out deprecated functions", () => {
    ist(lacks(fixed("Enum.^"), "filter_map", "chunk"));
  });

  it("offers nothing after a variable's dot", () => {
    ist(fixed("map.^"), null);
  });

  it("offers built-in module attributes after @", () => {
    ist(has(fixed("@sp^"), "spec", "moduledoc", "impl"));
  });

  it("offers nothing in strings, comments and atoms", () => {
    ist(fixed(`"de^"`), null);
    ist(fixed(`# de^`), null);
    ist(fixed(`:de^`), null);
  });
});
