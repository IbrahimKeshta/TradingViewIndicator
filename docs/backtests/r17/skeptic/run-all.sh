#!/bin/bash
# R17 skeptic: independent re-runs of the researcher's steps (outputs in this folder).
cd G:/tradingViewIndicator/.worktrees/r17-trigger-hold
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
D="--data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra"
S=docs/backtests/r17/skeptic
T=tools/backtest/r17-trigger-hold.mjs
node --test tools/backtest/r17-trigger-hold.test.mjs > $S/tests.txt 2>&1
git checkout tools/thndrx/dist 2>/dev/null
node $T $D --step wf --out $S/wf-rerun.md --json $S/wf-rerun.json > /dev/null 2> $S/wf.err &
node $T $D --step log --out $S/log-rerun.md --json $S/log-rerun.json > /dev/null 2> $S/log.err &
node $T $D --step phasea --out $S/phasea-rerun.md --json $S/phasea-rerun.json > /dev/null 2> $S/pa.err &
node $T $D --step wf --cut 2013-12-31 --out $S/trunc-2013-12-31.md --json $S/trunc-2013-12-31.json > /dev/null 2> $S/t13.err &
node $T $D --step wf --cut 2019-12-31 --out $S/trunc-2019-12-31.md --json $S/trunc-2019-12-31.json > /dev/null 2> $S/t19.err &
node $T $D --step synthetic --out $S/synthetic-rerun.md --json $S/synthetic-rerun.json > /dev/null 2> $S/syn.err &
wait
echo done
