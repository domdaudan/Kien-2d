#!/usr/bin/env bash
# npm run setup (from studio/) is the same as ./cai-dat.sh at the root of the repository.
exec "$(dirname "$0")/../../cai-dat.sh" "$@"
