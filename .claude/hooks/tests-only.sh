#!/usr/bin/env bash
# PreToolUse hook agenta test-engineer: wolno edytować tylko pliki testowe, fixtures i mocki.
# Jeden skrypt dla:
#  - Claude Code (frontmatter .claude/agents/test-engineer.md): {tool_name, tool_input.file_path (absolutna)}
#  - Copilot w VS Code (frontmatter .github/agents/test-engineer.agent.md): PascalCase → {tool_name, tool_input},
#    camelCase → {toolName, toolArgs (obiekt albo string JSON)}, ścieżki mogą być względne wobec .cwd.
# Wynik: exit 0 = przepuść, exit 2 = zablokuj (powód na stderr). Wzorce: sekcja „Testowanie” w AGENTS.md.
set -u

deny() { printf 'tests-only: %s\n' "$*" >&2; exit 2; }

command -v jq >/dev/null 2>&1 || deny "brak jq, nie mogę sprawdzić ścieżki, więc blokuję edycję."

input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // .toolName // empty' 2>/dev/null) \
  || deny "wejście hooka nie jest poprawnym JSON-em."

# Hook dotyczy tylko narzędzi zapisujących pliki (Edit, Write, NotebookEdit, edit, create, apply_patch,
# str_replace_editor, editFiles, create_file, replace_string_in_file, …). Reszta przechodzi bez zmian.
shopt -s nocasematch
[[ "$tool" =~ (edit|write|create|patch|replace|insert) ]] || exit 0
is_patch=0; [[ "$tool" =~ patch ]] && is_patch=1
shopt -u nocasematch

# Wszystkie ścieżki z argumentów narzędzia (oba formaty wejścia; toolArgs bywa stringiem JSON).
paths=$(printf '%s' "$input" | jq -r --argjson patch "$is_patch" '
  (.tool_input // .toolArgs // {})
  | (if type == "string" then (try fromjson catch {raw: .}) else . end) as $a
  | (
      [ $a | .. | objects | to_entries[]
          | select(.key | test("^(file_path|filePath|path|notebook_path|uri|files|filePaths)$"))
          | .value | (strings, (arrays | .[] | strings)) ]
      + (if $patch == 1 then
           [ $a | .. | strings | scan("(?:^|\\n)\\*\\*\\* (?:(?:Add|Update|Delete) File|Move to): ([^\\n]+)")
               | .[0] ]
         else [] end)
    )
  | unique[]' 2>/dev/null) || deny "nie udało się odczytać argumentów narzędzia $tool."

[[ -n "$paths" ]] || deny "nie mogę ustalić ścieżki pliku dla narzędzia $tool, więc blokuję (agent testowy edytuje tylko testy)."

cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
root="${CLAUDE_PROJECT_DIR:-}"
[[ -n "$root" ]] || root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || true
[[ -n "$root" ]] || root="${cwd:-$PWD}"
root="${root%/}"

allowed=(
  '^(backend/)?src/test/.+'                              # JUnit: kod testów i src/test/resources
  '^frontend/src/(.+/)?[^/]+\.(test|spec)\.(ts|tsx)$'   # Vitest: *.test.ts(x) obok kodu
  '^frontend/src/test/.+'                                # Vitest: setup i helpery testów
  '^frontend/src/(.+/)?(__mocks__|__fixtures__)/.+'      # mocki i fixtures
  '^e2e/(.+/)?[^/]+\.spec\.ts$'                          # Playwright
  '^e2e/fixtures/.+'                                     # fixtures E2E
)

while IFS= read -r p; do
  [[ -n "$p" ]] || continue
  orig="$p"
  p="${p#file://}"
  # Ścieżka względna: wobec cwd z wejścia (Copilot) albo katalogu głównego repo.
  [[ "$p" == /* ]] || p="${cwd:-$root}/$p"
  # Normalizacja bez realpath (działa też na macOS): /./ → /, podwójne ukośniki.
  while [[ "$p" == *"/./"* ]]; do p="${p//\/.\//\/}"; done
  while [[ "$p" == *"//"* ]]; do p="${p//\/\//\/}"; done
  case "$p" in
    */../*|*/..) deny "ścieżka z '..' jest niedozwolona: $orig" ;;
  esac
  [[ "$p" == "$root/"* ]] || deny "ścieżka poza repozytorium: $orig"
  rel="${p#"$root"/}"

  ok=0
  for re in "${allowed[@]}"; do
    [[ "$rel" =~ $re ]] && { ok=1; break; }
  done
  [[ $ok -eq 1 ]] || deny "$rel nie jest plikiem testowym. Agent testowy edytuje tylko testy, fixtures i mocki (AGENTS.md → Testowanie). Błąd w kodzie produkcyjnym opisz w raporcie w sekcji „Znalezione problemy w kodzie”, nie naprawiaj go."
done <<<"$paths"

exit 0
