#!/usr/bin/env bash
# PreToolUse hook: sesja z rolą OWNER (A, B, C) zapisuje tylko pliki, których jest właścicielem wg pliku OWNERS.
# Bez OWNER (sesja główna, człowiek) przepuszcza wszystko. Ostatnia pasująca linia OWNERS wygrywa.
# Wejście: JSON Claude Code {tool_name, tool_input.file_path|notebook_path, cwd}. Wynik: exit 0 = przepuść,
# exit 2 = zablokuj (powód na stderr). Zapis przez Bash nie przechodzi przez ten hook: sesje go nie używają (AGENTS.md).
# Test: scripts/test-owner-hook.sh.
set -u

role="${OWNER:-}"
[[ -n "$role" ]] || exit 0

deny() { printf 'owner-only (OWNER=%s): %s\n' "$role" "$*" >&2; exit 2; }

[[ "$role" =~ ^(A|B|C)$ ]] || deny "nieznana rola. Dozwolone: A, B, C (albo brak OWNER dla sesji głównej)."
command -v jq >/dev/null 2>&1 || deny "brak jq, nie mogę sprawdzić ścieżki, więc blokuję zapis."

input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // .toolName // empty' 2>/dev/null) \
  || deny "wejście hooka nie jest poprawnym JSON-em."

# Tylko narzędzia zapisujące pliki (Edit, Write, MultiEdit, NotebookEdit, …).
shopt -s nocasematch
[[ "$tool" =~ (edit|write|create|patch|replace|insert) ]] || exit 0
shopt -u nocasematch

paths=$(printf '%s' "$input" | jq -r '
  (.tool_input // .toolArgs // {})
  | (if type == "string" then (try fromjson catch {}) else . end)
  | [ .. | objects | to_entries[]
      | select(.key | test("^(file_path|filePath|path|notebook_path|uri|files|filePaths)$"))
      | .value | (strings, (arrays | .[] | strings)) ]
  | unique[]' 2>/dev/null) || deny "nie udało się odczytać argumentów narzędzia $tool."
[[ -n "$paths" ]] || deny "nie mogę ustalić ścieżki pliku dla narzędzia $tool, więc blokuję."

cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
root="${CLAUDE_PROJECT_DIR:-}"
[[ -n "$root" ]] || root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || true
[[ -n "$root" ]] || root="${cwd:-$PWD}"
root="${root%/}"

owners="$root/OWNERS"
[[ -f "$owners" ]] || deny "brak pliku $owners."

# Wzorzec OWNERS → regex (ERE): ** = dowolne katalogi, * = znaki bez „/”.
glob_to_regex() {
  local g="$1" out="" i c n
  for ((i = 0; i < ${#g}; i++)); do
    c="${g:i:1}"
    if [[ "$c" == "*" ]]; then
      n="${g:i+1:1}"
      if [[ "$n" == "*" ]]; then
        if [[ "${g:i+2:1}" == "/" ]]; then out+="(.*/)?"; ((i += 2)); else out+=".*"; ((i += 1)); fi
      else
        out+="[^/]*"
      fi
    elif [[ "$c" =~ [].[^$+?(){}|\\] ]]; then
      out+="\\$c"
    else
      out+="$c"
    fi
  done
  printf '^%s$' "$out"
}

owner_of() {
  local rel="$1" who="" r p re
  while read -r r p _; do
    [[ -z "$r" || "$r" == \#* ]] && continue
    re=$(glob_to_regex "$p")
    [[ "$rel" =~ $re ]] && who="$r"
  done <"$owners"
  printf '%s' "${who:-MAIN}"
}

while IFS= read -r p; do
  [[ -n "$p" ]] || continue
  orig="$p"
  p="${p#file://}"
  [[ "$p" == /* ]] || p="${cwd:-$root}/$p"
  while [[ "$p" == *"/./"* ]]; do p="${p//\/.\//\/}"; done
  while [[ "$p" == *"//"* ]]; do p="${p//\/\//\/}"; done
  case "$p" in
    */../*|*/..) deny "ścieżka z '..' jest niedozwolona: $orig" ;;
  esac
  # Pliki poza repo (np. scratchpad, pamięć agenta) nie podlegają OWNERS.
  [[ "$p" == "$root/"* ]] || continue
  rel="${p#"$root"/}"
  who=$(owner_of "$rel")
  [[ "$who" == "$role" ]] || deny "$rel należy do $who, nie do $role. Zmianę zgłoś prośbą w docs/requests/$role-do-$who-<nr>.md (z gotowym diffem) i pracuj na zaślepce."
done <<<"$paths"

exit 0
