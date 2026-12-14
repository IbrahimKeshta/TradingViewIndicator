#!/bin/bash
# R14 skeptic audit runs (real + synthetic in parallel)
cd G:/tradingViewIndicator/.worktrees/r14-regime-gate
export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
D="--data G:/tradingViewIndicator/data/egx-div --extra G:/tradingViewIndicator/data/egx-div-extra"
S=docs/backtests/r14/skeptic
node $S/audit.mjs $D --wf $S/wf-rerun.json --part real --out $S/audit-real.md > /dev/null 2> $S/audit-real.err &
node $S/audit.mjs $D --wf $S/wf-rerun.json --part synthetic --out $S/audit-synthetic.md > /dev/null 2> $S/audit-syn.err &
wait
echo done
