# Writes src/stdlib.ts: the public functions and macros of the standard
# library modules offered after `Module.` in completion.
#
# Run it from the repo root with Elixir 1.18 or later:
#
#     elixir bin/stdlib.exs > src/stdlib.ts
#
# or, without a local Elixir:
#
#     docker run --rm -v "$PWD":/w -w /w hexpm/elixir:1.20.1-erlang-29.0-debian-bookworm-20260610 \
#       elixir bin/stdlib.exs > src/stdlib.ts

mods = [
  Access, Agent, Atom, Base, Bitwise, Date, DateTime, Enum, Float, Function,
  GenServer, IO, Integer, Kernel, Keyword, List, Map, MapSet, NaiveDateTime,
  Process, Range, Regex, Stream, String, Task, Time, Tuple, URI
]

entries =
  for m <- mods do
    {:docs_v1, _, _, _, _, _, docs} = Code.fetch_docs(m)

    # A function with default arguments has one doc entry, for its highest
    # arity. For example, Enum.at/3 also gives Enum.at/2.
    fns =
      for {{kind, name, arity}, _, _, doc, meta} <- docs,
          kind in [:function, :macro],
          doc != :hidden,
          not Map.has_key?(meta, :deprecated),
          s = Atom.to_string(name),
          Regex.match?(~r/^[a-z][a-zA-Z0-9_]*[?!]?$/, s),
          not String.starts_with?(s, "sigil_"),
          a <- (arity - Map.get(meta, :defaults, 0))..arity,
          do: {s, a}

    list =
      fns
      |> Enum.group_by(&elem(&1, 0), &elem(&1, 1))
      |> Enum.sort()
      |> Enum.map(fn {n, as} -> [n, as |> Enum.uniq() |> Enum.sort()] end)

    "  #{JSON.encode!(inspect(m))}: #{JSON.encode!(list)},"
  end

IO.puts("""
// Public functions and macros of common standard library modules, with their arities.
// bin/stdlib.exs generates this file from Elixir #{System.version()}. Hidden and deprecated ones are left out.

export const stdlib: Record<string, [string, number[]][]> = {
#{Enum.join(entries, "\n")}
};\
""")
