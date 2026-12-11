// Breakout F2 paper forward log (rules and port: f2-scan.mjs). Scans the data already on disk; run it after scan-egx.mjs
// has refreshed the bars. No fetching.
//
//   export PATH="/c/Users/PC/AppData/Roaming/fnm/aliases/default:$PATH"
//   node tools/backtest/scan-f2.mjs [--data DIR] [--log FILE] [--out FILE] [--start YYYY-MM-DD]
//
// Options: --data DIR  (default data/egx-div, dividend-adjusted)
//          --log FILE  (default forward/f2-paper-log.json)   --out FILE (default forward/f2-paper-latest.md)
//          --start YYYY-MM-DD (forward start, default 2026-12-13; only used when the log is created)
//
// Like the ONE log: append-only (a trade is written the first time it is seen, its partial and close are added once,
// recomputed trades that moved are flagged `revised`, missing open ones `vanished`), and a bar dated today counts only
// from 15:00 Cairo (dropUnfinished), so a run during the session never logs the forming bar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSymbol, loadMeta } from './data.mjs';
import { parseArgs } from './egx100-common.mjs';
import { UNIVERSE, dropUnfinished } from './scan-core.mjs';
import { runF2Universe, newF2Log, updateF2Log, renderF2Latest, F2_START } from './f2-scan.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const args = parseArgs();
const dataDir = path.resolve(root, args.data || 'data/egx-div');
const logFile = path.resolve(root, args.log || 'forward/f2-paper-log.json');
const outFile = path.resolve(root, args.out || 'forward/f2-paper-latest.md');

const now = new Date();
const meta = loadMeta(dataDir);
const symbols = UNIVERSE.filter((s) => fs.existsSync(path.join(dataDir, s + '.csv')));
const missing = UNIVERSE.filter((s) => !symbols.includes(s));
if (!symbols.length) throw new Error(`no UNIVERSE CSVs in ${dataDir}`);
const barsBySym = {};
for (const s of symbols) barsBySym[s] = dropUnfinished(loadSymbol(s, dataDir), now);
const { closedAll, openAll, lastDate, excluded } = runF2Universe(barsBySym, meta);
const session = Object.values(lastDate).sort().pop();
const stale = symbols.filter((s) => lastDate[s] < session);

const log = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : newF2Log(session, args.start || F2_START);
updateF2Log(log, closedAll, openAll, session);
fs.mkdirSync(path.dirname(logFile), { recursive: true });
fs.writeFileSync(logFile, JSON.stringify(log, null, 1) + '\n');

const text = renderF2Latest({ session, symbols, stale, missing, closedAll, openAll, log, excluded });
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, text + '\n');
console.log(text);
