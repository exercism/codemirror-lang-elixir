# codemirror-lang-elixir

This package implements Elixir language support for the [CodeMirror](https://codemirror.net/) code editor.

## Exercism's fork

This is Exercism's fork of [livebook-dev/codemirror-lang-elixir](https://github.com/livebook-dev/codemirror-lang-elixir), used by the editor on [exercism.org](https://exercism.org).
Our changes live on the `exercism` branch, which is published as `@exercism/codemirror-lang-elixir`.
The grammar comes unchanged from [lezer-elixir](https://github.com/livebook-dev/lezer-elixir).

The fork adds autocomplete to `elixir()`:

- Keywords, Kernel functions and snippets for common constructs (`defmodule`, `def`, `case`, `cond`, `with`, `for`, `fn` and others).
- Standard library modules, and their functions after a dot, such as `Enum.` or `String.`.
- Names declared in the file: functions, parameters, variables, modules, aliases and module attributes.
  A variable is offered only after the place it is bound, and only inside its scope.
- Nothing is offered inside strings, comments or atoms, apart from string interpolation.

`bin/stdlib.exs` generates the standard library lists in `src/stdlib.ts`.
To rebuild them for a newer Elixir, run it as its comments describe.

## Installation

```
npm install @exercism/codemirror-lang-elixir
```

## Usage

```javascript
import { EditorView } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { elixir } from "@exercism/codemirror-lang-elixir";

new EditorView({
  parent: document.querySelector("#editor"),
  extensions: [basicSetup, elixir()],
});
```

## License

    Copyright (C) 2024 Dashbit

    Licensed under the Apache License, Version 2.0 (the "License");
    you may not use this file except in compliance with the License.
    You may obtain a copy of the License at [http://www.apache.org/licenses/LICENSE-2.0](http://www.apache.org/licenses/LICENSE-2.0)

    Unless required by applicable law or agreed to in writing, software
    distributed under the License is distributed on an "AS IS" BASIS,
    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
    See the License for the specific language governing permissions and
    limitations under the License.
