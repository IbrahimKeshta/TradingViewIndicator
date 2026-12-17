#!/bin/bash
# R18 skeptic: re-run the part-1 reproduction at each round's data end and byte-compare with the researcher's files.
cd G:/tradingViewIndicator/.worktrees/r18-full-capital
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
D="--data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra"
S=docs/backtests/r18/skeptic
for f in docs/backtests/r18/repro-*.md; do
  h=$(head -1 $f); c=$(echo "$h" | sed -E 's/.*--cut ([0-9-]+).*/\1/'); r=$(echo "$h" | sed -E 's/.*--rounds ([a-z0-9,]+).*/\1/'); b=$(basename $f .md)
  node tools/backtest/r18-full-capital.mjs $D --step repro --cut $c --rounds $r --out $S/$b-rerun.md --json $S/$b-rerun.json > /dev/null 2> $S/$b.err &
done
wait
for f in docs/backtests/r18/repro-*.md; do
  b=$(basename $f .md)
  cmp <(grep -v "run time" $f) <(grep -v "run time" $S/$b-rerun.md) > /dev/null && echo "$b md identical" || echo "$b md DIFFER"
  cmp -s docs/backtests/r18/$b.json $S/$b-rerun.json && echo "$b json identical" || echo "$b json DIFFER"
  grep -h "^Exact" $S/$b-rerun.md
done
