#!/usr/bin/env bash

git for-each-ref --format='%(refname:strip=3)' refs/remotes/origin/ |
while IFS= read -r branch; do
    # Skip origin/HEAD
    [ "$branch" = "HEAD" ] && continue

    if ! git show-ref --verify --quiet "refs/heads/$branch"; then
        echo "Creating local branch: $branch"
        git branch --track "$branch" "origin/$branch"
    fi
done

echo "Done"