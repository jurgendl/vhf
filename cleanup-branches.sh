#!/usr/bin/env bash

git checkout main
git pull

# Remove local remote-tracking references for branches that no longer
# exist on the remote repository.
#
# This is important because `git branch -vv` uses the local
# `origin/*` references. Without pruning, branches deleted from
# Bitbucket can still appear as if they have a remote counterpart.
read -r -p "Press Enter to prune stale remote-tracking branches..."
git fetch --prune

# Show local branches whose configured upstream branch no longer exists.
# The `: gone]` marker means the remote-tracking reference was removed
# by `git fetch --prune`.
read -r -p "Press Enter to show branches with no remote counterpart..."
git branch -vv | grep ': gone]'

# Delete the local branches whose remote counterpart no longer exists.
# `awk '{print $1}'` extracts the local branch name.
# `git branch -d` performs a safe delete and refuses to delete a branch
# that contains commits not merged into its upstream/current history.
read -r -p "Press Enter to delete these local branches..."
git branch -vv | grep ': gone]' | awk '{print $1}' | xargs -r git branch -d

read -r -p "Done. Press Enter to exit..."
