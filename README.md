# codemirror-lang-elixir

## Exercism's fork

This is Exercism's fork of [livebook-dev/codemirror-lang-elixir](https://github.com/livebook-dev/codemirror-lang-elixir).
Exercism uses it in the Elixir editor on [exercism.org](https://exercism.org).
It is published on npm as `@exercism/codemirror-lang-elixir`.
Our changes are on the `exercism` branch, and the `main` branch follows upstream.
Below this section, the README is upstream's.

The grammar comes unchanged from [lezer-elixir](https://github.com/livebook-dev/lezer-elixir).
The fork adds autocomplete to `elixir()`:

- Keywords, Kernel functions and snippets for common constructs (`defmodule`, `def`, `case`, `cond`, `with`, `for`, `fn` and others).
- Standard library modules, and their functions after a dot, such as `Enum.` or `String.`.
- Names declared in the file: functions, parameters, variables, modules, aliases and module attributes.
  Completion offers a variable after the place where it is bound, within its scope.
- Autocompletion is switched off inside strings, comments and atoms, except inside string interpolation.

`bin/stdlib.exs` generates the standard library lists in `src/stdlib.ts`.
To rebuild them for a newer Elixir, run `bin/stdlib.exs` and follow the instructions in its comments.

### Install

```
npm install @exercism/codemirror-lang-elixir
```

### Building and testing

Run `npm install`, then `npm run build` to build the package into `dist/`, and `npm test` to run the tests.

### Contributing

Contributions to this fork follow the Exercism [Code of Conduct](https://exercism.org/docs/using/legal/code-of-conduct).
Please read about how to [contribute to Exercism](https://exercism.org/docs/building).

---

This package implements Elixir language support for the [CodeMirror](https://codemirror.net/) code editor.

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
