#!/usr/bin/env bash
# Read-only worktree prune audit. Classifies every git worktree by size, merge
# state, uncommitted work, remote/PR state, and the most recent matching chat
# in the owning workspace. Emits a table sorted by size with a suggested bucket. Never
# deletes anything; deletion stays a human-gated step in the playbook.
#
# Usage: worktree-audit.sh [-b|--base <ref>] [repo-path]
#   repo-path defaults to the current repo.
#   -b sets the ref the ANCESTOR column checks against (e.g. origin/integration).
#   Without it the base is origin/HEAD, then origin/main, then origin/master.
#   origin/HEAD is the remote's default branch, not necessarily the branch PRs
#   merge into; pass -b when they differ.
set -u

base=""
while [ $# -gt 0 ]; do
	case "$1" in
	-b|--base) [ $# -ge 2 ] || { echo "error: $1 needs a ref" >&2; exit 2; }; base="$2"; shift 2 ;;
	-h|--help) sed -n '2,/^set -u/p' "$0" | sed '$d; s/^# \{0,1\}//'; exit 0 ;;
	-*) echo "error: unknown option: $1" >&2; exit 2 ;;
	*) break ;;
	esac
done
[ $# -le 1 ] || { echo "error: pass only one repo path" >&2; exit 2; }
[ -z "$base" ] || case "$base" in -*) echo "error: invalid base ref: $base" >&2; exit 2 ;; esac

repo="${1:-$(git rev-parse --show-toplevel 2>/dev/null)}"
[ -z "$repo" ] && { echo "not in a git repo; pass a repo path" >&2; exit 1; }
cd "$repo" || exit 1
git rev-parse --git-dir >/dev/null 2>&1 || { echo "error: not a git repo: $repo" >&2; exit 1; }

# Main worktree is the first entry; everything else is a candidate.
main_wt=$(git worktree list --porcelain | sed -n 's/^worktree //p' | head -1)

if [ -z "$base" ]; then
	for cand in "$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's#^refs/remotes/##')" origin/main origin/master; do
		[ -n "$cand" ] && git rev-parse --verify --quiet "$cand^{commit}" >/dev/null && { base="$cand"; break; }
	done
	[ -z "$base" ] && { echo "error: no base ref (origin/HEAD, origin/main, origin/master all missing); pass -b <ref>" >&2; exit 1; }
	echo "warn: no -b given; ANCESTOR checks against $base" >&2
fi

# The base drives the merge check. The fetch is best-effort (stale is fine for
# a first pass) and runs before the check, since -b may name a branch not
# fetched yet. The explicit refspec creates it even in a single-branch clone.
case "$base" in
origin/*) git fetch origin "+refs/heads/${base#origin/}:refs/remotes/$base" --quiet 2>/dev/null \
	|| echo "warn: could not fetch $base; ancestry column may be stale" >&2 ;;
esac
git rev-parse --verify --quiet "$base^{commit}" >/dev/null 2>&1 || { echo "error: base ref not found: $base" >&2; exit 1; }

command -v jq >/dev/null || echo "warn: jq not found; PR and Codex transcript columns may be incomplete" >&2

prs=$(mktemp)
trap 'rm -f "$prs"' EXIT
normalize_prs='if type != "array" then error("expected PR array") else
  map({number, state: (.[ $state ] | ascii_downcase), head: .[ $head ]}) |
  if all(.[]; (.number | type) == "number" and (.head | type) == "string" and
    (.state == "open" or .state == "draft" or .state == "merged" or .state == "closed"))
  then . else error("invalid PR row") end end'
if command -v origin >/dev/null 2>&1 \
	&& raw=$(origin pr list --author "@me" --state all --limit 1000 \
		--json number,status,headRef 2>/dev/null) \
	&& printf '%s' "$raw" | jq --arg state status --arg head headRef "$normalize_prs" > "$prs" 2>/dev/null; then
	:
elif raw=$(gh pr list --author "@me" --state all --limit 1000 \
	--json number,state,headRefName 2>/dev/null) \
	&& printf '%s' "$raw" | jq --arg state state --arg head headRefName "$normalize_prs" > "$prs" 2>/dev/null; then
	:
else
	echo '[]' > "$prs"
fi
[ -s "$prs" ] || echo "[]" > "$prs"

now=$(date +%s)

mtime() { stat -c '%Y' "$1" 2>/dev/null || stat -f '%m' "$1" 2>/dev/null; }
ymd() { date -d "@$1" '+%Y-%m-%d' 2>/dev/null || date -r "$1" '+%Y-%m-%d' 2>/dev/null; }

transcript_matches() {
	local wt="$1" scope slug encoded candidate
	local dirs=()
	for scope in "$main_wt" "$wt"; do
		slug=$(printf '%s' "$scope" | sed 's#^/##; s#/#-#g')
		encoded=$(printf '%s' "$scope" | LC_ALL=C sed 's/[^A-Za-z0-9]/-/g')
		[ -d "$HOME/.cursor/projects/$slug/agent-transcripts" ] && dirs+=("$HOME/.cursor/projects/$slug/agent-transcripts")
		[ -d "$HOME/.claude/projects/$encoded" ] && dirs+=("$HOME/.claude/projects/$encoded")
	done
	if [ "${#dirs[@]}" -gt 0 ]; then
		if command -v rg >/dev/null 2>&1; then
			rg -l -F -e "${wt}/" -e "${wt}\"" "${dirs[@]}" 2>/dev/null
		else
			find "${dirs[@]}" -type f -exec grep -l -F -e "${wt}/" -e "${wt}\"" {} + 2>/dev/null
		fi
	fi
	if [ -d "$HOME/.codex/sessions" ]; then
		find "$HOME/.codex/sessions" -type f -name 'rollout-*.jsonl' 2>/dev/null | while IFS= read -r candidate; do
			scope=$(head -1 "$candidate" | jq -r '.payload.cwd // .cwd // empty' 2>/dev/null)
			case "$scope" in "$main_wt"|"$wt")
				grep -q -F -e "${wt}/" -e "${wt}\"" "$candidate" 2>/dev/null && printf '%s\n' "$candidate" ;;
			esac
		done
	fi
}

echo "# base: $base"
echo "# LAST_CHAT covers owning-workspace transcripts; missing or old matches do not prove a worktree is unused."
printf "SIZE\tAGE\tANCESTOR\tDIRTY\tREMOTE\tPR\tLAST_CHAT\tBUCKET\tWORKTREE\n"

git worktree list --porcelain | sed -n 's/^worktree //p' | while IFS= read -r wt; do
	[ "$wt" = "$main_wt" ] && continue

	size=$(du -sh "$wt" 2>/dev/null | awk '{print $1}')
	head=$(git -C "$wt" rev-parse HEAD 2>/dev/null)
	head_ts=$(git -C "$wt" log -1 --format='%ct' HEAD 2>/dev/null || echo 0)
	age=$([ "$head_ts" -gt 0 ] 2>/dev/null && echo "$(( (now - head_ts) / 86400 ))d" || echo "?")

	git merge-base --is-ancestor "$head" "$base" 2>/dev/null && ancestor_of_base=YES || ancestor_of_base=no

	porcelain=$(git -C "$wt" status --porcelain 2>/dev/null)
	if [ -z "$porcelain" ]; then dirty=clean
	elif printf '%s\n' "$porcelain" | grep -qv '^??'; then
		dirty="wip:$(printf '%s\n' "$porcelain" | grep -cv '^??')"
	else dirty="untracked:$(printf '%s\n' "$porcelain" | grep -c '^??')"; fi

	branch=$(git -C "$wt" symbolic-ref --quiet HEAD 2>/dev/null | sed 's#^refs/heads/##')
	if [ -z "$branch" ]; then remote=detached
	elif git -C "$wt" show-ref --verify --quiet "refs/remotes/origin/$branch"; then
		[ "$(git -C "$wt" rev-parse "origin/$branch" 2>/dev/null)" = "$head" ] \
			&& remote=pushed \
			|| remote="ahead$(git -C "$wt" rev-list --count "origin/$branch..HEAD" 2>/dev/null)"
	else remote=no-remote; fi

	pr=$([ -n "$branch" ] && jq -r --arg b "$branch" \
		'[.[] | select(.head==$b)] | sort_by(if .state=="open" or .state=="draft" then 0 else 1 end) | .[0] // empty | "#\(.number)/\(.state)"' "$prs" 2>/dev/null)
	[ -z "$pr" ] && pr="-"

	# Most recent matching workspace transcript. Match path
	# followed by "/" or a quote so glint-482 does not match glint-482-r37.
	last="-"; last_ts=0
	newest_ts=$(transcript_matches "$wt" | while IFS= read -r candidate; do mtime "$candidate"; done | sort -rn | head -1)
	if [ -n "$newest_ts" ]; then last_ts="$newest_ts"; last=$(ymd "$last_ts"); fi
	recent=$([ "${last_ts:-0}" -gt 0 ] 2>/dev/null && [ $(( (now - last_ts) / 86400 )) -le 4 ] && echo yes || echo no)

	case "$dirty" in wip:*) bucket=hold-wip ;; untracked:*) bucket=hold-untracked ;; *)
		case "$pr" in */open|*/draft) bucket=hold-open-pr ;; *)
			if [ "$recent" = yes ]; then bucket=verify-recent-chat
			elif [ "$ancestor_of_base" = YES ] || [ "$pr" != "-" ]; then bucket=verify-usage
			else bucket=review; fi ;;
		esac ;;
	esac

	printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n" \
		"$size" "$age" "$ancestor_of_base" "$dirty" "$remote" "$pr" "$last" "$bucket" "$wt"
done | sort -t$'\t' -k1,1 -rh

rm -f "$prs"
