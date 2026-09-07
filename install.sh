#!/usr/bin/env bash
# install.sh - Install ymode into Claude Code, Cursor, and Codex.
#
# Runs interactively from a terminal, or non-interactively with flags. Needs
# only bash 3.2 or newer. One step, building the Codex plugin with
# tools/build-codex.ts, needs bun or Node.js 22.18 or newer; without either,
# Codex gets the skills linked into its skills directory instead.
#
#   ./install.sh                                  interactive
#   ./install.sh --harness claude cursor codex -y  user-level, no prompts
#   ./install.sh --project ~/code/app --harness claude
#   ./install.sh --uninstall --harness cursor
#
# Exit codes: 0 done, 1 a harness failed, 2 usage error, 130 aborted.

set -euo pipefail

PLUGIN_NAME="ymode"
MARKETPLACE_NAME="ymode"
VALID_HARNESSES="claude cursor codex"

# ------------------------------------------------------------------ output --

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-dumb}" != "dumb" ]; then
  B=$'\033[1m' D=$'\033[2m' R=$'\033[31m' G=$'\033[32m' Y=$'\033[33m' C=$'\033[36m' N=$'\033[0m'
else
  B="" D="" R="" G="" Y="" C="" N=""
fi

say()  { printf '%s\n' "$*"; }
ok()   { printf '%s+%s %s\n' "$G" "$N" "$*"; }
note() { printf '%s  %s%s\n' "$D" "$*" "$N"; }
warn() { printf '%s!%s %s\n' "$Y" "$N" "$*" >&2; }
fail() { printf '%sx%s %s\n' "$R" "$N" "$*" >&2; }
die()  { fail "$@"; exit 1; }
usage_error() { fail "$@"; printf 'Run %s --help for usage.\n' "${0##*/}" >&2; exit 2; }

usage() {
  cat <<EOF
Install ymode into Claude Code, Cursor, and Codex.

Usage: ${0##*/} [options]

Without --harness the script is interactive: it detects the harnesses on this
machine, lets you pick, asks for the scope, and confirms before changing
anything.

Options:
  --harness NAME...  Harnesses to install: claude, cursor, codex.
                     Repeatable, space or comma separated.
  --project DIR      Project scope: link the skills into DIR/.claude/skills,
                     DIR/.cursor/skills, and DIR/.agents/skills instead of
                     registering user-level plugins.
  --dry-run          Show every command and link that would run; change nothing.
  -y, --yes          Skip confirmations (also accepts duplicate-link cleanup).
  --uninstall        Remove what an earlier run installed.
  --data-dir DIR     Where the Codex plugin build lives
                     (default: \${XDG_DATA_HOME:-~/.local/share}/ymode).
  -h, --help         Show this help.

User-level installs:
  Claude Code  registers this checkout as a local marketplace and installs
               $PLUGIN_NAME@$MARKETPLACE_NAME (claude plugin marketplace add, claude plugin install).
  Cursor       symlinks this checkout to ~/.cursor/plugins/local/$PLUGIN_NAME.
  Codex        builds the Codex plugin with tools/build-codex.ts into the data
               directory, registers it as a local marketplace, and installs it.

Re-running updates an existing install. When the claude or codex CLI is not on
PATH, or neither bun nor Node.js 22.18+ is found for the Codex build, that
harness gets the skills linked into its user skills directory instead.
EOF
}

# ------------------------------------------------------------------- paths --

abs_dir() { (cd "$1" >/dev/null 2>&1 && pwd -P); }

# Physical path of a directory that may not exist yet. Fails when something
# that is not a directory sits where a parent should be (as tools/install.ts).
physical_path() {
  local p="$1" suffix=""
  while [ "$p" != "/" ] && [ "${p%/}" != "$p" ]; do p="${p%/}"; done
  while [ ! -d "$p" ]; do
    if [ -e "$p" ] || [ -L "$p" ]; then return 1; fi
    case "$p" in */*) ;; *) p="./$p";; esac
    suffix="/${p##*/}$suffix"
    p="${p%/*}"
    [ -n "$p" ] || p="/"
  done
  printf '%s%s\n' "$(abs_dir "$p")" "$suffix"
}

expand_tilde() {
  case "$1" in
    "~") printf '%s\n' "$HOME";;
    [~]/*) printf '%s%s\n' "$HOME" "${1#\~}";;
    *) printf '%s\n' "$1";;
  esac
}

# inside PATH DIR: PATH equals DIR or lies below it (both physical).
inside() { case "$1/" in "$2"/*) return 0;; esac; return 1; }

# link_resolves_to LINK DIR: LINK is a symlink whose target is the directory DIR.
link_resolves_to() {
  [ -L "$1" ] && [ -d "$1" ] || return 1
  [ "$(abs_dir "$1")" = "$(abs_dir "$2")" ]
}

is_dangling() { [ -L "$1" ] && [ ! -e "$1" ]; }

# relpath FROM_DIR TO: relative path from FROM_DIR to TO (absolute, physical).
# Pure bash because realpath and readlink -f are missing on older macOS.
relpath() {
  local from="${1%/}" to="${2%/}" up="" common rest
  [ -n "$from" ] || from="/"
  [ -n "$to" ] || to="/"
  if [ "$from" = "$to" ]; then printf '.\n'; return 0; fi
  common="$from"
  while [ "$common" != "/" ]; do
    case "$to/" in "$common"/*) break;; esac
    common="${common%/*}"
    [ -n "$common" ] || common="/"
    up="${up}../"
  done
  rest="${to#"$common"}"
  rest="${rest#/}"
  if [ -z "$rest" ]; then printf '%s\n' "${up%/}"; else printf '%s%s\n' "$up" "$rest"; fi
}

# ---------------------------------------------------------------- commands --

DRY_RUN=0

show_cmd() {
  local q="" a prefix='$'
  for a in "$@"; do q="$q $(printf '%q' "$a")"; done
  [ "$DRY_RUN" = 1 ] && prefix='(dry-run) $'
  printf '%s  %s%s%s\n' "$D" "$prefix" "$q" "$N"
}

run() {
  show_cmd "$@"
  if [ "$DRY_RUN" = 1 ]; then return 0; fi
  "$@"
}

# Like run, but hides the command's output unless it fails.
run_quiet() {
  show_cmd "$@"
  if [ "$DRY_RUN" = 1 ]; then return 0; fi
  local out status=0
  out="$("$@" 2>&1)" || status=$?
  if [ "$status" -ne 0 ]; then printf '%s\n' "$out" >&2; return "$status"; fi
  return 0
}

# write_file PATH: writes stdin to PATH (dry-run: reports and discards).
write_file() {
  if [ "$DRY_RUN" = 1 ]; then note "(dry-run) would write $1"; cat >/dev/null; return 0; fi
  cat >"$1"
}

# ----------------------------------------------------------------- package --

SCRIPT="${BASH_SOURCE[0]:-}"
if [ -z "$SCRIPT" ] || [ ! -f "$SCRIPT" ]; then
  die "Run this script from the ymode checkout (./install.sh). Piping it into bash is not supported."
fi
ROOT="$(abs_dir "$(dirname "$SCRIPT")")"
for required in skills/ymode/SKILL.md .claude-plugin/plugin.json .claude-plugin/marketplace.json \
                .cursor-plugin/plugin.json .codex-plugin/plugin.json tools/build-codex.ts tools/shared.ts; do
  [ -e "$ROOT/$required" ] || die "Not a complete ymode package: $ROOT/$required is missing"
done
VERSION="$(sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/.claude-plugin/plugin.json" | head -n 1)"
[ -n "$VERSION" ] || die "Could not read the version from $ROOT/.claude-plugin/plugin.json"

# --------------------------------------------------------------- arguments --

HARNESSES=""
PROJECT=""
YES=0
UNINSTALL=0
DATA_DIR="${YMODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/ymode}"

add_harness() {
  local name
  for name in $(printf '%s' "$1" | tr ',' ' '); do
    case "$name" in
      claude|cursor|codex) ;;
      *) usage_error "Unknown harness '$name'. Valid names: $VALID_HARNESSES";;
    esac
    case " $HARNESSES " in
      *" $name "*) ;;
      *) HARNESSES="${HARNESSES:+$HARNESSES }$name";;
    esac
  done
}

while [ $# -gt 0 ]; do
  case "$1" in
    --harness)
      shift
      if [ $# -eq 0 ] || [ "${1#-}" != "$1" ]; then usage_error "--harness needs one or more of: $VALID_HARNESSES"; fi
      while [ $# -gt 0 ] && [ "${1#-}" = "$1" ]; do add_harness "$1"; shift; done;;
    --harness=*) add_harness "${1#--harness=}"; shift;;
    --project) [ $# -ge 2 ] || usage_error "--project needs a directory"; PROJECT="$2"; shift 2;;
    --project=*) PROJECT="${1#--project=}"; shift;;
    --data-dir) [ $# -ge 2 ] || usage_error "--data-dir needs a directory"; DATA_DIR="$2"; shift 2;;
    --data-dir=*) DATA_DIR="${1#--data-dir=}"; shift;;
    --dry-run) DRY_RUN=1; shift;;
    -y|--yes) YES=1; shift;;
    --uninstall) UNINSTALL=1; shift;;
    -h|--help) usage; exit 0;;
    *) usage_error "Unknown argument: $1";;
  esac
done

if [ -n "$PROJECT" ]; then
  PROJECT="$(expand_tilde "$PROJECT")"
  [ -d "$PROJECT" ] || usage_error "Project directory does not exist: $PROJECT"
  PROJECT="$(abs_dir "$PROJECT")"
fi
DATA_DIR="$(expand_tilde "$DATA_DIR")"
[ -n "$DATA_DIR" ] || usage_error "--data-dir needs a directory"

# ---------------------------------------------------------------- terminal --

INTERACTIVE=0
if [ -t 0 ] || [ -t 1 ] || [ -t 2 ]; then
  if ( : </dev/tty ) 2>/dev/null; then
    exec 3</dev/tty 4>/dev/tty
    INTERACTIVE=1
    trap 'printf "\033[?25h" >&4 2>/dev/null || true' EXIT
  fi
fi

# shellcheck disable=SC2059
ui() { printf "$@" >&4; }

# confirm PROMPT DEFAULT: DEFAULT (yes|no) applies when no terminal is
# available. --yes always answers yes.
confirm() {
  local ans
  if [ "$YES" = 1 ]; then return 0; fi
  if [ "$INTERACTIVE" != 1 ]; then [ "$2" = yes ]; return; fi
  ui '%s%s%s [Y/n] ' "$B" "$1" "$N"
  IFS= read -r ans <&3 || return 1
  case "$ans" in ""|y|Y|yes|Yes|YES) return 0;; *) return 1;; esac
}

# ---------------------------------------------------------------------- os --

OS=unknown
detect_os() {
  local u
  u="$(uname -s 2>/dev/null || echo unknown)"
  case "$u" in
    Darwin) OS=macos;;
    Linux) if grep -qi microsoft /proc/version 2>/dev/null; then OS=wsl; else OS=linux; fi;;
    MINGW*|MSYS*|CYGWIN*)
      OS=windows-bash
      # Ask MSYS for real symlinks; without Developer Mode ln -s then fails loudly.
      export MSYS="${MSYS:-}${MSYS:+ }winsymlinks:nativestrict";;
    *) OS=unknown;;
  esac
}

symlink_hint() {
  if [ "$OS" = windows-bash ]; then
    warn "Symlinks on Windows need Developer Mode (Settings > System > For developers) or an elevated shell."
  fi
}

# --------------------------------------------------------------- detection --

CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
CODEX_DIR="${CODEX_HOME:-$HOME/.codex}"
CURSOR_DIR="$HOME/.cursor"
CURSOR_LOCAL="$CURSOR_DIR/plugins/local"

KEYS=(claude cursor codex)
LABELS=("Claude Code" "Cursor" "Codex")
STATUS=(missing missing missing)
DETAIL=("" "" "")
SELECTED=(0 0 0)
MODE=("" "" "")      # plugin | skills
DEST=("" "" "")      # skills destination when MODE is skills
WHY=("" "" "")       # why skills mode was chosen

has() { command -v "$1" >/dev/null 2>&1; }

indexes() { local i=0; while [ "$i" -lt "${#KEYS[@]}" ]; do printf '%s ' "$i"; i=$((i + 1)); done; }

index_of() { case "$1" in claude) echo 0;; cursor) echo 1;; codex) echo 2;; esac; }

# A runtime that runs tools/build-codex.ts as written: bun, or a Node.js that
# strips types itself (22.18 and 23.6 or newer). Each candidate is probed, since
# a command on PATH is not always a working one.
RUNTIME=""
RUNTIME_VERSION=""
NODE_PROBE='const [major, minor] = process.versions.node.split(".").map(Number); if (major > 23 || (major === 23 && minor >= 6) || (major === 22 && minor >= 18)) console.log(process.versions.node); else process.exit(1);'
find_runtime() {
  local path v
  [ -z "$RUNTIME" ] || return 0
  if path="$(command -v bun 2>/dev/null)" && v="$("$path" --version 2>/dev/null)"; then
    RUNTIME="$path"; RUNTIME_VERSION="bun $v"; return 0
  fi
  if path="$(command -v node 2>/dev/null)" && v="$("$path" -e "$NODE_PROBE" 2>/dev/null)"; then
    RUNTIME="$path"; RUNTIME_VERSION="node $v"; return 0
  fi
  return 1
}

detect_harnesses() {
  local v signals=""
  if has claude; then
    v="$(claude --version 2>/dev/null | head -n 1 | sed 's/ (Claude Code)//' || true)"
    STATUS[0]=ready; DETAIL[0]="claude ${v:-found}"
  elif [ -d "$CLAUDE_DIR" ]; then
    STATUS[0]=partial; DETAIL[0]="config in $CLAUDE_DIR, claude CLI not on PATH"
  else
    DETAIL[0]="not found"
  fi

  if [ -d /Applications/Cursor.app ]; then signals="Cursor.app"; fi
  if has cursor || has cursor-agent || has agent; then signals="${signals:+$signals, }CLI on PATH"; fi
  if [ -d "$CURSOR_DIR" ]; then signals="${signals:+$signals, }$CURSOR_DIR"; fi
  if [ -n "$signals" ]; then STATUS[1]=ready; DETAIL[1]="$signals"; else DETAIL[1]="not found"; fi

  if has codex; then
    v="$(codex --version 2>/dev/null | head -n 1 || true)"
    if find_runtime; then
      STATUS[2]=ready; DETAIL[2]="${v:-codex found}, $RUNTIME_VERSION ($RUNTIME)"
    else
      STATUS[2]=partial; DETAIL[2]="${v:-codex found}; bun or Node.js 22.18+ not found, needed to build the Codex plugin"
    fi
  elif [ -d "$CODEX_DIR" ]; then
    STATUS[2]=partial; DETAIL[2]="config in $CODEX_DIR, codex CLI not on PATH"
  else
    DETAIL[2]="not found"
  fi
}

plan_modes() {
  local i
  for i in $(indexes); do
    [ "${SELECTED[$i]}" = 1 ] || continue
    MODE[i]=""; DEST[i]=""; WHY[i]=""
    if [ -n "$PROJECT" ]; then
      MODE[i]=skills; WHY[i]="project scope"
      case "${KEYS[$i]}" in
        claude) DEST[i]="$PROJECT/.claude/skills";;
        cursor) DEST[i]="$PROJECT/.cursor/skills";;
        codex) DEST[i]="$PROJECT/.agents/skills";;
      esac
      continue
    fi
    case "${KEYS[$i]}" in
      claude)
        if has claude; then MODE[i]=plugin
        else MODE[i]=skills; DEST[i]="$CLAUDE_DIR/skills"; WHY[i]="claude CLI not on PATH"; fi;;
      cursor)
        MODE[i]=plugin;;
      codex)
        if has codex && find_runtime; then MODE[i]=plugin
        elif has codex; then MODE[i]=skills; DEST[i]="$CODEX_DIR/skills"; WHY[i]="bun or Node.js 22.18+ is needed to build the Codex plugin"
        else MODE[i]=skills; DEST[i]="$CODEX_DIR/skills"; WHY[i]="codex CLI not on PATH"; fi;;
    esac
  done
}

describe_action() {
  local i="$1"
  if [ "${MODE[$i]}" = plugin ] && [ "$UNINSTALL" = 1 ]; then
    case "${KEYS[$i]}" in
      claude) printf 'Uninstall %s and remove the local marketplace (claude plugin uninstall, marketplace remove)' "$PLUGIN_NAME@$MARKETPLACE_NAME";;
      cursor) printf 'Remove the symlink %s' "$CURSOR_LOCAL/$PLUGIN_NAME";;
      codex) printf 'Remove %s and its marketplace (codex plugin remove, marketplace remove); delete the build in %s' "$PLUGIN_NAME@$MARKETPLACE_NAME" "$DATA_DIR/codex-marketplace";;
    esac
  elif [ "${MODE[$i]}" = plugin ]; then
    case "${KEYS[$i]}" in
      claude) printf 'Install plugin %s from this checkout as a local marketplace (claude plugin marketplace add, plugin install)' "$PLUGIN_NAME@$MARKETPLACE_NAME";;
      cursor) printf 'Symlink %s -> %s' "$CURSOR_LOCAL/$PLUGIN_NAME" "$ROOT";;
      codex) printf 'Build the Codex plugin into %s, register it as a local marketplace, and install it (codex plugin marketplace add, plugin add)' "$DATA_DIR/codex-marketplace";;
    esac
  elif [ "$UNINSTALL" = 1 ]; then
    printf 'Remove skill links from %s' "${DEST[$i]}"
  else
    printf 'Link the skills into %s (%s)' "${DEST[$i]}" "${WHY[$i]}"
  fi
}

selected_keys() {
  local i out=""
  for i in $(indexes); do
    [ "${SELECTED[$i]}" = 1 ] && out="${out:+$out }${KEYS[$i]}"
  done
  printf '%s\n' "$out"
}

# ------------------------------------------------------------------ picker --

draw_row() {
  local i="$1" cur="$2" mark="[ ]" ptr="  " col="$D"
  [ "${SELECTED[$i]}" = 1 ] && mark="[${G}x${N}]"
  [ "$i" = "$cur" ] && ptr="${C}>${N} "
  case "${STATUS[$i]}" in ready) col="$G";; partial) col="$Y";; esac
  ui '\033[2K\r%s%s %-12s %s%-8s%s %s\n' "$ptr" "$mark" "${LABELS[$i]}" "$col" "${STATUS[$i]}" "$N" "${DETAIL[$i]}"
}

toggle_all() {
  local i all=1
  for i in $(indexes); do [ "${SELECTED[$i]}" = 1 ] || all=0; done
  for i in $(indexes); do if [ "$all" = 1 ]; then SELECTED[i]=0; else SELECTED[i]=1; fi; done
}

picker() {
  local n="${#KEYS[@]}" cur=0 i key rest drawn=0 verb="install into"
  [ "$UNINSTALL" = 1 ] && verb="remove from"
  ui '\n%sSelect the harnesses to %s%s  %sarrows/jk move, space toggles, a all, enter confirms, q quits%s\n' "$B" "$verb" "$N" "$D" "$N"
  ui '\033[?25l'
  while :; do
    if [ "$drawn" = 1 ]; then ui '\033[%dA' "$n"; fi
    for i in $(indexes); do draw_row "$i" "$cur"; done
    drawn=1
    IFS= read -rsn1 key <&3 || key=q
    case "$key" in
      $'\033')
        rest=""
        IFS= read -rsn2 -t 1 rest <&3 || rest=""
        case "$rest" in
          '[A'|'OA') cur=$(( (cur + n - 1) % n ));;
          '[B'|'OB') cur=$(( (cur + 1) % n ));;
        esac;;
      k|K) cur=$(( (cur + n - 1) % n ));;
      j|J) cur=$(( (cur + 1) % n ));;
      ' ') if [ "${SELECTED[$cur]}" = 1 ]; then SELECTED[cur]=0; else SELECTED[cur]=1; fi;;
      a|A) toggle_all;;
      '') break;;
      q|Q) ui '\033[?25h'; say "Nothing changed."; exit 130;;
    esac
  done
  ui '\033[?25h'
}

ask_scope() {
  local ans path
  while :; do
    ui '\n%sWhere should ymode go?%s\n  1) Everywhere: user-level plugins (default)\n  2) One project: link the skills into a project directory\n%s>%s ' "$B" "$N" "$C" "$N"
    IFS= read -r ans <&3 || exit 130
    case "$ans" in
      ""|1) PROJECT=""; return 0;;
      2)
        while :; do
          ui 'Project directory (empty to go back): '
          IFS= read -r path <&3 || exit 130
          [ -n "$path" ] || break
          path="$(expand_tilde "$path")"
          if [ -d "$path" ]; then PROJECT="$(abs_dir "$path")"; return 0; fi
          ui '%sNot a directory: %s%s\n' "$R" "$path" "$N"
        done;;
      *) ui '%sPlease answer 1 or 2.%s\n' "$R" "$N";;
    esac
  done
}

# ------------------------------------------------------------------ skills --

LINKS_CREATED=0
LINKS_EXISTING=0

skill_names() {
  local d
  for d in "$ROOT"/skills/*/; do
    if [ -f "$d/SKILL.md" ]; then printf '%s\n' "$(basename "$d")"; fi
  done
  return 0
}

# link_skills DEST [check]: link every skill into DEST with the rules of
# tools/install.ts: check every target first, keep links that already point
# here, treat anything else as a conflict, create nothing on conflict, roll back
# on failure. With a second argument it only checks.
link_skills() {
  local dest="$1" check="${2:-}" dest_phys name target rel pending="" created=""
  LINKS_CREATED=0; LINKS_EXISTING=0
  if ! dest_phys="$(physical_path "$dest")"; then fail "Install parent is not a directory: $dest"; return 1; fi
  if inside "$dest_phys" "$ROOT/skills"; then fail "Install destination is inside the source skill tree: $dest"; return 1; fi
  for name in $(skill_names); do
    target="$dest/$name"
    if link_resolves_to "$target" "$ROOT/skills/$name"; then
      LINKS_EXISTING=$((LINKS_EXISTING + 1))
    elif [ -L "$target" ] || [ -e "$target" ]; then
      fail "Existing skill would be replaced: $target"
      return 1
    else
      pending="$pending $name"
    fi
  done
  for name in $pending; do LINKS_CREATED=$((LINKS_CREATED + 1)); done
  if [ -n "$check" ]; then return 0; fi
  if [ "$DRY_RUN" = 1 ]; then
    note "(dry-run) would link $LINKS_CREATED skill(s) into $dest ($LINKS_EXISTING already linked)"
    return 0
  fi
  if [ -n "$pending" ]; then mkdir -p "$dest"; fi
  for name in $pending; do
    rel="$(relpath "$dest_phys" "$ROOT/skills/$name")"
    if ! ln -s "$rel" "$dest/$name" 2>/dev/null; then
      for target in $created; do rm -f "$dest/$target"; done
      fail "Could not create the link $dest/$name"
      symlink_hint
      return 1
    fi
    created="$created $name"
  done
  return 0
}

# A dangling link whose text still ends in skills/<name> was ours before the checkout moved.
is_our_dangling_skill() {
  is_dangling "$1" || return 1
  case "$(readlink "$1")" in */skills/"$2"|*/skills/"$2"/) return 0;; esac
  return 1
}

# unlink_skills DEST: remove only links that point into this package.
unlink_skills() {
  local dest="$1" name target removed=0
  if [ ! -d "$dest" ]; then return 0; fi
  for name in $(skill_names); do
    target="$dest/$name"
    if link_resolves_to "$target" "$ROOT/skills/$name" || is_our_dangling_skill "$target" "$name"; then
      if [ "$DRY_RUN" != 1 ]; then rm "$target"; fi
      removed=$((removed + 1))
    fi
  done
  if [ "$DRY_RUN" != 1 ] && [ "$removed" -gt 0 ]; then rmdir "$dest" 2>/dev/null || true; fi
  LINKS_REMOVED=$removed
  if [ "$DRY_RUN" = 1 ] && [ "$removed" -gt 0 ]; then note "(dry-run) would remove $removed skill link(s) from $dest"; fi
  return 0
}
LINKS_REMOVED=0

count_our_skill_links() {
  local dir="$1" name count=0
  if [ -d "$dir" ]; then
    for name in $(skill_names); do
      if link_resolves_to "$dir/$name" "$ROOT/skills/$name"; then count=$((count + 1)); fi
    done
  fi
  printf '%s\n' "$count"
}

# Never leave plugin and standalone skill links in one client (README rule).
clean_duplicate_skills() {
  local dir="$1" label="$2" count
  count="$(count_our_skill_links "$dir")"
  [ "$count" -gt 0 ] || return 0
  warn "$label: $count ymode skill link(s) already in $dir would duplicate the plugin's skills."
  if confirm "Remove those links so only the plugin remains?" no; then
    unlink_skills "$dir"
    if [ "$DRY_RUN" != 1 ]; then ok "$label: removed $LINKS_REMOVED skill link(s) from $dir"; fi
  else
    warn "$label: keeping them; expect duplicate skill entries."
  fi
  return 0
}

# ------------------------------------------------------------- claude code --

claude_marketplace_registered() {
  claude plugin marketplace list 2>/dev/null | awk -v name="$MARKETPLACE_NAME" '
    { line = $0; gsub(/^[^A-Za-z0-9_.-]+/, "", line); gsub(/[[:space:]]+$/, "", line) }
    line == name { found = 1 }
    END { exit found ? 0 : 1 }'
}

# Prints the directory the registered marketplace points at, or nothing.
claude_marketplace_path() {
  claude plugin marketplace list 2>/dev/null | awk -v name="$MARKETPLACE_NAME" '
    { line = $0; gsub(/^[^A-Za-z0-9_.-]+/, "", line); gsub(/[[:space:]]+$/, "", line) }
    found && line ~ /^Source:/ { if (match(line, /\(.*\)/)) print substr(line, RSTART + 1, RLENGTH - 2); exit }
    found && line ~ /^[A-Za-z0-9_.-]+$/ { exit }
    line == name { found = 1 }' || true
}

# grep reads to EOF here on purpose: with pipefail, grep -q exiting at the first
# match can hit the writer with SIGPIPE and turn a positive answer into a failure.
claude_plugin_installed() {
  claude plugin list --json 2>/dev/null | grep "\"$PLUGIN_NAME@$MARKETPLACE_NAME\"" >/dev/null
}

# Prints the directory Claude Code copied the installed plugin into, or nothing.
claude_install_path() {
  claude plugin list --json 2>/dev/null | awk -v id="$PLUGIN_NAME@$MARKETPLACE_NAME" '
    /^[[:space:]]*\{/ { hit = 0; path = "" }
    $0 ~ ("\"id\"[[:space:]]*:[[:space:]]*\"" id "\"") { hit = 1 }
    /"installPath"[[:space:]]*:/ { path = $0; sub(/^[^:]*:[[:space:]]*"/, "", path); sub(/"[[:space:]]*,?[[:space:]]*$/, "", path) }
    /^[[:space:]]*\}/ && hit && path != "" { print path; exit }' | sed 's/\\\\/\\/g' || true
}

# Claude Code copies a plugin into its cache once per version, so a re-run at the
# same version leaves edited skills uninstalled. Skipped where diff lacks -x (busybox).
claude_cache_is_stale() {
  local cache status=0
  cache="$(claude_install_path)"
  [ -n "$cache" ] && [ -d "$cache" ] || return 1
  diff -x node_modules "$ROOT/LICENSE" "$ROOT/LICENSE" >/dev/null 2>&1 || return 1
  diff -rq -x node_modules -x .DS_Store "$ROOT" "$cache" >/dev/null 2>&1 || status=$?
  [ "$status" -eq 1 ]
}

install_claude_plugin() {
  local registered=0 path path_phys
  clean_duplicate_skills "$CLAUDE_DIR/skills" "Claude Code"
  if claude_marketplace_registered; then registered=1; fi
  if [ "$registered" = 1 ]; then
    path="$(claude_marketplace_path)"
    path_phys="$(abs_dir "$path" 2>/dev/null || printf '%s' "$path")"
    if [ -n "$path" ] && [ "$path_phys" != "$ROOT" ]; then
      warn "Claude Code: marketplace '$MARKETPLACE_NAME' points at $path, not this checkout; re-registering it."
      if claude_plugin_installed; then run_quiet claude plugin uninstall "$PLUGIN_NAME@$MARKETPLACE_NAME" || return 1; fi
      run_quiet claude plugin marketplace remove "$MARKETPLACE_NAME" || return 1
      registered=0
    fi
  fi
  if [ "$registered" = 1 ]; then
    run_quiet claude plugin marketplace update "$MARKETPLACE_NAME" || return 1
  else
    run_quiet claude plugin marketplace add "$ROOT" || return 1
  fi
  if [ "$registered" = 1 ] && claude_plugin_installed; then
    run_quiet claude plugin update "$PLUGIN_NAME@$MARKETPLACE_NAME" || return 1
    if claude_cache_is_stale; then
      warn "Claude Code: $PLUGIN_NAME@$MARKETPLACE_NAME is installed, but Claude Code's cached copy of version $VERSION differs from this checkout."
      warn "Claude Code: the cache refreshes only when the version changes. Bump \"version\" in the three plugin.json files and re-run, or test live with: claude --plugin-dir \"$ROOT\""
    else
      ok "Claude Code: $PLUGIN_NAME@$MARKETPLACE_NAME is installed and up to date (version $VERSION)"
    fi
  else
    run_quiet claude plugin install "$PLUGIN_NAME@$MARKETPLACE_NAME" || return 1
    ok "Claude Code: installed $PLUGIN_NAME@$MARKETPLACE_NAME (version $VERSION)"
  fi
  NEXT="$NEXT
- Claude Code: restart it or run /reload-plugins, then use /$PLUGIN_NAME:$PLUGIN_NAME.
  Claude Code caches the plugin per version. After editing skills, bump \"version\" in the
  three plugin.json files and re-run this installer, or test live with:
  claude --plugin-dir \"$ROOT\""
  return 0
}

uninstall_claude_plugin() {
  if claude_plugin_installed; then
    run_quiet claude plugin uninstall "$PLUGIN_NAME@$MARKETPLACE_NAME" || return 1
    ok "Claude Code: uninstalled $PLUGIN_NAME@$MARKETPLACE_NAME"
  else
    note "Claude Code: plugin $PLUGIN_NAME@$MARKETPLACE_NAME is not installed"
  fi
  if claude_marketplace_registered; then
    run_quiet claude plugin marketplace remove "$MARKETPLACE_NAME" || return 1
    ok "Claude Code: removed marketplace $MARKETPLACE_NAME"
  fi
  return 0
}

# ------------------------------------------------------------------ cursor --

install_cursor_plugin() {
  local target="$CURSOR_LOCAL/$PLUGIN_NAME" replaced=0
  clean_duplicate_skills "$CURSOR_DIR/skills" "Cursor"
  if link_resolves_to "$target" "$ROOT"; then
    ok "Cursor: already linked: $target -> $ROOT"
  else
    if is_dangling "$target"; then
      warn "Cursor: replacing the dangling link $target"
      run rm "$target"
      replaced=1
    fi
    if [ "$replaced" = 0 ] && { [ -L "$target" ] || [ -e "$target" ]; }; then
      fail "Cursor: $target exists and is not this checkout. Move it aside and re-run."
      return 1
    fi
    run mkdir -p "$CURSOR_LOCAL"
    if ! run ln -s "$ROOT" "$target"; then symlink_hint; return 1; fi
    ok "Cursor: linked $target -> $ROOT"
  fi
  NEXT="$NEXT
- Cursor: restart Cursor or run \"Developer: Reload Window\", then check Customize > Plugins.
  Whether the agent CLI reads ~/.cursor/plugins/local is undocumented; per session use:
  agent --plugin-dir \"$ROOT\""
  return 0
}

uninstall_cursor_plugin() {
  local target="$CURSOR_LOCAL/$PLUGIN_NAME"
  if link_resolves_to "$target" "$ROOT" || is_dangling "$target"; then
    run rm "$target"
    ok "Cursor: removed $target"
  elif [ -L "$target" ] || [ -e "$target" ]; then
    warn "Cursor: $target is not this checkout; left in place."
  else
    note "Cursor: $target is not present"
  fi
  return 0
}

# ------------------------------------------------------------------- codex --

codex_marketplace_root() {
  codex plugin marketplace list 2>/dev/null | sed -n "s/^${MARKETPLACE_NAME}[[:space:]]\{1,\}//p" | head -n 1 || true
}

write_codex_marketplace() {
  write_file "$1" <<EOF
{
  "name": "$MARKETPLACE_NAME",
  "interface": {
    "displayName": "Ymode"
  },
  "plugins": [
    {
      "name": "$PLUGIN_NAME",
      "source": {
        "source": "local",
        "path": "./plugins/$PLUGIN_NAME"
      },
      "policy": {
        "installation": "AVAILABLE",
        "authentication": "ON_INSTALL"
      },
      "category": "Productivity"
    }
  ]
}
EOF
}

# The new build lands in a staging directory and replaces the old one only once it
# is complete, so a failed rebuild leaves the installed plugin usable.
install_codex_plugin() {
  local mkt="$DATA_DIR/codex-marketplace" build staging marker mkt_phys root_now stamp
  build="$mkt/plugins/$PLUGIN_NAME"
  staging="$mkt/.staging"
  marker="$mkt/.generated-by-ymode-install"
  clean_duplicate_skills "$CODEX_DIR/skills" "Codex"
  if { [ -e "$build" ] || [ -L "$build" ]; } && [ ! -f "$marker" ]; then
    fail "Codex: $build exists but was not created by this installer (no $marker). Remove it or pass another --data-dir."
    return 1
  fi
  if ! mkt_phys="$(physical_path "$mkt")"; then fail "Codex: $mkt is not a usable directory"; return 1; fi
  run mkdir -p "$mkt/plugins" "$mkt/.agents/plugins" || return 1
  run rm -rf "$staging" || return 1
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  run_quiet "$RUNTIME" "$ROOT/tools/build-codex.ts" --output "$staging/$PLUGIN_NAME" --version "$VERSION+codex.local-$stamp" || return 1
  if [ -e "$build" ] || [ -L "$build" ]; then run rm -rf "$build" || return 1; fi
  run mv "$staging/$PLUGIN_NAME" "$build" || return 1
  run rmdir "$staging" || return 1
  write_codex_marketplace "$mkt/.agents/plugins/marketplace.json"
  if [ "$DRY_RUN" != 1 ]; then : >"$marker"; fi
  root_now="$(codex_marketplace_root)"
  if [ -n "$root_now" ]; then root_now="$(abs_dir "$root_now" 2>/dev/null || printf '%s' "$root_now")"; fi
  if [ -n "$root_now" ] && [ "$root_now" != "$mkt_phys" ]; then
    warn "Codex: marketplace '$MARKETPLACE_NAME' points at $root_now, not $mkt_phys; re-registering it."
    run_quiet codex plugin remove "$PLUGIN_NAME@$MARKETPLACE_NAME" --json || true
    run_quiet codex plugin marketplace remove "$MARKETPLACE_NAME" || return 1
    root_now=""
  fi
  if [ -z "$root_now" ]; then
    run_quiet codex plugin marketplace add "$mkt" || return 1
  else
    note "Codex: marketplace $MARKETPLACE_NAME already registered at $root_now"
  fi
  run_quiet codex plugin add "$PLUGIN_NAME@$MARKETPLACE_NAME" --json || return 1
  ok "Codex: installed $PLUGIN_NAME@$MARKETPLACE_NAME (build $VERSION+codex.local-$stamp)"
  NEXT="$NEXT
- Codex: start a new thread, then use \$$PLUGIN_NAME. Re-run this installer after editing skills;
  it rebuilds the plugin in $mkt."
  return 0
}

uninstall_codex_plugin() {
  local mkt="$DATA_DIR/codex-marketplace" marker
  marker="$mkt/.generated-by-ymode-install"
  if has codex; then
    if [ -n "$(codex_marketplace_root)" ]; then
      run_quiet codex plugin remove "$PLUGIN_NAME@$MARKETPLACE_NAME" --json || return 1
      run_quiet codex plugin marketplace remove "$MARKETPLACE_NAME" || return 1
      ok "Codex: removed $PLUGIN_NAME@$MARKETPLACE_NAME and its marketplace"
    else
      note "Codex: marketplace $MARKETPLACE_NAME is not registered"
    fi
  else
    note "Codex: codex CLI not on PATH; skipping the plugin registry"
  fi
  if [ -f "$marker" ]; then
    run rm -rf "$mkt"
    ok "Codex: removed the build directory $mkt"
  fi
  return 0
}

# ----------------------------------------------------------------- driving --

NEXT=""
FAILED=0

install_skills_for() {
  local i="$1" label="${LABELS[$1]}" dest="${DEST[$1]}"
  if [ -z "$PROJECT" ]; then
    case "${KEYS[$i]}" in
      cursor) if link_resolves_to "$CURSOR_LOCAL/$PLUGIN_NAME" "$ROOT"; then warn "$label: the plugin is linked at $CURSOR_LOCAL/$PLUGIN_NAME; skills links would duplicate it."; fi;;
      codex) if has codex && [ -n "$(codex_marketplace_root)" ]; then warn "$label: the plugin marketplace is registered; skills links would duplicate it."; fi;;
    esac
    note "$label: ${WHY[$i]}; linking skills instead of installing the plugin"
  fi
  link_skills "$dest" || return 1
  if [ "$DRY_RUN" != 1 ]; then
    local invoke="/$PLUGIN_NAME"
    [ "${KEYS[$i]}" = codex ] && invoke="\$$PLUGIN_NAME"
    ok "$label: linked $LINKS_CREATED skill(s) into $dest ($LINKS_EXISTING already linked)"
    NEXT="$NEXT
- $label: reload skill discovery or start a new session, then use $invoke."
  fi
  return 0
}

perform_install() {
  local i="$1"
  if [ "${MODE[$i]}" = plugin ]; then
    case "${KEYS[$i]}" in
      claude) install_claude_plugin;;
      cursor) install_cursor_plugin;;
      codex) install_codex_plugin;;
    esac
  else
    install_skills_for "$i"
  fi
}

perform_uninstall() {
  local i="$1" label="${LABELS[$1]}" status=0
  if [ -n "$PROJECT" ]; then
    unlink_skills "${DEST[$i]}"
    if [ "$DRY_RUN" != 1 ]; then ok "$label: removed $LINKS_REMOVED skill link(s) from ${DEST[$i]}"; fi
    return 0
  fi
  case "${KEYS[$i]}" in
    claude)
      if has claude; then uninstall_claude_plugin || status=1; else note "Claude Code: claude CLI not on PATH; skipping the plugin registry"; fi
      unlink_skills "$CLAUDE_DIR/skills";;
    cursor)
      uninstall_cursor_plugin || status=1
      unlink_skills "$CURSOR_DIR/skills";;
    codex)
      uninstall_codex_plugin || status=1
      unlink_skills "$CODEX_DIR/skills";;
  esac
  if [ "$DRY_RUN" != 1 ] && [ "$LINKS_REMOVED" -gt 0 ]; then ok "$label: removed $LINKS_REMOVED skill link(s)"; fi
  return "$status"
}

banner() {
  say "${B}ymode $VERSION installer${N}"
  note "package  $ROOT"
  note "system   $OS, bash ${BASH_VERSION%%(*}"
  say ""
  say "${B}Detected harnesses${N}"
  local i col
  for i in $(indexes); do
    case "${STATUS[$i]}" in ready) col="$G";; partial) col="$Y";; *) col="$D";; esac
    printf '  %-12s %s%-8s%s %s\n' "${LABELS[$i]}" "$col" "${STATUS[$i]}" "$N" "${DETAIL[$i]}"
  done
}

show_plan() {
  local i scope="user-level" verb="Install"
  [ -n "$PROJECT" ] && scope="project $PROJECT"
  [ "$UNINSTALL" = 1 ] && verb="Uninstall"
  [ "$DRY_RUN" = 1 ] && verb="$verb (dry run)"
  say ""
  say "${B}$verb, $scope${N}"
  for i in $(indexes); do
    [ "${SELECTED[$i]}" = 1 ] || continue
    printf '  %-12s %s\n' "${LABELS[$i]}" "$(describe_action "$i")"
  done
  say ""
}

main() {
  local i key
  detect_os
  detect_harnesses
  banner
  if [ -n "$HARNESSES" ]; then
    for key in $HARNESSES; do SELECTED[$(index_of "$key")]=1; done
  else
    if [ "$INTERACTIVE" != 1 ]; then
      usage_error "No terminal available. Pass --harness with one or more of: $VALID_HARNESSES"
    fi
    for i in $(indexes); do
      case "${STATUS[$i]}" in ready|partial) SELECTED[i]=1;; esac
    done
    picker
    if [ -z "$(selected_keys)" ]; then say "Nothing selected."; exit 0; fi
    if [ -z "$PROJECT" ]; then ask_scope; fi
  fi
  for i in $(indexes); do
    if [ "${SELECTED[$i]}" = 1 ] && [ "${STATUS[$i]}" = missing ] && [ "$UNINSTALL" = 0 ]; then
      warn "${LABELS[$i]} was not detected on this machine; installing anyway."
    fi
  done
  plan_modes
  show_plan
  if [ "$UNINSTALL" = 0 ]; then
    for i in $(indexes); do
      if [ "${SELECTED[$i]}" = 1 ] && [ "${MODE[$i]}" = skills ]; then
        link_skills "${DEST[$i]}" check || FAILED=$((FAILED + 1))
      fi
    done
    if [ "$FAILED" -gt 0 ]; then fail "Nothing changed: resolve the conflicts above and re-run."; exit 1; fi
  fi
  if ! confirm "Proceed?" yes; then say "Nothing changed."; exit 0; fi
  for i in $(indexes); do
    [ "${SELECTED[$i]}" = 1 ] || continue
    say "${B}${LABELS[$i]}${N}"
    if [ "$UNINSTALL" = 1 ]; then
      perform_uninstall "$i" || { FAILED=$((FAILED + 1)); fail "${LABELS[$i]}: not completed"; }
    else
      perform_install "$i" || { FAILED=$((FAILED + 1)); fail "${LABELS[$i]}: not completed"; }
    fi
  done
  say ""
  if [ "$DRY_RUN" = 1 ]; then
    say "Dry run: nothing was changed."
  elif [ -n "$NEXT" ] && [ "$UNINSTALL" = 0 ]; then
    say "${B}Next steps${N}$NEXT"
  fi
  if [ "$FAILED" -gt 0 ]; then
    fail "$FAILED harness(es) not completed. Fix the messages above and re-run; completed steps are kept and skipped next time."
    exit 1
  fi
  exit 0
}

main
