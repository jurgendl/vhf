#!/usr/bin/env bash
# Switches to every local fix/* branch, pushes it to a remote branch with the same name
# and sets it as upstream (tracking). Returns to the original branch afterwards.
# Usage: bash push-fix-branches.sh [remote]   (default remote: origin)
set -euo pipefail

remote="${1:-origin}"
cd "$(dirname "$0")"

original="$(git branch --show-current)"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
	echo "Working tree has uncommitted changes to tracked files, commit or stash them first." >&2
	exit 1
fi

for branch in $(git branch --list 'feature/*' --format='%(refname:short)'); do
	echo "=== $branch"
	git switch "$branch"
	git push --set-upstream "$remote" "$branch:$branch"
done

git switch "$original"
echo "Done, back on $original"
