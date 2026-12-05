#!/usr/bin/env bash
# Wymuszona komenda SSH dla klucza CI (GitHub Actions). Leży na VM: /opt/rozswietl/deploy-hook.sh.
# authorized_keys: command="/opt/rozswietl/deploy-hook.sh",restrict ssh-ed25519 … rozswietl-ci
# Klucz CI nie dostaje powłoki ani tuneli; może tylko:
#   load          obraz gry ze stdin (docker save | gzip); przyjmuje wyłącznie tagi rozswietl-zory:<sha7-12>
#   config        tar ze stdin; rozpakowuje tylko docker-compose.yml i Caddyfile
#   up <tag>      przełącza APP_TAG w .env i robi docker compose up -d (zostawia 3 ostatnie obrazy)
#   status        docker compose ps
# Uwaga: kto może wdrożyć obraz i compose, ten może uruchomić dowolny kontener. Chroń sekret VM_SSH_KEY w GitHub.
set -euo pipefail
dir="${DEPLOY_DIR:-/opt/rozswietl}"
image=rozswietl-zory
tag_re='^[0-9a-f]{7,12}$'

die() { printf '[deploy-hook] BŁĄD: %s\n' "$*" >&2; exit 1; }
read -r -a args <<<"${SSH_ORIGINAL_COMMAND:-}"
cmd="${args[0]:-}"
[[ "$cmd" == up ]] && expected=2 || expected=1
[[ ${#args[@]} -eq "$expected" ]] || die "zła liczba argumentów: '${SSH_ORIGINAL_COMMAND:-}'"

tmp=$(mktemp -d)
trap 'rm -f "$tmp"/image.tar "$tmp"/manifest.json "$tmp"/docker-compose.yml "$tmp"/Caddyfile; rmdir "$tmp"' EXIT

case "$cmd" in
  load)
    gunzip > "$tmp/image.tar"
    tar -xOf "$tmp/image.tar" manifest.json > "$tmp/manifest.json" || die "brak manifest.json w archiwum obrazu"
    # Każdy tag w archiwum musi być rozswietl-zory:<sha>, żeby nie podmienić np. obrazu postgres albo caddy.
    python3 - "$tmp/manifest.json" "$image" "$tag_re" <<'PY' || die "archiwum zawiera niedozwolone tagi"
import json, re, sys
tags = [t for m in json.load(open(sys.argv[1])) for t in (m.get("RepoTags") or [])]
ok = tags and all(re.fullmatch(re.escape(sys.argv[2]) + ":" + sys.argv[3].strip("^$"), t) for t in tags)
print("Tagi:", ", ".join(tags) or "brak")
sys.exit(0 if ok else 1)
PY
    docker load -i "$tmp/image.tar" ;;
  config)
    tar -x -C "$tmp" -f - docker-compose.yml Caddyfile || die "archiwum musi zawierać docker-compose.yml i Caddyfile"
    install -m 644 "$tmp/docker-compose.yml" "$dir/docker-compose.yml"
    install -m 644 "$tmp/Caddyfile" "$dir/Caddyfile"
    echo "config OK" ;;
  up)
    tag="${args[1]}"
    [[ "$tag" =~ $tag_re ]] || die "niedozwolony tag: $tag"
    docker image inspect "$image:$tag" >/dev/null 2>&1 || die "brak obrazu $image:$tag na VM (najpierw load)"
    cd "$dir"
    sed -i "s/^APP_TAG=.*/APP_TAG=$tag/" .env
    docker compose up -d --remove-orphans
    docker images "$image" --format '{{.CreatedAt}}|{{.Tag}}' | sort -r | tail -n +4 | cut -d'|' -f2 \
      | xargs -r -I{} docker rmi "$image:{}" >/dev/null 2>&1 || true
    echo "up OK: $tag" ;;
  status)
    cd "$dir" && docker compose ps ;;
  *) die "niedozwolona komenda: '${SSH_ORIGINAL_COMMAND:-}' (load, config, up <tag>, status)" ;;
esac
