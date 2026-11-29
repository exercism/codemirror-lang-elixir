import ist from "ist";
import { elixirLanguage } from "../dist/index.js";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

function errorLine(code: string) {
  let bad = -1;
  elixirLanguage.parser.parse(code).iterate({
    enter: (n) => {
      if (bad < 0 && n.type.isError) bad = n.from;
    },
  });
  return bad < 0 ? null : code.slice(0, bad).split("\n").length;
}

describe("syntax", function () {
  // The tests are synchronous, so mocha can't stop one part way through. A
  // timeout would only check how long the parse took, and on a busy machine
  // the run over the track's solutions would fail.
  this.timeout(0);

  it("marks function definitions apart from calls", () => {
    const tree = elixirLanguage.parser.parse("def add(a, b), do: sum(a, b)");
    ist(
      tree.toString(),
      "Source(FunctionDefinitionCall(Identifier,Arguments(Call(Identifier,Arguments(\"(\",Identifier,Identifier,\")\")),Keywords(Pair(Keyword,Call(Identifier,Arguments(\"(\",Identifier,Identifier,\")\")))))))",
    );
  });

  it("parses common constructs without errors", () => {
    const code = `
defmodule Shop.Basket do
  @moduledoc """
  Totals a basket.
  """
  defstruct items: [], discount: 0

  @spec total(%__MODULE__{}) :: number
  def total(%__MODULE__{items: items, discount: d}) when d >= 0 do
    items
    |> Enum.map(& &1.price)
    |> Enum.sum()
    |> then(fn sum -> sum - d end)
  end

  def describe(<<first::utf8, rest::binary>>), do: {first, rest}

  def grade(score) do
    cond do
      score >= 90 -> :a
      true -> :b
    end
  end

  def parse(text) do
    with {n, ""} <- Integer.parse(text),
         true <- n > 0 do
      {:ok, n}
    else
      _ -> {:error, ~s(bad "#{text}")}
    end
  end

  def squares(xs), do: for(x <- xs, rem(x, 2) == 0, into: %{}, do: {x, x * x})
end
`;
    ist(errorLine(code), null);
  });

  // The track's example and exemplar solutions, if the track repo is
  // checked out next to this one.
  const track = join(
    dirname(fileURLToPath(import.meta.url)),
    "../../elixir/exercises",
  );
  const it_ = existsSync(track) ? it : it.skip;
  it_("parses the Elixir track's example solutions without errors", () => {
    const failures: string[] = [];
    for (const kind of ["concept", "practice"]) {
      for (const exercise of readdirSync(join(track, kind))) {
        const meta = join(track, kind, exercise, ".meta");
        if (!existsSync(meta)) continue;
        const walk = (dir: string) => {
          for (const f of readdirSync(dir, { withFileTypes: true })) {
            const p = join(dir, f.name);
            if (f.isDirectory()) walk(p);
            else if (/\.exs?$/.test(f.name)) {
              const line = errorLine(readFileSync(p, "utf8"));
              if (line) failures.push(`${p}:${line}`);
            }
          }
        };
        walk(meta);
      }
    }
    ist(failures.join("\n"), "");
  });
});
