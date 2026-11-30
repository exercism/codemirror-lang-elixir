// The `‸` in each snippet of code marks the cursor.

import ist from "ist";
import { EditorState } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { elixir } from "@exercism/codemirror-lang-elixir";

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

describe("the word being typed", () => {
  it("a word being typed is not offered as a name it declares", async () => {
    ist(await offers(elixir(), "defmodule Tot‸ do\nend", "Tot"), false);
  });

  it("a word being typed in unclosed code is not offered as a name it declares", async () => {
    ist(await offers(elixir(), "defmodule Tot‸", "Tot"), false);
  });

  it("a name declared elsewhere in the file is offered", async () => {
    ist(await offers(elixir(), "defmodule Total do\nend\n\ndefmodule Other do\n  def a, do: Tota‸\nend", "Total"), true);
    ist(await offers(elixir(), "defmodule Total do\nend\n\ndefmodule Other do\n  def a, do: Total‸\nend", "Total"), true);
  });
});
