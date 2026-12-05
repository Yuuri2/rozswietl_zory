#!/usr/bin/env bash
# Test funkcjonalny API na działającym backendzie: pełna pętla gry przez HTTP (curl + jq).
# Użycie: ./scripts/smoke-api.sh [BASE_URL]   (domyślnie http://localhost:8080)
# Tworzy 2 nowych graczy o losowych nickach i jedną gildię. Nie czyści danych (baza dev).
# Wynik: SMOKE OK (kod 0) albo lista FAIL (kod 1).
set -uo pipefail
BASE="${1:-http://localhost:8080}"
FAILS=0
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

# req METHOD PATH [TOKEN] [JSON] → ustawia $CODE, ciało w $TMP
req() {
  local args=(-s -o "$TMP" -w '%{http_code}' -X "$1" "$BASE$2" -H 'Content-Type: application/json')
  [[ -n "${3:-}" ]] && args+=(-H "X-Player-Token: $3")
  [[ -n "${4:-}" ]] && args+=(--data "$4")
  CODE="$(curl "${args[@]}")"
}
body() { jq -r "$1" "$TMP"; }
check() { # check OPIS OCZEKIWANE FAKTYCZNE
  if [[ "$2" == "$3" ]]; then echo "ok   $1"; else echo "FAIL $1: oczekiwano '$2', jest '$3' — $(head -c 300 "$TMP")"; FAILS=$((FAILS+1)); fi
}

echo "== Dane statyczne (R2, R22, R23)"
req GET /api/hexes;  check "GET /api/hexes → 200" 200 "$CODE"
check "siatka res 9" 9 "$(body .resolution)"
CELLS="$(jq -c .cells "$TMP")"
check "siatka 500–800 komórek" true "$(jq 'length >= 500 and length <= 800' <<<"$CELLS")"
req GET /api/zorki;  check "GET /api/zorki → 200" 200 "$CODE"
check "32 Żorki" 32 "$(body length)"
ZID="$(body '.[0].id')"; ZHEX="$(body '.[0].hex')"
ZHEXES="$(jq -c '[.[].hex]' "$TMP")"
req GET /data/hexes.json; check "GET /data/hexes.json → 200" 200 "$CODE"

echo "== Konto (R20)"
SUF="$RANDOM$RANDOM"; NA="sA${SUF:0:8}"; NB="sB${SUF:0:8}"
req POST /api/players "" "{\"nick\":\"$NA\"}"; check "rejestracja A → 201" 201 "$CODE"; TA="$(body .token)"
req POST /api/players "" "{\"nick\":\"$NB\"}"; check "rejestracja B → 201" 201 "$CODE"; TB="$(body .token)"
req POST /api/players "" "{\"nick\":\"$NA\"}"; check "zajęty nick → 409" 409 "$CODE"; check "kod NICK_TAKEN" NICK_TAKEN "$(body .error)"
req POST /api/players "" '{"nick":"ab"}';     check "nick 2 znaki → 400 INVALID" "400 INVALID" "$CODE $(body .error)"
req GET /api/me;                                check "brak tokenu → 401" 401 "$CODE"
req GET /api/me "$TA";                          check "GET /api/me → 200" 200 "$CODE"
check "nowy gracz: saldo 0" 0 "$(body '.balance|floor')"

echo "== Eventy (R7)"
req GET /api/events "$TA"; check "GET /api/events → 200" 200 "$CODE"
check "5 aktywnych eventów" 5 "$(body length)"
EHEXES="$(jq -c '[.[].hex]' "$TMP")"

# Wolny heks: nie Żorek, nie event, nie zajęty.
req GET /api/territory "$TA"; OWNED="$(jq -c '[.[].hex]' "$TMP")"
H="$(jq -rn --argjson c "$CELLS" --argjson z "$ZHEXES" --argjson e "$EHEXES" --argjson o "$OWNED" \
  '($c - $z - $e - $o) | .[(now|floor) % length]')"
H2="$(jq -rn --argjson c "$CELLS" --argjson z "$ZHEXES" --argjson e "$EHEXES" --argjson o "$OWNED" --arg h "$H" \
  '($c - $z - $e - $o - [$h]) | .[((now|floor) + 7) % length]')"
echo "   wolny heks testowy: $H, heks Żorka: $ZHEX (id $ZID)"

echo "== Wizyty i mgła (R3, R4, R6, R24)"
req POST /api/visits "$TA" "{\"hex\":\"$H\",\"accuracy\":20}"; check "wizyta → 200" 200 "$CODE"
check "odkrycie: accepted, discovered, +10" "true true 10" "$(body '"\(.accepted) \(.discovered) \(.points|floor)"')"
req POST /api/visits "$TA" "{\"hex\":\"$H\",\"accuracy\":20}"; check "ponowna wizyta → 0 pkt" 0 "$(body '.points|floor')"
req POST /api/visits "$TA" "{\"hex\":\"$H\",\"accuracy\":51}"; check "accuracy 51 → 400 INVALID" "400 INVALID" "$CODE $(body .error)"
req POST /api/visits "$TA" '{"hex":"891f1d48177ffff","accuracy":10}'; check "heks spoza Żor → 400 NOT_IN_CITY" "400 NOT_IN_CITY" "$CODE $(body .error)"
req GET /api/me/revealed "$TA"; check "revealed zawiera heks" true "$(jq --arg h "$H" '[.hexes[].hex] | index($h) != null' "$TMP")"

echo "== Przejęcie i ulepszenie (R10, R12)"
req POST "/api/hexes/$H2/claim" "$TA"; check "przejęcie bez obecności → 403 NOT_PRESENT" "403 NOT_PRESENT" "$CODE $(body .error)"
req POST "/api/hexes/$H/claim" "$TA";    check "przejęcie wolnego heksa → 200" 200 "$CODE"
check "poziom 0, 5 pkt/h, obrona 50" "0 5 50" "$(body '"\(.level) \(.incomePerHour|floor) \(.defense|floor)"')"
req POST "/api/hexes/$H/upgrade" "$TA" '{"path":"INCOME"}'; check "ulepszenie bez salda → 409 NOT_ENOUGH_POINTS" "409 NOT_ENOUGH_POINTS" "$CODE $(body .error)"

echo "== Żorek (R8, R19)"
req POST /api/visits "$TA" "{\"hex\":\"$ZHEX\",\"accuracy\":15}"; check "wizyta w heksie Żorka → 200" 200 "$CODE"
req POST "/api/zorki/$ZID/collect" "$TA"; check "odbiór Żorka → 200" 200 "$CODE"
check "odbiór: 50 pkt, pierwszy raz" "50 true" "$(body '"\(.points|floor) \(.firstTime)"')"
check "cooldown Żorka 12 h" true "$(body '((.nextAt | sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601) - now) | . > 11.9*3600 and . < 12.1*3600')"
req POST "/api/zorki/$ZID/collect" "$TA"; check "ponowny odbiór → 409 COOLDOWN" "409 COOLDOWN" "$CODE $(body .error)"
req POST "/api/hexes/$ZHEX/claim" "$TA"; ZCLAIM="$CODE"
[[ "$CODE" == 200 || "$(body .error)" == NOT_FREE ]] && ZOK=true || ZOK=false
check "przejęcie heksa Żorka → 200 (albo NOT_FREE, gdy już zajęty)" true "$ZOK"
[[ "$ZCLAIM" == 200 ]] && req DELETE "/api/hexes/$ZHEX" "$TA"
req GET /api/me "$TA"; check "kolekcja zawiera Żorka" true "$(jq --arg z "$ZID" '.collection | has($z)' "$TMP")"
check "cooldown Żorka w Me" true "$(jq --arg z "$ZID" '.cooldowns | has($z)' "$TMP")"
BAL="$(body '.balance|floor')"; check "saldo = suma (bez wydatków)" "$(body '.total|floor')" "$BAL"

req POST "/api/hexes/$H/upgrade" "$TA" '{"path":"INCOME"}'; check "ulepszenie INCOME → 200" 200 "$CODE"
check "poziom 1, 7.5 pkt/h, saldo −50" "1 7.5 $((BAL-50))" "$(body '"\(.hex.level) \(.hex.incomePerHour) \(.balance|floor)"')"
req POST "/api/hexes/$H/upgrade" "$TA" '{"path":"DEFENSE"}'; check "zmiana ścieżki → 409 PATH_LOCKED" "409 PATH_LOCKED" "$CODE $(body .error)"
req GET /api/me "$TA"; check "Me.hexes zawiera heks" true "$(jq --arg h "$H" '[.hexes[].hex] | index($h) != null' "$TMP")"

echo "== Atak (R13)"
req POST /api/visits "$TB" "{\"hex\":\"$H\",\"accuracy\":20}"; check "B: wizyta w heksie A → +10" 10 "$(body '.points|floor')"
req POST "/api/hexes/$H/claim" "$TB"; check "B: przejęcie zajętego → 409 NOT_FREE" "409 NOT_FREE" "$CODE $(body .error)"
req POST "/api/hexes/$H/attack" "$TB" '{"points":11}'; check "B: atak > saldo → 409 NOT_ENOUGH_POINTS" "409 NOT_ENOUGH_POINTS" "$CODE $(body .error)"
req POST "/api/hexes/$H/attack" "$TB" '{"points":5}'; check "B: atak 5 na obronę 50 → 200" 200 "$CODE"
check "atak: porażka, uszkodzenia 5, saldo 5" "false 5 5" "$(body '"\(.captured) \(.damage|floor) \(.balance|floor)"')"

echo "== Gildie i terytorium (R15–R17)"
req POST /api/guilds "$TA" "{\"name\":\"Gildia $SUF\"}"; check "A zakłada gildię → 201" 201 "$CODE"; CODEG="$(body .code)"
req POST /api/guilds "$TA" "{\"name\":\"Druga $SUF\"}"; check "druga gildia → 409 ALREADY_IN_GUILD" "409 ALREADY_IN_GUILD" "$CODE $(body .error)"
req GET /api/territory "$TB"; check "terytorium dla obcego: ownerNick null" null "$(jq -r --arg h "$H" '.[] | select(.hex==$h) | .ownerNick' "$TMP")"
req POST /api/guilds/join "$TB" "{\"code\":\"$CODEG\"}"; check "B dołącza kodem → 200" 200 "$CODE"
check "gildia ma 2 członków" 2 "$(body '.members | length')"
req POST /api/guilds/join "$TB" '{"code":"ZZZZZZ"}'; check "zły kod / już w gildii → 4xx" true "$([[ $CODE == 4* ]] && echo true || echo false)"
req GET /api/territory "$TB"; check "terytorium dla swojej gildii: nick A" "$NA" "$(jq -r --arg h "$H" '.[] | select(.hex==$h) | .ownerNick' "$TMP")"
req POST "/api/hexes/$H/attack" "$TB" '{"points":1}'; check "atak na własną gildię → 409 SAME_GUILD" "409 SAME_GUILD" "$CODE $(body .error)"
req GET /api/guilds/mine "$TA"; check "GET /api/guilds/mine → 200" 200 "$CODE"

echo "== Ranking (R18)"
req GET /api/ranking "$TA"; check "GET /api/ranking → 200" 200 "$CODE"
check "ranking ma graczy i gildie" true "$(body '(.players|length) > 0 and (.guilds|length) > 0')"

echo "== Porzucenie i sprzątanie (R14)"
req DELETE "/api/hexes/$H" "$TA"; check "porzucenie → 204" 204 "$CODE"
req POST /api/guilds/leave "$TB"; check "B wychodzi z gildii → 204" 204 "$CODE"
req POST /api/guilds/leave "$TA"; check "A (ostatni) wychodzi → 204" 204 "$CODE"
req GET /api/guilds/mine "$TA"; check "A bez gildii → 404" 404 "$CODE"

echo
if [[ $FAILS -eq 0 ]]; then echo "SMOKE OK"; else echo "SMOKE FAIL: $FAILS"; exit 1; fi
