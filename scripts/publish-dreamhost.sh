#!/usr/bin/env bash
# Publish the site to Dreamhost.
#
#   scripts/publish-dreamhost.sh user@server.dreamhost.com:refugelarp.org        preview only
#   scripts/publish-dreamhost.sh user@server.dreamhost.com:refugelarp.org --go   back up, then upload
#
# Publishes what is committed on origin/main (or PUBLISH_REF). It never deletes files on the server.
set -euo pipefail

dest=${1:?"usage: $0 user@host:folder [--go]"}
dest=${dest%/}
go=${2:-}
[[ -z $go || $go == --go ]] || { echo "unknown option: $go" >&2; exit 1; }

cd "$(dirname "$0")/.."
ref=${PUBLISH_REF:-origin/main}
git fetch --quiet origin main

site=$(mktemp -d)
trap 'rm -rf "$site"' EXIT
git archive "$ref" -- '*.html' site.css site.js hold.js halo images documents | tar -x -C "$site"

upload=(rsync --recursive --links --checksum --chmod=D755,F644 --itemize-changes)

if [[ $go != --go ]]; then
  "${upload[@]}" --dry-run "$site/" "$dest/"
  echo "Preview only. Nothing changed. Lines above are files that would be uploaded."
  exit 0
fi

backup=none
if [[ -z ${NO_BACKUP:-} ]]; then
  backup="$HOME/refugelarp-backups/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$backup"
  echo "Backing up the server to $backup"
  rsync --recursive --links --times "$dest/" "$backup/"
fi

"${upload[@]}" "$site/" "$dest/"
echo "Published $(git rev-parse --short "$ref"). Backup: $backup"
