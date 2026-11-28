import { LanguageSupport } from "@codemirror/language";
import { Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { insertNewlineCloseEnd } from "./commands";
import { elixirLanguage } from "./elixir";
import {
  elixirCompletionSource,
  localCompletionSource,
  snippets,
} from "./complete";

export {
  elixirLanguage,
  elixirCompletionSource,
  localCompletionSource,
  snippets,
};

const elixirKeymap = [{ key: "Enter", run: insertNewlineCloseEnd }];

/// Elixir language support, with completion of keywords, snippets,
/// standard library functions and names declared in the file.
export function elixir() {
  const support = [
    Prec.high(keymap.of(elixirKeymap)),
    elixirLanguage.data.of({ autocomplete: elixirCompletionSource }),
    elixirLanguage.data.of({ autocomplete: localCompletionSource }),
  ];
  return new LanguageSupport(elixirLanguage, support);
}
