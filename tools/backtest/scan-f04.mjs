// F-04 paper forward log (rules and port: f04-scan.mjs). Scans the data already on disk; run it after scan-egx.mjs has
// refreshed the bars (scan-egx.mjs downloads every EGX30/EGX70 stock and the indices into data/egx-div). No fetching.
//
//   export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
//   node tools/backtest/scan-f04.mjs [--data DIR] [--log FILE] [--out FILE] [--start YYYY-MM-DD]
//
// Options: --data DIR  (default data/egx-div, dividend-adjusted; from a worktree pass G:/tradingViewIndicator/data/egx-div)
//          --log FILE  (default forward/f04-paper-log.json)   --out FILE (default forward/f04-paper-latest.md)
//          --start YYYY-MM-DD (forward start, default 2026-12-13; only used when the log is created)
//
// Like the ONE and F2 logs: append-only, and a bar dated today counts only from 15:00 Cairo (dropUnfinished), so a run
// during the session never logs the forming bar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSymbol, loadMeta, loadIndexBars } from './data.mjs';
import { parseArgs } from './egx100-common.mjs';
import { UNIVERSE, dropUnfinished } from './scan-core.mjs';
import { runF04Universe, newF04Log, updateF04Log, renderF04Latest, F04_START } from './f04-scan.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const args = parseArgs();
const dataDir = path.resolve(root, args.data || 'data/egx-div');
const logFile = path.resolve(root, args.log || 'forward/f04-paper-log.json');
const outFile = path.resolve(root, args.out || 'forward/f04-paper-latest.md');

const now = new Date();
const meta = loadMeta(dataDir);
const symbols = UNIVERSE.filter((s) => fs.existsSync(path.join(dataDir, s + '.csv')));
const missing = UNIVERSE.filter((s) => !symbols.includes(s));
if (!symbols.length) throw new Error(`no UNIVERSE CSVs in ${dataDir}`);
const bars = {};
for (const s of symbols) bars[s] = dropUnfinished(loadSymbol(s, dataDir), now);
const indexBars = loadIndexBars(dataDir);
for (const k of Object.keys(indexBars)) indexBars[k] = dropUnfinished(indexBars[k], now);
const S = { symbols, bars, meta, indexBars };

const u = runF04Universe(S);
const session = Object.values(u.lastDate).sort().pop();
const stale = symbols.filter((s) => u.lastDate[s] < session);

const log = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : newF04Log(session, args.start || F04_START);
updateF04Log(log, u.closedAll, u.openAll, session);
fs.mkdirSync(path.dirname(logFile), { recursive: true });
fs.writeFileSync(logFile, JSON.stringify(log, null, 1) + '\n');

const text = renderF04Latest({ session, symbols, stale, missing, ...u, log });
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, text + '\n');
console.log(text);
